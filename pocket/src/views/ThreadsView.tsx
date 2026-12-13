import { useMemo, useState } from 'react'
import { MessagesSquare, Plus, RefreshCw, Search, X } from 'lucide-react'
import AnimatedItem from '../components/AnimatedItem'
import EmptyState from '../components/EmptyState'
import ProjectChips from '../components/ProjectChips'
import ThreadRow from './ThreadRow'
import { threadInProject, threadKey, threadProject, threadTitle, type Thread } from '../lib/pocket'

type Props = {
  threads: Thread[]; projects: string[]; activeProject: string; online: boolean; loading: boolean
  onSelectProject: (p: string) => void; onOpenThread: (t: Thread) => void; onRefresh: () => void; onNew: () => void; onConnect: () => void
}

export default function ThreadsView(p: Props) {
  const [query, setQuery] = useState('')
  const counts = useMemo(() => Object.fromEntries(p.projects.map(path => [path, p.threads.filter(t => threadInProject(t, path)).length])), [p.projects, p.threads])
  const scoped = useMemo(() => p.threads.filter(t => threadInProject(t, p.activeProject)), [p.threads, p.activeProject])
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? scoped.filter(t => `${threadTitle(t)} ${threadProject(t)}`.toLowerCase().includes(q)) : scoped
  }, [scoped, query])

  return <>
    <div className="page-head">
      <div><h2>会话</h2><p>{p.online ? `电脑上共 ${p.threads.length} 个会话` : '连接电脑后同步会话'}</p></div>
      <button className="icon-btn soft" onClick={p.onRefresh} disabled={!p.online || p.loading} aria-label="同步会话"><RefreshCw size={18} className={p.loading ? 'spin' : ''} /></button>
    </div>
    <label className="search">
      <Search size={17} />
      <input value={query} onChange={e => setQuery(e.target.value)} placeholder="搜索会话标题或项目" />
      {query && <button type="button" onClick={() => setQuery('')} aria-label="清除搜索"><X size={15} /></button>}
    </label>
    {p.projects.length > 0 && <ProjectChips projects={p.projects} active={p.activeProject} onSelect={p.onSelectProject} allLabel="全部" counts={counts} total={p.threads.length} />}
    <div className="list-card">
      {visible.length ? visible.map((t, i) => <AnimatedItem key={threadKey(t) || `idx-${i}`} index={i}><ThreadRow thread={t} onOpen={p.onOpenThread} /></AnimatedItem>)
        : !p.online ? <EmptyState icon={<MessagesSquare size={22} />} title="电脑未连接" text="连接后会显示电脑上的 T3 Code 会话。" action={{ label: '连接电脑', onClick: p.onConnect }} />
        : query ? <EmptyState icon={<Search size={22} />} title="没有匹配的会话" text="换个关键词，或切换到其他项目。" />
        : <EmptyState icon={<MessagesSquare size={22} />} title="这里还没有会话" text="新建一个会话，开始在电脑上工作。" action={{ label: '新建会话', onClick: p.onNew }} />}
    </div>
    <button className="fab" onClick={p.onNew}><Plus size={20} /><span>新会话</span></button>
  </>
}
