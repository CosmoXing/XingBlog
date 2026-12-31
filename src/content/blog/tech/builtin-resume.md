---
title: 给简历工坊加一份「我的简历」：只读内置条目的取舍与实现
description: 把简历工坊 Hero 的演示纸换成作者本人的只读简历：一个 JSON 数据源、点击查看、打印、复制为副本，以及交互和测试里的几个小决定。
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

简历工坊上线时，列表页 Hero 上叠着两张纸：`classic` 和 `editorial` 各一张，内容来自 `sampleResume` 演示数据，外面挂着 `aria-hidden="true"`，纯装饰，点不动。

审阅时冒出一个念头：这两张纸的位置，本来就该放我自己的简历。访客点一下就能看，作者不用另外维护一份 PDF。于是有了这一轮：内置一份只读的「我的简历」，点击 Hero 叠纸或列表里的常驻卡片打开 A4 预览，想改就复制一份副本进编辑器。

功能不大，但几个决定挺典型，记下来。

## 一、只读，还是可编辑

内置数据有两种接法：

- **首次访问 seed 进 localStorage**：它变成一份普通简历，访客随便改、随便导出。代价是作者以后更新代码里的内容时，老访客浏览器里的旧版本不会动——得再加一个版本号，检测到新版就提示覆盖或另存。
- **只读常驻**：内容永远从打包进站点的数据读，不写入 localStorage；访客想改，点「复制为副本」，拿到一份新的可编辑简历。

选了后者。理由很直接：内置简历是「作者对外展示的那一份」，就该只有作者能改；访客的修改需求用副本满足，两边互不干扰，也没有版本迁移和冲突提示的麻烦。

副本的命名沿用已有习惯：`我的简历（副本）`、`我的简历（副本 2）`……先查出当前所有简历标题，找第一个没被占用的。复制走 `reissueResume()`——新 id、新时间戳、`structuredClone` 一份数据，然后 `addResume(copy)`。这个 store 方法顺手把 `activeResumeId` 设成新简历，根组件立刻从列表切到编辑器，所以「复制为副本并编辑」一步到位，不需要额外的跳转代码。

## 二、数据只认一个文件

内置简历放在 `src/data/my-resume.json`，标准 `ResumeData`，和工坊导出的「简历数据」同一套结构。加载时过一遍 `normalizeResume()`，把 id 强制写成 `builtin-my-resume`，缺字段补默认值；万一以后手滑改坏了 JSON，退回一份 `blankResume` 兜底，页面不至于白屏。

好处是**作者更新简历不需要碰组件代码**：

1. 在工坊里调一份满意的简历；
2. 导出弹窗 →「简历数据」，拿到 JSON；
3. 覆盖 `src/data/my-resume.json`，提交。

头像用站内路径 `/avatar.jpg`，同源，导出和打印都能正常抓到像素，JSON 也只有几 KB。这个数据源不进入 zustand 的 `persist`，`resumes` 里查不到它——列表页「共 N 份」数的始终是用户自己的简历。

## 三、点击叠纸：一层透明热区

Hero 那两张纸本来就渲染了完整模板（`PaperThumb` 拿真实的 `ResumeDocument` 缩小显示），所以点击交互听上去只需包一层。第一版很自然地把整张纸写成 `<button>`：

```tsx
<button className="rw-hero-paper rw-hero-paper--b" onClick={open}>
  <PaperThumb resume={artB} />
</button>
```

能跑，但不干净：`<button>` 的内容模型只允许短语内容，里面塞着 `div`、段落和 `h3` 的整份文档，结构不合法；自动化的点击测试一直在纸内部的标题和列表项上打转，报「被内部元素拦截」。更别说里面都是不可交互的排版内容，真正的点击热区只需要一张盖满纸面的透明按钮。

改成和列表卡片 `.rw-rcard-hit` 同一套写法：

```tsx
<div className="rw-hero-paper rw-hero-paper--b">
  <PaperThumb resume={artB} />
  <button className="rw-hero-hit" aria-label="查看我的简历" onClick={open} />
</div>
```

`.rw-hero-hit { position: absolute; inset: 0; z-index: 3; background: transparent }`。悬停上浮用父级 `.rw-hero-paper:hover`，键盘焦点用 `:focus-within` 同步上浮、`:focus-visible` 给热区描边。按钮本身没有内容，读屏和键盘都只看到「查看我的简历」这一个动作。

