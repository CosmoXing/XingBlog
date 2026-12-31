---
title: 从「能用」到「顺手」：深空观测站的第二轮改造
description: 无刷新导航、音乐播放器、构建时 OG 图、搜索和一堆小毛刺——这一轮改动的取舍，以及踩过的坑。
pubDate: 2026-12-31
category: 技术
tags:
  - Astro
  - 前端
  - 设计
  - 动效
pinned: false
draft: false
---

第一版博客解决了「看起来像一个站」的问题：三栏骨架、星野、玻璃卡片。但用久了会发现另一类问题——它们不体现在截图里，只体现在手感里：切页时音乐断了、搜索搜不到正文、浅色主题下代码块还是一片黑、唱片像块石头一样杵在角落。

这一轮没有加新栏目，全在磨这些东西。下面按主题记录取舍和踩过的坑。

## 一、无刷新导航：先接受它的三个代价

接入 `<ClientRouter />` 只花了几行，换来的是切页不刷新。音乐不断播的核心是给播放器、星野画布、搜索弹窗挂上 `transition:persist`——DOM 被保留，audio 自然接着放。但顺滑背后有三个必须付的代价：

**1. 打包脚本只执行一次。** 模块级代码在站点的生命周期里只跑一遍，原来「页面加载时绑定一次」的写法在换页后全部失效。解法是把脚本拆成两层：模块级一次（主题、滚动进度、全局键盘、搜索索引预取）+ `astro:page-load` 事件里可重复执行的 `initPage()`。DOM 元素绑定用一个幂等小工具防重复：

```js
function markBound(el) {
  if (!el || el.dataset.cxBound) return false;
  el.dataset.cxBound = '1';
  return true;
}
```

被 persist 保留的元素第二次进 `initPage()` 时直接跳过；每次换页新生成的元素则正常绑定。

**2. persist 元素的属性不会随新页面更新。** 文章页移动端要隐藏音乐球、简历页要全端隐藏，这些原本靠服务端渲染的 class 区分——但持久元素保留的是旧节点的属性。只能按路径实时校正：

```js
const path = window.location.pathname;
wrap.classList.toggle('music-off', path.startsWith('/resume/'));
wrap.classList.toggle('music-reading', path.startsWith('/posts/'));
```

**3. 观察者要跟着页面重建。** TOC 高亮、页脚观察器依赖的都是新 DOM，每次 `page-load` 先 `disconnect()` 再观察新节点，否则监听的是已经不在文档里的旧元素。

## 二、星野：把「一直在跑的东西」关掉

浅色主题下星野画布被 `opacity:0` 盖住了，但 requestAnimationFrame 还在以 60 帧全速画。现在的运行条件收敛成三个判断：页面可见、没有开启减少动态效果、不是浅色主题；任一不满足就 `cancelAnimationFrame` 并清空画布。顺手把 `resize` 加了 200ms 防抖，星数封顶 260 颗，每帧的填充色用 `globalAlpha` 代替字符串拼接。

代码块也终于跟上了主题：shiki 配 `themes: { light, dark }` 双主题后，每个 token 会输出 `--shiki-dark` 变量，CSS 里深色主题下用变量覆盖内联样式即可，两份主题共用一套 HTML。

## 三、搜索：从「搜标题」到「搜正文」

`/search.json` 原来只有标题、描述、标签。构建时把 markdown 粗洗成纯文本塞进 `content` 字段——去掉代码块、链接语法和标记符号，单篇截断 4000 字——现在能搜「三栏骨架」这种只出现在正文里的词了。

前端补齐了细节：输入 160ms 防抖；↑↓ 选中、Enter 打开；高亮时先转义再包 `<mark>`，不给注入留口子；正文命中时多带一行 48 字的上下文片段；Tab 在弹窗内循环（焦点陷阱）；索引用 `requestIdleCallback` 在空闲时预取，打开弹窗零等待。

## 四、音乐播放器：一个小组件里的状态机

功能层面把「像个播放器」的零件补齐：可点击拖拽的进度条、音量与静音、三态循环模式、错误自动跳曲、缓冲提示。真正花心思的是三件事：

**状态持久化。** `localStorage` 里存一组 `cx-music`：曲目、位置、音量、静音、模式、是否在播。`timeupdate` 里 3 秒节流保存位置，`pause` 与 `pagehide` 强制落盘；刷新后等 `loadedmetadata` 再恢复时间点，而不是直接写 `currentTime`。

