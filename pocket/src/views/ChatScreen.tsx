import { useCallback, useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { ArrowLeft, ArrowUp, Bot, LoaderCircle, RefreshCw } from 'lucide-react'
import ShinyText from '../components/ShinyText'
import type { Rpc } from '../lib/usePocket'
import { baseName, errorText, parseMessages, threadKey, threadProject, threadTitle, type ChatMessage, type Notify, type Thread } from '../lib/pocket'

type Props = { thread: Thread; online: boolean; rpc: Rpc; notify: Notify; onClose: () => void }

function renderText(text: string) {
  return text.split('```').map((part, i) => i % 2
    ? <pre key={i}><code>{part.replace(/^[\w+-]*\n/, '')}</code></pre>
    : part.trim() ? <p key={i}>{part.trim()}</p> : null)
}

function Bubble({ message }: { message: ChatMessage }) {
  const role = message.role.toLowerCase()
  if (role === 'system' || role === 'tool') return <div className="bubble-meta">{message.text}</div>
  const mine = role === 'user' || role === 'human'
  return <div className={`bubble-row ${mine ? 'mine' : ''}`}>
    {!mine && <span className="avatar">T3</span>}
    <div className="bubble">{renderText(message.text)}</div>
  </div>
}

const autosize = (el: HTMLTextAreaElement) => { el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 140)}px` }

export default function ChatScreen({ thread, online, rpc, notify, onClose }: Props) {
  const id = threadKey(thread)
  const project = threadProject(thread)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [draft, setDraft] = useState('')
  const endRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true)
    try { setMessages(parseMessages(await rpc('threads.show', { threadId: id }))) }
    catch (error) { if (!quiet) setMessages([]); notify(errorText(error), 'error') }
    finally { setLoading(false) }
  }, [id, rpc, notify])

  useEffect(() => { void load() }, [load])
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }) }, [messages, sending])

  async function send() {
    const text = draft.trim()
    if (!text || sending) return
    setDraft('')
    if (inputRef.current) inputRef.current.style.height = 'auto'
    setSending(true)
    setMessages(m => [...m, { role: 'user', text }])
    try {
      // threads.send waits for the T3 reply on the desktop, so allow a long timeout.
      await rpc('threads.send', { threadId: id, text }, 10 * 60 * 1000)
      await load(true)
    } catch (error) {
      notify(errorText(error), 'error')
    } finally {
      setSending(false)
    }
  }

  return <motion.div className="chat" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 34, stiffness: 320 }}>
    <header className="chat-bar">
      <button className="icon-btn" onClick={onClose} aria-label="返回"><ArrowLeft size={20} /></button>
      <div className="chat-heading">
        <strong>{threadTitle(thread)}</strong>
        <span><i className={`dot ${online ? 'ok' : ''}`} />{project ? baseName(project) : 'T3 Code'}</span>
      </div>
      <button className="icon-btn" onClick={() => void load()} disabled={loading || sending} aria-label="刷新会话"><RefreshCw size={18} className={loading ? 'spin' : ''} /></button>
    </header>
    <div className="chat-scroll">
      {loading && !messages.length
        ? <div className="chat-skeleton">{[0, 1, 2].map(i => <div key={i} className={`skeleton-bubble ${i === 1 ? 'mine' : ''}`} />)}</div>
        : messages.length ? messages.map((m, i) => <Bubble key={i} message={m} />)
        : <div className="chat-empty"><span className="empty-icon"><Bot size={24} /></span><strong>还没有消息</strong><p>在下方输入内容，消息会发到电脑上的这个 T3 Code 会话。</p></div>}
      {sending && <div className="bubble-row"><span className="avatar">T3</span><div className="bubble typing"><ShinyText text="电脑端正在处理…" /></div></div>}
      <div ref={endRef} />
    </div>
    <form className="composer" onSubmit={e => { e.preventDefault(); void send() }}>
      <textarea
        ref={inputRef}
        rows={1}
        value={draft}
        placeholder={online ? '继续这段会话…' : '电脑离线，暂时不能发送'}
        onChange={e => { setDraft(e.target.value); autosize(e.currentTarget) }}
        onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void send() } }}
      />
      <button type="submit" className="send-btn" disabled={!draft.trim() || sending || !online} aria-label="发送">
        {sending ? <LoaderCircle size={18} className="spin" /> : <ArrowUp size={19} />}
      </button>
    </form>
  </motion.div>
}
