/**
 * 内置只读简历（「我的简历」）。
 * 数据源：src/data/my-resume.json —— 标准 ResumeData，可直接用工坊导出的 JSON 覆盖。
 * 只出现在列表页的 Hero 叠纸、常驻卡片与只读预览里；不写入 localStorage，也不参与用户的简历列表。
 */
import rawMyResume from '../../data/my-resume.json'
import { blankResume } from './initial-data'
import { normalizeResume, reissueResume } from './service'
import type { ResumeData } from './types'

export const MY_RESUME_ID = 'builtin-my-resume'

function loadMyResume(): ResumeData {
  const candidate = Array.isArray(rawMyResume) ? (rawMyResume as unknown[])[0] : rawMyResume
  const normalized = normalizeResume(candidate)
  if (normalized) return { ...normalized, id: MY_RESUME_ID }
  // 内置数据被改坏时退回到一份空白简历，页面不至于白屏
  const fallback = normalizeResume({ ...structuredClone(blankResume), id: MY_RESUME_ID, templateId: 'classic' })
  if (fallback) return { ...fallback, id: MY_RESUME_ID }
  throw new Error('[my-resume] built-in resume data is invalid')
}

export const MY_RESUME: ResumeData = loadMyResume()

/** 复制为可编辑的副本时的标题：我的简历（副本） / 我的简历（副本 2）… */
export function nextMyResumeCopyTitle(existingTitles: Iterable<string>): string {
  const titles = new Set(existingTitles)
  const base = `${MY_RESUME.title}（副本）`
  if (!titles.has(base)) return base
  let index = 2
  while (titles.has(`${MY_RESUME.title}（副本 ${index}）`)) index += 1
  return `${MY_RESUME.title}（副本 ${index}）`
}

/** 生成一份新的可编辑简历副本（新 id、新时间戳、不重复的标题） */
export function createMyResumeCopy(existingTitles: Iterable<string>): ResumeData {
  return reissueResume({ ...structuredClone(MY_RESUME), title: nextMyResumeCopyTitle(existingTitles) })
}
