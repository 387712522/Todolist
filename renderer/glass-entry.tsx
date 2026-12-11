import type { CSSProperties, ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { GLASS_CSS, GlassButton, GlassLayer, GlassLens } from '@/components/liquid-glass'
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import { GlassMenu, GlassMenuCheckboxItem, GlassMenuContent, GlassMenuTrigger } from '@/components/liquid-glass/glass-menu'

/* Kit 自带的玻璃层样式，原样注入（不改写引擎/组件） */
const style = document.createElement('style')
style.id = 'liquid-glass-kit-css'
style.textContent = GLASS_CSS
document.head.appendChild(style)

/* 与侧栏四枚图标按钮相同的磨砂参数 */
const FROST = { material: 'clear' as const, blur: 6, optics: { frostMix: 0.85 } }

const NAV = [
  {
    view: 'list', label: '列表',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <line x1="9" y1="6" x2="21" y2="6" /><line x1="9" y1="12" x2="21" y2="12" /><line x1="9" y1="18" x2="21" y2="18" />
        <circle cx="4.5" cy="6" r="1.4" fill="currentColor" stroke="none" />
        <circle cx="4.5" cy="12" r="1.4" fill="currentColor" stroke="none" />
        <circle cx="4.5" cy="18" r="1.4" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    view: 'quad', label: '四象限',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="3" width="8" height="8" rx="1.8" /><rect x="13" y="3" width="8" height="8" rx="1.8" />
        <rect x="3" y="13" width="8" height="8" rx="1.8" /><rect x="13" y="13" width="8" height="8" rx="1.8" />
      </svg>
    ),
  },
  {
    view: 'cal', label: '日历',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <rect x="3" y="4.5" width="18" height="17" rx="2.5" /><line x1="3" y1="10" x2="21" y2="10" />
        <line x1="8" y1="2.5" x2="8" y2="6.5" /><line x1="16" y1="2.5" x2="16" y2="6.5" />
      </svg>
    ),
  },
  {
    view: 'stats', label: '统计',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" stroke="none">
        <rect x="3.5" y="12" width="4.5" height="8.5" rx="1.2" />
        <rect x="9.75" y="5" width="4.5" height="15.5" rx="1.2" />
        <rect x="16" y="15" width="4.5" height="5.5" rx="1.2" />
      </svg>
    ),
  },
]

/* 侧栏四枚：Kit 的 GlassLayer 磨砂图标按钮 */
function GlassNav() {
  return (
    <>
      {NAV.map(({ view, label, icon }) => (
        <button
          key={view} type="button" data-glass-host="" data-view={view} data-tip={label} aria-label={label}
          className={`glass-nav ${view === 'list' ? 'active' : ''}`}
        >
          <GlassLayer {...FROST} />
          {icon}
        </button>
      ))}
    </>
  )
}

/* 通用磨砂图标按钮：与侧栏完全同一套材质与悬停提示 */
function GlassIconBtn({ id, label, icon, onClick, className = '', children }: {
  id?: string; label: string; icon?: ReactNode; onClick?: () => void; className?: string; children?: ReactNode
}) {
  return (
    <button
      id={id} type="button" data-glass-host="" data-tip={label} aria-label={label}
      className={`glass-ctl ${className}`} onClick={onClick}
    >
      <GlassLayer {...FROST} />
      {icon ?? children}
    </button>
  )
}

/* 通用磨砂文字按钮：保存 / 取消 / 数据菜单 / 日历翻页等 */
function GlassTextBtn({ id, label, onClick, className = '', style }: {
  id?: string; label: string; onClick?: () => void; className?: string; style?: CSSProperties
}) {
  return (
    <button id={id} type="button" data-glass-host="" className={`glass-ctl glass-text ${className}`} style={style} onClick={onClick}>
      <GlassLayer {...FROST} />
      {label}
    </button>
  )
}

