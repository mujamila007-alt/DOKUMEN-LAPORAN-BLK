"use client";

import { useEffect, useState } from "react";
import { Clock3, FileClock, LoaderCircle, RotateCcw, Save } from "lucide-react";
import { Modal } from "../ui";
import { formatDate, type VersionDTO } from "@/lib/document-types";

export function VersionsDialog({ open, onClose, documentId, initialVersions, onSaveVersion, onRestore }: {
  open: boolean;
  onClose: () => void;
  documentId: string;
  initialVersions: VersionDTO[];
  onSaveVersion: (note: string) => Promise<VersionDTO | null>;
  onRestore: (version: VersionDTO) => Promise<boolean>;
}) {
  const [versions, setVersions] = useState(initialVersions);
  const [selectedId, setSelectedId] = useState<string | null>(initialVersions[0]?.id ?? null);
  const [note, setNote] = useState("");
  const [loadedDocumentId, setLoadedDocumentId] = useState<string | null>(null);
  const loading = open && loadedDocumentId !== documentId;
  const [saving, setSaving] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const selected = versions.find((version) => version.id === selectedId) ?? versions[0];

  useEffect(() => {
    if (!open) return;
    let active = true;
    fetch(`/api/documents/${documentId}/versions`)
      .then((response) => response.json())
      .then((data: { versions?: VersionDTO[] }) => {
        if (active && data.versions) {
          setVersions(data.versions);
          setSelectedId(data.versions[0]?.id ?? null);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoadedDocumentId(documentId);
      });
    return () => { active = false; };
  }, [open, documentId]);

  const close = () => {
    setNote("");
    setConfirmRestore(false);
    onClose();
  };

  const save = async () => {
    setSaving(true);
    const version = await onSaveVersion(note);
    if (version) { setVersions((items) => [version, ...items]); setSelectedId(version.id); setNote(""); }
    setSaving(false);
  };
  const restore = async () => {
    if (!selected) return;
    setRestoring(true);
    const success = await onRestore(selected);
    setRestoring(false);
    if (success) close();
  };

  return (
    <Modal open={open} onClose={close} title="Riwayat versi" description="Simpan titik pemulihan sebelum revisi besar dan tinjau isi versi sebelumnya." wide>
      <div className="border-b border-[#e5e9e4] bg-[#f3f6f0] px-6 py-4 sm:px-7">
        <div className="flex flex-col gap-2 sm:flex-row">
          <input value={note} onChange={(event) => setNote(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") save(); }} placeholder="Catatan versi, contoh: Sebelum review pimpinan" className="h-10 min-w-0 flex-1 rounded-xl border border-[#d8dfd5] bg-white px-3.5 text-xs outline-none focus:border-[#3157d5]" />
          <button disabled={saving} onClick={save} className="flex h-10 items-center justify-center gap-2 rounded-xl bg-[#173f35] px-4 text-[11px] font-bold text-white disabled:opacity-50">{saving ? <LoaderCircle size={14} className="animate-spin" /> : <Save size={14} />} Simpan versi saat ini</button>
        </div>
      </div>
      <div className="grid min-h-[350px] sm:grid-cols-[260px_1fr]">
        <div className="max-h-[300px] overflow-y-auto border-b border-[#e5e9e4] p-3 sm:max-h-[440px] sm:border-b-0 sm:border-r">
          {loading ? <div className="flex items-center justify-center gap-2 py-10 text-xs text-[#829087]"><LoaderCircle size={16} className="animate-spin" /> Memuat versi…</div> : versions.length === 0 ? (
            <div className="px-4 py-10 text-center"><FileClock size={25} className="mx-auto text-[#a3ada5]" /><p className="mt-3 text-xs font-bold text-[#5f6e64]">Belum ada snapshot</p><p className="mt-2 text-[10px] leading-4 text-[#929c94]">Autosave tetap aktif. Simpan versi untuk membuat titik pemulihan bernama.</p></div>
          ) : versions.map((version) => (
            <button key={version.id} onClick={() => { setSelectedId(version.id); setConfirmRestore(false); }} className={`mb-1.5 w-full rounded-xl border p-3 text-left transition ${selected?.id === version.id ? "border-[#b7c5ef] bg-[#f0f3ff]" : "border-transparent hover:bg-[#f1f4ef]"}`}>
              <div className="flex items-start gap-2.5"><Clock3 size={14} className={`mt-0.5 shrink-0 ${selected?.id === version.id ? "text-[#3157d5]" : "text-[#8b968e]"}`} /><div><p className="text-[11px] font-bold leading-4 text-[#394a3f]">{version.note}</p><p className="mt-1 text-[9px] text-[#8c978f]">{formatDate(version.createdAt, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</p><p className="mt-1 text-[9px] text-[#a0a8a2]">{version.wordCount.toLocaleString("id-ID")} kata</p></div></div>
            </button>
          ))}
        </div>
        <div className="flex min-w-0 flex-col p-5 sm:p-6">
          {selected ? <>
            <div className="flex items-start justify-between gap-3"><div><p className="text-[9px] font-bold uppercase tracking-[0.1em] text-[#89958c]">Pratinjau versi</p><h3 className="mt-1.5 font-serif text-lg font-bold text-[#2a3c31]">{selected.title}</h3></div><button onClick={() => setConfirmRestore(true)} className="flex shrink-0 items-center gap-1.5 rounded-lg border border-[#dce2da] bg-white px-3 py-2 text-[10px] font-bold text-[#405249] hover:border-[#9eaca1]"><RotateCcw size={13} /> Pulihkan</button></div>
            <div className="mt-4 max-h-[250px] flex-1 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[#e4e8e2] bg-white p-4 font-serif text-[11px] leading-[1.75] text-[#58665d]">{selected.plainText || "Versi ini tidak memiliki teks."}</div>
            {confirmRestore && <div className="mt-3 rounded-xl border border-[#eed9ad] bg-[#fff8e9] p-3.5"><p className="text-[10px] leading-4 text-[#806327]">Isi editor akan diganti dengan versi ini. Kondisi saat ini otomatis disimpan sebagai cadangan baru.</p><div className="mt-3 flex justify-end gap-2"><button onClick={() => setConfirmRestore(false)} className="px-3 py-1.5 text-[10px] font-bold text-[#796b4b]">Batal</button><button disabled={restoring} onClick={restore} className="flex items-center gap-1.5 rounded-lg bg-[#8c681c] px-3 py-2 text-[10px] font-bold text-white disabled:opacity-50">{restoring && <LoaderCircle size={12} className="animate-spin" />} Ya, pulihkan versi</button></div></div>}
          </> : <div className="grid flex-1 place-items-center text-center text-xs text-[#8b968e]">Pilih versi untuk melihat pratinjau.</div>}
        </div>
      </div>
    </Modal>
  );
}
