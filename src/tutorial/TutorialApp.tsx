import { useEffect, useMemo, useRef, useState } from 'react'
import { STEPS } from './steps'
import './tutorial.css'

const INTERACTIVE_IDS = new Set(['step-3', 'step-4', 'step-5', 'step-6', 'step-7', 'step-8'])

function parseHash(): number {
  const m = window.location.hash.match(/^#step-(\d+)$/)
  if (!m) return 0
  const i = Number(m[1]) - 1
  return i >= 0 && i < STEPS.length ? i : 0
}

export default function TutorialApp() {
  const [current, setCurrent] = useState<number>(() => parseHash())
  const [code, setCode] = useState<string>(() => STEPS[parseHash()].code)
  const [menuOpen, setMenuOpen] = useState(false)
  const instructionRef = useRef<HTMLElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const step = STEPS[current]
  const interactive = INTERACTIVE_IDS.has(step.id)

  const parsed = useMemo(() => {
    try {
      return { data: JSON.parse(code), error: null as string | null }
    } catch (err) {
      return { data: null, error: (err as Error).message }
    }
  }, [code])

  const previewHtml = useMemo(() => {
    if (parsed.error || !parsed.data) return ''
    return step.render(parsed.data)
  }, [parsed, step])

  const go = (index: number) => {
    const i = Math.max(0, Math.min(STEPS.length - 1, index))
    setCurrent(i)
    setCode(STEPS[i].code)
    window.history.replaceState(null, '', `#${STEPS[i].id}`)
    if (instructionRef.current) instructionRef.current.scrollTop = 0
  }

  useEffect(() => {
    const onHash = () => {
      const i = parseHash()
      setCurrent(i)
      setCode(STEPS[i].code)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const onDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  return (
    <div className="tutorial-app">
      <main className={`tutorial-layout ${interactive ? '' : 'tutorial-layout--single'}`}>
        <aside className={`instruction ${interactive ? '' : 'instruction--solo'}`} ref={instructionRef}>
          <div className="instruction-head">
            <div className="step-menu" ref={menuRef}>
              <button
                type="button"
                className="step-menu-button"
                aria-expanded={menuOpen}
                aria-haspopup="true"
                onClick={() => setMenuOpen((open) => !open)}
              >
                <span>步骤</span>
                <span className="step-menu-count">{current + 1} / {STEPS.length}</span>
                <svg className="step-menu-chevron" width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>

              {menuOpen && (
                <ul className="step-menu-list">
                  {STEPS.map((item, index) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        className={`step-menu-item ${index === current ? 'active' : ''}`}
                        onClick={() => { setMenuOpen(false); go(index) }}
                      >
                        <span className="step-menu-number">{index + 1}</span>
                        <span>{item.title}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <article className="doc" dangerouslySetInnerHTML={{ __html: step.description }} />

          {interactive && (
            <div className="hint-area">
              <button type="button" className="show-btn" onClick={() => setCode(step.code)}>
                重置示例数据
              </button>
            </div>
          )}

          <footer className="instruction-footer">
            <button type="button" className="nav-link" disabled={current === 0} onClick={() => go(current - 1)}>
              ← 上一步
            </button>
            <button type="button" className="nav-link next" disabled={current === STEPS.length - 1} onClick={() => go(current + 1)}>
              下一步 →
            </button>
          </footer>
        </aside>

        {interactive && (
        <section className="workbench" aria-label="系统数据与实时输出">
          <div className="workbench-bar">
            <div className="workbench-left">
              <span className="file-tab">system.json</span>
              <span className="diff-stats">{parsed.error ? 'JSON 格式错误' : '已同步'}</span>
            </div>
            <div className="lang-switch"><button className="active" type="button">中文</button></div>
          </div>

          <div className="editor-wrap">
            <textarea
              id="editor"
              spellCheck={false}
              aria-label="可编辑的系统数据"
              value={code}
              onChange={(event) => setCode(event.target.value)}
            />
          </div>

          <div className="preview">
            <div className="preview-bar">
              <span className="preview-title">
                <span className={`preview-dot ${parsed.error ? 'is-error' : ''}`} />
                实时输出
              </span>
              <span className={`preview-status ${parsed.error ? 'is-error' : ''}`}>
                {parsed.error ? 'JSON 格式错误' : 'live'}
              </span>
            </div>
            <div className="preview-body">
              {parsed.error ? (
                <div className="error-panel">
                  {`JSON 解析失败：${parsed.error}\n\n请检查逗号、引号和括号。`}
                </div>
              ) : (
                <div className="preview-content" dangerouslySetInnerHTML={{ __html: previewHtml }} />
              )}
            </div>
          </div>
        </section>
        )}
      </main>
    </div>
  )
}