const call = (name: string) => () => {
  const fn = (window as unknown as Record<string, () => void>)[name]
  if (typeof fn === 'function') fn()
}
const call1 = (name: string, arg: unknown) => () => {
  const fn = (window as unknown as Record<string, (a: unknown) => void>)[name]
  if (typeof fn === 'function') fn(arg)
}
const win = (action: string) => () => {
  const api = (window as unknown as { todoAPI?: { window?: Record<string, () => void> } }).todoAPI?.window
  if (typeof api?.[action] === 'function') api[action]()
}

/* 标题栏：主题 / 最小化 / 最大化 / 关闭 */
mount('glass-tb-theme', (
  <GlassIconBtn id="btnTheme" label="切换主题" onClick={call('toggleTheme')} className="tb-glass tb-theme">
    <svg className="ico-moon" viewBox="0 0 12 12" aria-hidden="true"><path d="M10.2 7.3A4.6 4.6 0 0 1 4.7 1.8a4.6 4.6 0 1 0 5.5 5.5z" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" /></svg>
    <svg className="ico-sun" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.2" /><g stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"><line x1="6" y1="0.8" x2="6" y2="2" /><line x1="6" y1="10" x2="6" y2="11.2" /><line x1="0.8" y1="6" x2="2" y2="6" /><line x1="10" y1="6" x2="11.2" y2="6" /><line x1="2.3" y1="2.3" x2="3.2" y2="3.2" /><line x1="8.8" y1="8.8" x2="9.7" y2="9.7" /><line x1="2.3" y1="9.7" x2="3.2" y2="8.8" /><line x1="8.8" y1="3.2" x2="9.7" y2="2.3" /></g></svg>
  </GlassIconBtn>
))
mount('glass-tb-min', <GlassIconBtn label="最小化" onClick={win('minimize')} className="tb-glass tb-min"><svg viewBox="0 0 12 12"><line x1="1.5" y1="6" x2="10.5" y2="6" stroke="currentColor" strokeWidth="1.3" /></svg></GlassIconBtn>)
mount('glass-tb-max', <GlassIconBtn label="最大化/还原" onClick={win('maximize')} className="tb-glass tb-max"><svg viewBox="0 0 12 12"><rect x="2" y="2" width="8" height="8" fill="none" stroke="currentColor" strokeWidth="1.3" /></svg></GlassIconBtn>)
mount('glass-tb-close', <GlassIconBtn label="关闭" onClick={win('close')} className="tb-glass tb-close"><svg viewBox="0 0 12 12"><line x1="2" y1="2" x2="10" y2="10" stroke="currentColor" strokeWidth="1.3" /><line x1="10" y1="2" x2="2" y2="10" stroke="currentColor" strokeWidth="1.3" /></svg></GlassIconBtn>)

/* 工具栏数据菜单：已改为 LiquidGlass GlassSelect，挂载点 #glass-data-menu */

/* 主按钮（保持 Kit 的 GlassButton，亮蓝实色玻璃） */
mount('glass-primary', (
  <GlassButton
    size="sm" material="clear" tint={0.85}
    className="bg-[#1DAADD] text-[#05303C]"
    style={{ '--glass-tint': '#1DAADD' } as CSSProperties}
    onClick={call('openModal')}
  >
    ＋ 新增任务
  </GlassButton>
))

/* 重要程度筛选：与侧栏导航同一套 Kit GlassLayer 磨砂按钮，选中带语义染色 */
const PRI = [
  { v: 'all', label: '全部' },
  { v: '急', label: '急' },
  { v: '高', label: '高' },
  { v: '中', label: '中' },
  { v: '低', label: '低' },
]
function PriChips() {
  const [active, setActive] = useState('')
  return (
    <>
      {PRI.map(({ v, label }) => (
        <button
          key={v} type="button" data-glass-host="" data-pri={v}
          className={`glass-chip ${(v === 'all' && active === '') || active === v ? 'active' : ''}`}
          onClick={() => {
            const set = (window as unknown as Record<string, (p: string) => string>).setPriFilter
            if (typeof set === 'function') setActive(set(v) ?? '')
          }}
        >
          <GlassLayer {...FROST} />
          {label}
        </button>
      ))}
    </>
  )
}
mount('glass-pri-chips', <PriChips />)

