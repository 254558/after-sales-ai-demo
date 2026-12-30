import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FileText,
  Headphones,
  Headset,
  LayoutDashboard,
  MessageSquare,
  MoreHorizontal,
  Package,
  Plus,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react'
import { Avatar } from './components/ui/avatar'
import { Badge } from './components/ui/badge'
import { Button } from './components/ui/button'
import { MessageActions } from './components/ui/message-actions'
import { ScrollArea } from './components/ui/scroll-area'
import { TextArea } from './components/ui/text-area'
import { ThinkingLoader } from './components/ui/thinking-loader'
import { ToolCallCard } from './components/ui/tool-call-card'

type Source = {
  id: string
  title: string
  snippet: string
  version: string
  tag: string
}

type ChatMessage = {
  id: string
  role: 'user' | 'ai' | 'agent' | 'system'
  text: string
  time?: string
  sources?: Source[]
  tool?: boolean
  doneLabel?: string
}

const sourcesReturn: Source[] = [
  {
    id: '3.2.1',
    title: '运输破损处理规则',
    snippet: '签收时发现外包装破损，应在 24 小时内拍照留存并联系配送员确认；确认属于运输损坏的，可申请退货或换货。',
    version: 'v2026.12',
    tag: '退换货',
  },
  {
    id: '3.4.5',
    title: '退货申请时限',
    snippet: '自签收之日起 7 天内可提交退货申请；空调类大家电需同时上传商品外包装及机身照片。',
    version: 'v2026.12',
    tag: '时限',
  },
]

const sourcesFreight: Source[] = [
  {
    id: '3.6.2',
    title: '退货运费承担',
    snippet: '因运输破损、质量问题产生的退换货，运费由商家承担；因个人原因退货的，运费由用户承担。',
    version: 'v2026.12',
    tag: '运费',
  },
  {
    id: '3.2.1',
    title: '运输破损处理规则',
    snippet: '订单已标记为运输破损的，按商家责任处理，上门取件费用由商家承担。',
    version: 'v2026.12',
    tag: '退换货',
  },
]

const initialMessages: ChatMessage[] = [
  { id: 'm1', role: 'user', text: '我买的空调昨天送到，外包装破了，能退吗？', time: '14:22' },
  {
    id: 'm2',
    role: 'ai',
    text: '可以申请退货。根据售后条款，签收后 7 天内发现外包装破损，应先在 24 小时内拍照留存并联系配送员确认；确认属于运输损坏的，可申请退货或换货。',
    time: '14:22',
    doneLabel: '已检索 2 条条款 · 1.8s',
    sources: sourcesReturn,
  },
  { id: 'm3', role: 'ai', text: '', time: '14:23', tool: true },
  { id: 'm4', role: 'user', text: '那退货运费谁出？', time: '14:23' },
  {
    id: 'm5',
    role: 'ai',
    text: '需要看退货原因：运输破损、质量问题由商家承担运费；个人原因退货由您承担。您这单已标记为运输破损，因此退货运费由商家承担，上门取件费用也由商家承担。',
    time: '14:23',
    doneLabel: '已结合上下文检索 2 条条款 · 1.2s',
    sources: sourcesFreight,
  },
]

const agentMessages: ChatMessage[] = [
  { id: 'a1', role: 'user', text: '我买的空调昨天送到，外包装破了，能退吗？', time: '14:22' },
  {
    id: 'a2',
    role: 'ai',
    text: '可以申请退货。根据售后条款，签收后 7 天内发现外包装破损，应先在 24 小时内拍照留存并联系配送员确认；确认属于运输损坏的，可申请退货或换货。',
    time: '14:22',
    sources: sourcesReturn,
  },
  { id: 'a3', role: 'user', text: '那退货运费谁出？', time: '14:23' },
  {
    id: 'a4',
    role: 'ai',
    text: '您这单已标记为运输破损，因此退货运费由商家承担，上门取件费用也由商家承担。',
    time: '14:23',
    sources: sourcesFreight,
  },
  { id: 'a5', role: 'system', text: '用户申请转人工 · 14:25 · 已附带会话摘要与 3 条知识依据', time: '14:25' },
  { id: 'a6', role: 'agent', text: '您好，我是人工客服小林，已经看到您的订单和破损照片。这个情况可以走运输破损退货，我现在帮您确认上门取件时间。', time: '14:26' },
  { id: 'a7', role: 'user', text: '今天能安排取件吗？', time: '14:26' },
]

