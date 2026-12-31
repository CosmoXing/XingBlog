/**
 * 简历工坊 · 状态层（zustand + localStorage 持久化）
 * 移植自 MmzMing/ToolBox 的 resume/store.ts（MIT License）。
 */
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { StateStorage } from 'zustand/middleware'

import { DEFAULT_GLOBAL_SETTINGS, FILE_SYNC_DEBOUNCE_MS, HISTORY_LIMIT, RESUME_STORAGE_KEY } from './constants'
import {
  clearSyncDirectoryHandle,
  deleteResumeFile,
  readResumesFromDirectory,
  writeResumeToFile
} from './file-sync'
import { blankResume, sampleResume } from './initial-data'
import type { ResumeSeed } from './initial-data'
import { DEFAULT_TEMPLATE_ID, getTemplateById, getTemplateForResume, templateDesign } from './registry'
import { toast } from './toast'
import {
  alignResumeTimestampWithFile,
  createDefaultCustomItem,
  generateId,
  normalizeResume,
  reorderMenuSections,
  shouldImportFromFile,
  UNSAFE_OBJECT_KEYS
} from './service'
import type {
  BasicInfo,
  Certificate,
  CustomItem,
  Education,
  Experience,
  GlobalSettings,
  MenuSection,
  Project,
  ResumeData,
  ResumeTemplate
} from './types'

export type UpdateResumeOptions = { recordHistory?: boolean }

type HistoryMap = Record<string, ResumeData[]>
type HistoryGroup = { key: string; timestamp: number }

const lastHistoryGroups = new Map<string, HistoryGroup>()

function cloneResume(resume: ResumeData): ResumeData {
  return structuredClone(resume)
}

function getHistoryKey(data: Partial<ResumeData>, options?: UpdateResumeOptions): string | null {
  if (options?.recordHistory === false) return null
  const recordableKeys = Object.keys(data).filter(
    (key) => key !== 'updatedAt' && key !== 'activeSection' && key !== 'draggingProjectId' && key !== 'basic'
  )
  // basic 字段每次输入都是整块对象，按 basic 单独分组即可
  if (Object.prototype.hasOwnProperty.call(data, 'basic')) recordableKeys.push('basic')
  return recordableKeys.length > 0 ? recordableKeys.sort().join('|') : null
}

function shouldPushHistoryEntry(resumeId: string, historyKey: string): boolean {
  const now = Date.now()
  const lastGroup = lastHistoryGroups.get(resumeId)
  const shouldPush = !lastGroup || lastGroup.key !== historyKey || now - lastGroup.timestamp > 1000
  if (shouldPush) lastHistoryGroups.set(resumeId, { key: historyKey, timestamp: now })
  return shouldPush
}

function pushHistory(history: HistoryMap, resumeId: string, resume: ResumeData): HistoryMap {
  return {
    ...history,
    [resumeId]: [...(history[resumeId] ?? []), cloneResume(resume)].slice(-HISTORY_LIMIT)
  }
}

function restoredTemplateId(snapshot: ResumeData, currentResume: ResumeData): string {
  return (
    getTemplateById(snapshot.templateId)?.id ?? getTemplateById(currentResume.templateId)?.id ?? DEFAULT_TEMPLATE_ID
  )
}

function restoredActiveSection(snapshot: ResumeData, currentResume: ResumeData): string {
  const sectionIds = new Set(snapshot.menuSections.map((section) => section.id))
  if (sectionIds.has(currentResume.activeSection)) return currentResume.activeSection
  if (sectionIds.has(snapshot.activeSection)) return snapshot.activeSection
  return snapshot.menuSections[0]?.id ?? 'basic'
}

function restoreResumeSnapshot(snapshot: ResumeData, currentResume: ResumeData): ResumeData {
  return {
    ...cloneResume(snapshot),
    templateId: restoredTemplateId(snapshot, currentResume),
    updatedAt: new Date().toISOString(),
    activeSection: restoredActiveSection(snapshot, currentResume),
    draggingProjectId: currentResume.draggingProjectId
  }
}

