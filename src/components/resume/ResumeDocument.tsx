import type { CSSProperties, ReactNode } from 'react'

import { BASIC_FIELD_LABELS, DEFAULT_FIELD_ORDER, DEFAULT_PHOTO_CONFIG } from './constants'
import { Icon } from './icons'
import { getTemplateForResume } from './registry'
import {
  formatDisplayDate,
  formatDisplayDateRange,
  getCustomFieldDisplayText,
  getCustomFieldHref,
  getProjectLinkMeta,
  hasMeaningfulRichTextContent,
  normalizeRichTextContent,
  photoBorderRadiusValue,
  shouldShowCustomFieldLabelPrefix
} from './service'
import type {
  BasicInfo,
  MenuSection,
  ResumeData,
  ResumeTemplate
} from './types'

type FieldItem = {
  key: string
  value: string
  icon: string
  label: string
  custom: boolean
  displayLabel?: boolean
  href?: string | null
}

function collectFields(basic: BasicInfo): FieldItem[] {
  const order = basic.fieldOrder?.length ? basic.fieldOrder : DEFAULT_FIELD_ORDER
  const standard: FieldItem[] = order
    .filter((field) => field.visible !== false && field.key !== 'name' && field.key !== 'title')
    .map((field) => {
      const raw = field.key === 'birthDate' ? formatDisplayDate(basic.birthDate) : String((basic as unknown as Record<string, unknown>)[field.key] ?? '')
      return {
        key: field.key,
        value: raw,
        icon: basic.icons?.[field.key] || 'User',
        label: field.label || BASIC_FIELD_LABELS[field.key] || field.key,
        custom: false
      }
    })
    .filter((item) => Boolean(item.value))

  const custom: FieldItem[] = (basic.customFields ?? [])
    .filter((field) => field.visible !== false && Boolean(getCustomFieldDisplayText(field)))
    .map((field) => ({
      key: field.id,
      value: getCustomFieldDisplayText(field),
      icon: field.icon || 'User',
      label: field.label,
      custom: true,
      displayLabel: field.displayLabel,
      href: getCustomFieldHref(field)
    }))

  return [...standard, ...custom]
}

function Photo({ basic, className }: { basic: BasicInfo; className?: string }) {
  if (!basic.photo) return null
  const config = basic.photoConfig ?? DEFAULT_PHOTO_CONFIG
  if (config.visible === false) return null
  return (
    <div
      className={`rw-photo${className ? ` ${className}` : ''}`}
      style={{
        width: `${config.width || DEFAULT_PHOTO_CONFIG.width}px`,
        height: `${config.height || DEFAULT_PHOTO_CONFIG.height}px`,
        borderRadius: photoBorderRadiusValue(config)
      }}
    >
      <img src={basic.photo} alt="" />
    </div>
  )
}

function fieldValue(item: FieldItem, linkClass = 'rw-link-text'): ReactNode {
  if (item.custom && item.href) {
    return (
      <a className={linkClass} href={item.href} target="_blank" rel="noopener noreferrer">
        {item.value}
      </a>
    )
  }
  if (item.key === 'email') {
    return (
      <a className={linkClass} href={`mailto:${item.value}`}>
        {item.value}
      </a>
    )
  }
  return <span className="rw-field-value">{item.value}</span>
}

/* ------------------------------ 基本信息 ------------------------------ */

