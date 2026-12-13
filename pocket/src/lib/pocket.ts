// Protocol helpers shared by the Pocket UI. The wire format (relay URL, RPC methods,
// params and localStorage key) is intentionally identical to the previous client.

export type Thread = { id?: string; threadId?: string; title?: string; name?: string; project?: string; projectName?: string; updatedAt?: string; status?: string; [key: string]: unknown }
export type FileEntry = { name: string; path: string; directory: boolean }
export type Connection = { relay: string; room: string; code: string }
export type ChatMessage = { role: string; text: string }
export type LinkStatus = 'idle' | 'connecting' | 'relay' | 'online'
export type Notify = (text: string, kind?: 'ok' | 'error') => void

export const STORAGE_KEY = 'pocketConnection'
export const MAX_FILE_BYTES = 8 * 1024 * 1024
export const ROOM_PATTERN = /^[a-zA-Z0-9_-]{8,64}$/

export function loadConnection(): Connection {
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {}
    return { relay: String(v.relay || ''), room: String(v.room || ''), code: String(v.code || '') }
  } catch {
    return { relay: '', room: '', code: '' }
  }
}

export const isComplete = (c: Connection) => Boolean(c.relay.trim() && c.room.trim() && c.code)

export function isRelayUrl(value: string) {
  try { return ['ws:', 'wss:', 'http:', 'https:'].includes(new URL(value.trim()).protocol) } catch { return false }
}

export function relaySocketUrl(c: Connection) {
  const url = new URL(c.relay.trim())
  if (url.protocol === 'https:') url.protocol = 'wss:'
  else if (url.protocol === 'http:') url.protocol = 'ws:'
  url.pathname = '/relay'
  url.search = new URLSearchParams({ role: 'phone', room: c.room.trim(), code: c.code }).toString()
  return url.toString()
}

function maybeJson(raw: unknown): unknown {
  if (typeof raw !== 'string') return raw
  try { return JSON.parse(raw) } catch { return undefined }
}

export function parseThreads(raw: unknown): Thread[] {
  const body: any = maybeJson(raw)
  const rows = Array.isArray(body) ? body : body?.threads || body?.items || []
  return Array.isArray(rows) ? rows : []
}

function contentText(value: unknown): string {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) return value.map(contentText).filter(Boolean).join('\n')
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>
    if (typeof o.text === 'string') return o.text
    if (typeof o.content === 'string') return o.content
    return JSON.stringify(value)
  }
  return value == null ? '' : String(value)
}

export function parseMessages(raw: unknown): ChatMessage[] {
  const body: any = maybeJson(raw)
  const list = body?.messages || body?.thread?.messages
  if (Array.isArray(list)) return list.map((m: any) => ({ role: String(m?.role || m?.author || 'assistant'), text: contentText(m?.content ?? m?.text ?? '') }))
  if (typeof raw === 'string' && raw.trim()) return [{ role: 'assistant', text: raw }]
  return []
}

export function extractThreadId(raw: unknown) {
  const b: any = maybeJson(raw)
  return String(b?.id || b?.threadId || b?.thread?.id || b?.thread?.threadId || '')
}

export const threadKey = (t: Thread) => String(t.id || t.threadId || '')
export const threadTitle = (t: Thread) => String(t.title || t.name || '未命名会话')
export const threadProject = (t: Thread) => String(t.projectName || t.project || t.projectPath || t.cwd || '')

const threadTime = (t: Thread) => { const v = new Date(String(t.updatedAt || '')).getTime(); return Number.isNaN(v) ? 0 : v }
export const sortThreads = (list: Thread[]) => [...list].sort((a, b) => threadTime(b) - threadTime(a))

export function statusLabel(status: string) {
  const s = status.toLowerCase()
  if (['running', 'active', 'working', 'busy'].includes(s)) return '进行中'
  if (['idle', 'waiting'].includes(s)) return '空闲'
  if (['done', 'completed', 'finished'].includes(s)) return '完成'
  if (['error', 'failed'].includes(s)) return '出错'
  return status
}

export const baseName = (p: string) => p.split(/[\\/]/).filter(Boolean).pop() || p
const norm = (p: string) => p.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase()
export const samePath = (a: string, b: string) => norm(a) === norm(b)

export function threadInProject(t: Thread, project: string) {
  if (!project) return true
  const p = threadProject(t)
  if (!p) return false
  const name = norm(baseName(project))
  return samePath(p, project) || norm(p) === name || norm(p).endsWith(`/${name}`)
}

export function rootOf(path: string, roots: string[]) {
  if (!path) return undefined
  const b = norm(path)
  return roots.find(r => { const a = norm(r); return b === a || b.startsWith(`${a}/`) })
}

export function parentOf(path: string) {
  const i = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'))
  return i > 0 ? path.slice(0, i) : path
}

export function joinPath(base: string, name: string) {
  const sep = base.includes('\\') ? '\\' : '/'
  return `${base.replace(/[\\/]+$/, '')}${sep}${name}`
}

export function relativeTime(value?: unknown) {
  if (!value) return ''
  const t = typeof value === 'number' ? value : new Date(String(value)).getTime()
  if (Number.isNaN(t)) return ''
  const d = (Date.now() - t) / 1000
  if (d < 60) return '刚刚'
  if (d < 3600) return `${Math.floor(d / 60)} 分钟前`
  if (d < 86400) return `${Math.floor(d / 3600)} 小时前`
  if (d < 86400 * 7) return `${Math.floor(d / 86400)} 天前`
  return new Date(t).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })
}

export function fileToBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => { const s = String(reader.result || ''); resolve(s.slice(s.indexOf(',') + 1)) }
    reader.onerror = () => reject(reader.error || new Error('读取文件失败'))
    reader.readAsDataURL(file)
  })
}

export function saveBase64(name: string, data: string) {
  const bin = atob(data)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }))
  const a = document.createElement('a')
  a.href = url; a.download = name || 'download'
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

export const formatBytes = (n: number) => n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`
export const errorText = (e: unknown) => e instanceof Error ? e.message : String(e)

export function hueOf(text: string) {
  let h = 0
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) % 360
  return h
}
