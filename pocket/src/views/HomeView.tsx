import type { CSSProperties } from 'react'
import { FolderOpen, Laptop, MessageSquarePlus, MessagesSquare, Plug, Plus, RefreshCw, Settings2, Unplug, Upload } from 'lucide-react'
import ShinyText from '../components/ShinyText'
import AnimatedItem from '../components/AnimatedItem'
import EmptyState from '../components/EmptyState'
import ThreadRow from './ThreadRow'
import { baseName, hueOf, relativeTime, samePath, threadInProject, threadKey, type LinkStatus, type Thread } from '../lib/pocket'

type Props = {
  status: LinkStatus; room: string; configured: boolean; projects: string[]; threads: Thread[]; lastSync: number | null; loading: boolean; activeProject: string
  onRefresh: () => void; onConnect: () => void; onDisconnect: () => void; onOpenDevice: () => void; onNewThread: (project?: string) => void; onUpload: () => void
  onOpenFiles: (project: string) => void; onOpenThreads: (project: string) => void; onOpenThread: (t: Thread) => void; onSelectProject: (project: string) => void
}

const badge: Record<LinkStatus, string> = { online: '在线', relay: '电脑离线', connecting: '连接中', idle: '未连接' }

export default function HomeView(p: Props) {
  const online = p.status === 'online'
  const headline = online ? '电脑已就绪' : p.status === 'relay' ? '等待电脑上线' : '连接你的电脑'
  const desc = online ? '已通过自建中继连接，项目和会话会随时同步。'
    : p.status === 'relay' ? '中继已连接，等待电脑端 desktop-agent 上线。'
    : p.status === 'connecting' ? '正在通过你的中继建立加密连接…'
    : p.configured ? '点一下连接，继续电脑上的工作。' : '填写中继地址和配对信息，把手机和电脑配对。'

  return <>
    <section className={`hero s-${p.status}`}>
      <span className="hero-glow g1" /><span className="hero-glow g2" /><span className="hero-grid" />
      <div className="hero-top">
        <div className="hero-device"><Laptop size={22} />{online && <span className="hero-pulse" />}</div>
        <span className="hero-badge"><i />{badge[p.status]}</span>
      </div>
      <div className="hero-copy">
        <span className="hero-kicker">{p.room || '尚未配对'}</span>
        <h1>{p.status === 'connecting' ? <ShinyText text="正在连接电脑…" /> : headline}</h1>
        <p>{desc}</p>
      </div>
      <div className="hero-stats">
        <div><strong>{p.projects.length}</strong><span>项目</span></div>
        <div><strong>{p.threads.length}</strong><span>会话</span></div>
        <div><strong>{p.lastSync ? relativeTime(p.lastSync) : '—'}</strong><span>上次同步</span></div>
      </div>
      <div className="hero-actions">
        {online ? <>
          <button className="hero-btn primary" onClick={p.onRefresh} disabled={p.loading}><RefreshCw size={16} className={p.loading ? 'spin' : ''} />{p.loading ? '同步中' : '立即同步'}</button>
          <button className="hero-btn" onClick={p.onDisconnect}><Unplug size={16} />断开</button>
        </> : p.status === 'connecting' ? <>
          <button className="hero-btn primary" disabled><RefreshCw size={16} className="spin" />连接中</button>
          <button className="hero-btn" onClick={p.onDisconnect}>取消</button>
        </> : <>
          <button className="hero-btn primary" onClick={p.onConnect}><Plug size={16} />{p.status === 'relay' ? '重新连接' : '立即连接'}</button>
          <button className="hero-btn" onClick={p.onOpenDevice}><Settings2 size={16} />连接设置</button>
        </>}
      </div>
    </section>

    <section className="quick-grid">
      <button onClick={() => p.onNewThread()}><span className="q-icon c1"><MessageSquarePlus size={19} /></span><strong>新建会话</strong><small>在项目中开始</small></button>
      <button onClick={p.onUpload}><span className="q-icon c2"><Upload size={19} /></span><strong>发送文件</strong><small>传到电脑</small></button>
      <button onClick={() => p.onOpenFiles(p.activeProject)}><span className="q-icon c3"><FolderOpen size={19} /></span><strong>浏览文件</strong><small>下载到手机</small></button>
      <button onClick={p.onOpenDevice}><span className="q-icon c4"><Settings2 size={19} /></span><strong>设备</strong><small>中继与配对</small></button>
    </section>

    <div className="section-title"><h2>项目</h2><span>{p.projects.length ? `${p.projects.length} 个目录` : ''}</span></div>
    {p.projects.length ? <div className="project-list">
      {p.projects.map((path, i) => {
        const active = Boolean(p.activeProject) && samePath(p.activeProject, path)
        const count = p.threads.filter(t => threadInProject(t, path)).length
        return <AnimatedItem key={path} index={i} className={`project-card ${active ? 'active' : ''}`}>
          <button className="project-main" onClick={() => p.onSelectProject(active ? '' : path)}>
            <span className="project-avatar" style={{ '--hue': hueOf(path) } as CSSProperties}>{baseName(path).slice(0, 1).toUpperCase()}</span>
            <span className="project-text"><strong>{baseName(path)}</strong><small>{path}</small></span>
            <span className="count-pill">{count} 会话</span>
          </button>
          <div className="project-actions">
            <button onClick={() => p.onOpenThreads(path)}><MessagesSquare size={15} />会话</button>
            <button onClick={() => p.onOpenFiles(path)}><FolderOpen size={15} />文件</button>
            <button onClick={() => p.onNewThread(path)}><Plus size={15} />新会话</button>
          </div>
        </AnimatedItem>
      })}
    </div> : <div className="list-card"><EmptyState icon={<FolderOpen size={22} />} title={online ? '电脑端未配置项目' : '连接后显示项目'} text={online ? '在 desktop-agent 的 POCKET_ROOTS 中添加项目目录。' : '项目来自电脑端 POCKET_ROOTS 白名单，可在这里切换和管理。'} action={online ? undefined : { label: '去连接', onClick: p.onOpenDevice }} /></div>}

    <div className="section-title"><h2>最近会话</h2>{p.threads.length > 0 && <button className="link-btn" onClick={() => p.onOpenThreads(p.activeProject)}>全部</button>}</div>
    <div className="list-card">
      {p.threads.length ? p.threads.slice(0, 5).map((t, i) => <AnimatedItem key={threadKey(t) || `idx-${i}`} index={i}><ThreadRow thread={t} onOpen={p.onOpenThread} /></AnimatedItem>)
        : <EmptyState icon={<MessagesSquare size={22} />} title={online ? '还没有会话' : '会话会同步到这里'} text={online ? '新建一个会话，或在电脑上开始后点同步。' : '连接电脑后，可以查看并接着进行 T3 Code 会话。'} action={online ? { label: '新建会话', onClick: () => p.onNewThread() } : undefined} />}
    </div>
  </>
}
