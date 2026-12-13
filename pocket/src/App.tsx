import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { CircleAlert, CircleCheck, FolderOpen, House, MessagesSquare, MonitorSmartphone } from 'lucide-react'
import './App.css'
import { usePocket } from './lib/usePocket'
import { MAX_FILE_BYTES, errorText, extractThreadId, fileToBase64, formatBytes, isComplete, joinPath, loadConnection, saveBase64, sortThreads, threadKey, type FileEntry, type LinkStatus, type Thread } from './lib/pocket'
import HomeView from './views/HomeView'
import ThreadsView from './views/ThreadsView'
import FilesView from './views/FilesView'
import DeviceView from './views/DeviceView'
import ChatScreen from './views/ChatScreen'
import NewThreadSheet from './views/NewThreadSheet'

type Tab = 'home' | 'threads' | 'files' | 'device'
type Toast = { id: number; text: string; kind: 'ok' | 'error' }

const tabs: { id: Tab; label: string; icon: typeof House }[] = [
  { id: 'home', label: '概览', icon: House },
  { id: 'threads', label: '会话', icon: MessagesSquare },
  { id: 'files', label: '文件', icon: FolderOpen },
  { id: 'device', label: '设备', icon: MonitorSmartphone },
]
const chipText: Record<LinkStatus, string> = { online: '电脑在线', relay: '电脑离线', connecting: '连接中', idle: '未连接' }

