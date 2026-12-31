import {
  DEFAULT_FONT_FAMILY,
  FONT_OPTIONS,
  FONT_SIZE_OPTIONS,
  LINE_HEIGHT_MAX,
  LINE_HEIGHT_MIN,
  LINE_HEIGHT_STEP,
  PAGE_PADDING_RANGE,
  PARAGRAPH_SPACING_RANGE,
  SECTION_SPACING_RANGE,
  THEME_COLORS
} from './constants'
import { Icon } from './icons'
import { useResumeStore } from './store'
import { NumberField, Slider, Switch } from './ui'

export const STYLE_GROUPS = [
  { key: 'theme', label: '主题色', icon: 'Palette' },
  { key: 'typography', label: '排版', icon: 'Bold' },
  { key: 'spacing', label: '间距', icon: 'Separator' },
  { key: 'mode', label: '显示模式', icon: 'Zap' }
] as const

export type StyleGroupKey = (typeof STYLE_GROUPS)[number]['key']

export function styleAnchorId(key: StyleGroupKey): string {
  return `rw-style-${key}`
}

function toColorInput(color: string | undefined): string {
  if (!color) return '#000000'
  const hex = color.trim()
  if (/^#[0-9a-fA-F]{6}$/.test(hex)) return hex
  if (/^#[0-9a-fA-F]{3}$/.test(hex)) {
    return `#${hex.slice(1).split('').map((c) => c + c).join('')}`
  }
  return '#000000'
}

function SizeSelect({
  label,
  value,
  onChange
}: {
  label: string
  value: number | undefined
  onChange: (value: number) => void
}) {
  const options: number[] = [...FONT_SIZE_OPTIONS]
  if (value && !options.includes(value)) options.push(value)
  options.sort((a, b) => a - b)
  return (
    <label className="rw-size-select">
      <span className="rw-field-name">{label}</span>
      <select className="rw-select" value={value ?? 14} onChange={(event) => onChange(Number(event.target.value))}>
        {options.map((size) => (
          <option key={size} value={size}>
            {size} px
          </option>
        ))}
      </select>
    </label>
  )
}

/** 样式面板：主题色 / 排版 / 间距 / 显示模式 一次铺开 */
export function StylePanel() {
  const resume = useResumeStore((state) => state.activeResume)
  const updateGlobalSettings = useResumeStore((state) => state.updateGlobalSettings)
  const setThemeColor = useResumeStore((state) => state.setThemeColor)

  if (!resume) return null
  const settings = resume.globalSettings ?? {}
  const themeColor = settings.themeColor ?? THEME_COLORS[0]
  const fontFamily = settings.fontFamily ?? DEFAULT_FONT_FAMILY
  const fontKnown = FONT_OPTIONS.some((option) => option.family === fontFamily)

  return (
    <div className="rw-style-grid">
      <section className="rw-style-card" id={styleAnchorId('theme')}>
        <h3 className="rw-style-title">
          <Icon name="Palette" size={14} />
          主题色
        </h3>
        <div className="rw-swatches">
          {THEME_COLORS.map((preset) => (
            <button
              key={preset}
              type="button"
              className={`rw-swatch${themeColor.toLowerCase() === preset.toLowerCase() ? ' is-active' : ''}`}
              style={{ backgroundColor: preset }}
              title={preset}
              aria-label={preset}
              onClick={() => setThemeColor(preset)}
            >
              {themeColor.toLowerCase() === preset.toLowerCase() && <Icon name="Check" size={12} />}
            </button>
          ))}
        </div>
        <label className="rw-color-custom">
          <span className="rw-field-name">自定义颜色</span>
          <span className="rw-color-custom-control">
            <input
              type="color"
              value={toColorInput(themeColor)}
              aria-label="自定义主题色"
              onChange={(event) => setThemeColor(event.target.value)}
            />
            <code>{themeColor}</code>
          </span>
        </label>
      </section>

      <section className="rw-style-card" id={styleAnchorId('typography')}>
        <h3 className="rw-style-title">
          <Icon name="Bold" size={14} />
          排版
        </h3>
        <label className="rw-form-row">
          <span className="rw-field-name">字体</span>
          <select
            className="rw-select"
            value={fontFamily}
            onChange={(event) => updateGlobalSettings({ fontFamily: event.target.value })}
          >
            {!fontKnown && <option value={fontFamily}>当前字体</option>}
            {FONT_OPTIONS.map((option) => (
              <option key={option.id} value={option.family}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <p className="rw-style-note">字体优先使用本机已安装的对应字体，未安装时自动回退到中文系统字体。</p>
        <div className="rw-style-row">
          <span className="rw-field-name">行高</span>
          <Slider
            value={settings.lineHeight ?? 1.6}
            min={LINE_HEIGHT_MIN}
            max={LINE_HEIGHT_MAX}
            step={LINE_HEIGHT_STEP}
            ariaLabel="行高"
            onChange={(lineHeight) => updateGlobalSettings({ lineHeight })}
          />
          <span className="rw-control-val">{(settings.lineHeight ?? 1.6).toFixed(2)}</span>
        </div>
        <div className="rw-size-grid">
          <SizeSelect
            label="正文字号"
            value={settings.baseFontSize}
            onChange={(baseFontSize) => updateGlobalSettings({ baseFontSize })}
          />
          <SizeSelect
            label="章节标题字号"
            value={settings.headerSize}
            onChange={(headerSize) => updateGlobalSettings({ headerSize })}
          />
          <SizeSelect
            label="小标题字号"
            value={settings.subheaderSize}
            onChange={(subheaderSize) => updateGlobalSettings({ subheaderSize })}
          />
        </div>
      </section>

      <section className="rw-style-card" id={styleAnchorId('spacing')}>
        <h3 className="rw-style-title">
          <Icon name="Separator" size={14} />
          间距
        </h3>
        <div className="rw-spacing-list">
          <div className="rw-spacing-item">
            <div className="rw-style-row">
              <span className="rw-field-name">页边距</span>
              <Slider
                value={settings.pagePadding ?? 32}
                min={PAGE_PADDING_RANGE.min}
                max={PAGE_PADDING_RANGE.max}
                step={PAGE_PADDING_RANGE.step}
                ariaLabel="页边距"
                onChange={(pagePadding) => updateGlobalSettings({ pagePadding })}
              />
              <span className="rw-control-val">{settings.pagePadding ?? 32}px</span>
            </div>
          </div>
          <div className="rw-spacing-item">
            <div className="rw-style-row">
              <span className="rw-field-name">章节间距</span>
              <Slider
                value={settings.sectionSpacing ?? 16}
                min={SECTION_SPACING_RANGE.min}
                max={SECTION_SPACING_RANGE.max}
                step={SECTION_SPACING_RANGE.step}
                ariaLabel="章节间距"
                onChange={(sectionSpacing) => updateGlobalSettings({ sectionSpacing })}
              />
              <span className="rw-control-val">{settings.sectionSpacing ?? 16}px</span>
            </div>
          </div>
          <div className="rw-spacing-item">
            <div className="rw-style-row">
              <span className="rw-field-name">段间距</span>
              <Slider
                value={settings.paragraphSpacing ?? 12}
                min={PARAGRAPH_SPACING_RANGE.min}
                max={PARAGRAPH_SPACING_RANGE.max}
                step={PARAGRAPH_SPACING_RANGE.step}
                ariaLabel="段间距"
                onChange={(paragraphSpacing) => updateGlobalSettings({ paragraphSpacing })}
              />
              <span className="rw-control-val">{settings.paragraphSpacing ?? 12}px</span>
            </div>
          </div>
        </div>
        <div className="rw-spacing-fine">
          <NumberField
            label="页边距"
            value={settings.pagePadding ?? 32}
            min={PAGE_PADDING_RANGE.min}
            max={PAGE_PADDING_RANGE.max}
            onChange={(pagePadding) => updateGlobalSettings({ pagePadding })}
          />
          <NumberField
            label="章节间距"
            value={settings.sectionSpacing ?? 16}
            min={SECTION_SPACING_RANGE.min}
            max={SECTION_SPACING_RANGE.max}
            onChange={(sectionSpacing) => updateGlobalSettings({ sectionSpacing })}
          />
          <NumberField
            label="段间距"
            value={settings.paragraphSpacing ?? 12}
            min={PARAGRAPH_SPACING_RANGE.min}
            max={PARAGRAPH_SPACING_RANGE.max}
            onChange={(paragraphSpacing) => updateGlobalSettings({ paragraphSpacing })}
          />
        </div>
      </section>

      <section className="rw-style-card" id={styleAnchorId('mode')}>
        <h3 className="rw-style-title">
          <Icon name="Zap" size={14} />
          显示模式与辅助
        </h3>
        <div className="rw-switch-list">
          {(
            [
              ['useIconMode', '联系方式用图标', '关闭后改为显示文字标签'],
              ['centerSubtitle', '副标题居中', '职位与联系方式跟随标题居中排布'],
              ['flexibleHeaderLayout', '弹性表头', '小标题紧随主标题，不换行占位']
            ] as const
          ).map(([key, title, hint]) => (
            <div className="rw-switch-row" key={key}>
              <div className="rw-switch-text">
                <span>{title}</span>
                <small>{hint}</small>
              </div>
              <Switch
                checked={Boolean(settings[key])}
                onChange={(checked) => updateGlobalSettings({ [key]: checked })}
              />
            </div>
          ))}
          <div className="rw-switch-sep" />
          {(
            [
              ['autoOnePage', '自动一页纸', '内容超出时整体轻微缩放，最多缩到 90%'],
              ['pageBreakLinesVisible', '分页参考线', '在预览中显示 A4 分页位置']
            ] as const
          ).map(([key, title, hint]) => (
            <div className="rw-switch-row" key={key}>
              <div className="rw-switch-text">
                <span>{title}</span>
                <small>{hint}</small>
              </div>
              <Switch
                checked={Boolean(settings[key])}
                onChange={(checked) => updateGlobalSettings({ [key]: checked })}
              />
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