function SourceCard({ source }: { source: Source }) {
  return (
    <div className="source-card">
      <div className="source-card__top">
        <span className="source-id">条款 {source.id}</span>
        <Badge tone="neutral" size="sm">{source.tag}</Badge>
      </div>
      <div className="source-title">{source.title}</div>
      <p className="source-snippet">{source.snippet}</p>
      <div className="source-meta">
        <FileText size={12} />
        <span>{source.version}</span>
      </div>
    </div>
  )
}

function MessageBubble({ message, showActions = true }: { message: ChatMessage; showActions?: boolean }) {
  if (message.tool) {
    return (
      <div className="tool-wrap">
        <ToolCallCard
          name="order_lookup"
          summary="查询订单 OD20261208-8842"
          status="success"
          args={{ order_id: 'OD20261208-8842', fields: ['status', 'product', 'signed_at'] }}
          result={{
            order_id: 'OD20261208-8842',
            product: 'KFR-35GW 空调',
            status: '已签收',
            signed_at: '2026-12-29 16:40',
            logistics: '顺丰速运 SF1420****',
          }}
          duration={420}
          defaultOpen={false}
        />
      </div>
    )
  }

  if (message.role === 'system') {
    return (
      <div className="system-line">
        <ArrowRight size={12} />
        <span>{message.text}</span>
      </div>
    )
  }

  const isUser = message.role === 'user'
  const isAgent = message.role === 'agent'
  const name = isUser ? '李女士' : isAgent ? '客服小林' : '售后智服 AI'
  const time = message.time ?? '14:23'

  return (
    <div className={`msg-row ${isUser ? 'is-user' : ''}`} data-ui-message>
      <div className="msg-body">
        <div className="msg-meta">
          <span className="msg-name">{name}</span>
          {isAgent && <Badge tone="info" size="sm">人工接管中</Badge>}
          {!isUser && !isAgent && <Badge tone="purple" size="sm">RAG</Badge>}
          <span className="msg-time">{time}</span>
        </div>
        {!isUser && !isAgent && message.doneLabel && (
          <div className="thinking-done">
            <ThinkingLoader done doneLabel={message.doneLabel} size="sm" variant="plain" />
          </div>
        )}
        <div className={`bubble ${isUser ? 'bubble-user' : isAgent ? 'bubble-agent' : 'bubble-ai'}`}>
          {message.text}
        </div>
        {message.sources && message.sources.length > 0 && (
          <div className="source-grid">
            {message.sources.map((source) => (
              <SourceCard key={`${message.id}-${source.id}`} source={source} />
            ))}
          </div>
        )}
        {!isUser && showActions && (
          <div className="msg-actions">
            <MessageActions
              text={message.text}
              actions={['copy', 'regenerate', 'feedback', 'speak']}
              reasons={['不准确', '没有依据', '答非所问', '语气不合适']}
              onFeedback={() => undefined}
            />
          </div>
        )}
      </div>
    </div>
  )
}

