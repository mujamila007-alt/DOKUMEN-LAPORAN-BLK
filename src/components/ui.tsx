"use client";

import { useEffect, type ReactNode } from "react";
import { AlertCircle, Check, FileText, X } from "lucide-react";

export function Brand({ compact = false, inverse = false }: { compact?: boolean; inverse?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className={`relative grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-[13px] ${inverse ? "bg-[#d9f99d] text-[#14231c]" : "bg-[#173f35] text-white"}`}>
        <FileText size={19} strokeWidth={2.2} />
        <span className={`absolute -bottom-3 -right-3 h-6 w-6 rotate-45 ${inverse ? "bg-white/30" : "bg-[#d9f99d]/50"}`} />
      </span>
      {!compact && (
        <span className="leading-none">
          <span className={`block font-serif text-[25px] font-bold tracking-[-0.045em] ${inverse ? "text-white" : "text-[#17231e]"}`}>LBM<span className="text-[#79a825]">.</span></span>
          <span className={`mt-1 block text-[9px] font-bold uppercase tracking-[0.19em] ${inverse ? "text-white/45" : "text-[#87918b]"}`}>Laporan BLK Meulaboh · by MUJAHIID</span>
        </span>
      )}
    </div>
  );
}

export function Modal({ open, onClose, title, description, children, wide = false }: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-backdrop fixed inset-0 z-[100] flex items-end justify-center bg-[#0c1712]/55 p-0 backdrop-blur-[5px] sm:items-center sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="modal-title" className={`modal-panel max-h-[92vh] w-full overflow-y-auto rounded-t-[26px] bg-[#fbfcfa] shadow-2xl sm:rounded-[24px] ${wide ? "sm:max-w-3xl" : "sm:max-w-lg"}`}>
        <div className="flex items-start justify-between gap-5 border-b border-[#e5e9e4] px-6 py-5 sm:px-7">
          <div>
            <h2 id="modal-title" className="font-serif text-[23px] font-bold tracking-[-0.025em] text-[#18251f]">{title}</h2>
            {description && <p className="mt-1.5 max-w-xl text-[13px] leading-5 text-[#738078]">{description}</p>}
          </div>
          <button onClick={onClose} aria-label="Tutup dialog" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[#6c7770] transition hover:bg-[#edf0eb] hover:text-[#17231e]"><X size={18} /></button>
        </div>
        {children}
      </section>
    </div>
  );
}

export function ConfirmDialog({ open, title, description, confirmLabel, onConfirm, onClose, busy = false }: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
  busy?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} description={description}>
      <div className="flex flex-col-reverse gap-2 px-6 py-6 sm:flex-row sm:justify-end sm:px-7">
        <button onClick={onClose} className="rounded-xl border border-[#dfe4dd] bg-white px-4 py-2.5 text-sm font-semibold text-[#4e5c54] transition hover:bg-[#f4f6f2]">Batal</button>
        <button disabled={busy} onClick={onConfirm} className="rounded-xl bg-[#b83a32] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#9e302a] disabled:opacity-60">{busy ? "Memproses…" : confirmLabel}</button>
      </div>
    </Modal>
  );
}

export type ToastState = { id: number; message: string; type: "success" | "error" } | null;

export function Toast({ toast, onClose }: { toast: ToastState; onClose: () => void }) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onClose, 3600);
    return () => window.clearTimeout(timer);
  }, [toast, onClose]);
  if (!toast) return null;
  return (
    <div className="toast-enter fixed bottom-5 left-1/2 z-[150] flex w-[calc(100%-32px)] max-w-md -translate-x-1/2 items-center gap-3 rounded-2xl border border-white/10 bg-[#17251f] px-4 py-3.5 text-sm font-medium text-white shadow-[0_18px_60px_rgba(10,25,18,0.3)]">
      <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${toast.type === "success" ? "bg-[#d9f99d] text-[#264015]" : "bg-[#ffb4a8] text-[#7d2118]"}`}>
        {toast.type === "success" ? <Check size={15} strokeWidth={3} /> : <AlertCircle size={15} />}
      </span>
      <span className="flex-1">{toast.message}</span>
      <button onClick={onClose} aria-label="Tutup notifikasi" className="text-white/50 hover:text-white"><X size={16} /></button>
    </div>
  );
}

export function StatusBadge({ status }: { status: "draft" | "review" | "final" }) {
  const config = {
    draft: { label: "Draf", className: "bg-[#f0f1ed] text-[#68736c] border-[#e0e4de]" },
    review: { label: "Ditinjau", className: "bg-[#fff4d9] text-[#8b5d0b] border-[#f2e2b9]" },
    final: { label: "Final", className: "bg-[#e6f4eb] text-[#267049] border-[#d1e8d8]" },
  }[status];
  return <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.07em] ${config.className}`}><span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />{config.label}</span>;
}
