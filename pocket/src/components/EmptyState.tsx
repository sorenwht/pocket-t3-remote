import type { ReactNode } from 'react'

type Props = { icon: ReactNode; title: string; text: string; action?: { label: string; onClick: () => void } }

export default function EmptyState({ icon, title, text, action }: Props) {
  return <div className="empty">
    <div className="empty-art"><span className="empty-ring" /><span className="empty-icon">{icon}</span></div>
    <strong>{title}</strong>
    <p>{text}</p>
    {action && <button className="btn soft" onClick={action.onClick}>{action.label}</button>}
  </div>
}