**自动播放政策。** 刷新后想「接着放」会被浏览器的自动播放策略拦下。做法是 `play()` 被拒时不报错，而是挂起一个待续播标志，在 `document` 的 `pointerdown` / `keydown`（捕获阶段）里一次性放行——这就是「刷新后点哪都能接着放」的实现。

**系统级控制。** 接上 Media Session：锁屏和通知栏显示歌名、歌手与图标，媒体键的上/下一首、播放/暂停、快进快退都可用，位置状态同步上报。

## 五、让「在响」被看见

UI 的重做围绕一件事：把「正在播放」从静态表单变成活的。

- **外环进度**：唱片外围一圈 3px 青色进度环。`conic-gradient(var(--accent) calc(var(--p) * 1%), transparent 0)` 配合 radial-gradient 的 `mask` 挖成空心环，JS 只在 `timeupdate` 里写一个 CSS 变量 `--p`。
- **声波条与涟漪**：全部挂在 `.is-playing` 类下面——播放时动画自然跑起来，暂停即停，不需要 JS 逐帧干预。
- **hover 与点击共存**：鼠标移到唱片就展开面板，离开收起；同时保留点击 toggle。难点是指针从唱片移到面板要穿过 14px 的空隙，直接监听 `pointerleave` 会误收起——所以关闭加了 140ms 的缓冲，进入面板则取消；点击收起后指针没离开前不会被 hover 弹开；触屏设备按 `pointerType` 与 `(hover: hover)` 双保险跳过 hover 逻辑。

这轮唯一一个线上级别的 bug 也出在这里：切歌按钮的类名写成了 `ctrl nav`——撞上站点顶部导航那条 `.nav { position: fixed }`，三个按钮瞬间叠在面板同一个角上。直到 e2e 点击超时才暴露，改名 `ctrl step` 了事。**全局样式里的短类名，和命名空间一样值得敬畏。**

## 六、构建时的 OG 图：satori 教的三件事

每篇文章现在都有专属的 1200×630 分享图，渐变星空 + 标题 + 分类日期，构建时由 satori 渲染成 SVG 再经 resvg 转 PNG。

1. **字体**：satori 不吃 woff2，中文又缺不得完整字形，最后是一份 8.5MB 的 Noto Sans SC OTF 进了仓库。读取路径用 `process.cwd()` 拼——写成 `new URL(..., import.meta.url)` 会让 Vite 把字体当模块解析，直接报 NUL 字符。
2. **原生依赖**：`@resvg/resvg-js` 和 `satori` 必须进 `vite.ssr.external`，否则 Rollup 会把 resvg 的 `.node` 二进制当 JS 解析。
3. **布局**：satori 里中文加字间距时 `space-between` 的文本测宽会偏，吃掉了半截右上角文字。把需要精确位置的区块全改成 `absolute` + 显式 `top/left/right`，世界就安静了。

## 七、rehype 插件的顺序陷阱

标题锚点、外链新窗口、图片懒加载由自己写的 rehype 插件完成，踩了两个坑：

- **用户插件跑在 Astro 生成标题 id 之前。** 想拿现成的 `id` 插锚点会拿不到，只能自己用 github-slugger 算一遍并写回——Astro 发现有 id 就沿用，目录和锚点才能对上。
- Astro 5.18 的 `markdown.rehypePlugins` 只认裸函数，`[plugin, options]` 的 tuple 形式**静默不生效**，排查了半天才定位。

## 八、把手感变成回归：53 项 Playwright

所有改动都用真实浏览器过了一遍：28 项主流程 + 25 项音乐专项，控制台零报错。几条测试心得：

- 旋转中的唱片点不动（Playwright 等元素稳定），改用坐标级的 `mouse.move` / `mouse.click`；
- hover 先展开、再 click 等于 toggle 收起，断言必须按这个真实语义写；
- 判断文本是否折行别看元素高度（grid 拉伸会骗人），用 `Range.getClientRects()` 数行盒。

这一轮改了几十个文件，但让手感变好的其实都是小决定：一个 140ms 的缓冲、一个 `--p` 变量、一份 8.5MB 的字体、一个改掉的类名。所谓完成度，大概就是这些东西的总和。