## 四、移动端的入口不能只靠叠纸

在 900px 以下，`.rw-hero-art` 本来就 `display: none`（原来只是装饰，藏了无所谓），现在它成了入口，就得补一个替代路径。Hero 徽章下面加了一个「查看我的简历」圆角按钮，任何宽度都显示；窄屏时它就是唯一入口。

列表里再钉一张常驻卡片，放在「新建简历」后面：复用现有 `.rw-rcard` 样式，加一个 `rw-rcard--mine` 修饰符——主题色描边、底部操作只留「查看」「复制为副本」两列、没有删除和重命名。卡片存在与否和用户简历数量无关，空列表时也一直站在那儿。

徽标「内置 · 只读」的位置改过一次：最初贴在缩略图左上角，截图一看压在简历的姓名和头像上，把真内容挡掉一半；后来挪进卡片底部的标题行，跟「我的简历」并排，纸面保持干净。

## 五、只读预览：自适应缩放的 A4

弹窗里放一张 A4 纸，宽度 793.7px（210mm @ 96dpi），可能比手机弹窗宽得多，所以要按容器等比缩放：

- `ResizeObserver` 同时观察滚动容器和纸张：容器宽度决定 `scale = min(1, 可用宽度 / A4 宽)`，纸张 `offsetHeight` 决定容纳框的高度（内容超过一页时纸会变长，不能写死 297mm）；
- 外面套一层 sizer，宽高是「纸尺寸 × scale」——`transform: scale()` 不改变布局占位，不套这层滚动条会按未缩放尺寸算；
- 弹窗打开时把滚动位置归零。

纸上不画分页线、也不做「自动一页纸」——只读预览的职责是如实展示这份简历，分页和缩放留给编辑器里的预览和导出。

底部操作是「打印 / 存 PDF」和「复制为副本并编辑」，加一句说明「内置只读版本，不会占用你的简历列表」。窄屏下 `.rw-modal-foot` 允许换行，说明文字独占一行，两个按钮并排。

## 六、打印：给 `printPaper` 加一个参数

上一轮写浏览器打印时，`printPaper` 写死了抓 `#resume-preview`——编辑器预览的固定 id。只读弹窗不在编辑器里，那个节点根本不存在。

改动很小：`printPaper(title, fontFamily, paperId = 'resume-preview')`，把第三个参数默认值保持原样；只读弹窗的纸张给 id `my-resume-paper`，打印时传它。其余逻辑原样复用：克隆节点、去掉 `transform` / `width` / `min-height`、把收集到的 CSS 连同纸张塞进隐藏 iframe、`@page { size: A4; margin: 0 }`、等图片和字体就绪再 `print()`。纸张的 padding 直接写在元素内联样式上，克隆时 `getComputedStyle(paper).padding` 一并带过去，和预览里的打印看起来一致。

## 七、测试与两个小插曲

新功能写了一组 29 项的浏览器测试：Hero 热区与按钮、常驻卡片的标题和只读徽标、内置数据不写入 localStorage、点击叠纸与卡片弹窗、预览纸渲染出真实内容并落在弹窗内、复制进编辑器且标题递增到「副本 2」、打印按钮可点、Esc 关闭、浅色主题，以及移动端（叠纸隐藏、按钮可见、弹窗无横向溢出、纸张缩放适配）。原有两套回归里的卡片计数与选择器顺手改成 `:not(.rw-rcard--mine)`，主流程 61/61、附加项 21/21 继续全绿。

两个与代码无关但挺费时间的小插曲：

- 加完新模块后，开发服务器的 PNG 导出突然报 `504 Outdated Optimize Dep`，动态 import 的 `html2canvas-pro` 加载失败；重启 dev server 重新优化依赖即恢复，生产构建一切正常。构建产物从 169.41 kB / gzip 52.10 kB 涨到 177.70 kB / gzip 55.13 kB——多了弹窗、数据和样式，约 3 KB gzip。
- Git 推送被拒了一次，远程有 Keystatic 后台写进来的三条 `compass` 内容提交；`git pull --rebase` 无冲突，再推成功。

## 最后

这一轮没加任何新能力：模板、预览、导出、打印全是现成的。做的只是把一份只读简历放到门口，让它被看见、被点开、被复制，并且只认一个 JSON 文件。

有时候「完成度」就是这种位置感的调整——把演示用的那张纸，换成真的。
