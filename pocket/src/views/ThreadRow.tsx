import { ChevronRight, MessageSquareText } from 'lucide-react'
import { baseName, relativeTime, statusLabel, threadProject, threadTitle, type Thread } from '../lib/pocket'

export default function ThreadRow({ thread, onOpen }: { thread: Thread; onOpen: (t: Thread) => void }) {
  const project = threadProject(thread)
  const time = relativeTime(thread.updatedAt)
  const status = typeof thread.status === 'string' ? thread.status : ''
  return <button className="thread-row" onClick={() => onOpen(thread)}>
    <span className="thread-avatar"><MessageSquareText size={18} /></span>
    <span className="thread-body">
      <strong>{threadTitle(thread)}</strong>
      <small>{[project && baseName(project), time].filter(Boolean).join(' · ') || 'T3 Code 会话'}</small>
    </span>
    {status && <span className={`status-tag s-${status.toLowerCase()}`}>{statusLabel(status)}</span>}
    <ChevronRight size={17} className="row-chevron" />
  </button>
}
