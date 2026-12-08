'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { usePathname } from 'next/navigation';

const scaleInVariants = {
  hidden: { opacity: 0, scale: 0.96 },
  visible: { opacity: 1, scale: 1, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } },
};

export function FadeUp({ children, className = '', delay = 0, staggered = false }) {
  const reduced = useReducedMotion();
  const variants = {
    hidden: { opacity: 0, y: 14 },
    visible: {
      opacity: 1,
      y: 0,
      transition: reduced ? { duration: 0 } : { duration: 0.42, delay, ease: [0.22, 1, 0.36, 1] },
    },
  };
  return (
    <motion.div
      className={className}
      variants={variants}
      initial={reduced ? false : staggered ? undefined : 'hidden'}
      animate={staggered ? undefined : 'visible'}
    >
      {children}
    </motion.div>
  );
}

export function StaggerList({ children, className = '', delay = 0.07 }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduced ? false : 'hidden'}
      animate="visible"
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: reduced ? 0 : delay } },
      }}
    >
      {children}
    </motion.div>
  );
}

export function ScaleIn({ children, className = '' }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      variants={scaleInVariants}
      initial={reduced ? false : 'hidden'}
      animate="visible"
    >
      {children}
    </motion.div>
  );
}

export function PageTransition({ children }) {
  const reduced = useReducedMotion();
  const pathname = usePathname();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={pathname}
        initial={reduced ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reduced ? undefined : { opacity: 0, y: -4 }}
        transition={reduced ? { duration: 0 } : { duration: 0.3, ease: 'easeOut' }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
