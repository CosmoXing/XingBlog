import { useEffect, useState } from 'react'

import {
  isFileSystemAccessSupported,
  pickSyncDirectory,
  readSyncDirectoryPath
} from './file-sync'
import { Icon } from './icons'
import { useResumeStore } from './store'
import { toast } from './toast'
import { Modal } from './ui'

/** 本地文件夹备份：浏览器直接读写所选文件夹，不经服务器 */
export function SyncDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const resumes = useResumeStore((state) => state.resumes)
  const syncAllResumes = useResumeStore((state) => state.syncAllResumes)
  const importFromDirectory = useResumeStore((state) => state.importFromDirectory)
  const forgetSyncDirectory = useResumeStore((state) => state.forgetSyncDirectory)
  const lastSyncedAt = useResumeStore((state) => state.lastSyncedAt)
  const syncPending = useResumeStore((state) => state.syncPending)
  const [folderName, setFolderName] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const supported = isFileSystemAccessSupported()
  const count = Object.keys(resumes).length

  useEffect(() => {
    if (!open) return
    let cancelled = false
    void readSyncDirectoryPath().then((name) => {
      if (!cancelled) setFolderName(name ?? '')
    })
    return () => {
      cancelled = true
    }
  }, [open])

  const choose = async () => {
    try {
      const handle = await pickSyncDirectory()
      if (handle) {
        setFolderName(handle.name)
        toast.success(`已绑定文件夹「${handle.name}」`)
      }
    } catch (error) {
      if ((error as DOMException)?.name !== 'AbortError') toast.error('没有获得文件夹权限')
    }
  }

  const push = async () => {
    setBusy('push')
    try {
      const synced = await syncAllResumes()
      if (synced > 0) toast.success(`已备份 ${synced} 份简历`)
      else toast.error('备份失败：请重新选择文件夹并授权')
    } finally {
      setBusy(null)
    }
  }

  const pull = async () => {
    setBusy('pull')
    try {
      const result = await importFromDirectory()
      toast.success(`导入 ${result.imported} 份，跳过 ${result.skipped} 份`)
    } finally {
      setBusy(null)
    }
  }

  const forget = async () => {
    await forgetSyncDirectory()
    setFolderName('')
    toast.info('已解除文件夹绑定')
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="本地备份"
      description="把简历写到你选择的本地文件夹，浏览器直接读写，不经过任何服务器"
      width={520}
    >
      <div className="rw-sync">
        {!supported ? (
          <div className="rw-sync-warn">
            <Icon name="Alert" size={15} />
            <span>
              当前浏览器不支持文件夹访问（需要 Chrome / Edge 等 Chromium 内核浏览器），简历仍会保存在浏览器本地。
            </span>
          </div>
        ) : (
          <>
            <div className="rw-sync-status">
              <span className="rw-sync-folder">
                <Icon name="Folder" size={16} />
                {folderName ? `已绑定文件夹「${folderName}」` : '尚未选择文件夹'}
              </span>
              <span className="rw-sync-badge">
                {syncPending ? '保存中…' : lastSyncedAt ? `已备份 ${new Date(lastSyncedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}` : '未备份'}
              </span>
            </div>
            <div className="rw-sync-actions">
              <button type="button" className="rw-btn rw-btn-primary" onClick={() => void choose()}>
                <Icon name="FolderSync" size={14} />
                {folderName ? '更换文件夹' : '选择文件夹'}
              </button>
              <button
                type="button"
                className="rw-btn rw-btn-outline"
                disabled={!folderName || busy !== null}
                onClick={() => void push()}
              >
                <Icon name="Upload" size={14} />
                {busy === 'push' ? '备份中…' : `立即备份 ${count} 份`}
              </button>
              <button
                type="button"
                className="rw-btn rw-btn-outline"
                disabled={!folderName || busy !== null}
                onClick={() => void pull()}
              >
                <Icon name="Download" size={14} />
                {busy === 'pull' ? '导入中…' : '从文件夹导入'}
              </button>
              {folderName && (
                <button type="button" className="rw-btn rw-btn-ghost" onClick={() => void forget()}>
                  解除绑定
                </button>
              )}
            </div>
            <p className="rw-sync-hint">
              绑定后每次编辑都会在 1.5 秒内自动写入同名 JSON 文件；重命名会删掉旧文件。浏览器关闭后再次进入需要重新授权文件夹权限。
            </p>
          </>
        )}
        <p className="rw-sync-hint">
          未绑定文件夹时，所有简历都保存在浏览器 localStorage 里，清除浏览器数据会一并删除；重要简历请及时导出 JSON 备份。
        </p>
      </div>
    </Modal>
  )
}
