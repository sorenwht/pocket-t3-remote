import { useCallback, useEffect, useRef, useState } from 'react'
import { STORAGE_KEY, errorText, isComplete, loadConnection, parseThreads, relaySocketUrl, type Connection, type LinkStatus, type Notify, type Thread } from './pocket'

export type Rpc = <T = unknown>(method: string, params?: Record<string, unknown>, timeout?: number) => Promise<T>
type Pending = { resolve: (value: unknown) => void; reject: (error: Error) => void; timer: number }

const makeId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto)
  ? crypto.randomUUID()
  : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`

// Same relay protocol as before: phone role socket, relay.ready / peer presence events,
// and {id, method, params} RPC frames answered with {id, result | error}.
export function usePocket(notify: Notify) {
  const [config, setConfig] = useState<Connection>(loadConnection)
  const [status, setStatus] = useState<LinkStatus>('idle')
  const [threads, setThreads] = useState<Thread[]>([])
  const [projects, setProjects] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [lastSync, setLastSync] = useState<number | null>(null)
  const ws = useRef<WebSocket | null>(null)
  const pending = useRef(new Map<string, Pending>())
  const notifyRef = useRef(notify)
  useEffect(() => { notifyRef.current = notify }, [notify])

  const rejectAll = useCallback((reason: string) => {
    for (const p of pending.current.values()) { window.clearTimeout(p.timer); p.reject(new Error(reason)) }
    pending.current.clear()
  }, [])

  const rpc: Rpc = useCallback(<T = unknown>(method: string, params: Record<string, unknown> = {}, timeout = 30000) => new Promise<T>((resolve, reject) => {
    const socket = ws.current
    if (!socket || socket.readyState !== WebSocket.OPEN) { reject(new Error('电脑端尚未连接')); return }
    const id = makeId()
    const timer = window.setTimeout(() => { if (pending.current.delete(id)) reject(new Error('请求超时，电脑端可能仍在处理')) }, timeout)
    pending.current.set(id, { resolve: resolve as (v: unknown) => void, reject, timer })
    socket.send(JSON.stringify({ id, method, params }))
  }), [])

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const [raw, roots] = await Promise.all([rpc('threads.list'), rpc('projects.list')])
      setThreads(parseThreads(raw))
      setProjects(Array.isArray(roots) ? roots.map(String) : [])
      setLastSync(Date.now())
    } catch (error) {
      notifyRef.current(errorText(error), 'error')
    } finally {
      setLoading(false)
    }
  }, [rpc])

  const connect = useCallback((next: Connection) => {
    let url: string
    try { url = relaySocketUrl(next) } catch { notifyRef.current('中继地址格式不正确', 'error'); return false }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    setConfig(next)
    const previous = ws.current
    ws.current = null
    previous?.close()
    rejectAll('连接已重置')
    setStatus('connecting')
    let opened = false
    const socket = new WebSocket(url)
    ws.current = socket
    socket.onopen = () => { if (ws.current !== socket) return; opened = true; setStatus('relay') }
    socket.onmessage = event => {
      if (ws.current !== socket) return
      let data: any
      try { data = JSON.parse(String(event.data)) } catch { return }
      if (data?.type === 'relay.ready' || data?.type === 'peer') {
        if (data.type === 'peer' && data.role === 'phone') return
        const hostOnline = data.type === 'relay.ready' ? Boolean(data.hostOnline) : Boolean(data.online)
        setStatus(hostOnline ? 'online' : 'relay')
        if (hostOnline) void refresh()
        return
      }
      if (data?.id) {
        const p = pending.current.get(data.id)
        if (!p) return
        pending.current.delete(data.id)
        window.clearTimeout(p.timer)
        if (data.error) p.reject(new Error(String(data.error)))
        else p.resolve(data.result)
        return
      }
      if (data?.type === 'error' && data.error) notifyRef.current(String(data.error), 'error')
    }
    socket.onclose = event => {
      if (ws.current !== socket) return
      ws.current = null
      setStatus('idle')
      rejectAll('连接已断开')
      if (event.code === 1008) notifyRef.current('配对信息无效，请检查房间名与配对密钥', 'error')
      else if (event.code === 1013) notifyRef.current('该房间已有其他手机连接', 'error')
      else if (!opened) notifyRef.current('无法连接中继，请检查地址和网络', 'error')
      else notifyRef.current('与中继的连接已断开', 'error')
    }
    return true
  }, [refresh, rejectAll])

  const disconnect = useCallback(() => {
    const socket = ws.current
    ws.current = null
    socket?.close()
    rejectAll('连接已断开')
    setStatus('idle')
  }, [rejectAll])

  // Reconnect automatically on launch when a saved pairing exists.
  useEffect(() => {
    const saved = loadConnection()
    if (isComplete(saved)) connect(saved)
    return () => { const socket = ws.current; ws.current = null; socket?.close() }
  }, [connect])

  return { config, status, threads, projects, loading, lastSync, rpc, refresh, connect, disconnect }
}
