import { Fragment, useMemo } from 'react'
import { ChevronRight, CornerLeftUp, Download, FileCode, FileImage, FileText, Folder, FolderOpen, LoaderCircle, RefreshCw, Upload } from 'lucide-react'
import AnimatedItem from '../components/AnimatedItem'
import EmptyState from '../components/EmptyState'
import ProjectChips from '../components/ProjectChips'
import { baseName, joinPath, parentOf, rootOf, samePath, type FileEntry } from '../lib/pocket'

type Props = {
  projects: string[]; activeProject: string; folder: string; files: FileEntry[]; loading: boolean; transfer: string | null; online: boolean
  onSelectProject: (p: string) => void; onNavigate: (p: string) => void; onUpload: () => void; onDownload: (f: FileEntry) => void; onConnect: () => void
}

const CODE = /\.(tsx?|jsx?|mjs|cjs|json|py|rs|go|java|kt|c|cpp|h|cs|rb|php|sh|ps1|ya?ml|toml|css|scss|html|md|sql|vue|svelte)$/i
const IMAGE = /\.(png|jpe?g|gif|webp|svg|bmp|ico|avif)$/i

function FileIcon({ entry }: { entry: FileEntry }) {
  if (entry.directory) return <Folder size={18} />
  if (IMAGE.test(entry.name)) return <FileImage size={18} />
  if (CODE.test(entry.name)) return <FileCode size={18} />
  return <FileText size={18} />
}

export default function FilesView(p: Props) {
  const current = p.folder || p.activeProject || p.projects[0] || ''
  const root = rootOf(current, p.projects) || current
  const atRoot = !current || p.projects.some(r => samePath(r, current))
  const crumbs = useMemo(() => {
    if (!root || !current) return []
    let acc = root
    return current.slice(root.length).split(/[\\/]/).filter(Boolean).map(name => { acc = joinPath(acc, name); return { name, path: acc } })
  }, [root, current])
  const sorted = useMemo(() => [...p.files].sort((a, b) => a.directory === b.directory ? a.name.localeCompare(b.name, 'zh-CN', { numeric: true }) : a.directory ? -1 : 1), [p.files])
  const uploading = Boolean(p.transfer) && !p.files.some(f => f.path === p.transfer)

  return <>
    <div className="page-head">
      <div><h2>文件</h2><p>只能访问授权的项目目录 · 单个文件不超过 8 MB</p></div>
      <button className="icon-btn soft" onClick={() => p.onNavigate(p.folder)} disabled={!p.online || p.loading} aria-label="刷新目录"><RefreshCw size={18} className={p.loading ? 'spin' : ''} /></button>
    </div>
    {p.projects.length > 0 && <ProjectChips projects={p.projects} active={rootOf(current, p.projects) || ''} onSelect={p.onSelectProject} />}
    <div className="path-bar">
      <button className="icon-btn soft sm" disabled={atRoot || p.loading || !p.online} onClick={() => p.onNavigate(parentOf(current))} aria-label="上一级"><CornerLeftUp size={16} /></button>
      <div className="crumbs">
        <button onClick={() => p.onNavigate(root)} disabled={!p.online}>{root ? baseName(root) : '电脑'}</button>
        {crumbs.map(c => <Fragment key={c.path}><ChevronRight size={13} /><button onClick={() => p.onNavigate(c.path)}>{c.name}</button></Fragment>)}
      </div>
    </div>
    <button className="upload-zone" onClick={p.onUpload} disabled={!p.online || Boolean(p.transfer)}>
      <span className="upload-icon">{uploading ? <LoaderCircle size={20} className="spin" /> : <Upload size={20} />}</span>
      <span className="upload-copy"><strong>{uploading ? '正在发送到电脑…' : '发送文件到电脑'}</strong><small>保存到 {current ? baseName(current) : '默认目录'}</small></span>
      <ChevronRight size={17} className="row-chevron" />
    </button>
    <div className="list-card">
      {p.loading && !p.files.length ? [0, 1, 2, 3].map(i => <div key={i} className="skeleton-row"><span /><span /></div>)
        : sorted.length ? sorted.map((f, i) => <AnimatedItem key={f.path} index={i}>
          <button className="file-row" onClick={() => f.directory ? p.onNavigate(f.path) : p.onDownload(f)} disabled={Boolean(p.transfer)}>
            <span className={`file-icon ${f.directory ? 'dir' : ''}`}><FileIcon entry={f} /></span>
            <span className="thread-body"><strong>{f.name}</strong><small>{f.directory ? '文件夹' : '点按下载到手机'}</small></span>
            {p.transfer === f.path ? <LoaderCircle size={17} className="spin row-chevron" /> : f.directory ? <ChevronRight size={17} className="row-chevron" /> : <Download size={17} className="row-chevron" />}
          </button>
        </AnimatedItem>)
        : !p.online ? <EmptyState icon={<FolderOpen size={22} />} title="电脑未连接" text="连接后可以浏览电脑上的项目文件，并在手机和电脑之间互传。" action={{ label: '连接电脑', onClick: p.onConnect }} />
        : <EmptyState icon={<FolderOpen size={22} />} title="文件夹是空的" text="可以从手机发送一个文件到这里。" action={{ label: '发送文件', onClick: p.onUpload }} />}
    </div>
  </>
}