/* 日历翻页 */
mount('glass-cal-prev', <GlassTextBtn label="‹" onClick={call1('calNav', -1)} className="cal-glass" />)
mount('glass-cal-next', <GlassTextBtn label="›" onClick={call1('calNav', 1)} className="cal-glass" />)
mount('glass-cal-today', <GlassTextBtn label="今天" onClick={call('calToday')} className="cal-glass" />)

/* 任务弹窗 */
mount('glass-modal-close', <GlassIconBtn label="关闭" onClick={call('closeModal')} className="close-glass"><svg viewBox="0 0 24 24"><line x1="5" y1="5" x2="19" y2="19" stroke="currentColor" strokeWidth="2" /><line x1="19" y1="5" x2="5" y2="19" stroke="currentColor" strokeWidth="2" /></svg></GlassIconBtn>)
mount('glass-subtask-add', <GlassIconBtn label="添加子任务" onClick={call('modalAddSubtask')} className="close-glass"><svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19" stroke="currentColor" strokeWidth="2" /><line x1="5" y1="12" x2="19" y2="12" stroke="currentColor" strokeWidth="2" /></svg></GlassIconBtn>)
mount('glass-modal-delete', <GlassTextBtn id="btnDelete" label="删除" onClick={call('deleteTask')} className="danger-glass" style={{ display: 'none' }} />)
mount('glass-modal-cancel', <GlassTextBtn label="取消" onClick={call('closeModal')} />)
mount('glass-modal-save', <GlassTextBtn label="保存" onClick={call('saveTask')} className="primary-glass" />)

/* 任务详情抽屉 */
mount('glass-drawer-close', <GlassIconBtn label="关闭" onClick={call('closeDrawer')} className="close-glass"><svg viewBox="0 0 24 24"><line x1="5" y1="5" x2="19" y2="19" stroke="currentColor" strokeWidth="2" /><line x1="19" y1="5" x2="5" y2="19" stroke="currentColor" strokeWidth="2" /></svg></GlassIconBtn>)
mount('glass-drawer-cancel', <GlassTextBtn label="取消" onClick={call('closeDrawer')} />)
/* 编辑/保存按钮：与取消按钮同一套 Kit GlassTextBtn，文本由 JS 通过 setDrawerActionLabel 切换 */
function DrawerActionBtn() {
  const [label, setLabel] = useState('编辑')
  useEffect(() => {
    (window as unknown as Record<string, (label: string) => void>).setDrawerActionLabel = setLabel
    return () => { delete (window as unknown as Record<string, unknown>).setDrawerActionLabel }
  }, [])
  return <GlassTextBtn id="d-action" label={label} onClick={call('drawerAction')} className="primary-glass" />
}
mount('glass-drawer-action', <DrawerActionBtn />)

/* 版本记录弹窗 */
mount('glass-version-close', <GlassIconBtn label="关闭" onClick={call('closeVersionInfo')} className="close-glass"><svg viewBox="0 0 24 24"><line x1="5" y1="5" x2="19" y2="19" stroke="currentColor" strokeWidth="2" /><line x1="19" y1="5" x2="5" y2="19" stroke="currentColor" strokeWidth="2" /></svg></GlassIconBtn>)

/* 侧栏菜单：LiquidGlass Tabs 滑动玻璃镜头（GlassLens），覆盖 待完成/进行中/挂起/已完成/全部/标签/分类/回收站 */
const chevron = (open: boolean) => (
  <svg viewBox="0 0 12 12" className={`chev${open ? ' rot' : ''}`}>
    <polyline points="4.5 2.5 8 6 4.5 9.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
type MenuData = {
  currentStatus: string
  menuOpen: { tags: boolean; cats: boolean }
  status: { v: string; label: string; n: number }[]
  tags: { id: number; name: string; n: number }[]
  categories: { id: number; name: string; n: number }[]
  trash: number
}
type SideMenuAPI = {
  data: () => MenuData
  select: (v: string) => void
  toggle: (key: 'tags' | 'cats') => void
  createTag: () => void
  createCategory: () => void
  deleteTag: (id: number) => void
  deleteCategory: (id: number) => void
}
function GlassMenuOption({ value, label, count, selected, onClick, del }: {
  value: string; label: string; count: number; selected: boolean; onClick: () => void; del?: () => void
}) {
  return (
    <div className="menu-row">
      <button type="button" role="radio" aria-checked={selected} data-st={value}
        className={`glass-menu-item ${selected ? 'active' : ''}`} onClick={onClick}>
        {selected && <span aria-hidden data-glass-highlight className="glass-menu-highlight" />}
        <span className="glass-menu-label">{label}</span>
        <span className="cnt">{count}</span>
      </button>
      {del && <button type="button" className="del-sub" title="删除" onClick={(e) => { e.stopPropagation(); del() }}>×</button>}
    </div>
  )
}
function SideMenu() {
  const [, setTick] = useState(0)
  useEffect(() => {
    (window as unknown as Record<string, () => void>).refreshSideMenu = () => setTick(t => t + 1)
    return () => { delete (window as unknown as Record<string, unknown>).refreshSideMenu }
  }, [])
  const api = (window as unknown as { sideMenuAPI?: SideMenuAPI }).sideMenuAPI
  const d = api?.data?.() ?? { currentStatus: '未开始', menuOpen: { tags: false, cats: false }, status: [], tags: [], categories: [], trash: 0 }
  const sel = d.currentStatus
  return (
    <div role="radiogroup" data-glass-host="" aria-label="任务导航" className="glass-menu">
      <GlassLens value={sel} />
      <div className="menu-title">任务状态</div>
      {d.status.map(s => (
        <GlassMenuOption key={s.v} value={s.v} label={s.label} count={s.n} selected={sel === s.v} onClick={() => api?.select(s.v)} />
      ))}
      <div className="menu-title toggle" style={{ marginTop: '10px' }} onClick={() => api?.toggle('tags')}>
        <span className="arrow">{chevron(d.menuOpen.tags)}</span><span>标签</span>
        <button type="button" className="add-btn" title="新建标签" onClick={(e) => { e.stopPropagation(); api?.createTag() }}>＋</button>
      </div>
      {d.menuOpen.tags && d.tags.map(t => (
        <GlassMenuOption key={'tag:' + t.name} value={'tag:' + t.name} label={t.name} count={t.n} selected={sel === 'tag:' + t.name} onClick={() => api?.select('tag:' + t.name)} del={() => api?.deleteTag(t.id)} />
      ))}
      <div className="menu-title toggle" style={{ marginTop: '10px' }} onClick={() => api?.toggle('cats')}>
        <span className="arrow">{chevron(d.menuOpen.cats)}</span><span>分类</span>
        <button type="button" className="add-btn" title="新建分类" onClick={(e) => { e.stopPropagation(); api?.createCategory() }}>＋</button>
      </div>
      {d.menuOpen.cats && d.categories.map(c => (
        <GlassMenuOption key={'cat:' + c.name} value={'cat:' + c.name} label={c.name} count={c.n} selected={sel === 'cat:' + c.name} onClick={() => api?.select('cat:' + c.name)} del={() => api?.deleteCategory(c.id)} />
      ))}
      <div className="menu-title" style={{ marginTop: '10px', borderTop: '1px solid var(--border)', paddingTop: '10px' }}>回收站</div>
      <GlassMenuOption value="回收站" label="回收站" count={d.trash} selected={sel === '回收站'} onClick={() => api?.select('回收站')} />
    </div>
  )
}
mount('sideMenu', <SideMenu />)

/* 下拉框：替换为 Kit 的 LiquidGlass GlassSelect，由挂载点 data-glass-select 装配 */
type GlassOpt = { value: string; label: string }
type GlassSelectCfg = {
  label: string; placeholder?: string; options: GlassOpt[]; value: string | null
  setOptions?: (o: GlassOpt[], v?: string | null) => void
  setValue?: (v: string | null) => void
}
const selectFields: Record<string, GlassSelectCfg> = {}
function GlassSelectField({ id }: { id: string }) {
  const cfg = selectFields[id] ??= { label: '', options: [], value: null }
  const [options, setOptionsState] = useState<GlassOpt[]>(cfg.options)
  const [value, setValueState] = useState<string | null>(cfg.value)
  cfg.options = options
  cfg.value = value
  cfg.setOptions = (o, v) => { setOptionsState(o); if (v !== undefined) setValueState(v) }
  cfg.setValue = (v) => setValueState(v)
  useEffect(() => {
    const w = window as unknown as Record<string, Record<string, string | null>>
    w.glassSelectValues ??= {}
    w.glassSelectValues[id] = value
  }, [id, value])
  return (
    <GlassSelect
      label={cfg.label}
      placeholder={cfg.placeholder}
      options={options}
      value={value}
      onValueChange={(next) => {
        const w = window as unknown as Record<string, unknown>
        w.glassSelectValues ??= {}
        ;(w.glassSelectValues as Record<string, string | null>)[id] = next
        ;(w.glassSelectChange as Record<string, (v: string | null) => void> | undefined)?.[id]?.(next)
        if (id === 'data-menu') {
          const s = (w as { settings?: Record<string, () => void> }).settings
          if (next === 'export-xlsx') s?.exportExcel?.()
          else if (next === 'import-xlsx') s?.importExcel?.()
          else if (next === 'export-json') s?.exportJSON?.()
          else if (next === 'import-json') s?.importJSON?.()
          setValueState(null)
          ;(w.glassSelectValues as Record<string, string | null>)[id] = null
          return
        }
        setValueState(next)
      }}
      className="w-full"
    />
  )
}
(window as unknown as Record<string, unknown>).mountGlassSelects = (root: Document | HTMLElement = document) => {
  root.querySelectorAll('[data-glass-select]:not([data-glass-mounted])').forEach((el) => {
    const slot = el as HTMLElement
    slot.dataset.glassMounted = '1'
    const id = slot.dataset.id || slot.id
    const label = slot.dataset.label || ''
    const placeholder = slot.dataset.placeholder || undefined
    let options: GlassOpt[] = []
    try { options = slot.dataset.options ? JSON.parse(slot.dataset.options) : [] } catch (_) { options = [] }
    const value = slot.dataset.value ?? null
    const prev = selectFields[id]
    selectFields[id] = { label, placeholder, options, value, setOptions: prev?.setOptions, setValue: prev?.setValue }
    createRoot(slot).render(<GlassSelectField id={id} />)
  })
}
(window as unknown as Record<string, unknown>).glassSelectAPI = {
  setOptions: (id: string, options: GlassOpt[], value?: string | null) => {
    const cfg = selectFields[id] ??= { label: '', options, value: value ?? null }
    cfg.options = options
    if (value !== undefined) cfg.value = value
    cfg.setOptions?.(options, value)
  },
  setValue: (id: string, value: string | null) => {
    const cfg = selectFields[id] ??= { label: '', options: [], value }
    cfg.value = value
    cfg.setValue?.(value)
    const w = window as unknown as Record<string, Record<string, string | null>>
    w.glassSelectValues ??= {}
    w.glassSelectValues[id] = value
  },
}
;(window as unknown as Record<string, () => void>).mountGlassSelects?.()

/* 强制 GlassSelect 弹出层宽度：Kit 会按触发器宽度写入 style.width，这里用 important 内联覆盖 */
const forcePopupWidth = () => {
  document.querySelectorAll('[data-glass-popup]').forEach((el) => {
    const s = (el as HTMLElement).style
    s.setProperty('width', '140px', 'important')
    s.setProperty('max-width', '140px', 'important')
    s.setProperty('min-width', '0', 'important')
  })
}
if (typeof MutationObserver !== 'undefined') {
  const mo = new MutationObserver(forcePopupWidth)
  mo.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'data-open', 'data-glass-popup'] })
  forcePopupWidth()
}

