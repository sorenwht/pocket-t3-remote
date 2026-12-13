import type { CSSProperties } from 'react'
import './ShinyText.css'

type Props = { text: string; disabled?: boolean; speed?: number; className?: string }

// Adapted from React Bits ShinyText by David Haz (MIT).
export default function ShinyText({ text, disabled = false, speed = 2.6, className = '' }: Props) {
  return <span className={`shiny-text ${disabled ? 'disabled' : ''} ${className}`} style={{ animationDuration: `${speed}s` } as CSSProperties}>{text}</span>
}
