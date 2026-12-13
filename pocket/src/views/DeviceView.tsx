import { useEffect, useState } from 'react'
import { Copy, Eye, EyeOff, KeyRound, Link2, Plug, Server, ShieldCheck, Terminal, Unplug } from 'lucide-react'
import { ROOM_PATTERN, isRelayUrl, type Connection, type LinkStatus, type Notify } from '../lib/pocket'

type Props = { config: Connection; status: LinkStatus; projects: string[]; onConnect: (c: Connection) => void; onDisconnect: () => void; notify: Notify }

const statusText: Record<LinkStatus, string> = { online: '已连接', relay: '已连接中继', connecting: '连接中', idle: '未连接' }

export default function DeviceView({ config, status, projects, onConnect, onDisconnect, notify }: Props) {
  const [form, setForm] = useState<Connection>(config)
  const [reveal, setReveal] = useState(false)
  const [touched, setTouched] = useState(false)
  useEffect(() => { setForm(config) }, [config])

  const relayOk = isRelayUrl(form.relay)
  const roomOk = ROOM_PATTERN.test(form.room.trim())
  const codeOk = form.code.length >= 24
  const valid = relayOk && roomOk && codeOk
  const guide = [
    `$env:POCKET_RELAY_URL = '${form.relay.trim() || 'wss://你的域名'}'`,
    `$env:POCKET_ROOM = '${form.room.trim() || 'my-workstation'}'`,
    `$env:POCKET_PAIRING_SECRET = '<与中继相同的配对密钥>'`,
    `$env:POCKET_ROOTS = 'C:\\src\\project-a;C:\\src\\project-b'`,
    'npm start',
  ].join('\n')

  function submit() {
    setTouched(true)
    if (!valid) return
    onConnect({ relay: form.relay.trim(), room: form.room.trim(), code: form.code })
  }
  async function copyGuide() {
    try { await navigator.clipboard.writeText(guide); notify('启动命令已复制') } catch { notify('无法访问剪贴板', 'error') }
  }

  return <>
    <div className="page-head"><div><h2>设备</h2><p>通过你自己的中继连接电脑，不经过 T3 Connect</p></div></div>

    <section className="status-card">
      <div className="status-line"><span className="status-icon"><Server size={17} /></span><span>中继</span><b className={`pill s-${status === 'idle' ? 'off' : status === 'connecting' ? 'wait' : 'ok'}`}>{statusText[status]}</b></div>
      <div className="status-line"><span className="status-icon"><Terminal size={17} /></span><span>电脑端代理</span><b className={`pill s-${status === 'online' ? 'ok' : status === 'relay' ? 'wait' : 'off'}`}>{status === 'online' ? '在线' : status === 'relay' ? '离线' : '未知'}</b></div>
      <div className="status-line"><span className="status-icon"><ShieldCheck size={17} /></span><span>授权目录</span><b className="pill">{projects.length} 个</b></div>
    </section>

    <section className="form-card">
      <h3>配对信息</h3>
      <label className={`field ${touched && !relayOk ? 'bad' : ''}`}>
        <span><Link2 size={14} />中继地址</span>
        <input value={form.relay} onChange={e => setForm({ ...form, relay: e.target.value })} placeholder="wss://relay.example.com" inputMode="url" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
        {touched && !relayOk && <em>请输入 wss:// 或 https:// 开头的地址</em>}
      </label>
      <label className={`field ${touched && !roomOk ? 'bad' : ''}`}>
        <span><Server size={14} />配对房间</span>
        <input value={form.room} onChange={e => setForm({ ...form, room: e.target.value })} placeholder="my-workstation" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
        {touched && !roomOk ? <em>8–64 位字母、数字、- 或 _，与电脑端 POCKET_ROOM 一致</em> : <small>与电脑端 POCKET_ROOM 一致</small>}
      </label>
      <label className={`field ${touched && !codeOk ? 'bad' : ''}`}>
        <span><KeyRound size={14} />配对密钥</span>
        <div className="input-wrap">
          <input type={reveal ? 'text' : 'password'} value={form.code} onChange={e => setForm({ ...form, code: e.target.value })} placeholder="至少 24 个字符" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
          <button type="button" onClick={() => setReveal(v => !v)} aria-label={reveal ? '隐藏密钥' : '显示密钥'}>{reveal ? <EyeOff size={16} /> : <Eye size={16} />}</button>
        </div>
        {touched && !codeOk && <em>密钥至少需要 24 个字符</em>}
      </label>
      <div className="form-actions">
        <button className="btn primary" onClick={submit} disabled={status === 'connecting'}><Plug size={16} />{status === 'idle' ? '保存并连接' : '重新连接'}</button>
        {status !== 'idle' && <button className="btn soft" onClick={onDisconnect}><Unplug size={16} />断开</button>}
      </div>
      <p className="form-note"><ShieldCheck size={14} />凭据只保存在这台设备上。中继通过 TLS 转发，不保存消息或文件，目前还没有端到端加密。</p>
    </section>

    <section className="form-card">
      <div className="guide-head"><h3>在电脑上启动代理</h3><button className="link-btn" onClick={() => void copyGuide()}><Copy size={14} />复制</button></div>
      <p className="guide-text">在 <code>desktop-agent</code> 目录先运行 <code>npm install</code>，再用 PowerShell 执行：</p>
      <pre className="code-block">{guide}</pre>
      <p className="guide-text">POCKET_ROOTS 决定手机上能看到的项目，以及文件读写的白名单。</p>
    </section>
  </>
}