function App() {
  const [toast, setToast] = useState<Toast | null>(null)
  const toastTimer = useRef(0)
  const notify = useCallback((text: string, kind: 'ok' | 'error' = 'ok') => {
    window.clearTimeout(toastTimer.current)
    setToast({ id: Date.now(), text, kind })
    toastTimer.current = window.setTimeout(() => setToast(null), 3200)
  }, [])

  const pocket = usePocket(notify)
  const { status, config, projects, rpc, refresh, connect, disconnect } = pocket
  const online = status === 'online'
  const threads = useMemo(() => sortThreads(pocket.threads), [pocket.threads])

  const [tab, setTab] = useState<Tab>(() => isComplete(loadConnection()) ? 'home' : 'device')
  const [activeProject, setActiveProject] = useState('')
  const [chat, setChat] = useState<Thread | null>(null)
  const [compose, setCompose] = useState<{ open: boolean; project: string }>({ open: false, project: '' })

  const [folder, setFolder] = useState('')
  const [files, setFiles] = useState<FileEntry[]>([])
  const [filesLoading, setFilesLoading] = useState(false)
  const [filesLoaded, setFilesLoaded] = useState(false)
  const [transfer, setTransfer] = useState<string | null>(null)
  const uploadInput = useRef<HTMLInputElement>(null)

  const loadFiles = useCallback(async (path: string) => {
    setFilesLoading(true)
    try {
      const rows = await rpc<FileEntry[]>('files.list', { path })
      setFolder(path)
      setFiles(Array.isArray(rows) ? rows : [])
    } catch (error) {
      notify(errorText(error), 'error')
    } finally {
      setFilesLoading(false)
      setFilesLoaded(true)
    }
  }, [rpc, notify])

  useEffect(() => { if (!online) setFilesLoaded(false) }, [online])
  useEffect(() => {
    if (tab === 'files' && online && !filesLoaded && !filesLoading) void loadFiles(activeProject)
  }, [tab, online, filesLoaded, filesLoading, activeProject, loadFiles])

  const startConnect = () => { if (isComplete(config)) connect(config); else setTab('device') }
  const selectProject = (path: string) => { setActiveProject(path); if (tab === 'files' && online) void loadFiles(path) }
  const openProjectFiles = (path: string) => { setActiveProject(path); setTab('files'); if (online) void loadFiles(path) }
  const openProjectThreads = (path: string) => { setActiveProject(path); setTab('threads') }
  const openCompose = (project?: string) => {
    if (!online) { notify('请先连接电脑', 'error'); return }
    setCompose({ open: true, project: project || activeProject })
  }
  const requestUpload = () => {
    if (!online) { notify('请先连接电脑', 'error'); return }
    uploadInput.current?.click()
  }

  async function uploadFile(file: File) {
    if (file.size > MAX_FILE_BYTES) { notify(`文件超过 8 MB 限制（${formatBytes(file.size)}）`, 'error'); return }
    const base = folder || activeProject || projects[0] || ''
    const path = base ? joinPath(base, file.name) : file.name
    setTransfer(path)
    try {
      const data = await fileToBase64(file)
      await rpc('files.write', { path, data }, 2 * 60 * 1000)
      notify(`已发送 ${file.name}`)
      if (tab === 'files') void loadFiles(folder || base)
      else setFilesLoaded(false)
    } catch (error) {
      notify(errorText(error), 'error')
    } finally {
      setTransfer(null)
    }
  }

  async function downloadFile(file: FileEntry) {
    setTransfer(file.path)
    try {
      const result = await rpc<{ name?: string; data?: string }>('files.read', { path: file.path }, 2 * 60 * 1000)
      saveBase64(result?.name || file.name, result?.data || '')
      notify(`已保存 ${result?.name || file.name}`)
    } catch (error) {
      notify(errorText(error), 'error')
    } finally {
      setTransfer(null)
    }
  }

  async function createThread(prompt: string, title: string, project: string) {
    const text = prompt.trim()
    const finalTitle = (title.trim() || text).slice(0, 36)
    const raw = await rpc('threads.new', { title: finalTitle, prompt: text, project }, 5 * 60 * 1000)
    notify('新会话已创建')
    void refresh()
    const id = extractThreadId(raw)
    if (id) setChat({ id, title: finalTitle, project })
  }

  let view
  if (tab === 'home') view = <HomeView
    status={status} room={config.room} configured={isComplete(config)} projects={projects} threads={threads} lastSync={pocket.lastSync} loading={pocket.loading} activeProject={activeProject}
    onRefresh={() => void refresh()} onConnect={startConnect} onDisconnect={disconnect} onOpenDevice={() => setTab('device')} onNewThread={openCompose} onUpload={requestUpload}
    onOpenFiles={openProjectFiles} onOpenThreads={openProjectThreads} onOpenThread={setChat} onSelectProject={setActiveProject} />
  else if (tab === 'threads') view = <ThreadsView
    threads={threads} projects={projects} activeProject={activeProject} online={online} loading={pocket.loading}
    onSelectProject={setActiveProject} onOpenThread={setChat} onRefresh={() => void refresh()} onNew={() => openCompose()} onConnect={startConnect} />
  else if (tab === 'files') view = <FilesView
    projects={projects} activeProject={activeProject} folder={folder} files={files} loading={filesLoading} transfer={transfer} online={online}
    onSelectProject={selectProject} onNavigate={path => void loadFiles(path)} onUpload={requestUpload} onDownload={f => void downloadFile(f)} onConnect={startConnect} />
  else view = <DeviceView config={config} status={status} projects={projects} onConnect={c => { if (connect(c)) setTab('home') }} onDisconnect={disconnect} notify={notify} />

  return <div className="app">
    <header className="appbar">
      <div className="brand"><span className="brand-mark"><span /></span><span className="brand-name">Pocket</span></div>
      <button className={`status-chip s-${status}`} onClick={() => setTab('device')}><i />{chipText[status]}</button>
    </header>

    <AnimatePresence mode="wait" initial={false}>
      <motion.main key={tab} className="page" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18 }}>
        {view}
      </motion.main>
    </AnimatePresence>

    <nav className="dock">
      {tabs.map(({ id, label, icon: Icon }) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined}>
        {tab === id && <motion.span layoutId="dock-pill" className="dock-pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
        <Icon size={20} /><span>{label}</span>
      </button>)}
    </nav>

    <input ref={uploadInput} type="file" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void uploadFile(f) }} />

    <NewThreadSheet open={compose.open} onClose={() => setCompose(c => ({ ...c, open: false }))} projects={projects} defaultProject={compose.project} onCreate={createThread} notify={notify} />

    <AnimatePresence>
      {chat && <ChatScreen key={threadKey(chat) || 'chat'} thread={chat} online={online} rpc={rpc} notify={notify} onClose={() => setChat(null)} />}
    </AnimatePresence>

    <AnimatePresence>
      {toast && <motion.div key={toast.id} className={`toast ${toast.kind}`} role="status" initial={{ opacity: 0, y: 16, x: '-50%' }} animate={{ opacity: 1, y: 0, x: '-50%' }} exit={{ opacity: 0, y: 10, x: '-50%' }}>
        {toast.kind === 'error' ? <CircleAlert size={16} /> : <CircleCheck size={16} />}{toast.text}
      </motion.div>}
    </AnimatePresence>
  </div>
}

export default App