function BasicInfoDefault({
  basic,
  iconMode,
  variant
}: {
  basic: BasicInfo
  iconMode: boolean
  variant: 'default' | 'editorial' | 'creative'
}) {
  const order = basic.fieldOrder?.length ? basic.fieldOrder : DEFAULT_FIELD_ORDER
  const nameField = order.find((field) => field.key === 'name') ?? { visible: true }
  const titleField = order.find((field) => field.key === 'title') ?? { visible: true }
  const items = collectFields(basic)
  const layout = basic.layout ?? 'left'

  if (variant === 'editorial') {
    return (
      <div className="rw-basic rw-basic-editorial" data-resume-section-id="basic">
        <div className="rw-ed-top">
          <div className="rw-ed-name-wrap">
            {nameField.visible !== false && basic.name && <h1 className="rw-ed-name">{basic.name}</h1>}
          </div>
          <Photo basic={basic} className="rw-ed-photo" />
        </div>
        <div className="rw-ed-rule" />
        <div className="rw-ed-meta">
          {titleField.visible !== false && basic.title ? <div className="rw-ed-role">{basic.title}</div> : <div className="rw-ed-role" />}
          <div className="rw-ed-fields">
            {items.map((item) => (
              <div className="rw-ed-field" key={item.key}>
                {iconMode && (
                  <span className="rw-ed-field-icon">
                    <Icon name={item.icon} size={14} />
                  </span>
                )}
                {item.custom && item.href ? (
                  <a className="rw-ed-field-link" href={item.href} target="_blank" rel="noopener noreferrer">
                    {!iconMode && item.label ? `${item.label}: ` : ''}
                    {item.value}
                  </a>
                ) : item.key === 'email' && iconMode ? (
                  <a className="rw-ed-field-link" href={`mailto:${item.value}`}>
                    {item.value}
                  </a>
                ) : (
                  <span className="rw-ed-field-text">
                    {!iconMode
                      ? item.custom
                        ? shouldShowCustomFieldLabelPrefix(item)
                          ? `${item.label}: `
                          : ''
                        : `${item.label}: `
                      : ''}
                    {item.value}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="rw-basic" data-layout={layout} data-resume-section-id="basic">
      <div className="rw-basic-main">
        <Photo basic={basic} />
        <div className="rw-basic-title">
          {nameField.visible !== false && basic.name && <h1 className="rw-name">{basic.name}</h1>}
          {titleField.visible !== false && basic.title && <h2 className="rw-role-title">{basic.title}</h2>}
        </div>
      </div>
      {items.length > 0 && (
        <div className="rw-basic-fields">
          {items.map((item) => (
            <div className="rw-field" key={item.key}>
              {iconMode ? (
                <span className="rw-field-inner">
                  <Icon name={item.icon} size={14} className="rw-field-icon" />
                  {fieldValue(item)}
                </span>
              ) : (
                <span className="rw-field-inner">
                  {!item.custom ? (
                    <span className="rw-field-label">{BASIC_FIELD_LABELS[item.key] ?? item.label}:</span>
                  ) : shouldShowCustomFieldLabelPrefix(item) ? (
                    <span className="rw-field-label">{item.label}:</span>
                  ) : null}
                  {fieldValue(item)}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function BasicInfoSwiss({ basic, iconMode }: { basic: BasicInfo; iconMode: boolean }) {
  const order = basic.fieldOrder?.length ? basic.fieldOrder : DEFAULT_FIELD_ORDER
  const nameField = order.find((field) => field.key === 'name') ?? { visible: true }
  const titleField = order.find((field) => field.key === 'title') ?? { visible: true }
  const items = collectFields(basic)
  const layout = basic.layout ?? 'left'

  return (
    <div className="rw-basic rw-basic-swiss" data-layout={layout} data-resume-section-id="basic">
      <div className="rw-swiss-header">
        <Photo basic={basic} className="rw-swiss-photo" />
        <div className="rw-swiss-title">
          <span className="rw-swiss-bar" />
          {nameField.visible !== false && basic.name && <h1 className="rw-swiss-name">{basic.name}</h1>}
          {titleField.visible !== false && basic.title && <h2 className="rw-swiss-role">{basic.title}</h2>}
        </div>
      </div>
      {items.length > 0 && (
        <div className="rw-swiss-cards">
          {items.map((item) => (
            <div className="rw-swiss-card" key={item.key}>
              <span className="rw-swiss-card-icon">
                <Icon name={item.icon} size={14} />
              </span>
              <span className="rw-swiss-card-body">
                {!iconMode && !item.custom && <span className="rw-swiss-card-label">{BASIC_FIELD_LABELS[item.key] ?? item.label}</span>}
                {!iconMode && item.custom && shouldShowCustomFieldLabelPrefix(item) && (
                  <span className="rw-swiss-card-label">{item.label}</span>
                )}
                {fieldValue(item, 'rw-swiss-link')}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/* ------------------------------ 章节标题 ------------------------------ */

function SectionTitle({
  section,
  title,
  type,
  sidebar = false
}: {
  section?: MenuSection
  title?: string
  type: string
  sidebar?: boolean
}) {
  const label = title ?? section?.title ?? type
  return (
    <h3 className={`rw-sec-title${sidebar ? ' rw-sec-title--sidebar' : ''}`}>
      <span className="rw-sec-title-text">{label}</span>
    </h3>
  )
}

function hexToRgba(color: string, alpha: number): string {
  const hex = color.replace('#', '').trim()
  if (!/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(hex)) return `rgba(0,0,0,${alpha})`
  const full = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex
  const r = parseInt(full.slice(0, 2), 16)
  const g = parseInt(full.slice(2, 4), 16)
  const b = parseInt(full.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

/* ------------------------------ 通用（classic 系） ------------------------------ */

function hasGpa(edu: ResumeData['education'][number]): boolean {
  return Boolean(edu.gpa)
}

function ClassicEducationBlock({
  data,
  section,
  showTitle = true
}: {
  data: ResumeData
  section: MenuSection
  showTitle?: boolean
}) {
  const settings = data.globalSettings ?? {}
  const hub = settings.centerSubtitle
  const visible = data.education.filter((edu) => edu.visible !== false)
  return (
    <section className="rw-sec rw-sec-education" data-resume-section-id="education" style={{ marginTop: settings.sectionSpacing ?? 24 }}>
      {showTitle && <SectionTitle section={section} type="education" />}
      {visible.map((edu) => {
        const sub = [[edu.major, edu.degree].filter(Boolean).join(' · '), hasGpa(edu) ? `GPA ${edu.gpa}` : ''].filter(Boolean).join(' · ')
        return (
          <div className="rw-item" key={edu.id} style={{ marginTop: settings.paragraphSpacing ?? 12 }}>
            <div className="rw-item-head">
              <div className="rw-item-title">{edu.school}</div>
              {hub && <div className="rw-item-sub">{sub}</div>}
              <span className="rw-item-date">{formatDisplayDateRange(edu.startDate, edu.endDate)}</span>
            </div>
            {!hub && sub && <div className="rw-item-role">{sub}</div>}
            {hasMeaningfulRichTextContent(edu.description) && (
              <div
                className="rw-richtext rw-item-body"
                dangerouslySetInnerHTML={{ __html: normalizeRichTextContent(edu.description) }}
              />
            )}
          </div>
        )
      })}
    </section>
  )
}

function ClassicExperienceBlock({
  data,
  section,
  showTitle = true
}: {
  data: ResumeData
  section: MenuSection
  showTitle?: boolean
}) {
  const settings = data.globalSettings ?? {}
  const hub = settings.centerSubtitle
  const visible = data.experience.filter((exp) => exp.visible !== false)
  return (
    <section className="rw-sec rw-sec-experience" data-resume-section-id="experience" style={{ marginTop: settings.sectionSpacing ?? 24 }}>
      {showTitle && <SectionTitle section={section} type="experience" />}
      {visible.map((exp) => (
        <div className="rw-item" key={exp.id} style={{ marginTop: settings.paragraphSpacing ?? 12 }}>
          <div className="rw-item-head">
            <div className="rw-item-title">{exp.company}</div>
            {hub && <div className="rw-item-sub">{exp.position}</div>}
            <div className="rw-item-date">{formatDisplayDate(exp.date)}</div>
          </div>
          {exp.position && !hub && <div className="rw-item-role">{exp.position}</div>}
          {exp.details && (
            <div
              className="rw-richtext rw-item-body"
              dangerouslySetInnerHTML={{ __html: normalizeRichTextContent(exp.details) }}
            />
          )}
        </div>
      ))}
    </section>
  )
}

function ClassicProjectBlock({
  data,
  section,
  showTitle = true
}: {
  data: ResumeData
  section: MenuSection
  showTitle?: boolean
}) {
  const settings = data.globalSettings ?? {}
  const hub = settings.centerSubtitle
  const visible = data.projects.filter((project) => project.visible !== false)
  return (
    <section className="rw-sec rw-sec-projects" data-resume-section-id="projects" style={{ marginTop: settings.sectionSpacing ?? 24 }}>
      {showTitle && <SectionTitle section={section} type="projects" />}
      {visible.map((project) => {
        const link = getProjectLinkMeta(project, { preferFullUrl: hub })
        return (
          <div className="rw-item" key={project.id} style={{ marginTop: settings.paragraphSpacing ?? 12 }}>
            <div className="rw-item-head">
              <div className="rw-item-title">{project.name}</div>
              {link && !hub && (
                <a className="rw-item-link" href={link.href} target="_blank" rel="noopener noreferrer" title={link.title}>
                  {link.label}
                </a>
              )}
              {hub && <div className="rw-item-sub">{project.role}</div>}
              <div className="rw-item-date">{formatDisplayDate(project.date)}</div>
            </div>
            {project.role && !hub && <div className="rw-item-role">{project.role}</div>}
            {link && hub && (
              <a className="rw-item-link rw-item-link-block" href={link.href} target="_blank" rel="noopener noreferrer" title={link.title}>
                {link.label}
              </a>
            )}
            {project.description && (
              <div
                className="rw-richtext rw-item-body"
                dangerouslySetInnerHTML={{ __html: normalizeRichTextContent(project.description) }}
              />
            )}
          </div>
        )
      })}
    </section>
  )
}

function ClassicRichBlock({
  data,
  section,
  kind,
  showTitle = true
}: {
  data: ResumeData
  section: MenuSection
  kind: 'skills' | 'selfEvaluation'
  showTitle?: boolean
}) {
  const settings = data.globalSettings ?? {}
  const html = kind === 'skills' ? data.skillContent : data.selfEvaluationContent
  const content = hasMeaningfulRichTextContent(html) ? (
    <div
      className="rw-richtext"
      style={{ marginTop: settings.paragraphSpacing ?? 12 }}
      dangerouslySetInnerHTML={{ __html: normalizeRichTextContent(html) }}
    />
  ) : null
  return (
    <section
      className={`rw-sec rw-sec-${kind === 'skills' ? 'skills' : 'selfEvaluation'}`}
      data-resume-section-id={kind}
      style={{ marginTop: settings.sectionSpacing ?? 24 }}
    >
      {showTitle && <SectionTitle section={section} type={kind} />}
      {kind === 'selfEvaluation' ? <div className="rw-self-eval">{content}</div> : content}
    </section>
  )
}

function ClassicCustomBlock({
  data,
  section,
  showTitle = true
}: {
  data: ResumeData
  section: MenuSection
  showTitle?: boolean
}) {
  const settings = data.globalSettings ?? {}
  const hub = settings.centerSubtitle
  const items = (data.customData[section.id] ?? []).filter((item) => item.visible !== false && (item.title || item.description))
  return (
    <section className="rw-sec rw-sec-custom" data-resume-section-id={section.id} style={{ marginTop: settings.sectionSpacing ?? 24 }}>
      {showTitle && <SectionTitle section={section} title={section.title} type="custom" />}
      {items.map((item) => (
        <div className="rw-item" key={item.id} style={{ marginTop: settings.paragraphSpacing ?? 12 }}>
          <div className="rw-item-head">
            <div className="rw-item-title">{item.title}</div>
            {hub && <div className="rw-item-sub">{item.subtitle}</div>}
            <span className="rw-item-date">{formatDisplayDate(item.dateRange)}</span>
          </div>
          {!hub && item.subtitle && <div className="rw-item-role">{item.subtitle}</div>}
          {item.description && (
            <div
              className="rw-richtext rw-item-body"
              dangerouslySetInnerHTML={{ __html: normalizeRichTextContent(item.description) }}
            />
          )}
        </div>
      ))}
    </section>
  )
}

function CertificatesBlock({ data, section, style }: { data: ResumeData; section: MenuSection; style?: CSSProperties }) {
  return (
    <section className="rw-sec rw-sec-certificates" data-resume-section-id="certificates" style={style}>
      <SectionTitle section={section} type="certificates" />
      <div className="rw-certs">
        {data.certificates.map((cert) => (
          <div className="rw-cert" key={cert.id} style={{ width: `calc(${cert.width}% - 8px)` }}>
            <img src={cert.url} alt="证书" />
          </div>
        ))}
      </div>
    </section>
  )
}

function renderClassicSection(data: ResumeData, section: MenuSection, showTitle = true): ReactNode {
  switch (section.id) {
    case 'basic':
      return <BasicInfoDefault basic={data.basic} iconMode={data.globalSettings.useIconMode ?? false} variant="default" />
    case 'experience':
      return <ClassicExperienceBlock data={data} section={section} showTitle={showTitle} />
    case 'education':
      return <ClassicEducationBlock data={data} section={section} showTitle={showTitle} />
    case 'projects':
      return <ClassicProjectBlock data={data} section={section} showTitle={showTitle} />
    case 'skills':
      return <ClassicRichBlock data={data} section={section} kind="skills" showTitle={showTitle} />
    case 'selfEvaluation':
      return <ClassicRichBlock data={data} section={section} kind="selfEvaluation" showTitle={showTitle} />
    case 'certificates':
      return (
        <CertificatesBlock
          data={data}
          section={section}
          style={{ marginTop: showTitle ? (data.globalSettings.sectionSpacing ?? 24) : 8 }}
        />
      )
    default:
      if (section.id in data.customData) return <ClassicCustomBlock data={data} section={section} showTitle={showTitle} />
      return null
  }
}

/* ------------------------------ modern（两栏） ------------------------------ */

function ModernEducationSidebar({ data, section }: { data: ResumeData; section: MenuSection }) {
  const visible = data.education.filter((edu) => edu.visible !== false)
  return (
    <section className="rw-sec rw-sec-education rw-sec-sidebar" data-resume-section-id="education" style={{ marginTop: 0 }}>
      <SectionTitle section={section} type="education" sidebar />
      {visible.map((edu) => {
        const sub = [[edu.major, edu.degree].filter(Boolean).join(' · '), hasGpa(edu) ? `GPA ${edu.gpa}` : ''].filter(Boolean).join(' · ')
        return (
          <div className="rw-item" key={edu.id} style={{ marginTop: 12 }}>
            <div className="rw-item-head">
              <div className="rw-item-title">{edu.school}</div>
              <span className="rw-item-date">{formatDisplayDateRange(edu.startDate, edu.endDate)}</span>
            </div>
            {sub && <div className="rw-item-role">{sub}</div>}
            {hasMeaningfulRichTextContent(edu.description) && (
              <div
                className="rw-richtext rw-item-body"
                dangerouslySetInnerHTML={{ __html: normalizeRichTextContent(edu.description) }}
              />
            )}
          </div>
        )
      })}
    </section>
  )
}

function renderModernMainSection(data: ResumeData, section: MenuSection): ReactNode {
  switch (section.id) {
    case 'experience':
      return <ClassicExperienceBlock data={data} section={section} />
    case 'projects':
      return <ClassicProjectBlock data={data} section={section} />
    case 'skills':
      return <ClassicRichBlock data={data} section={section} kind="skills" />
    case 'selfEvaluation':
      return <ClassicRichBlock data={data} section={section} kind="selfEvaluation" />
    case 'certificates':
      return <CertificatesBlock data={data} section={section} style={{ marginTop: data.globalSettings.sectionSpacing ?? 24 }} />
    default:
      if (section.id in data.customData) return <ClassicCustomBlock data={data} section={section} />
      return null
  }
}

/* ------------------------------ editorial ------------------------------ */

function EditorialMeta({ children }: { children: ReactNode }) {
  return <div className="rw-ed-item-meta">{children}</div>
}

function renderEditorialSection(data: ResumeData, section: MenuSection): ReactNode {
  const spacing = { marginTop: data.globalSettings.sectionSpacing ?? 32 }

  switch (section.id) {
    case 'basic':
      return <BasicInfoDefault basic={data.basic} iconMode={data.globalSettings.useIconMode ?? false} variant="editorial" />

    case 'experience': {
      const visible = data.experience.filter((exp) => exp.visible !== false)
      const timeline = visible.length > 2
      return (
        <section className="rw-sec rw-sec-experience" data-resume-section-id="experience" style={spacing}>
          <SectionTitle section={section} type="experience" />
          {visible.map((exp) => (
            <div className={`rw-ed-item${timeline ? ' rw-ed-timeline' : ''}`} key={exp.id} style={{ marginTop: data.globalSettings.paragraphSpacing ?? 16 }}>
              <h4 className="rw-ed-item-title">{exp.company}</h4>
              <EditorialMeta>
                {exp.position && <span className="rw-ed-item-strong">{exp.position}</span>}
                {exp.position && ' • '}
                {formatDisplayDate(exp.date)}
              </EditorialMeta>
              {exp.details && (
                <div
                  className="rw-richtext rw-ed-item-body"
                  dangerouslySetInnerHTML={{ __html: normalizeRichTextContent(exp.details) }}
                />
              )}
            </div>
          ))}
        </section>
      )
    }

    case 'education': {
      const visible = data.education.filter((edu) => edu.visible !== false)
      const timeline = visible.length > 2
      return (
        <section className="rw-sec rw-sec-education" data-resume-section-id="education" style={spacing}>
          <SectionTitle section={section} type="education" />
          {visible.map((edu) => (
            <div className={`rw-ed-item${timeline ? ' rw-ed-timeline' : ''}`} key={edu.id} style={{ marginTop: data.globalSettings.paragraphSpacing ?? 16 }}>
              <h4 className="rw-ed-item-title">{edu.school}</h4>
              <EditorialMeta>
                {[edu.degree, edu.major].filter(Boolean).join(' in ')}
                {(edu.degree || edu.major) && ' • '}
                {formatDisplayDateRange(edu.startDate, edu.endDate)}
                {edu.gpa && ` • GPA: ${edu.gpa}`}
              </EditorialMeta>
              {hasMeaningfulRichTextContent(edu.description) && (
                <div
                  className="rw-richtext rw-ed-item-body"
                  dangerouslySetInnerHTML={{ __html: normalizeRichTextContent(edu.description) }}
                />
              )}
            </div>
          ))}
        </section>
      )
    }

    case 'projects': {
      const visible = data.projects.filter((project) => project.visible !== false)
      return (
        <section className="rw-sec rw-sec-projects" data-resume-section-id="projects" style={spacing}>
          <SectionTitle section={section} type="projects" />
          {visible.map((project) => {
            const link = getProjectLinkMeta(project)
            return (
              <div className="rw-ed-item" key={project.id} style={{ marginTop: data.globalSettings.paragraphSpacing ?? 16 }}>
                <h4 className="rw-ed-item-title">{project.name}</h4>
                <EditorialMeta>
                  {project.role && <span className="rw-ed-item-strong">{project.role}</span>}
                  {project.role && ' • '}
                  {formatDisplayDate(project.date)}
                  {link && (
                    <>
                      <span className="rw-ed-dot">•</span>
                      <a className="rw-ed-item-link" href={link.href} target="_blank" rel="noopener noreferrer" title={link.title}>
                        {link.label}
                      </a>
                    </>
                  )}
                </EditorialMeta>
                {project.description && (
                  <div
                    className="rw-richtext rw-ed-item-body"
                    dangerouslySetInnerHTML={{ __html: normalizeRichTextContent(project.description) }}
                  />
                )}
              </div>
            )
          })}
        </section>
      )
    }

    case 'skills':
    case 'selfEvaluation': {
      const html = section.id === 'skills' ? data.skillContent : data.selfEvaluationContent
      return (
        <section className={`rw-sec rw-sec-${section.id}`} data-resume-section-id={section.id} style={spacing}>
          <SectionTitle section={section} type={section.id} />
          {hasMeaningfulRichTextContent(html) && (
            <div
              className="rw-richtext rw-ed-rich"
              style={{ marginTop: data.globalSettings.paragraphSpacing ?? 16 }}
              dangerouslySetInnerHTML={{ __html: normalizeRichTextContent(html) }}
            />
          )}
        </section>
      )
    }

    case 'certificates':
      return <CertificatesBlock data={data} section={section} style={{ marginTop: data.globalSettings.sectionSpacing ?? 32 }} />

    default: {
      if (!(section.id in data.customData)) return null
      const items = (data.customData[section.id] ?? []).filter((item) => item.visible !== false && (item.title || item.description))
      return (
        <section className="rw-sec rw-sec-custom" data-resume-section-id={section.id} style={spacing}>
          <SectionTitle section={section} title={section.title} type="custom" />
          {items.map((item) => (
            <div className="rw-ed-item" key={item.id} style={{ marginTop: data.globalSettings.paragraphSpacing ?? 16 }}>
              <div className="rw-item-head">
                <div className="rw-item-title rw-ed-item-title">{item.title}</div>
                {item.subtitle && <div className="rw-item-sub rw-ed-item-strong">{item.subtitle}</div>}
                <span className="rw-item-date">{formatDisplayDate(item.dateRange)}</span>
              </div>
              {item.description && (
                <div
                  className="rw-richtext rw-ed-item-body"
                  dangerouslySetInnerHTML={{ __html: normalizeRichTextContent(item.description) }}
                />
              )}
            </div>
          ))}
        </section>
      )
    }
  }
}

/* ------------------------------ swiss ------------------------------ */

function SwissHead({
  title,
  role,
  date,
  children
}: {
  title: string
  role?: string
  date?: string
  children?: ReactNode
}) {
  const hub = role && children === undefined
  return (
    <div className="rw-swiss-item-head">
      <div className="rw-swiss-item-main">
        <h4 className="rw-swiss-item-title">{title}</h4>
        {hub && <span className="rw-swiss-item-role-pill">{role}</span>}
      </div>
      {children}
      {date && <div className="rw-swiss-date">{date}</div>}
    </div>
  )
}

function SwissBody({ html }: { html: string }) {
  if (!hasMeaningfulRichTextContent(html)) return null
  return (
    <div className="rw-swiss-body">
      <span className="rw-swiss-body-bar" />
      <div className="rw-richtext rw-swiss-rich" dangerouslySetInnerHTML={{ __html: normalizeRichTextContent(html) }} />
    </div>
  )
}

function renderSwissSection(data: ResumeData, section: MenuSection): ReactNode {
  const settings = data.globalSettings ?? {}
  const spacing = { marginTop: settings.sectionSpacing ?? 28 }
  const hub = Boolean(settings.centerSubtitle)
  const subSize = `${(settings.subheaderSize ?? 15) - 2}px`

  switch (section.id) {
    case 'basic':
      return <BasicInfoSwiss basic={data.basic} iconMode={settings.useIconMode ?? false} />

    case 'experience': {
      const visible = data.experience.filter((exp) => exp.visible !== false)
      return (
        <section className="rw-sec rw-sec-experience" data-resume-section-id="experience" style={spacing}>
          <SectionTitle section={section} type="experience" />
          <div className="rw-swiss-list" style={{ marginTop: settings.paragraphSpacing ?? 16 }}>
            {visible.map((exp) => (
              <div className="rw-swiss-item" key={exp.id}>
                <SwissHead title={exp.company} role={exp.position} date={formatDisplayDate(exp.date)}>
                  {hub && exp.position ? <span className="rw-swiss-item-role-pill">{exp.position}</span> : null}
                </SwissHead>
                {!hub && exp.position && (
                  <div className="rw-swiss-item-role" style={{ fontSize: subSize }}>
                    {exp.position}
                  </div>
                )}
                <SwissBody html={exp.details} />
              </div>
            ))}
          </div>
        </section>
      )
    }

    case 'education': {
      const visible = data.education.filter((edu) => edu.visible !== false)
      return (
        <section className="rw-sec rw-sec-education" data-resume-section-id="education" style={spacing}>
          <SectionTitle section={section} type="education" />
          <div className="rw-swiss-list" style={{ marginTop: settings.paragraphSpacing ?? 16 }}>
            {visible.map((edu) => {
              const sub = [[edu.major, edu.degree].filter(Boolean).join(' · '), edu.gpa ? `GPA ${edu.gpa}` : ''].filter(Boolean).join(' · ')
              return (
                <div className="rw-swiss-item" key={edu.id}>
                  <div className="rw-swiss-item-head">
                    <div className="rw-swiss-item-main">
                      <h4 className="rw-swiss-item-title">{edu.school}</h4>
                      {hub && sub && <span className="rw-swiss-item-role-pill">{sub}</span>}
                    </div>
                    <div className="rw-swiss-date">{formatDisplayDateRange(edu.startDate, edu.endDate)}</div>
                  </div>
                  {!hub && sub && (
                    <div className="rw-swiss-item-role" style={{ fontSize: subSize }}>
                      {sub}
                    </div>
                  )}
                  <SwissBody html={edu.description ?? ''} />
                </div>
              )
            })}
          </div>
        </section>
      )
    }

    case 'projects': {
      const visible = data.projects.filter((project) => project.visible !== false)
      return (
        <section className="rw-sec rw-sec-projects" data-resume-section-id="projects" style={spacing}>
          <SectionTitle section={section} type="projects" />
          <div className="rw-swiss-list" style={{ marginTop: settings.paragraphSpacing ?? 16 }}>
            {visible.map((project) => {
              const link = getProjectLinkMeta(project, { preferFullUrl: hub })
              return (
                <div className="rw-swiss-item" key={project.id}>
                  <div className="rw-swiss-item-head">
                    <div className="rw-swiss-item-main">
                      <h4 className="rw-swiss-item-title">{project.name}</h4>
                      {hub && project.role && <span className="rw-swiss-item-role-pill">{project.role}</span>}
                      {link && (
                        <a className="rw-swiss-link-pill" href={link.href} target="_blank" rel="noopener noreferrer" title={link.title}>
                          <Icon name="ExternalLink" size={12} className="rw-swiss-link-icon" />
                          <span>{link.label}</span>
                        </a>
                      )}
                    </div>
                    <div className="rw-swiss-date">{formatDisplayDate(project.date)}</div>
                  </div>
                  {!hub && project.role && (
                    <div className="rw-swiss-item-role" style={{ fontSize: subSize }}>
                      {project.role}
                    </div>
                  )}
                  <SwissBody html={project.description} />
                </div>
              )
            })}
          </div>
        </section>
      )
    }

    case 'skills':
      return (
        <section className="rw-sec rw-sec-skills" data-resume-section-id="skills" style={spacing}>
          <SectionTitle section={section} type="skills" />
          {hasMeaningfulRichTextContent(data.skillContent) && (
            <div className="rw-swiss-skill-card">
              <div className="rw-richtext rw-swiss-rich" dangerouslySetInnerHTML={{ __html: normalizeRichTextContent(data.skillContent) }} />
            </div>
          )}
        </section>
      )

    case 'selfEvaluation':
      return (
        <section className="rw-sec rw-sec-selfEvaluation" data-resume-section-id="selfEvaluation" style={spacing}>
          <SectionTitle section={section} type="selfEvaluation" />
          {hasMeaningfulRichTextContent(data.selfEvaluationContent) && (
            <div className="rw-swiss-quote">
              <span className="rw-swiss-quote-bar" />
              <div className="rw-richtext rw-swiss-rich" dangerouslySetInnerHTML={{ __html: normalizeRichTextContent(data.selfEvaluationContent) }} />
            </div>
          )}
        </section>
      )

    case 'certificates':
      return <CertificatesBlock data={data} section={section} style={spacing} />

    default: {
      if (!(section.id in data.customData)) return null
      const items = (data.customData[section.id] ?? []).filter((item) => item.visible !== false && (item.title || item.description))
      return (
        <section className="rw-sec rw-sec-custom" data-resume-section-id={section.id} style={spacing}>
          <SectionTitle section={section} title={section.title} type="custom" />
          <div className="rw-swiss-list" style={{ marginTop: settings.paragraphSpacing ?? 16 }}>
            {items.map((item) => (
              <div className="rw-swiss-item" key={item.id}>
                <div className="rw-swiss-item-head">
                  <div className="rw-swiss-item-main">
                    <h4 className="rw-swiss-item-title">{item.title}</h4>
                    {hub && item.subtitle && <span className="rw-swiss-item-role-pill">{item.subtitle}</span>}
                  </div>
                  <div className="rw-swiss-date">{formatDisplayDate(item.dateRange)}</div>
                </div>
                {!hub && item.subtitle && (
                  <div className="rw-swiss-item-role" style={{ fontSize: subSize }}>
                    {item.subtitle}
                  </div>
                )}
                <SwissBody html={item.description} />
              </div>
            ))}
          </div>
        </section>
      )
    }
  }
}

/* ------------------------------ 模板布局 ------------------------------ */

export interface ResumeDocumentProps {
  data: ResumeData
  template?: ResumeTemplate
  interactive?: boolean
}

export function ResumeDocument({ data, template: templateProp, interactive = false }: ResumeDocumentProps) {
  const template = templateProp ?? getTemplateForResume(data.templateId)
  const settings = data.globalSettings ?? {}
  const layout = template.layout
  const sections = data.menuSections.filter((section) => section.enabled).sort((a, b) => a.order - b.order)

  const themeColor = settings.themeColor || template.colorScheme.primary
  const style = {
    '--rw-theme': themeColor,
    '--rw-theme-10': hexToRgba(themeColor, 0.1),
    '--rw-theme-20': hexToRgba(themeColor, 0.2),
    '--rw-base': `${settings.baseFontSize ?? 14}px`,
    '--rw-header': `${settings.headerSize ?? 18}px`,
    '--rw-sub': `${settings.subheaderSize ?? 15}px`,
    '--rw-lh': String(settings.lineHeight ?? 1.6),
    '--rw-para': `${settings.paragraphSpacing ?? 12}px`,
    '--rw-ink': template.colorScheme.text,
    '--rw-muted': template.colorScheme.secondary,
    '--rw-bg': template.colorScheme.background,
    '--rw-primary': template.colorScheme.primary,
    color: template.colorScheme.text,
    background: template.colorScheme.background
  } as CSSProperties

  const rootClass = [
    'rw-doc',
    `rw-tpl-${layout}`,
    interactive ? 'rw-doc--interactive' : '',
    settings.flexibleHeaderLayout ? 'rw-flex-head' : '',
    settings.centerSubtitle ? 'rw-center-sub' : ''
  ]
    .filter(Boolean)
    .join(' ')

  let body: ReactNode = null

  if (layout === 'modern') {
    const basicSection = sections.find((section) => section.id === 'basic')
    const eduSection = sections.find((section) => section.id === 'education')
    const otherSections = sections.filter((section) => section.id !== 'basic' && section.id !== 'education')
    const educationInSidebar = Boolean(eduSection)
    const pagePadding = settings.pagePadding ?? 0

    body = (
      <table className="rw-modern-table" style={{ height: `calc(297mm - ${pagePadding * 2}px)` }}>
        <tbody>
          <tr>
            <td
              className="rw-modern-side"
              style={{
                backgroundColor: settings.themeColor || template.colorScheme.primary,
                paddingTop: settings.sectionSpacing ?? 16
              }}
            >
              {basicSection && <BasicInfoDefault basic={data.basic} iconMode={settings.useIconMode ?? false} variant="default" />}
              {educationInSidebar && (
                <div style={{ marginTop: 24 }}>
                  <ModernEducationSidebar data={data} section={eduSection as MenuSection} />
                </div>
              )}
            </td>
            <td className="rw-modern-main">
              {otherSections.map((section) => {
                if (section.id === 'education' && !educationInSidebar) {
                  return <ClassicEducationBlock key={section.id} data={data} section={section} />
                }
                return <div key={section.id}>{renderModernMainSection(data, section)}</div>
              })}
            </td>
          </tr>
        </tbody>
      </table>
    )
  } else if (layout === 'creative') {
    const basicSection = sections.find((section) => section.id === 'basic')
    const others = sections.filter((section) => section.id !== 'basic')
    body = (
      <>
        {basicSection && (
          <div className="rw-creative-header">
            <BasicInfoDefault basic={data.basic} iconMode={settings.useIconMode ?? false} variant="default" />
          </div>
        )}
        <div className="rw-creative-body">
          {others.map((section) => (
            <div key={section.id}>{renderClassicSection(data, section)}</div>
          ))}
        </div>
      </>
    )
  } else if (layout === 'timeline') {
    body = sections.map((section) => {
      if (section.id === 'basic') {
        return (
          <div className="rw-tl-basic" key={section.id} style={{ marginBottom: 16 }}>
            {renderClassicSection(data, section)}
          </div>
        )
      }
      return (
        <div className="rw-tl-item" key={section.id}>
          <div className="rw-tl-title" style={{ fontSize: `${settings.headerSize ?? 18}px` }}>
            {section.title || section.id}
          </div>
          <div className="rw-tl-body">{renderClassicSection(data, section, false)}</div>
        </div>
      )
    })
  } else if (layout === 'editorial') {
    body = sections.map((section) => <div key={section.id}>{renderEditorialSection(data, section)}</div>)
  } else if (layout === 'swiss') {
    body = sections.map((section) => <div key={section.id}>{renderSwissSection(data, section)}</div>)
  } else {
    body = sections.map((section) => <div key={section.id}>{renderClassicSection(data, section)}</div>)
  }

  return (
    <div className={rootClass} style={style}>
      <div className="rw-doc-inner">{body}</div>
    </div>
  )
}
