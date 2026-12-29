import { useEffect, type ReactNode } from "react";
import { CloseIcon } from "./Icons";

/** Slide-in panel (from the right on desktop, from the bottom on phones). */
export default function Drawer({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open, onClose]);
  return (
    <div className={`drawer${open ? " open" : ""}`} aria-hidden={!open}>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer-panel" role="dialog" aria-modal="true" aria-label={title}>
        <div className="drawer-head">
          <h2>{title}</h2>
          <button className="icon-btn round" onClick={onClose} aria-label="Close"><CloseIcon /></button>
        </div>
        <div className="drawer-body">{open && children}</div>
      </aside>
    </div>
  );
}
