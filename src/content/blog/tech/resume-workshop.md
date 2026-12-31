---
title: 在博客里复刻一个简历工坊：九套模板、A4 分页与浏览器导出
description: 以开源工具箱为蓝本，在静态博客里用 React 重写一个简历工坊：九套模板、实时 A4 预览、六种导出、撤销重做与本地备份，以及一路踩过的坑。
pubDate: 2027-01-01
category: 技术
tags:
  - Astro
  - React
  - 设计
  - 前端
pinned: false
draft: false
---

`/resume` 原来是一张静态页面：排好版的技能、经历、项目，加一个打印按钮。它像一份贴在墙上的简历，能看，但不能改——想换一行字，得回来改代码。

后来在开源工具箱 MmzMing/ToolBox 里看到一个完整的「简历工坊」（MIT License）：多简历、模板、实时预览、导出 PDF。与其在博客里塞一个 iframe，不如把它当作规格说明，用博客自己的 React + Astro 重写一遍：数据留在浏览器，界面换成站点的深色和浅色主题，目录就在导航栏里。

写完是 35 个文件、约 1.36 万行（其中 4600 行是样式），页面本体是一个 `client:only` 的 React island，首屏脚本 169 KB / gzip 52 KB。下面按模块记录实现里的取舍和踩过的坑。

## 一、重写，而不是嵌一个页面

直接搬原站，最快也最省事；但海报里那个深色玻璃质感的工具页和博客的配色是两套语言，而且 iframe 会带来滚动条、主题和移动端三份麻烦。重写虽然慢，换来三件实在的东西：

- 数据格式与原版互通，导出的 JSON 可以两边互导；
- 所有样式带 `rw-` 前缀，不碰站点全局类名；
- 状态、模板、导出都能拆成能测的小模块，出了问题能定位到哪一个。

能力覆盖了这份清单：多简历列表、九套模板、A4 实时预览与分页参考线、章节增删改名排序显隐、富文本、头像尺寸比例圆角、证书附图、主题色/字体/字号/行高/页边距、逐简历撤销重做、`localStorage` 自动保存、本地文件夹备份、六种导出、可选的 AI 润色、移动端布局。

也有三件事没做：AI 语法检查、从 PDF 导入（都要额外的模型能力），头像自由裁剪（改成尺寸、比例、圆角三个参数）。缺什么说清楚，比假装都有要好。

## 二、整页应用怎么塞进静态站

Astro 输出的是静态 HTML。`/resume.astro` 很薄：一个 `<ResumeWorkshop client:only="react" />`，加一段 `<noscript>` 兜底说明。用 `client:only` 而不是 `client:load` 是有意的——编辑器的状态全从 `localStorage` 读，服务端渲染出来的首帧只会和客户端对不上；它还依赖 `window`（文件系统访问、`DOMMatrix`、打印 iframe），没有一处能在 Node 里跑。既然整页就是个应用，就别假装它能被预渲染。

状态用 zustand 的一个 store 加 `persist`：

```ts
persist(creator, {
  name: 'cosmoxing.resume-workshop',
  version: 1,
  partialize: (s) => ({ resumes: s.resumes, activeResumeId: s.activeResumeId }),
  migrate: (persisted) => normalizePersistedState(persisted)
})
```

关键在 `partialize`：只把简历和「当前打开的是哪份」写进 `localStorage`，撤销栈、拖拽态这些每秒都在变的东西留在内存。`migrate` 与 `merge` 都会跑一遍 `normalizeResumeMap`，给缺字段的旧数据补默认值——不然一份少了 `globalSettings` 的 JSON 就能让整个编辑器白屏。

导入 JSON 的入口同样小心：限 10 MB，解析后剔除 `__proto__`、`constructor`、`prototype` 这类键，再逐字段归一化。用户从别处导进来的文件不该有能力污染原型链，也不该有能力打崩渲染。

样式拆成两份互不越界的表：

