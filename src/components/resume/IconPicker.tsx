import { useState } from 'react'

import { ICON_GROUPS, ICON_PRESETS } from './constants'
import { Icon } from './icons'
import { Modal } from './ui'

export function IconPickerButton({
  value,
  onChange,
  label = '选择图标'
}: {
  value?: string
  onChange: (name: string) => void
  label?: string
}) {
  const [open, setOpen] = useState(false)
  const [keyword, setKeyword] = useState('')
  const [group, setGroup] = useState('全部')

  const trimmed = keyword.trim().toLowerCase()
  const list = ICON_PRESETS.filter((item) => {
    const inGroup = group === '全部' || item.group === group
    const inKeyword = !trimmed || item.label.toLowerCase().includes(trimmed) || item.name.toLowerCase().includes(trimmed)
    return inGroup && inKeyword
  })

  return (
    <>
      <button
        type="button"
        className="rw-icon-pick-btn"
        title={label}
        aria-label={label}
        onClick={() => {
          setKeyword('')
          setGroup('全部')
          setOpen(true)
        }}
      >
        <Icon name={value || 'User'} size={15} />
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={label}
        description="图标会显示在简历中对应字段或章节旁"
        width={560}
      >
        <div className="rw-icon-picker">
          <input
            className="rw-input"
            placeholder="搜索图标，例如 邮箱 / mail"
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            autoFocus
          />
          <div className="rw-icon-groups">
            {['全部', ...ICON_GROUPS].map((name) => (
              <button
                key={name}
                type="button"
                className={`rw-chip${group === name ? ' is-active' : ''}`}
                onClick={() => setGroup(name)}
              >
                {name}
              </button>
            ))}
          </div>
          {list.length > 0 ? (
            <div className="rw-icon-grid">
              {list.map((item) => (
                <button
                  key={item.name}
                  type="button"
                  className={`rw-icon-opt${item.name === value ? ' is-active' : ''}`}
                  title={item.label}
                  onClick={() => {
                    onChange(item.name)
                    setOpen(false)
                  }}
                >
                  <Icon name={item.name} size={17} />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="rw-empty-hint">没有匹配的图标</p>
          )}
        </div>
      </Modal>
    </>
  )
}