function clearHistoryGroup(resumeId: string): void {
  lastHistoryGroups.delete(resumeId)
}

interface ResumeState {
  resumes: Record<string, ResumeData>
  activeResumeId: string | null
  activeResume: ResumeData | null
  history: HistoryMap
  future: HistoryMap
  lastSyncedAt: number | null
  syncPending: boolean

  createResume: (templateId: string | null, options?: { blank?: boolean }) => string
  addResume: (resume: ResumeData) => string
  deleteResume: (resume: ResumeData) => void
  duplicateResume: (resumeId: string) => string
  updateResume: (resumeId: string, data: Partial<ResumeData>, options?: UpdateResumeOptions) => void
  updateResumeFromFile: (resume: ResumeData, sourceModifiedAt?: number) => boolean
  setActiveResume: (resumeId: string | null) => void
  closeEditor: () => void
  undo: () => void
  redo: () => void

  updateResumeTitle: (title: string) => void
  updateBasicInfo: (data: Partial<BasicInfo>) => void
  updateEducation: (education: Education) => void
  updateEducationBatch: (educations: Education[]) => void
  deleteEducation: (id: string) => void
  updateExperience: (experience: Experience) => void
  updateExperienceBatch: (experiences: Experience[]) => void
  deleteExperience: (id: string) => void
  updateProjects: (project: Project) => void
  updateProjectsBatch: (projects: Project[]) => void
  deleteProject: (id: string) => void
  updateSkillContent: (skillContent: string) => void
  updateSelfEvaluationContent: (content: string) => void
  reorderSections: (nextOrder: MenuSection[]) => void
  toggleSectionVisibility: (sectionId: string) => void
  setActiveSection: (sectionId: string) => void
  updateMenuSections: (sections: MenuSection[]) => void
  createCustomSection: (section: MenuSection) => void
  updateCustomData: (sectionId: string, items: CustomItem[]) => void
  removeCustomData: (sectionId: string) => void
  addCustomItem: (sectionId: string, title: string) => void
  updateCustomItem: (sectionId: string, itemId: string, updates: Partial<CustomItem>) => void
  removeCustomItem: (sectionId: string, itemId: string) => void
  updateGlobalSettings: (settings: Partial<GlobalSettings>) => void
  setThemeColor: (color: string) => void
  setTemplate: (templateId: string) => void
  addCertificate: (certificate: Certificate) => void
  updateCertificate: (id: string, updates: Partial<Certificate>) => void
  updateCertificatesBatch: (certificates: Certificate[]) => void
  removeCertificate: (id: string) => void
  forgetSyncDirectory: () => Promise<void>
  syncAllResumes: () => Promise<number>
  importFromDirectory: () => Promise<{ imported: number; skipped: number }>
}

type PersistedResumeState = Pick<ResumeState, 'resumes' | 'activeResumeId'>

let warnedPersistFailure = false

const safeLocalStorage = (): StateStorage => ({
  getItem: (name) => localStorage.getItem(name),
  setItem: (name, value) => {
    try {
      localStorage.setItem(name, value)
    } catch (error) {
      console.warn(`[resume-store] persist "${name}" failed; edits stay in memory.`, error)
      if (!warnedPersistFailure) {
        warnedPersistFailure = true
        toast.error(
          '浏览器本地存储已写满，本次修改只存在于内存里，刷新就会丢失。请删除多余简历或换小一点的头像，或立即用「本地备份」把简历写入文件夹。',
          12000
        )
      }
    }
  },
  removeItem: (name) => localStorage.removeItem(name)
})

const normalizeResumeMap = (resumes: Record<string, unknown> | undefined): Record<string, ResumeData> => {
  const normalized: Record<string, ResumeData> = {}
  for (const [id, value] of Object.entries(resumes ?? {})) {
    if (UNSAFE_OBJECT_KEYS.has(id)) continue
    const resume = normalizeResume({ ...(value as object), id })
    if (resume) normalized[id] = resume
  }
  return normalized
}

type PendingSync = { timer: ReturnType<typeof setTimeout>; previous?: ResumeData }
const pendingSyncs = new Map<string, PendingSync>()
let inFlightSyncs = 0