- `resume-paper.css`：纸张与九套模板，只管 `.rw-paper` 和 `.rw-doc` 里面的世界；
- `resume-workshop.css`：编辑器、列表、弹窗、移动端，只管界面外壳。

两份都只在 `/resume` 这一个页面 `import`，Astro 按页面打包，文章页的 CSS 一个字节都不多。所有类名统一 `rw-` 前缀——这个决定在后面几次「样式串门」里救过场。

## 三、九套模板，一个渲染器

模板不是九份复制粘贴的代码。`registry.ts` 里只有纯数据：四色配色、三档间距（章节间距/条目间距/页边距）、基本信息排布、可用章节，以及名字和一句简介。切换模板时由 `templateDesign()` 一次性覆盖主题色、章节间距、段间距和页边距——还原模板原本的设计，之后想微调再去「样式」里改。

渲染只有一个 `ResumeDocument` 组件，根节点是 `rw-doc rw-tpl-{layout}`，把设计参数写成 CSS 变量挂在根的内联样式上：

```tsx
'--rw-primary': template.colorScheme.primary,
'--rw-fs': `${settings.fontSize}px`,
'--rw-lh': String(settings.lineHeight),
'--rw-para': `${settings.paragraphSpacing}px`,
```

经典、两栏、色块标题、时间线、极简、优雅、创意这七套，共享同一套章节块，只靠外壳、标题装饰和排版差异拉开面貌；Editorial 和瑞士美学差别太大——一份是超大姓名配粗分隔线，一份是大红块配胶囊信息卡——各自写了独立的渲染函数，再回到同一个组件出口。

缩略图不画示意图：列表卡片、新建时的模板墙、首页 Hero 的叠纸，全部是拿同一个 `ResumeDocument` 缩小渲染出来的。好处是模板一改，缩略图不会「货不对板」；代价则是在 DOM 里同时存在好几份 `.rw-doc`，后面会专门讲这个坑。

## 四、A4 预览：先学会怎么「量纸张」

A4 在 96 DPI 下是 793.7 × 1122.5 px。预览缩放 40%–200%、10% 一档，用 `transform: scale()` 套在一张按比例算好尺寸的 sizer 上，否则缩小的纸仍占着原来那么大的布局空间；默认缩放按预览区宽度自动取整到 10%。

真正难的是三件事：知道内容有多高、分页线画在哪里、什么时候缩成一页。

**内容高度不能量容器。** `.rw-paper` 有 `min-height: 297mm`，一份只写了半页的简历，容器量出来也正好一页高——于是永远「刚好两页」，底部多出一根悬在空白里的分页线。改成量最后一个 `[data-resume-section-id]` 的底边，加上页边距。输入、拖拽重排、换模板、拖窗口宽度都会改变它，所以用 `MutationObserver` + `ResizeObserver` 合并触发，100ms 节流后再进一次 `requestAnimationFrame`，避免每敲一个字都重新排版。

**分页线要落在行与行之间。** `page-break.ts` 用 `Range.getClientRects()` 量出正文里所有 `p`、`li`、标题、`tr`、`blockquote` 的行盒底边。每一页的理想位置是「页边距 + n × 每页可用高」，然后从后往前找一个不超过它、且离上一刀至少有 66% 页高的断点：宁可提前一截，也不拦腰截断一行字。理想位置、吸附、最短页高全在 `service.ts` 里写成纯函数，预览画线和 PDF 切页共用同一套坐标。

**自动一页纸。** 能放下的比例是 `可用高 / 实际高`，大于等于 0.9 才缩；缩的同时把内容宽度放大 `100 / scale`%，让文字重新排版，而不是把整页压成一张图；小于 0.9 就停在 0.9，弹一个「已缩到最小仍无法放进一页」的提示。已经缩进一页时不再画分页线，角标显示当前百分比。

顺手的细节：点击预览里的任一章节块，会反向定位到左侧对应的编辑项——在内容节点上挂一个 `onClickCapture` 做事件委托，比对最近的 `[data-resume-section-id]`，不用给每个块单独绑监听。

## 五、导出：截图之前，先把克隆体修好

