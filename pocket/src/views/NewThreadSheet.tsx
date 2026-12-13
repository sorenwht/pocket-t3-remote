import { useEffect, useState } from 'react'
import { Folder, LoaderCircle, Sparkles } from 'lucide-react'
import Sheet from '../components/Sheet'
import { baseName, errorText, samePath, type Notify } from '../lib/pocket'

type Props = { open: boolean; onClose: () => void; projects: string[]; defaultProject: string; onCreate: (prompt: string, title: string, project: string) => Promise<void>; notify: Notify }

export default function NewThreadSheet({ open, onClose, projects, defaultProject, onCreate, notify }: Props) {
  const [prompt, setPrompt] = useState('')
  const [title, setTitle] = useState('')
  const [project, setProject] = useState(defaultProject)
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (open) setProject(defaultProject || projects[0] || '') }, [open, defaultProject, projects])

  async function submit() {
    if (!prompt.trim() || busy) return
    setBusy(true)
    try {
      await onCreate(prompt, title, project)
      setPrompt(''); setTitle('')
      onClose()
    } catch (error) {
      notify(errorText(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  return <Sheet open={open} onClose={() => { if (!busy) onClose() }} title="新建会话" subtitle="在电脑上的项目里开始一个新的 T3 Code 会话">
    <div className="field-label">项目</div>
    <div className="chip-row wrap">
      {projects.length ? projects.map(p => <button key={p} type="button" className={`chip ${project && samePath(p, project) ? 'on' : ''}`} onClick={() => setProject(p)} title={p}><Folder size={13} />{baseName(p)}</button>)
        : <span className="hint">还没有项目列表；不选时会用电脑端配置的第一个目录。</span>}
    </div>
    <label className="field"><span>标题（可选）</span><input value={title} maxLength={36} onChange={e => setTitle(e.target.value)} placeholder="默认使用第一条消息开头" /></label>
    <label className="field"><span>第一条消息</span><textarea rows={4} value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="描述你想让 T3 Code 做的事…" /></label>
    <button className="btn primary block" disabled={!prompt.trim() || busy} onClick={() => void submit()}>
      {busy ? <><LoaderCircle size={17} className="spin" />正在创建…</> : <><Sparkles size={17} />开始会话</>}
    </button>
  </Sheet>
}
