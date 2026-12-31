import { useEffect, useRef, useState } from 'react'

import {
  BASIC_FIELD_LABELS,
  CERTIFICATE_COMPRESSION_LADDER,
  CERTIFICATE_MAX_BASE64_BYTES,
  DEFAULT_FIELD_ORDER,
  DEFAULT_PHOTO_CONFIG
} from './constants'
import { Icon } from './icons'
import { IconPickerButton } from './IconPicker'
import { compressToLimit } from './image-utils'
import { useResumeStore } from './store'
import { toast } from './toast'
import {
  generateId,
  isFixedBasicField,
  monthInputToStored,
  photoBorderRadiusValue,
  ratioMultiplier,
  storedToMonthInput
} from './service'
import { Modal, Segmented, Slider, Switch, useDragSort } from './ui'
import type { BasicField, CustomField, PhotoAspectRatio, PhotoBorderRadius } from './types'

/* ------------------------------ 头像 ------------------------------ */

function PhotoPanel() {
  const basic = useResumeStore((state) => state.activeResume?.basic)
  const updateBasicInfo = useResumeStore((state) => state.updateBasicInfo)
  const [open, setOpen] = useState(false)

  if (!basic) return null
  const config = basic.photoConfig ?? DEFAULT_PHOTO_CONFIG
  const scale = 112 / Math.max(config.width, config.height, 24)
  const previewW = Math.max(24, Math.round(config.width * scale))
  const previewH = Math.max(24, Math.round(config.height * scale))
  const radiusCss =
    config.borderRadius === 'full'
      ? '9999px'
      : config.borderRadius === 'medium'
        ? `${Math.round(8 * scale)}px`
        : config.borderRadius === 'custom'
          ? `${Math.round(config.customBorderRadius * scale)}px`
          : '0px'

  return (
    <div className="rw-photo-panel">
      <button type="button" className="rw-photo-preview-btn" title="头像设置" onClick={() => setOpen(true)}>
        {basic.photo ? (
          <span className="rw-photo-preview" style={{ width: previewW, height: previewH, borderRadius: radiusCss }}>
            <img src={basic.photo} alt="" />
          </span>
        ) : (
          <span className="rw-photo-placeholder" style={{ width: previewW, height: previewH, borderRadius: radiusCss }}>
            <Icon name="Camera" size={20} />
            <span>上传头像</span>
          </span>
        )}
      </button>
      <div className="rw-photo-meta">
        <button type="button" className="rw-btn rw-btn-ghost rw-btn-sm" onClick={() => setOpen(true)}>
          <Icon name="Settings" size={13} />
          头像设置
        </button>
        {basic.photo && (
          <label className="rw-check-line">
            <input
              type="checkbox"
              checked={config.visible !== false}
              onChange={(event) => updateBasicInfo({ photoConfig: { ...config, visible: event.target.checked } })}
            />
            <span>在简历中显示</span>
          </label>
        )}
      </div>
      <PhotoDialog open={open} onClose={() => setOpen(false)} />
    </div>
  )
}

function PhotoDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const basic = useResumeStore((state) => state.activeResume?.basic)
  const updateBasicInfo = useResumeStore((state) => state.updateBasicInfo)
  const fileInput = useRef<HTMLInputElement>(null)
  const [urlDraft, setUrlDraft] = useState('')
  const [dragging, setDragging] = useState(false)

  const upload = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error('只能选择图片文件')
      return
    }
    try {
      const dataUrl = await compressToLimit(file, CERTIFICATE_COMPRESSION_LADDER, CERTIFICATE_MAX_BASE64_BYTES)
      updateBasicInfo({ photo: dataUrl })
      toast.success('已更新头像')
    } catch {
      toast.error('图片处理失败，请换一张')
    }
  }

  useEffect(() => {
    if (!open) return
    const onPaste = (event: ClipboardEvent) => {
      const file = Array.from(event.clipboardData?.files ?? []).find((item) => item.type.startsWith('image/'))
      if (file) {
        event.preventDefault()
        void upload(file)
      }
    }
    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  if (!basic) return null
  const config = basic.photoConfig ?? DEFAULT_PHOTO_CONFIG
  const radius = photoBorderRadiusValue(config)
  const patchConfig = (changes: Partial<typeof config>) => updateBasicInfo({ photoConfig: { ...config, ...changes } })

  const setRatio = (ratio: PhotoAspectRatio) => {
    const multiplier = ratioMultiplier(ratio)
    const height = ratio === 'custom' ? config.height : Math.max(24, Math.round(config.width / multiplier))
    patchConfig({ aspectRatio: ratio, height })
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="头像设置"
      description="头像会以 base64 存在浏览器本地；导出与打印时自动裁切为填满画框"
      width={560}
      footer={
        <>
          {basic.photo && (
            <button
              type="button"
              className="rw-btn rw-btn-danger-ghost"
              onClick={() => {
                updateBasicInfo({ photo: '' })
                toast.info('已移除头像')
              }}
            >
              <Icon name="Trash" size={14} />
              移除头像
            </button>
          )}
          <button type="button" className="rw-btn rw-btn-primary" onClick={onClose}>
            完成
          </button>
        </>
      }
    >
      <div className="rw-photo-dialog">
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) void upload(file)
            event.target.value = ''
          }}
        />
        <button
          type="button"
          className={`rw-photo-drop${dragging ? ' is-dragging' : ''}`}
          onClick={() => fileInput.current?.click()}
          onDragOver={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault()
            setDragging(false)
            const file = event.dataTransfer.files?.[0]
            if (file) void upload(file)
          }}
        >
          {basic.photo ? (
            <span
              className="rw-photo-drop-img"
              style={{
                width: `${Math.min(200, config.width * 1.6)}px`,
                height: `${Math.min(240, config.height * 1.6)}px`,
                borderRadius: radius === '9999px' ? '9999px' : radius
              }}
            >
              <img src={basic.photo} alt="" />
            </span>
          ) : (
            <span className="rw-photo-drop-empty">
              <Icon name="Image" size={26} />
              <span>点击、拖拽或粘贴图片到此处</span>
            </span>
          )}
          <span className="rw-photo-drop-hint">
            <Icon name="Upload" size={12} /> 更换图片
          </span>
        </button>

        <div className="rw-photo-url">
          <input
            className="rw-input"
            placeholder="或粘贴图片链接 https://…"
            value={urlDraft}
            onChange={(event) => setUrlDraft(event.target.value)}
          />
          <button
            type="button"
            className="rw-btn rw-btn-ghost rw-btn-sm"
            onClick={() => {
              const value = urlDraft.trim()
              if (!value) return
              updateBasicInfo({ photo: value })
              setUrlDraft('')
              toast.info('已使用图片链接（跨域图片导出时会被跳过）')
            }}
          >
            使用链接
          </button>
        </div>

        <div className="rw-photo-controls">
          <div className="rw-control-row">
            <span className="rw-field-name">比例</span>
            <Segmented<PhotoAspectRatio>
              value={config.aspectRatio}
              onChange={setRatio}
              options={[
                { value: '1:1', label: '1:1' },
                { value: '4:3', label: '4:3' },
                { value: '3:4', label: '3:4' },
                { value: '16:9', label: '16:9' },
                { value: 'custom', label: '自由' }
              ]}
            />
          </div>
          <div className="rw-control-row">
            <span className="rw-field-name">宽度</span>
            <Slider
              value={config.width}
              min={40}
              max={220}
              step={2}
              ariaLabel="头像宽度"
              onChange={(width) => patchConfig({ width })}
            />
            <span className="rw-control-val">{Math.round(config.width)}px</span>
          </div>
          <div className="rw-control-row">
            <span className="rw-field-name">高度</span>
            <Slider
              value={config.height}
              min={40}
              max={260}
              step={2}
              ariaLabel="头像高度"
              onChange={(height) => patchConfig({ height, aspectRatio: 'custom' })}
            />
            <span className="rw-control-val">{Math.round(config.height)}px</span>
          </div>
          <div className="rw-control-row">
            <span className="rw-field-name">圆角</span>
            <Segmented<PhotoBorderRadius>
              value={config.borderRadius}
              onChange={(borderRadius) => patchConfig({ borderRadius })}
              options={[
                { value: 'none', label: '直角' },
                { value: 'medium', label: '圆角' },
                { value: 'full', label: '圆形' },
                { value: 'custom', label: '自定义' }
              ]}
            />
          </div>
          {config.borderRadius === 'custom' && (
            <div className="rw-control-row">
              <span className="rw-field-name">半径</span>
              <Slider
                value={config.customBorderRadius}
                min={0}
                max={80}
                step={1}
                ariaLabel="自定义圆角"
                onChange={(customBorderRadius) => patchConfig({ customBorderRadius })}
              />
              <span className="rw-control-val">{config.customBorderRadius}px</span>
            </div>
          )}
          <div className="rw-control-row rw-control-row--between">
            <span className="rw-field-name">在简历中显示</span>
            <Switch checked={config.visible !== false} onChange={(visible) => patchConfig({ visible })} />
          </div>
        </div>
      </div>
    </Modal>
  )
}