导出有六种：分页 PDF、长图 PDF、长图 PNG、浏览器打印、JSON、Markdown。`html2canvas-pro` 和 `jsPDF` 都不在首屏里，点了导出才 `import()`。

`#resume-preview` 这个节点身上挂着预览用的缩放 `transform`、自动一页时的宽度、分页线节点、站点字体——直接截图会把它们全带进去。所以导出走克隆：去掉 id、删掉分页线、清掉 `transform` / `width` / 各种 `min-height`、强制 210mm 宽、白底、写入用户选的字体，挂进一个 `position: fixed; left: -10000px` 的离屏容器，以 2× 采样（约 192 DPI）交给 html2canvas。

有两件 html2canvas 不替我们做的事，只能自己补：

- **`object-fit: cover` 不实现。** 头像会被拉扁。做法是按 cover 的几何把图画进一张 canvas，裁成可见框大小，再把 `img.src` 换成 dataURL、`object-fit` 改成 `fill`。
- **跨域图片读不到像素。** 能 `fetch` 的尽量内联成 dataURL；失败就跳过——屏幕上照常显示，导出里缺图。这也是工具里一直推荐「上传头像文件」而不是「填图片链接」的原因。

分页 PDF 的切法和预览同源：在克隆体上再量一遍行盒，用同一个 `snapBreakOffsets` 算出每页实际高度，把整张长 canvas 按页高切片，一页一块 JPEG（0.95）铺满 A4，切完把 slice 画布宽高置 0 及时释放内存。长图 PDF 则是整张图按 A4 宽等比拉高、单页输出；PNG 直接 `canvas.toBlob()`。

浏览器打印是另一条路：把节点和收集到的全部 CSS 塞进隐藏 iframe，`@page { size: A4; margin: 0 }`，去掉预览的 `transform` 让浏览器自己分页。文字可选中、也能直接另存为 PDF——和「导出 PDF」的位图结果互为补充，导出弹窗底部就用一句话把这点讲清。

最耗时间的一个细节是字体与图片的就绪：`waitForImages` 逐个等 `onload / onerror`。少了这一步，第一页偶尔会缺一张头像，而且只在慢网络下出现。

## 六、富文本与撤销栈的减法

编辑器是「顶栏 + 左栏 Rail（内容 / 样式 / 模板）+ 表单 + 预览」。窄于 1024px 时收成四个 tab（内容、样式、模板、预览），预览只在预览 tab 里显示——但 `#resume-preview` 始终留在 DOM 里，因为导出随时要从它克隆。

富文本没有引入 Tiptap。工具栏十六个格式按钮（粗体、斜体、下划线、删除线、有序/无序列表、四种对齐、文字颜色、高亮、链接、清除格式、撤销、重做）直接用 `contentEditable` + `execCommand` 实现，产出和原版 Tiptap 兼容的 HTML——`p / ul / ol / li / strong / mark / span[style] / a`——JSON 才谈得上互通。代价是每次输入都要过一遍 `normalizeRichTextContent`：

1. 纯文本先转义、换行转 `<br />`；
2. 清掉旧版遗留的类名，给链接补上统一样式；
3. 用 `DOMParser` 走白名单消毒：只留 25 个标签、6 个属性，`style` 只保留 `color / background-color / text-align / font-weight / font-style / text-decoration`，值里带 `url(`、`expression`、`javascript:` 的整条丢弃，`script / style / iframe / img / svg / form` 直接删节点。

`execCommand` 被标「废弃」已经十年，但所有浏览器都还认它。为了这十六个按钮去背一个 300KB 的编辑器，不划算。

撤销栈是自己写的：zustand 里按简历存 `history` 和 `future`，`structuredClone` 快照，上限 50 步。真正花心思的是合并：按「变动的字段组」分组，同一组 1 秒内连续输入只记一条；`updatedAt`、`activeSection`、拖拽中的 id 不入栈；`basic` 整个对象算一组，不然每敲一个字都会变成一步。撤销时还要校验快照里的模板 id 与当前章节 id 是否仍在，免得撤回到一个已经被删掉的章节。