function Sidebar({
  view,
  onSwitch,
}: {
  view: 'user' | 'agent'
  onSwitch: (view: 'user' | 'agent') => void
}) {
  const sessions = [
    { id: 's1', title: '空调外包装破损退货', preview: '那退货运费谁出？', time: '14:23', unread: 0, urgent: true },
    { id: 's2', title: '冰箱物流查询', preview: '帮我查一下走到哪里了', time: '13:58', unread: 1 },
    { id: 's3', title: '洗衣机安装预约', preview: '周末可以上门安装吗', time: '11:20', unread: 0 },
    { id: 's4', title: '保修政策咨询', preview: '整机保修几年', time: '昨天', unread: 0 },
  ]
  const queue = [
    { id: 'q1', name: '李女士', title: '空调外包装破损退货', preview: '那退货运费谁出？', time: '14:23', label: '紧急', tone: 'danger' as const, active: true },
    { id: 'q2', name: '王先生', title: '冰箱物流查询', preview: '帮我查一下走到哪里了', time: '13:58', label: '待接入', tone: 'warning' as const, active: false },
    { id: 'q3', name: '陈女士', title: '洗衣机安装预约', preview: '周末可以上门安装吗', time: '11:20', label: '排队', tone: 'info' as const, active: false },
    { id: 'q4', name: '赵先生', title: '保修政策咨询', preview: '整机保修几年', time: '昨天', label: '已回复', tone: 'neutral' as const, active: false },
  ]

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark"><Headset size={18} /></div>
        <div>
          <div className="brand-name">售后智服</div>
          <div className="brand-sub">After-sales AI</div>
        </div>
      </div>

      <div className="workspace-switch">
        <span>售后工作区</span>
        <ChevronDown size={14} />
      </div>

      <Button className="new-chat" variant="secondary" size="md" icon={<Plus size={15} />}>
        新建会话
      </Button>

      {view === 'user' ? (
        <>
          <div className="side-label">最近会话 <span>{sessions.length}</span></div>
          <div className="side-list">
            {sessions.map((s) => (
              <button key={s.id} className={`session-item ${s.id === 's1' ? 'active' : ''}`}>
                {s.id === 's1' && <span className="session-arc" aria-hidden="true" />}
                <span className="session-dot" />
                <div className="session-copy">
                  <div className="session-title-row">
                    <span className="session-title">{s.title}</span>
                    <span className="session-time">{s.time}</span>
                  </div>
                  <div className="session-preview">{s.preview}</div>
                </div>
                {s.unread > 0 && <Badge tone="info" count={s.unread} />}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="side-label">待处理会话 <span>3</span></div>
          <div className="side-list">
            {queue.map((q) => (
              <button key={q.id} className={`queue-item ${q.active ? 'active' : ''}`}>
                {q.active && <span className="queue-arc" aria-hidden="true" />}
                <Avatar name={q.name} size={32} status={q.active ? 'online' : undefined} />
                <div className="queue-copy">
                  <div className="queue-title-row">
                    <strong>{q.name}</strong>
                    <span>{q.time}</span>
                  </div>
                  <div className="queue-title">{q.title}</div>
                  <div className="queue-preview">{q.preview}</div>
                </div>
                <Badge tone={q.tone} size="sm">{q.label}</Badge>
              </button>
            ))}
          </div>
        </>
      )}

      <div className="sidebar-bottom">
        <div className="model-status">
          <span className="live-dot" />
          <div>
            <strong>本地模型已就绪</strong>
            <span>Qwen2.5-3B · Q4_K_M</span>
          </div>
          <ChevronRight size={14} />
        </div>
        <div className="side-links">
          <button onClick={() => onSwitch('user')} className={view === 'user' ? 'active' : ''}><MessageSquare size={14} /> 对话</button>
          <button onClick={() => onSwitch('agent')} className={view === 'agent' ? 'active' : ''}><LayoutDashboard size={14} /> 工作台</button>
        </div>
      </div>
    </aside>
  )
}

function UserChat({ handoffRequested, onHandoff, onGoAgent }: { handoffRequested: boolean; onHandoff: () => void; onGoAgent: () => void }) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages)
  const [input, setInput] = useState('')
  const [thinking, setThinking] = useState(false)
  const chatViewport = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (messages.length <= initialMessages.length && !thinking) return
    const v = chatViewport.current
    if (v) v.scrollTop = v.scrollHeight
  }, [messages, thinking])

  const send = (raw?: string) => {
    const text = (raw ?? input).trim()
    if (!text || thinking || handoffRequested) return
    setInput('')
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text, time: '14:27' }])

    if (text.includes('转人工') || text.includes('人工')) {
      onHandoff()
      setThinking(false)
      setMessages((prev) => [
        ...prev,
        { id: `s-${Date.now()}`, role: 'system', text: '已为您转接人工客服，当前排队 1 位，预计等待 30 秒。', time: '14:27' },
      ])
      return
    }

    setThinking(true)
    window.setTimeout(() => {
      setThinking(false)
      const isLogistics = text.includes('物流') || text.includes('快递')
      if (isLogistics) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'ai',
            text: '您的订单 OD20261208-8842 已由顺丰速运承运，当前状态为“已签收”，签收时间为 2026-12-29 16:40。如需核实配送破损，我可以继续帮您登记。',
            time: '14:28',
            doneLabel: '已调用订单接口 · 0.6s',
            sources: [{
              id: '订单接口',
              title: '物流记录',
              snippet: '顺丰速运 SF1420**** · 2026-12-29 16:40 已签收 · 签收人：本人',
              version: '模拟数据',
              tag: '只读',
            }],
          },
        ])
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'ai',
            text: '我已记录您的问题。结合当前会话，您咨询的是空调外包装破损的退货与运费问题；如需进一步核实，可以补充破损照片或告诉我是否已联系配送员。',
            time: '14:28',
            doneLabel: '已检索 1 条条款 · 0.9s',
            sources: [sourcesReturn[0]],
          },
        ])
      }
    }, 850)
  }

  return (
    <div className="chat-area">
      <div className="context-strip">
        <div><span>意图</span><strong>退换货咨询</strong></div>
        <div><span>情绪</span><strong className="warn">焦急 / 不满</strong></div>
        <div><span>订单</span><strong className="mono">OD20261208-8842</strong></div>
        <div><span>状态</span><strong className="ok">已签收</strong></div>
      </div>

      {handoffRequested && (
        <div className="handoff-banner">
          <Headphones size={16} />
          <div>
            <strong>已进入人工排队</strong>
            <span>当前排队 1 位，会话摘要和知识依据已同步给人工客服。</span>
          </div>
          <Button variant="primary" size="sm" onClick={onGoAgent} iconRight={<ArrowRight size={14} />}>进入工作台</Button>
        </div>
      )}

      <ScrollArea className="chat-scroll" maxHeight="100%" type="hover" fade viewportRef={chatViewport}>
        <div className="chat-inner">
          <div className="chat-date">今天 14:22</div>
          {messages.map((m) => <MessageBubble key={m.id} message={m} />)}
          {thinking && (
            <div className="msg-row">
              <div className="msg-body">
                <div className="msg-meta"><span className="msg-name">售后智服 AI</span><span className="msg-time">正在处理</span></div>
                <ThinkingLoader phases={['正在理解问题', '检索售后条款', '组织回答']} interval={900} loop size="sm" variant="plain" />
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      <div className="composer-wrap">
        <div className="quick-chips">
          <button className="chip" onClick={() => send('帮我查一下物流')}>查物流</button>
          <button className="chip" onClick={() => send('退换货需要什么材料？')}>退换货材料</button>
          <button className="chip" onClick={() => send('转人工')}>转人工</button>
        </div>
        <div className="composer">
          <TextArea
            className="composer-textarea"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onSubmitShortcut={(value) => send(value)}
            minRows={1}
            maxRows={4}
            disabled={handoffRequested}
            placeholder={handoffRequested ? '已转人工，请在人工工作台继续会话…' : '描述您的问题，例如：空调外包装破损，想申请退货…'}
            aria-label="输入消息"
          />
          <Button className="send-btn" variant="primary" size="md" icon={<Send size={16} />} loading={thinking} disabled={!input.trim() || thinking || handoffRequested} onClick={() => send()} aria-label="发送消息" />
        </div>
        <div className="composer-hint">
          <span><ShieldCheck size={12} /> 本地模型生成，回答附带条款依据</span>
          <span>Enter 发送 · Shift+Enter 换行</span>
        </div>
      </div>
    </div>
  )
}

function AgentChat({ onBack }: { onBack: () => void }) {
  const [reply, setReply] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>(agentMessages)
  const chatViewport = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (messages.length <= agentMessages.length) return
    const v = chatViewport.current
    if (v) v.scrollTop = v.scrollHeight
  }, [messages])

  const sendReply = () => {
    const text = reply.trim()
    if (!text) return
    setReply('')
    setMessages((prev) => [...prev, { id: `ag-${Date.now()}`, role: 'agent', text, time: '14:28' }])
  }

  return (
    <div className="chat-area">
      <div className="summary-strip">
        <div>
          <span>用户诉求</span>
          <p>空调外包装破损，咨询能否退货及退货运费由谁承担。</p>
        </div>
        <div>
          <span>已核实</span>
          <p>订单已签收；商品 KFR-35GW；破损照片已上传。</p>
        </div>
        <div>
          <span>待办</span>
          <p>确认是否同意退货；确认上门取件时间。</p>
        </div>
      </div>

      <ScrollArea className="chat-scroll" maxHeight="100%" type="hover" fade viewportRef={chatViewport}>
        <div className="chat-inner">
          <div className="chat-date">人工接管 · 14:25</div>
          {messages.map((m) => <MessageBubble key={m.id} message={m} showActions={m.role !== 'user'} />)}
        </div>
      </ScrollArea>

      <div className="decision-bar">
        <span className="decision-label"><Sparkles size={14} /> 助手建议</span>
        <strong>是否同意退货申请？</strong>
        <span className="decision-detail">订单 OD20261208-8842 · 签收 1 天内 · 外包装破损</span>
        <div className="decision-actions">
          <Button variant="primary" size="sm" icon={<Check size={14} />}>同意退货</Button>
          <Button variant="secondary" size="sm">补充凭证</Button>
        </div>
      </div>

      <div className="composer-wrap">
        <div className="composer">
          <TextArea
            className="composer-textarea"
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            onSubmitShortcut={(value) => {
              setReply(value)
              window.setTimeout(() => {
                if (value.trim()) {
                  setMessages((prev) => [...prev, { id: `ag-${Date.now()}`, role: 'agent', text: value.trim(), time: '14:28' }])
                  setReply('')
                }
              }, 0)
            }}
            minRows={1}
            maxRows={4}
            placeholder="以人工客服身份回复，或输入内部备注…"
            aria-label="人工客服回复"
          />
          <Button className="send-btn" variant="primary" size="md" icon={<Send size={16} />} disabled={!reply.trim()} onClick={sendReply} />
        </div>
        <div className="composer-hint">
          <span><ShieldCheck size={12} /> 人工接管期间机器人停止自动回复</span>
          <span>⌘/Ctrl + Enter 发送</span>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const [view, setView] = useState<'user' | 'agent'>('user')
  const [handoffRequested, setHandoffRequested] = useState(false)

  return (
    <div className="app-shell">
      <Sidebar view={view} onSwitch={setView} />
      <main className="main-area">
        <header className="main-header">
          <div>
            <div className="header-title-row">
              <h1>{view === 'user' ? '售后智能客服' : '人工工作台'}</h1>
              <Badge tone={view === 'user' ? 'success' : 'info'} dot>{view === 'user' ? '本地运行' : '人工接管中'}</Badge>
            </div>
            <p>{view === 'user' ? '基于轻量化大模型 + 知识库检索 · 当前业务：空调退换货' : '会话 #A-1042 · 用户：李女士 · 接入时间 14:25'}</p>
          </div>
          <div className="header-actions">
            <div className="view-toggle">
              <button className={view === 'user' ? 'active' : ''} onClick={() => setView('user')}>用户端</button>
              <button className={view === 'agent' ? 'active' : ''} onClick={() => setView('agent')}>人工工作台</button>
            </div>
            <button className="header-icon"><Search size={17} /></button>
            <button className="header-icon"><Bell size={17} /></button>
            <Avatar name="客服小林" size={32} status="online" />
          </div>
        </header>

        {view === 'user' ? (
          <UserChat
            handoffRequested={handoffRequested}
            onHandoff={() => setHandoffRequested(true)}
            onGoAgent={() => {
              setHandoffRequested(true)
              setView('agent')
            }}
          />
        ) : (
          <AgentChat onBack={() => setView('user')} />
        )}
      </main>
    </div>
  )
}
