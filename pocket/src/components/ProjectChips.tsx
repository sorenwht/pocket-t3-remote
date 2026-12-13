import { Folder, Layers } from 'lucide-react'
import { baseName, samePath } from '../lib/pocket'

type Props = { projects: string[]; active: string; onSelect: (path: string) => void; allLabel?: string; counts?: Record<string, number>; total?: number }

export default function ProjectChips({ projects, active, onSelect, allLabel, counts, total }: Props) {
  return <div className="chip-row">
    {allLabel && <button className={`chip ${!active ? 'on' : ''}`} onClick={() => onSelect('')}><Layers size={13} />{allLabel}{total !== undefined && <em>{total}</em>}</button>}
    {projects.map(path => <button key={path} className={`chip ${active && samePath(active, path) ? 'on' : ''}`} onClick={() => onSelect(path)} title={path}>
      <Folder size={13} />{baseName(path)}{counts && <em>{counts[path] ?? 0}</em>}
    </button>)}
  </div>
}
