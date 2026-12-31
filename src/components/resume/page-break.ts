/**
 * 分页切刀的落点测量：返回纸张内每一行文本行盒的下边缘，外加各内容块的下边缘。
 * 预览里的分页参考线与 PDF 切刀共用这套坐标。
 */
export const PAGE_BREAK_SAFE_SELECTOR = 'p, li, h1, h2, h3, h4, h5, h6, tr, blockquote'

export function measureLineBottoms(root: HTMLElement): number[] {
  const rootRect = root.getBoundingClientRect()
  const rendered = root.offsetWidth ? rootRect.width / root.offsetWidth : 0
  if (!rendered) return []

  const range = document.createRange()
  const bottoms: number[] = []

  const push = (top: number, bottom: number) => {
    if (bottom - top < 1) return
    bottoms.push((bottom - rootRect.top) / rendered)
  }

  for (const node of Array.from(root.querySelectorAll<HTMLElement>(PAGE_BREAK_SAFE_SELECTOR))) {
    range.selectNodeContents(node)
    for (const rect of Array.from(range.getClientRects())) push(rect.top, rect.bottom)
    const own = node.getBoundingClientRect()
    push(own.top, own.bottom)
  }

  return bottoms.filter((value) => Number.isFinite(value) && value > 0).sort((a, b) => a - b)
}
