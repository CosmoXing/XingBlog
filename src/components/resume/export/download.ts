/** 触发一次本地下载：全程不经过服务器 */
export function download(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

export function downloadText(text: string, fileName: string, mime = 'text/plain'): void {
  download(new Blob([text], { type: `${mime};charset=utf-8` }), fileName)
}