/* ------------------------------ 基本字段 ------------------------------ */

export function BasicPanel() {
  const basic = useResumeStore((state) => state.activeResume?.basic)
  const updateBasicInfo = useResumeStore((state) => state.updateBasicInfo)

  const fields: BasicField[] = basic?.fieldOrder?.length ? basic.fieldOrder : DEFAULT_FIELD_ORDER
  const customFields = basic?.customFields ?? []
  const orderedFields = fields.filter((field) => !isFixedBasicField(field))

  const writeFields = (next: BasicField[]) => updateBasicInfo({ fieldOrder: next })
  const reorderFields = (next: BasicField[]) =>
    writeFields([...fields.filter(isFixedBasicField), ...next])
  const writeCustomFields = (next: CustomField[]) => updateBasicInfo({ customFields: next })

  const fieldDrag = useDragSort(orderedFields, reorderFields)
  const customDrag = useDragSort(customFields, writeCustomFields)

  if (!basic) return null

  return (
    <div className="rw-basic-panel">
      <section className="rw-basic-top">
        <PhotoPanel />
        <div className="rw-basic-top-grid">
          <span className="rw-field-name">布局</span>
          <Segmented
            value={basic.layout ?? 'left'}
            onChange={(layout) => updateBasicInfo({ layout })}
            options={[
              { value: 'left', label: '左对齐' },
              { value: 'center', label: '居中' },
              { value: 'right', label: '右对齐' }
            ]}
          />
          <label className="rw-field-name" htmlFor="rw-basic-name">
            姓名
          </label>
          <input
            id="rw-basic-name"
            className="rw-input"
            value={basic.name}
            placeholder="姓名"
            onChange={(event) => updateBasicInfo({ name: event.target.value })}
          />
          <label className="rw-field-name" htmlFor="rw-basic-title">
            职位
          </label>
          <input
            id="rw-basic-title"
            className="rw-input"
            value={basic.title}
            placeholder="职位"
            onChange={(event) => updateBasicInfo({ title: event.target.value })}
          />
        </div>
      </section>

      <section className="rw-form-section">
        <h4 className="rw-form-heading">基础字段</h4>
        <div className="rw-sort-list">
          {orderedFields.map((field, index) => (
            <div
              key={field.id}
              className={`rw-sort-row${fieldDrag.overIndex === index ? ' is-over' : ''}${field.visible === false ? ' is-muted' : ''}`}
              {...fieldDrag.rowProps(index)}
            >
              <span className="rw-grip" title="拖动排序" {...fieldDrag.handleProps(index)}>
                <Icon name="Grip" size={16} />
              </span>
              <IconPickerButton
                value={basic.icons?.[field.key]}
                onChange={(icon) => updateBasicInfo({ icons: { ...basic.icons, [field.key]: icon } })}
                label="选择字段图标"
              />
              <span className="rw-sort-label">{BASIC_FIELD_LABELS[field.key] ?? field.key}</span>
              <div className="rw-sort-field">
                {field.type === 'date' ? (
                  <input
                    type="month"
                    className="rw-input"
                    value={storedToMonthInput(String(basic[field.key] ?? ''))}
                    onChange={(event) =>
                      updateBasicInfo({ [field.key]: monthInputToStored(event.target.value) } as never)
                    }
                  />
                ) : field.type === 'textarea' || field.type === 'editor' ? (
                  <textarea
                    className="rw-input"
                    rows={2}
                    value={String(basic[field.key] ?? '')}
                    placeholder={BASIC_FIELD_LABELS[field.key]}
                    onChange={(event) => updateBasicInfo({ [field.key]: event.target.value } as never)}
                  />
                ) : (
                  <input
                    className="rw-input"
                    value={String(basic[field.key] ?? '')}
                    placeholder={BASIC_FIELD_LABELS[field.key]}
                    onChange={(event) => updateBasicInfo({ [field.key]: event.target.value } as never)}
                  />
                )}
              </div>
              <button
                type="button"
                className="rw-icon-btn rw-icon-btn-sm"
                title={field.visible ? '在简历中隐藏' : '在简历中显示'}
                aria-label={field.visible ? '在简历中隐藏' : '在简历中显示'}
                onClick={() =>
                  writeFields(
                    fields.map((each) => (each.id === field.id ? { ...each, visible: !each.visible } : each))
                  )
                }
              >
                <Icon name={field.visible ? 'Eye' : 'EyeOff'} size={15} />
              </button>
              <button
                type="button"
                className="rw-icon-btn rw-icon-btn-sm rw-icon-btn--danger"
                title="删除字段"
                aria-label="删除字段"
                onClick={() => writeFields(fields.filter((each) => each.id !== field.id))}
              >
                <Icon name="Trash" size={15} />
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="rw-form-section">
        <h4 className="rw-form-heading">自定义字段</h4>
        {customFields.length === 0 && <p className="rw-empty-hint">例如：个人网站、GitHub、微信、作品集链接…</p>}
        <div className="rw-sort-list">
          {customFields.map((field, index) => (
            <div
              key={field.id}
              className={`rw-sort-row rw-sort-row--custom${customDrag.overIndex === index ? ' is-over' : ''}${field.visible === false ? ' is-muted' : ''}`}
              {...customDrag.rowProps(index)}
            >
              <div className="rw-custom-line">
                <span className="rw-grip" title="拖动排序" {...customDrag.handleProps(index)}>
                  <Icon name="Grip" size={16} />
                </span>
                <IconPickerButton
                  value={field.icon}
                  onChange={(icon) =>
                    writeCustomFields(customFields.map((each) => (each.id === field.id ? { ...each, icon } : each)))
                  }
                  label="选择字段图标"
                />
                <input
                  className="rw-input"
                  placeholder="标签（如 个人网站）"
                  value={field.label}
                  onChange={(event) =>
                    writeCustomFields(
                      customFields.map((each) =>
                        each.id === field.id ? { ...each, label: event.target.value } : each
                      )
                    )
                  }
                />
                <button
                  type="button"
                  className="rw-icon-btn rw-icon-btn-sm"
                  title={field.visible ? '在简历中隐藏' : '在简历中显示'}
                  onClick={() =>
                    writeCustomFields(
                      customFields.map((each) =>
                        each.id === field.id ? { ...each, visible: !each.visible } : each
                      )
                    )
                  }
                >
                  <Icon name={field.visible ? 'Eye' : 'EyeOff'} size={15} />
                </button>
                <button
                  type="button"
                  className="rw-icon-btn rw-icon-btn-sm rw-icon-btn--danger"
                  title="删除字段"
                  onClick={() => writeCustomFields(customFields.filter((each) => each.id !== field.id))}
                >
                  <Icon name="Trash" size={15} />
                </button>
              </div>
              <div className="rw-custom-line rw-custom-line--second">
                <input
                  className="rw-input"
                  placeholder="内容（如 https://example.com）"
                  value={field.value}
                  onChange={(event) =>
                    writeCustomFields(
                      customFields.map((each) =>
                        each.id === field.id ? { ...each, value: event.target.value } : each
                      )
                    )
                  }
                />
                <label className="rw-check-line">
                  <input
                    type="checkbox"
                    checked={field.displayLabel ?? false}
                    onChange={(event) =>
                      writeCustomFields(
                        customFields.map((each) =>
                          each.id === field.id ? { ...each, displayLabel: event.target.checked } : each
                        )
                      )
                    }
                  />
                  <span>内容作为链接地址，显示标签文字</span>
                </label>
              </div>
            </div>
          ))}
        </div>
        <button
          type="button"
          className="rw-btn rw-btn-outline rw-btn-block"
          onClick={() =>
            writeCustomFields([
              ...customFields,
              {
                id: generateId(),
                label: '',
                value: '',
                icon: 'User',
                visible: true,
                displayLabel: false
              }
            ])
          }
        >
          <Icon name="Plus" size={14} />
          添加自定义字段
        </button>
      </section>
    </div>
  )
}
