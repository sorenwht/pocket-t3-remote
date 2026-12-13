import { motion } from 'motion/react'
import type { ReactNode } from 'react'

// Staggered entrance adapted from React Bits AnimatedList by David Haz (MIT).
export default function AnimatedItem({ children, index = 0, className }: { children: ReactNode; index?: number; className?: string }) {
  return <motion.div
    className={className}
    initial={{ opacity: 0, y: 10, scale: 0.98 }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    transition={{ duration: 0.28, delay: Math.min(index, 10) * 0.035, ease: [0.22, 1, 0.36, 1] }}
  >{children}</motion.div>
}