/* 任务标签多选：LiquidGlass GlassMenu + 复选菜单项，与排序下拉同一套玻璃弹出 */
const tagSelectFields: Record<string, { setTick: () => void }> = {}
function GlassTagSelect({ id }: { id: string }) {
  const [, setTick] = useState(0)
  useEffect(() => {
    tagSelectFields[id] = { setTick: () => setTick(t => t + 1) }
    return () => { delete tagSelectFields[id] }
  }, [id])
  const api = (window as unknown as {
    tagSelectAPI?: {
      data: (id: string) => { options: string[]; selected: string[] }
      add: (id: string, v: string) => void
      remove: (id: string, v: string) => void
    }
  }).tagSelectAPI
  const data = api?.data(id) ?? { options: [], selected: [] }
  return (
    <GlassMenu>
      <GlassMenuTrigger className="glass-tag-trigger">
        <span className="msel-tags">
          {data.selected.length ? data.selected.map(t => (
            <span key={t} className="msel-chip">{t}<i className="msel-x" onClick={(e) => { e.stopPropagation(); api?.remove(id, t) }}>×</i></span>
          )) : <span className="msel-none">未选择</span>}
        </span>
        <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4 shrink-0 opacity-60">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </GlassMenuTrigger>
      <GlassMenuContent align="start" sideOffset={6}>
        {data.options.length ? data.options.map(o => (
          <GlassMenuCheckboxItem key={o} value={o} checked={data.selected.includes(o)} closeOnSelect={false} onCheckedChange={(checked: boolean) => { if (checked) api?.add(id, o); else api?.remove(id, o) }}>{o}</GlassMenuCheckboxItem>
        )) : <div className="msel-empty">暂无标签，可在侧栏新建</div>}
      </GlassMenuContent>
    </GlassMenu>
  )
}
(window as unknown as Record<string, (id: string) => void>).mountTagSelect = (id: string) => {
  const el = document.getElementById(id)
  if (!el || el.dataset.glassTagMounted) return
  el.dataset.glassTagMounted = '1'
  el.classList.add('msel')
  createRoot(el).render(<GlassTagSelect id={id} />)
}
;(window as unknown as Record<string, (id: string) => void>).refreshTagSelect = (id: string) => {
  tagSelectFields[id]?.setTick()
}

