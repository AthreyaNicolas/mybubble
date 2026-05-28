/**
 * Right-side sliding drawer (desktop) / bottom sheet (mobile, via CSS).
 * Used for sun profile and planet details — both share the same chrome.
 */
import { AnimatePresence, motion } from "framer-motion";
import { ReactNode, useEffect } from "react";
import { X } from "lucide-react";

interface Props {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  subtitle?: ReactNode;
  topAccent?: string;
  children: ReactNode;
  width?: number;
}

export function Drawer({
  open, onClose, title, subtitle, topAccent, children, width = 460,
}: Props) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    if (open) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px]"
            onClick={onClose}
          />
          <motion.aside
            initial={{ x: "100%", opacity: 0.6 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: "100%", opacity: 0.6 }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            className="fixed top-0 right-0 z-50 h-full glass-strong shadow-2xl flex flex-col"
            style={{ width: `min(${width}px, 100vw)` }}
          >
            <header className="p-5 pb-3 border-b border-white/5 relative">
              {topAccent && (
                <div
                  className="absolute top-0 left-0 right-0 h-[2px]"
                  style={{ background: topAccent }}
                />
              )}
              <div className="flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  {title && (
                    <h2 className="font-display font-extrabold text-xl tracking-tight truncate">
                      {title}
                    </h2>
                  )}
                  {subtitle && (
                    <div className="text-xs text-ink-400 mt-0.5">{subtitle}</div>
                  )}
                </div>
                <button
                  onClick={onClose}
                  className="p-2 rounded-lg hover:bg-white/5 text-ink-300"
                  title="Close (Esc)"
                >
                  <X size={16} />
                </button>
              </div>
            </header>
            <div className="flex-1 overflow-y-auto p-5">{children}</div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