## 七、数据放在哪里

没有账号，也没有后端。默认的保存就是 `localStorage`——所以「导出 JSON」才是真正的备份，清一次站点数据它就没了。

想看得到文件的话，可以绑定本地文件夹：File System Access API 选目录，句柄存在 IndexedDB 里（`localStorage` 存不下句柄），每份简历写一个 `<标题>.json`，改动 1.5 秒防抖后落盘。重新打开页面要重新申请一次权限；不支持的浏览器整条链路静默降级为只用 `localStorage`，不弹报错。文件与内存冲突时看修改时间决定是否回读，避免两个标签页互相覆盖。

## 八、可选 AI 润色：纯前端的 BYOK

AI 润色默认关闭，也没有「默认服务商」。用户自己在「AI 设置」里填 Base URL、Key、模型名，存在本机（键 `cosmoxing.resume-workshop.ai`）；点润色时由浏览器直连服务商的 `/chat/completions`，本站是静态站，既没有服务器中转，也存不到你的 Key。

提示词把边界钉死：保留事实、数字与专有名词，不编造未提供的经历，只输出纯文本、分条用 `- ` 开头。结果不进富文本，先回到纯文本再换行转 HTML；弹窗并排显示原文与结果，点「应用」才写回，写回走和手动输入同一条更新路径，所以撤销栈照常管用。请求带 `AbortController`，关弹窗即取消。

限制也得说清楚：服务商必须允许浏览器跨域（CORS），不允许的只能换一家；Key 在本机，公用电脑上记得清掉。

## 九、坑与测试

几个印象深的坑，几乎都不在「功能」里：

- **复制简历后被拽回编辑页。** 当时的判断是「`activeResumeId` 非空即编辑器」，但列表页复制一份后没有清掉当前打开项，用户还在列表里就被切进了编辑器。复制成功后补一句 `closeEditor()` 了事。
- **刷新和站内跳转是两种意愿。** 刷新希望留在编辑器（`activeResumeId` 本来就是持久化的），从导航栏离开再回来希望看到列表。在 `astro:before-swap` 时顺手 `closeEditor()` 并移除 `body.rw-editing`，两条都满足。
- **弹窗被裁。** 编辑器里有固定定位弹窗，祖先只要带 `transform`、`filter` 或 `backdrop-filter`，固定定位就会退化成相对该祖先。外壳只用普通布局，弹窗挂在 island 根部。
- **局部样式串门。** `.rw-hero h1 / p` 会漏进 Hero 里当装饰的缩略纸，把纸上的姓名也改成了大标题——改成 `.rw-hero-copy h1 / p` 收口。
- **多个 `.rw-doc`。** 预览、列表缩略、Hero 装饰各一份，所有测量和测试选择器都必须写死 `#resume-preview .rw-doc`。
- **空章节看不见。** 新加一个「自我评价」却没填内容时，预览里什么也没有，用户以为按钮坏了；后来改成空内容也渲染章节标题。

验证靠真实浏览器：61 项主流程（列表、新建、改名、富文本、撤销重做、加章节、显隐、头像、样式、九套模板、六种导出、刷新持久化、导入、复制删除、浅色主题、移动端）+ 9 项 AI 专项（对着本地 mock 服务核对路径、Bearer、模型名与结果应用/撤销）+ 几组零散脚本（分页线、自动一页纸、多页 PDF、浏览器打印、证书上传、站内导航、备份弹窗），控制台零报错；模块用 strict `tsc` 单独校验，0 错误。

## 最后：把「使用问答」删掉

上线前审阅时，列表页底下原本有一排「使用问答」和一行来源说明。看完之后决定整块删掉，出处只留在源文件开头的注释里——功能都摆在界面上，权限都写在按钮旁，再配一份折叠的说明书，只会让工具页看起来像一份产品文档。

工具页的完成度，最后大概就是这种减法：打开是简历，不是说明。
