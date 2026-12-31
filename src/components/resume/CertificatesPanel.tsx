import { useEffect, useRef } from 'react'

import {
  CERTIFICATE_COMPRESSION_LADDER,
  CERTIFICATE_MAX_BASE64_BYTES,
  CERTIFICATE_WIDTH_RANGE
} from './constants'
import { Icon } from './icons'
import { compressToLimit } from './image-utils'
import { generateId } from './service'
import { useResumeStore } from './store'
import { toast } from './toast'
import { Slider } from './ui'

/** 证书附图：多图上传 / 粘贴、逐张宽度、删除 */
export function CertificatesPanel() {
  const resume = useResumeStore((state) => state.activeResume)
  const addCertificate = useResumeStore((state) => state.addCertificate)
  const updateCertificate = useResumeStore((state) => state.updateCertificate)
  const removeCertificate = useResumeStore((state) => state.removeCertificate)
  const fileInput = useRef<HTMLInputElement>(null)

  const activeSection = resume?.activeSection
  const certificates = resume?.certificates ?? []

  const importFiles = async (files: File[]) => {
    for (const file of files) {
      if (!file.type.startsWith('image/')) continue
      try {
        const url = await compressToLimit(file, CERTIFICATE_COMPRESSION_LADDER, CERTIFICATE_MAX_BASE64_BYTES)
        addCertificate({ id: generateId(), url, width: 100 })
      } catch {
        toast.error('图片处理失败，已跳过')
      }
    }
  }

  useEffect(() => {
    if (activeSection !== 'certificates') return
    const onPaste = (event: ClipboardEvent) => {
      const files = Array.from(event.clipboardData?.files ?? [])
      if (files.length > 0) void importFiles(files)
    }
    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSection])

  if (!resume) return null

  return (
    <div className="rw-certs-panel">
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(event) => {
          void importFiles(Array.from(event.target.files ?? []))
          event.target.value = ''
        }}
      />

      {certificates.length === 0 ? (
        <button type="button" className="rw-cert-empty" onClick={() => fileInput.current?.click()}>
          <Icon name="Image" size={24} />
          <span>还没有证书图片，点击上传或粘贴到此处</span>
        </button>
      ) : (
        <div className="rw-cert-list">
          {certificates.map((certificate, index) => (
            <div className="rw-cert-row" key={certificate.id}>
              <img className="rw-cert-thumb" src={certificate.url} alt={`证书 ${index + 1}`} />
              <div className="rw-cert-control">
                <div className="rw-cert-control-head">
                  <span className="rw-field-name">宽度</span>
                  <span className="rw-control-val">{certificate.width}%</span>
                </div>
                <Slider
                  value={certificate.width}
                  min={CERTIFICATE_WIDTH_RANGE.min}
                  max={CERTIFICATE_WIDTH_RANGE.max}
                  step={CERTIFICATE_WIDTH_RANGE.step}
                  ariaLabel="证书宽度"
                  onChange={(width) => updateCertificate(certificate.id, { width })}
                />
              </div>
              <button
                type="button"
                className="rw-icon-btn rw-icon-btn-sm rw-icon-btn--danger"
                title="删除"
                aria-label="删除证书"
                onClick={() => removeCertificate(certificate.id)}
              >
                <Icon name="Trash" size={15} />
              </button>
            </div>
          ))}
        </div>
      )}

      <button
        type="button"
        className="rw-btn rw-btn-outline rw-btn-block rw-btn-dashed"
        onClick={() => fileInput.current?.click()}
      >
        <Icon name="Plus" size={14} />
        添加证书图片
      </button>
    </div>
  )
}