function cancelPendingSync(resumeId: string): void {
  const pending = pendingSyncs.get(resumeId)
  if (!pending) return
  clearTimeout(pending.timer)
  pendingSyncs.delete(resumeId)
}

function setSyncPending(delta: number): void {
  inFlightSyncs = Math.max(0, inFlightSyncs + delta)
  useResumeStore.setState({ syncPending: inFlightSyncs > 0 })
}

function scheduleSync(resume: ResumeData, previous?: ResumeData): void {
  const pending = pendingSyncs.get(resume.id)
  if (pending) clearTimeout(pending.timer)
  else setSyncPending(1)

  const previousForSync = pending?.previous ?? previous
  const timer = setTimeout(() => {
    pendingSyncs.delete(resume.id)
    void writeResumeToFile(resume, previousForSync).then((ok) => {
      setSyncPending(-1)
      if (ok) useResumeStore.setState({ lastSyncedAt: Date.now() })
    })
  }, FILE_SYNC_DEBOUNCE_MS)

  pendingSyncs.set(resume.id, { timer, previous: previousForSync })
}

function seedFor(blank: boolean): ResumeSeed {
  return blank ? blankResume : sampleResume
}

export const useResumeStore = create<ResumeState>()(
  persist<ResumeState, [], [], PersistedResumeState>(
    (set, get) => ({
      resumes: {},
      activeResumeId: null,
      activeResume: null,
      history: {},
      future: {},
      lastSyncedAt: null,
      syncPending: false,

      createResume: (templateId = null, options = {}) => {
        const id = generateId()
        const template = getTemplateForResume(templateId ?? DEFAULT_TEMPLATE_ID)
        const now = new Date().toISOString()
        const seed = seedFor(options.blank ?? false)

        const resume: ResumeData = {
          ...structuredClone(seed),
          id,
          createdAt: now,
          updatedAt: now,
          templateId: template.id,
          draggingProjectId: null,
          globalSettings: {
            ...DEFAULT_GLOBAL_SETTINGS,
            ...seed.globalSettings,
            ...templateDesign(template)
          },
          basic: { ...seed.basic, layout: template.basic.layout },
          title: `新建简历 ${id.slice(0, 6)}`
        }

        set((state) => ({
          resumes: { ...state.resumes, [id]: resume },
          activeResumeId: id,
          activeResume: resume,
          history: { ...state.history, [id]: [] },
          future: { ...state.future, [id]: [] }
        }))

        void writeResumeToFile(resume)
        return id
      },

      addResume: (resume) => {
        set((state) => ({
          resumes: { ...state.resumes, [resume.id]: resume },
          activeResumeId: resume.id,
          activeResume: resume,
          history: { ...state.history, [resume.id]: [] },
          future: { ...state.future, [resume.id]: [] }
        }))
        void writeResumeToFile(resume)
        return resume.id
      },

      updateResume: (resumeId, data, options) => {
        set((state) => {
          const current = state.resumes[resumeId]
          if (!current) return state

          const historyKey = getHistoryKey(data, options)
          const shouldPush = !!historyKey && shouldPushHistoryEntry(resumeId, historyKey)
          const updated: ResumeData = { ...current, ...data, updatedAt: new Date().toISOString() }

          scheduleSync(updated, current)

          return {
            resumes: { ...state.resumes, [resumeId]: updated },
            activeResume: state.activeResumeId === resumeId ? updated : state.activeResume,
            history: shouldPush ? pushHistory(state.history, resumeId, current) : state.history,
            future: historyKey ? { ...state.future, [resumeId]: [] } : state.future
          }
        })
      },

      updateResumeFromFile: (resume, sourceModifiedAt) => {
        const local = get().resumes[resume.id]
        if (!shouldImportFromFile(resume, local, sourceModifiedAt)) return false

        const imported = alignResumeTimestampWithFile(resume, sourceModifiedAt)
        clearHistoryGroup(imported.id)
        cancelPendingSync(imported.id)

        set((state) => ({
          resumes: { ...state.resumes, [imported.id]: imported },
          activeResume: state.activeResumeId === imported.id ? imported : state.activeResume,
          history: { ...state.history, [imported.id]: [] },
          future: { ...state.future, [imported.id]: [] }
        }))
        return true
      },

      setActiveResume: (resumeId) => {
        const { resumes, activeResumeId, activeResume } = get()
        const next = resumeId ? (resumes[resumeId] ?? null) : null
        if (activeResumeId === resumeId && activeResume === next) return
        set({ activeResume: next, activeResumeId: next ? resumeId : null })
      },

      closeEditor: () => set({ activeResumeId: null, activeResume: null }),

      undo: () => {
        const { activeResumeId } = get()
        if (!activeResumeId) return
        set((state) => {
          const current = state.resumes[activeResumeId]
          const stack = state.history[activeResumeId] ?? []
          const previous = stack[stack.length - 1]
          if (!current || !previous) return state

          const restored = restoreResumeSnapshot(previous, current)
          clearHistoryGroup(activeResumeId)
          scheduleSync(restored, current)

          return {
            resumes: { ...state.resumes, [activeResumeId]: restored },
            activeResume: restored,
            history: { ...state.history, [activeResumeId]: stack.slice(0, -1) },
            future: {
              ...state.future,
              [activeResumeId]: [structuredClone(current), ...(state.future[activeResumeId] ?? [])].slice(
                0,
                HISTORY_LIMIT
              )
            }
          }
        })
      },

      redo: () => {
        const { activeResumeId } = get()
        if (!activeResumeId) return
        set((state) => {
          const current = state.resumes[activeResumeId]
          const stack = state.future[activeResumeId] ?? []
          const next = stack[0]
          if (!current || !next) return state

          const restored = restoreResumeSnapshot(next, current)
          clearHistoryGroup(activeResumeId)
          scheduleSync(restored, current)

          return {
            resumes: { ...state.resumes, [activeResumeId]: restored },
            activeResume: restored,
            history: pushHistory(state.history, activeResumeId, current),
            future: { ...state.future, [activeResumeId]: stack.slice(1) }
          }
        })
      },

      updateResumeTitle: (title) => {
        const { activeResumeId } = get()
        if (activeResumeId) get().updateResume(activeResumeId, { title })
      },

      deleteResume: (resume) => {
        const resumeId = resume.id
        clearHistoryGroup(resumeId)
        cancelPendingSync(resumeId)
        set((state) => {
          const { [resumeId]: _removed, ...rest } = state.resumes
          const { [resumeId]: _history, ...historyRest } = state.history
          const { [resumeId]: _future, ...futureRest } = state.future
          return {
            resumes: rest,
            history: historyRest,
            future: futureRest,
            activeResumeId: state.activeResumeId === resumeId ? null : state.activeResumeId,
            activeResume: state.activeResumeId === resumeId ? null : state.activeResume
          }
        })
        void deleteResumeFile(resume)
      },

      duplicateResume: (resumeId) => {
        const original = get().resumes[resumeId]
        if (!original) return ''
        const id = generateId()
        const now = new Date().toISOString()
        const copy: ResumeData = {
          ...structuredClone(original),
          id,
          title: `${original.title} (复制)`,
          createdAt: now,
          updatedAt: now
        }
        set((state) => ({
          resumes: { ...state.resumes, [id]: copy },
          activeResumeId: id,
          activeResume: copy,
          history: { ...state.history, [id]: [] },
          future: { ...state.future, [id]: [] }
        }))
        void writeResumeToFile(copy)
        return id
      },

      updateBasicInfo: (data) => {
        const { activeResumeId, activeResume } = get()
        if (activeResumeId && activeResume) {
          get().updateResume(activeResumeId, { basic: { ...activeResume.basic, ...data } })
        }
      },

      updateEducation: (education) => {
        const current = get().activeResume
        if (!current) return
        const exists = current.education.some((item) => item.id === education.id)
        get().updateResume(current.id, {
          education: exists
            ? current.education.map((item) => (item.id === education.id ? education : item))
            : [...current.education, education]
        })
      },
      updateEducationBatch: (educations) => {
        const current = get().activeResume
        if (current) get().updateResume(current.id, { education: educations })
      },
      deleteEducation: (id) => {
        const current = get().activeResume
        if (current) {
          get().updateResume(current.id, { education: current.education.filter((item) => item.id !== id) })
        }
      },

      updateExperience: (experience) => {
        const current = get().activeResume
        if (!current) return
        const exists = current.experience.some((item) => item.id === experience.id)
        get().updateResume(current.id, {
          experience: exists
            ? current.experience.map((item) => (item.id === experience.id ? experience : item))
            : [...current.experience, experience]
        })
      },
      updateExperienceBatch: (experiences) => {
        const current = get().activeResume
        if (current) get().updateResume(current.id, { experience: experiences })
      },
      deleteExperience: (id) => {
        const current = get().activeResume
        if (current) {
          get().updateResume(current.id, { experience: current.experience.filter((item) => item.id !== id) })
        }
      },

      updateProjects: (project) => {
        const current = get().activeResume
        if (!current) return
        const exists = current.projects.some((item) => item.id === project.id)
        get().updateResume(current.id, {
          projects: exists
            ? current.projects.map((item) => (item.id === project.id ? project : item))
            : [...current.projects, project]
        })
      },
      updateProjectsBatch: (projects) => {
        const current = get().activeResume
        if (current) get().updateResume(current.id, { projects })
      },
      deleteProject: (id) => {
        const current = get().activeResume
        if (current) {
          get().updateResume(current.id, { projects: current.projects.filter((item) => item.id !== id) })
        }
      },

      updateSkillContent: (skillContent) => {
        const current = get().activeResume
        if (current) get().updateResume(current.id, { skillContent })
      },
      updateSelfEvaluationContent: (selfEvaluationContent) => {
        const current = get().activeResume
        if (current) get().updateResume(current.id, { selfEvaluationContent })
      },

      reorderSections: (nextOrder) => {
        const current = get().activeResume
        if (current) {
          get().updateResume(current.id, { menuSections: reorderMenuSections(current.menuSections, nextOrder) })
        }
      },
      toggleSectionVisibility: (sectionId) => {
        const current = get().activeResume
        if (current) {
          get().updateResume(current.id, {
            menuSections: current.menuSections.map((section) =>
              section.id === sectionId ? { ...section, enabled: !section.enabled } : section
            )
          })
        }
      },
      setActiveSection: (sectionId) => {
        const current = get().activeResume
        if (current) get().updateResume(current.id, { activeSection: sectionId }, { recordHistory: false })
      },
      updateMenuSections: (sections) => {
        const current = get().activeResume
        if (current) get().updateResume(current.id, { menuSections: sections })
      },
      createCustomSection: (section) => {
        const current = get().activeResume
        if (!current) return
        get().updateResume(current.id, {
          menuSections: [...current.menuSections, section],
          customData: { ...current.customData, [section.id]: [] },
          activeSection: section.id
        })
      },
      updateCustomData: (sectionId, items) => {
        const current = get().activeResume
        if (current) get().updateResume(current.id, { customData: { ...current.customData, [sectionId]: items } })
      },
      removeCustomData: (sectionId) => {
        const current = get().activeResume
        if (current) {
          const { [sectionId]: _removed, ...rest } = current.customData
          get().updateResume(current.id, { customData: rest })
        }
      },
      addCustomItem: (sectionId, title) => {
        const current = get().activeResume
        if (!current) return
        get().updateResume(current.id, {
          customData: {
            ...current.customData,
            [sectionId]: [...(current.customData[sectionId] ?? []), createDefaultCustomItem(title)]
          }
        })
      },
      updateCustomItem: (sectionId, itemId, updates) => {
        const current = get().activeResume
        if (current) {
          get().updateResume(current.id, {
            customData: {
              ...current.customData,
              [sectionId]: (current.customData[sectionId] ?? []).map((item) =>
                item.id === itemId ? { ...item, ...updates } : item
              )
            }
          })
        }
      },
      removeCustomItem: (sectionId, itemId) => {
        const current = get().activeResume
        if (current) {
          get().updateResume(current.id, {
            customData: {
              ...current.customData,
              [sectionId]: (current.customData[sectionId] ?? []).filter((item) => item.id !== itemId)
            }
          })
        }
      },

      updateGlobalSettings: (settings) => {
        const current = get().activeResume
        if (current) get().updateResume(current.id, { globalSettings: { ...current.globalSettings, ...settings } })
      },
      setThemeColor: (color) => {
        const current = get().activeResume
        if (current) {
          get().updateResume(current.id, { globalSettings: { ...current.globalSettings, themeColor: color } })
        }
      },

      setTemplate: (templateId) => {
        const current = get().activeResume
        const template = getTemplateById(templateId)
        if (!current || !template) return
        get().updateResume(current.id, {
          templateId,
          globalSettings: { ...current.globalSettings, ...templateDesign(template) },
          basic: { ...current.basic, layout: template.basic.layout ?? current.basic.layout }
        })
      },

      addCertificate: (certificate) => {
        const current = get().activeResume
        if (!current) return
        const exists = current.certificates.some((item) => item.id === certificate.id)
        get().updateResume(current.id, {
          certificates: exists
            ? current.certificates.map((item) => (item.id === certificate.id ? certificate : item))
            : [...current.certificates, certificate]
        })
      },
      updateCertificate: (id, updates) => {
        const current = get().activeResume
        if (current) {
          get().updateResume(current.id, {
            certificates: current.certificates.map((item) => (item.id === id ? { ...item, ...updates } : item))
          })
        }
      },
      updateCertificatesBatch: (certificates) => {
        const current = get().activeResume
        if (current) get().updateResume(current.id, { certificates })
      },
      removeCertificate: (id) => {
        const current = get().activeResume
        if (current) {
          get().updateResume(current.id, { certificates: current.certificates.filter((item) => item.id !== id) })
        }
      },

      forgetSyncDirectory: async () => {
        await clearSyncDirectoryHandle()
        set({ lastSyncedAt: null })
      },

      syncAllResumes: async () => {
        const resumes = Object.values(get().resumes)
        const results = await Promise.all(resumes.map((resume) => writeResumeToFile(resume)))
        const synced = results.filter(Boolean).length
        if (synced > 0) set({ lastSyncedAt: Date.now() })
        return synced
      },

      importFromDirectory: async () => {
        const entries = await readResumesFromDirectory()
        let imported = 0
        let skipped = 0
        for (const entry of entries) {
          const normalized = normalizeResume(entry.resume)
          if (!normalized) {
            skipped += 1
            continue
          }
          if (get().updateResumeFromFile(normalized, entry.sourceModifiedAt)) imported += 1
          else skipped += 1
        }
        return { imported, skipped }
      }
    }),
    {
      name: RESUME_STORAGE_KEY,
      storage: createJSONStorage<PersistedResumeState>(() => safeLocalStorage()),
      version: 1,
      migrate: (persisted) => {
        const state = (persisted ?? {}) as Partial<PersistedResumeState>
        const resumes = normalizeResumeMap(state.resumes)
        const activeResumeId = state.activeResumeId && resumes[state.activeResumeId] ? state.activeResumeId : null
        return { resumes, activeResumeId }
      },
      partialize: (state): PersistedResumeState => ({
        resumes: state.resumes,
        activeResumeId: state.activeResumeId
      }),
      merge: (persistedState, currentState) => {
        const persisted = (persistedState ?? {}) as Partial<PersistedResumeState>
        const resumes = persisted.resumes ? normalizeResumeMap(persisted.resumes) : currentState.resumes
        const activeResumeId =
          persisted.activeResumeId && resumes[persisted.activeResumeId] ? persisted.activeResumeId : null
        return {
          ...currentState,
          resumes,
          activeResumeId,
          activeResume: activeResumeId ? (resumes[activeResumeId] ?? null) : null
        }
      }
    }
  )
)