/* 勾选框：替换为 Kit 的 LiquidGlass Checkbox，由 JS 渲染挂载点后调用 window.mountGlassChecks() */
function GlassCheck({ checked, fn, args, size, title }: {
  checked: boolean; fn: string; args: unknown[]; size: 'sm' | 'md'; title: string
}) {
  return (
    <span className="glass-check-slot-inner" title={title} onClick={(e) => e.stopPropagation()}>
      <Checkbox
        checked={checked} size={size} label=""
        onChange={(next) => {
          const f = (window as unknown as Record<string, (...a: unknown[]) => void>)[fn]
          if (typeof f === 'function') f(...args, next)
        }}
      />
    </span>
  )
}
(window as unknown as Record<string, unknown>).mountGlassChecks = (root: Document | HTMLElement = document) => {
  root.querySelectorAll('[data-glass-check]:not([data-glass-mounted])').forEach((el) => {
    const slot = el as HTMLElement
    slot.dataset.glassMounted = '1'
    const checked = slot.dataset.checked === 'true'
    const fn = slot.dataset.fn || ''
    let args: unknown[] = []
    try { args = slot.dataset.args ? JSON.parse(slot.dataset.args) : [] } catch (_) { args = [] }
    const size = (slot.dataset.size === 'md' ? 'md' : 'sm')
    const title = slot.dataset.title || ''
    createRoot(slot).render(<GlassCheck checked={checked} fn={fn} args={args} size={size} title={title} />)
  })
}
/* 首次挂载：若 JS 已先渲染出挂载点，立即装配 */
;(window as unknown as Record<string, () => void>).mountGlassChecks?.()

function mount(id: string, node: ReactNode) {
  const el = document.getElementById(id)
  if (el) createRoot(el).render(node)
}

mount('navTabs', <GlassNav />)
