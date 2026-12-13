import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'

type Props = { open: boolean; onClose: () => void; title: string; subtitle?: string; children: ReactNode }

export default function Sheet({ open, onClose, title, subtitle, children }: Props) {
  return <AnimatePresence>
    {open && <motion.div className="sheet-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 32, stiffness: 340 }}
        onClick={e => e.stopPropagation()}
      >
        <div className="sheet-grip" />
        <div className="sheet-head">
          <div><h3>{title}</h3>{subtitle && <p>{subtitle}</p>}</div>
          <button className="icon-btn soft" onClick={onClose} aria-label="关闭"><X size={18} /></button>
        </div>
        {children}
      </motion.div>
    </motion.div>}
  </AnimatePresence>
}
