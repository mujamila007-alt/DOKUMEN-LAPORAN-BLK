"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  Archive, ArchiveRestore, ArrowRight, ArrowUpRight, CheckCircle2, ChevronDown, Clock3,
  Copy, Download, FileCheck2, FileText, Folder, FolderPlus, History, LayoutGrid, List,
  LoaderCircle, Menu, MoreHorizontal, Plus, Search, Star, Trash2, X,
} from "lucide-react";
import { Brand, ConfirmDialog, Modal, StatusBadge, Toast, type ToastState } from "./ui";
import { NewDocumentDialog } from "./new-document-dialog";
import { formatDate, relativeDate, type ActivityDTO, type DocumentDTO, type DocumentStatus, type FolderDTO } from "@/lib/document-types";

type View = "all" | "favorites" | "archived";
type Layout = "grid" | "list";

const LAYOUT_STORAGE_KEY = "lembar-library-layout";
const LAYOUT_CHANGE_EVENT = "lbm-library-layout-change";

function subscribeToLayoutChanges(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(LAYOUT_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(LAYOUT_CHANGE_EVENT, onChange);
  };
}

function getLayoutSnapshot(): Layout {
  return window.localStorage.getItem(LAYOUT_STORAGE_KEY) === "list" ? "list" : "grid";
}

function getServerLayoutSnapshot(): Layout {
  return "grid";
}

export function Workspace({ initialDocuments, initialFolders, initialActivities, initialNow }: {
  initialDocuments: DocumentDTO[];
  initialFolders: FolderDTO[];
  initialActivities: ActivityDTO[];
  initialNow: number;
}) {
  const [documents, setDocuments] = useState(initialDocuments);
  const [folders, setFolders] = useState(initialFolders);
  const [activities, setActivities] = useState(initialActivities);
  const [view, setView] = useState<View>("all");
  const [folderId, setFolderId] = useState("all");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | DocumentStatus>("all");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState("updated");
  const layout = useSyncExternalStore(subscribeToLayoutChanges, getLayoutSnapshot, getServerLayoutSnapshot);
  const setLayout = (nextLayout: Layout) => {
    window.localStorage.setItem(LAYOUT_STORAGE_KEY, nextLayout);
    window.dispatchEvent(new Event(LAYOUT_CHANGE_EVENT));
  };
  const [newDocumentOpen, setNewDocumentOpen] = useState(false);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentDTO | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);
  const [folderName, setFolderName] = useState("");
  const [folderDescription, setFolderDescription] = useState("");
  const [folderColor, setFolderColor] = useState("#3157d5");
  const [folderBusy, setFolderBusy] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const toastIdRef = useRef(0);

  const notify = (message: string, type: "success" | "error" = "success") => {
    toastIdRef.current += 1;
    setToast({ id: toastIdRef.current, message, type });
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "/" && !(event.target instanceof HTMLInputElement) && !(event.target instanceof HTMLTextAreaElement)) {
        event.preventDefault(); searchRef.current?.focus();
      }
      if (event.key === "Escape" && document.activeElement === searchRef.current) { setQuery(""); searchRef.current?.blur(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const activeDocuments = documents.filter((doc) => !doc.isArchived);
  const categories = Array.from(new Set(activeDocuments.map((doc) => doc.category))).sort();
  const stats = {
    total: activeDocuments.length,
    review: activeDocuments.filter((doc) => doc.status === "review").length,
    final: activeDocuments.filter((doc) => doc.status === "final").length,
    week: activeDocuments.filter((doc) => initialNow - Date.parse(doc.updatedAt) < 7 * 86400000).length,
    words: activeDocuments.reduce((sum, doc) => sum + doc.wordCount, 0),
  };

  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("id");
    const result = documents.filter((doc) => {
      if (view === "archived" ? !doc.isArchived : doc.isArchived) return false;
      if (view === "favorites" && !doc.isFavorite) return false;
      if (folderId !== "all" && doc.folderId !== folderId) return false;
      if (status !== "all" && doc.status !== status) return false;
      if (category !== "all" && doc.category !== category) return false;
      if (normalized) {
        const haystack = [doc.title, doc.summary, doc.documentNumber, doc.author, doc.department, doc.plainText, ...doc.tags].join(" ").toLocaleLowerCase("id");
        if (!haystack.includes(normalized)) return false;
      }
      return true;
    });
    return result.sort((a, b) => {
      if (sort === "title") return a.title.localeCompare(b.title, "id");
      if (sort === "created") return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (sort === "words") return b.wordCount - a.wordCount;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [documents, view, folderId, status, category, query, sort]);

  const patchDocument = async (doc: DocumentDTO, patch: Partial<DocumentDTO>, message: string) => {
    setDocuments((items) => items.map((item) => item.id === doc.id ? { ...item, ...patch } : item));
    try {
      const response = await fetch(`/api/documents/${doc.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
      const data = await response.json() as { document?: DocumentDTO; error?: string };
      if (!response.ok || !data.document) throw new Error(data.error);
      setDocuments((items) => items.map((item) => item.id === doc.id ? data.document! : item));
      notify(message);
    } catch (error) {
      setDocuments((items) => items.map((item) => item.id === doc.id ? doc : item));
      notify(error instanceof Error ? error.message : "Perubahan gagal disimpan.", "error");
    }
  };

  const duplicateDocument = async (doc: DocumentDTO) => {
    setMenuId(null);
    try {
      const response = await fetch("/api/documents", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ duplicateId: doc.id }) });
      const data = await response.json() as { document?: DocumentDTO; error?: string };
      if (!response.ok || !data.document) throw new Error(data.error);
      setDocuments((items) => [data.document!, ...items]);
      notify("Salinan dokumen berhasil dibuat.");
    } catch (error) { notify(error instanceof Error ? error.message : "Dokumen gagal diduplikasi.", "error"); }
  };

  const deleteDocument = async () => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    try {
      const response = await fetch(`/api/documents/${deleteTarget.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Dokumen gagal dihapus.");
      setDocuments((items) => items.filter((item) => item.id !== deleteTarget.id));
      setActivities((items) => items.filter((item) => item.documentId !== deleteTarget.id));
      setDeleteTarget(null);
      notify("Dokumen dan riwayat versinya telah dihapus.");
    } catch (error) { notify(error instanceof Error ? error.message : "Dokumen gagal dihapus.", "error"); }
    finally { setDeleteBusy(false); }
  };

  const downloadText = (doc: DocumentDTO) => {
    const blob = new Blob([`${doc.title}\n${doc.documentNumber}\n\n${doc.plainText}`], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = `${doc.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.txt`; anchor.click();
    URL.revokeObjectURL(url); setMenuId(null); notify("Berkas teks berhasil diunduh.");
  };

  const createFolder = async () => {
    if (!folderName.trim()) return;
    setFolderBusy(true);
    try {
      const response = await fetch("/api/folders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: folderName, description: folderDescription, color: folderColor }) });
      const data = await response.json() as { folder?: FolderDTO; error?: string };
      if (!response.ok || !data.folder) throw new Error(data.error);
      setFolders((items) => [...items, data.folder!].sort((a, b) => a.name.localeCompare(b.name)));
      setNewFolderOpen(false); setFolderName(""); setFolderDescription(""); notify("Folder baru berhasil dibuat.");
    } catch (error) { notify(error instanceof Error ? error.message : "Folder gagal dibuat.", "error"); }
    finally { setFolderBusy(false); }
  };

  const selectView = (next: View) => { setView(next); setFolderId("all"); setMobileMenu(false); };
  const selectFolder = (id: string) => { setView("all"); setFolderId(id); setMobileMenu(false); };
  const resetFilters = () => { setQuery(""); setStatus("all"); setCategory("all"); setFolderId("all"); setView("all"); };
  const titleByView = view === "favorites" ? "Dokumen favorit" : view === "archived" ? "Arsip dokumen" : folderId !== "all" ? folders.find((folder) => folder.id === folderId)?.name ?? "Dokumen" : "Semua dokumen";

  const renderDocumentMenu = (doc: DocumentDTO) => menuId === doc.id && (
    <>
      <button aria-label="Tutup menu" className="fixed inset-0 z-30 cursor-default" onClick={() => setMenuId(null)} />
      <div className="menu-enter absolute right-0 top-9 z-40 w-52 overflow-hidden rounded-xl border border-[#e0e5de] bg-white p-1.5 text-left shadow-[0_16px_45px_rgba(20,35,28,0.16)]">
        <button onClick={() => duplicateDocument(doc)} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-medium text-[#46544b] hover:bg-[#f3f5f1]"><Copy size={14} /> Buat salinan</button>
        <button onClick={() => downloadText(doc)} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-medium text-[#46544b] hover:bg-[#f3f5f1]"><Download size={14} /> Unduh teks (.txt)</button>
        <button onClick={() => { setMenuId(null); patchDocument(doc, { isArchived: !doc.isArchived }, doc.isArchived ? "Dokumen dikeluarkan dari arsip." : "Dokumen dipindahkan ke arsip."); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-medium text-[#46544b] hover:bg-[#f3f5f1]">{doc.isArchived ? <ArchiveRestore size={14} /> : <Archive size={14} />}{doc.isArchived ? "Keluarkan dari arsip" : "Pindahkan ke arsip"}</button>
        <div className="my-1 h-px bg-[#edf0eb]" />
        <button onClick={() => { setMenuId(null); setDeleteTarget(doc); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-medium text-[#b44339] hover:bg-[#fff2ef]"><Trash2 size={14} /> Hapus permanen</button>
      </div>
    </>
  );

  const sidebarContent = (
    <>
      <div className="flex h-[86px] items-center px-6"><Brand inverse /></div>
      <div className="px-4">
        <button onClick={() => { setNewDocumentOpen(true); setMobileMenu(false); }} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#d9f99d] px-4 py-3 text-[13px] font-bold text-[#193326] transition hover:bg-[#ccf784]"><Plus size={17} strokeWidth={2.5} /> Dokumen baru</button>
        <Link href="/sk-penyelenggara" className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 px-4 py-3 text-[12px] font-semibold text-white/80 transition hover:bg-white/10 hover:text-white"><FileCheck2 size={16}/> SK Penyelenggara</Link>
        <Link href="/daftar-hadir-instruktur" className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 px-4 py-3 text-[12px] font-semibold text-white/80 transition hover:bg-white/10 hover:text-white"><FileText size={16}/> Daftar Hadir Instruktur</Link>
        <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.035] p-2">
          <p className="px-2 pb-1 pt-1 text-[9px] font-bold uppercase tracking-[0.16em] text-white/35">SK Non Batch</p>
          <Link href="/sk-instruktur" className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[11px] font-semibold text-white/75 transition hover:bg-white/10 hover:text-white"><FileText size={14}/> SK Instruktur</Link>
          <Link href="/sk-produktivitas" className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[11px] font-semibold text-white/75 transition hover:bg-white/10 hover:text-white"><FileText size={14}/> SK Produktivitas</Link>
          <Link href="/sk-softskill" className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[11px] font-semibold text-white/75 transition hover:bg-white/10 hover:text-white"><FileText size={14}/> SK Soft Skill</Link>
          <Link href="/sk-dudi" className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[11px] font-semibold text-white/75 transition hover:bg-white/10 hover:text-white"><FileText size={14}/> SK DUDI / Industri</Link>
        </div>
      </div>
      <nav className="mt-7 px-3">
        <p className="mb-2 px-3 text-[9px] font-bold uppercase tracking-[0.18em] text-white/35">Ruang kerja</p>
        {([
          { id: "all" as View, label: "Semua dokumen", icon: FileText, count: activeDocuments.length },
          { id: "favorites" as View, label: "Favorit", icon: Star, count: activeDocuments.filter((doc) => doc.isFavorite).length },
          { id: "archived" as View, label: "Arsip", icon: Archive, count: documents.filter((doc) => doc.isArchived).length },
        ]).map((item) => (
          <button key={item.id} onClick={() => selectView(item.id)} className={`mb-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[12px] font-semibold transition ${view === item.id && folderId === "all" ? "bg-white/10 text-white" : "text-white/55 hover:bg-white/[0.06] hover:text-white"}`}>
            <item.icon size={16} /><span className="flex-1 text-left">{item.label}</span><span className="text-[10px] tabular-nums opacity-60">{item.count}</span>
          </button>
        ))}
      </nav>
      <div className="mt-6 px-3">
        <div className="mb-2 flex items-center justify-between px-3">
          <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-white/35">Folder</p>
          <button onClick={() => setNewFolderOpen(true)} aria-label="Buat folder" className="text-white/40 transition hover:text-[#d9f99d]"><FolderPlus size={15} /></button>
        </div>
        <div className="max-h-[280px] space-y-1 overflow-y-auto">
          {folders.map((folder) => (
            <button key={folder.id} onClick={() => selectFolder(folder.id)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[12px] font-medium transition ${folderId === folder.id ? "bg-white/10 text-white" : "text-white/55 hover:bg-white/[0.06] hover:text-white"}`}>
              <span className="h-2 w-2 shrink-0 rounded-[3px]" style={{ backgroundColor: folder.color }} /><span className="flex-1 truncate text-left">{folder.name}</span><span className="text-[10px] opacity-50">{activeDocuments.filter((doc) => doc.folderId === folder.id).length}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="mt-auto p-5">
        <div className="rounded-2xl border border-white/[0.08] bg-white/[0.045] p-4">
          <div className="flex items-center gap-2 text-[#d9f99d]"><FileCheck2 size={15} /><span className="text-[10px] font-bold uppercase tracking-[0.1em]">Arsip tertata</span></div>
          <p className="mt-3 font-serif text-2xl font-bold text-white">{stats.words.toLocaleString("id-ID")} <span className="text-sm font-normal text-white/45">kata</span></p>
          <p className="mt-1 text-[10px] leading-4 text-white/40">tersimpan dalam {stats.total} dokumen aktif</p>
        </div>
        <div className="mt-5 flex items-center gap-3 px-1">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-[#3157d5] text-[10px] font-bold text-white">AD</span>
          <div className="min-w-0"><p className="truncate text-[11px] font-semibold text-white/80">Administrator</p><p className="text-[9px] text-white/35">Ruang kerja utama</p></div>
        </div>
      </div>
    </>
  );

  return (
    <div className="min-h-[calc(100vh-44px)] bg-[#f5f6f2] text-[#1d2b23]">
      <aside className="fixed bottom-11 left-0 top-0 z-40 hidden w-[252px] flex-col bg-[#142b23] lg:flex">{sidebarContent}</aside>
      {mobileMenu && <button aria-label="Tutup navigasi" onClick={() => setMobileMenu(false)} className="fixed inset-0 z-50 bg-[#0c1712]/50 backdrop-blur-sm lg:hidden" />}
      <aside className={`fixed bottom-11 left-0 top-0 z-[60] flex w-[270px] flex-col bg-[#142b23] transition-transform duration-300 lg:hidden ${mobileMenu ? "translate-x-0" : "-translate-x-full"}`}>
        <button onClick={() => setMobileMenu(false)} className="absolute right-3 top-6 z-10 grid h-8 w-8 place-items-center rounded-full text-white/60 hover:bg-white/10"><X size={18} /></button>{sidebarContent}
      </aside>

      <main className="lg:pl-[252px]">
        <header className="sticky top-0 z-30 flex h-[74px] items-center gap-4 border-b border-[#e3e7e0] bg-[#f5f6f2]/90 px-4 backdrop-blur-xl sm:px-7 lg:px-9">
          <button onClick={() => setMobileMenu(true)} className="grid h-10 w-10 place-items-center rounded-xl border border-[#dfe4dc] bg-white lg:hidden"><Menu size={19} /></button>
          <div className="relative w-full max-w-[460px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8a948d]" size={17} />
            <input ref={searchRef} value={query} onChange={(event) => setQuery(event.target.value)} className="h-11 w-full rounded-xl border border-[#dfe4dc] bg-white pl-10 pr-12 text-[13px] outline-none transition placeholder:text-[#9aa39d] focus:border-[#9cab9e] focus:ring-3 focus:ring-[#173f35]/5" placeholder="Cari judul, isi, nomor, atau label…" />
            <kbd className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md border border-[#e0e4dd] bg-[#f7f8f5] px-1.5 py-0.5 text-[10px] text-[#8a948d]">/</kbd>
          </div>
          <div className="ml-auto hidden items-center gap-2 text-[11px] text-[#7e8981] md:flex"><span className="h-2 w-2 rounded-full bg-[#72a942]" />Tersimpan di PostgreSQL</div>
          <button onClick={() => setNewDocumentOpen(true)} className="hidden h-10 items-center gap-2 rounded-xl bg-[#173f35] px-4 text-xs font-bold text-white transition hover:bg-[#0e3028] sm:flex"><Plus size={15} /> Baru</button>
        </header>

        <div className="mx-auto max-w-[1540px] px-4 py-7 sm:px-7 lg:px-9 lg:py-9">
          <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#7c8b81]">{new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date())}</p>
              <h1 className="mt-2 font-serif text-[34px] font-bold leading-tight tracking-[-0.04em] text-[#17251e] sm:text-[40px]">Selamat datang kembali.</h1>
              <p className="mt-2 text-[13px] text-[#738077]">Kelola laporan, perbarui isi, dan jaga setiap versi dalam satu ruang.</p>
            </div>
            <button onClick={() => setNewDocumentOpen(true)} className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#d8ded5] bg-white px-4 py-3 text-xs font-bold text-[#31453a] shadow-sm transition hover:border-[#aebbae] sm:hidden"><Plus size={16} /> Buat dokumen</button>
          </section>

          <section className="mt-7 grid grid-cols-2 gap-3 xl:grid-cols-4">
            {[
              { label: "Dokumen aktif", value: stats.total, note: `${folders.length} folder terorganisasi`, icon: FileText, tone: "bg-[#e8edff] text-[#3157d5]" },
              { label: "Perlu ditinjau", value: stats.review, note: "Menunggu pemeriksaan", icon: Clock3, tone: "bg-[#fff2d9] text-[#ad771c]" },
              { label: "Dokumen final", value: stats.final, note: `${stats.total ? Math.round(stats.final / stats.total * 100) : 0}% dari dokumen aktif`, icon: CheckCircle2, tone: "bg-[#e4f3e9] text-[#318157]" },
              { label: "Aktif pekan ini", value: stats.week, note: "Dokumen yang diperbarui", icon: History, tone: "bg-[#f0eafd] text-[#7951ae]" },
            ].map((item) => (
              <div key={item.label} className="group rounded-2xl border border-[#e1e6de] bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(24,42,32,0.06)] sm:p-5">
                <div className="flex items-start justify-between"><span className={`grid h-9 w-9 place-items-center rounded-xl ${item.tone}`}><item.icon size={17} /></span><ArrowUpRight size={14} className="text-[#b4bdb5] opacity-0 transition group-hover:opacity-100" /></div>
                <p className="mt-4 font-serif text-[28px] font-bold leading-none tabular-nums">{item.value}</p>
                <p className="mt-2 text-[11px] font-bold text-[#4b5c51] sm:text-xs">{item.label}</p><p className="mt-1 hidden text-[10px] text-[#909a92] sm:block">{item.note}</p>
              </div>
            ))}
          </section>

          <div className="mt-8 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_290px]">
            <section className="min-w-0">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div><h2 className="font-serif text-[23px] font-bold tracking-[-0.025em]">{titleByView}</h2><p className="mt-1 text-[11px] text-[#869189]">{filtered.length} dari {view === "archived" ? documents.filter((doc) => doc.isArchived).length : activeDocuments.length} dokumen ditampilkan</p></div>
                <div className="flex items-center gap-2">
                  <div className="flex rounded-xl border border-[#dfe4dc] bg-white p-1">
                    <button aria-label="Tampilan grid" onClick={() => setLayout("grid")} className={`grid h-8 w-8 place-items-center rounded-lg transition ${layout === "grid" ? "bg-[#e9eee8] text-[#254234]" : "text-[#8a958d] hover:text-[#33473b]"}`}><LayoutGrid size={15} /></button>
                    <button aria-label="Tampilan tabel" onClick={() => setLayout("list")} className={`grid h-8 w-8 place-items-center rounded-lg transition ${layout === "list" ? "bg-[#e9eee8] text-[#254234]" : "text-[#8a958d] hover:text-[#33473b]"}`}><List size={16} /></button>
                  </div>
                  <label className="relative"><select value={sort} onChange={(event) => setSort(event.target.value)} className="h-10 appearance-none rounded-xl border border-[#dfe4dc] bg-white pl-3 pr-8 text-[11px] font-semibold outline-none"><option value="updated">Terbaru diubah</option><option value="created">Terbaru dibuat</option><option value="title">Judul A–Z</option><option value="words">Terbanyak kata</option></select><ChevronDown size={13} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7b877e]" /></label>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2 border-b border-[#e0e5dd] pb-5">
                <label className="relative"><select value={status} onChange={(event) => setStatus(event.target.value as "all" | DocumentStatus)} className="h-9 appearance-none rounded-lg border border-[#dfe4dc] bg-white pl-3 pr-8 text-[11px] font-medium text-[#5b6960] outline-none"><option value="all">Semua status</option><option value="draft">Draf</option><option value="review">Ditinjau</option><option value="final">Final</option></select><ChevronDown size={12} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7b877e]" /></label>
                <label className="relative"><select value={category} onChange={(event) => setCategory(event.target.value)} className="h-9 max-w-[190px] appearance-none rounded-lg border border-[#dfe4dc] bg-white pl-3 pr-8 text-[11px] font-medium text-[#5b6960] outline-none"><option value="all">Semua kategori</option>{categories.map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={12} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7b877e]" /></label>
                {(query || status !== "all" || category !== "all" || folderId !== "all") && <button onClick={resetFilters} className="flex items-center gap-1.5 rounded-lg px-3 text-[11px] font-semibold text-[#52695b] hover:bg-[#e9ede7]"><X size={13} /> Reset filter</button>}
              </div>

              {filtered.length === 0 ? (
                <div className="mt-5 grid min-h-[350px] place-items-center rounded-2xl border border-dashed border-[#d5dcd2] bg-white/50 p-8 text-center">
                  <div><span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#e9eee7] text-[#748379]"><Search size={23} /></span><h3 className="mt-4 font-serif text-xl font-bold">Tidak ada dokumen yang cocok</h3><p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-[#7f8b82]">Coba kata kunci lain atau hapus filter. Dokumen arsip tidak ikut ditampilkan pada tampilan utama.</p><button onClick={resetFilters} className="mt-5 rounded-xl bg-[#173f35] px-4 py-2.5 text-xs font-bold text-white">Tampilkan semua dokumen</button></div>
                </div>
              ) : layout === "grid" ? (
                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  {filtered.map((doc) => {
                    const folder = folders.find((item) => item.id === doc.folderId);
                    return (
                      <article key={doc.id} className="doc-card group relative flex min-h-[265px] flex-col rounded-2xl border border-[#e0e5dd] bg-white p-5 transition-all hover:-translate-y-1 hover:border-[#c5cec2] hover:shadow-[0_16px_36px_rgba(24,42,32,0.07)]">
                        <div className="flex items-start justify-between gap-3">
                          <Link href={`/documents/${doc.id}`} className="flex min-w-0 items-center gap-3">
                            <span className="relative grid h-10 w-9 shrink-0 place-items-center rounded-lg border border-[#dfe5db] bg-[#f4f7f1] text-[#4b6656]"><FileText size={17} /><span className="absolute right-0 top-0 h-2.5 w-2.5 rounded-bl-md border-b border-l border-[#dfe5db] bg-white" /></span>
                            <div className="min-w-0"><p className="truncate text-[9px] font-bold uppercase tracking-[0.1em] text-[#89938c]">{doc.category}</p><p className="mt-1 truncate text-[10px] text-[#a0a8a2]">{doc.documentNumber || "Belum bernomor"}</p></div>
                          </Link>
                          <div className="relative flex shrink-0 items-center gap-1">
                            <button aria-label={doc.isFavorite ? "Hapus dari favorit" : "Tambah ke favorit"} onClick={() => patchDocument(doc, { isFavorite: !doc.isFavorite }, doc.isFavorite ? "Dihapus dari favorit." : "Ditambahkan ke favorit.")} className={`grid h-8 w-8 place-items-center rounded-lg transition ${doc.isFavorite ? "text-[#d59a22]" : "text-[#a6afa8] hover:bg-[#f2f4ef] hover:text-[#d59a22]"}`}><Star size={16} fill={doc.isFavorite ? "currentColor" : "none"} /></button>
                            <button aria-label="Menu dokumen" onClick={() => setMenuId(menuId === doc.id ? null : doc.id)} className="grid h-8 w-8 place-items-center rounded-lg text-[#87928a] hover:bg-[#f2f4ef]"><MoreHorizontal size={17} /></button>{renderDocumentMenu(doc)}
                          </div>
                        </div>
                        <Link href={`/documents/${doc.id}`} className="mt-5 block"><h3 className="font-serif text-[19px] font-bold leading-[1.28] tracking-[-0.02em] text-[#213229] transition group-hover:text-[#3157d5]">{doc.title}</h3><p className="mt-2 line-clamp-2 text-[11px] leading-[1.65] text-[#7a867d]">{doc.summary}</p></Link>
                        <div className="mt-3 flex flex-wrap gap-1.5">{doc.tags.slice(0, 3).map((tag) => <span key={tag} className="rounded-md bg-[#f2f4ef] px-2 py-1 text-[9px] font-semibold text-[#758178]">#{tag}</span>)}</div>
                        <div className="mt-auto flex items-end justify-between gap-3 border-t border-[#edf0eb] pt-4">
                          <div className="min-w-0"><div className="flex items-center gap-1.5 text-[10px] text-[#87928a]"><Folder size={11} style={{ color: folder?.color }} /><span className="truncate">{folder?.name || "Tanpa folder"}</span></div><p className="mt-1.5 text-[9px] text-[#a0a9a2]">{relativeDate(doc.updatedAt)} · {doc.wordCount.toLocaleString("id-ID")} kata</p></div><StatusBadge status={doc.status} />
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-5 overflow-x-auto rounded-2xl border border-[#e0e5dd] bg-white">
                  <table className="w-full min-w-[760px] border-collapse text-left">
                    <thead><tr className="border-b border-[#e7ebe5] text-[9px] font-bold uppercase tracking-[0.11em] text-[#8b958e]"><th className="px-5 py-3.5">Dokumen</th><th className="px-4 py-3.5">Folder</th><th className="px-4 py-3.5">Status</th><th className="px-4 py-3.5">Diperbarui</th><th className="w-16 px-4 py-3.5" /></tr></thead>
                    <tbody>{filtered.map((doc) => { const folder = folders.find((item) => item.id === doc.folderId); return <tr key={doc.id} className="group border-b border-[#edf0eb] last:border-0 hover:bg-[#fafbf8]"><td className="max-w-[360px] px-5 py-4"><Link href={`/documents/${doc.id}`} className="flex items-center gap-3"><FileText size={17} className="shrink-0 text-[#6d8174]" /><div className="min-w-0"><p className="truncate text-xs font-bold text-[#2b3b31] group-hover:text-[#3157d5]">{doc.title}</p><p className="mt-1 truncate text-[10px] text-[#939c95]">{doc.author} · {doc.wordCount} kata</p></div></Link></td><td className="px-4 py-4 text-[11px] text-[#6f7d73]"><span className="flex items-center gap-2"><span className="h-2 w-2 rounded-sm" style={{ backgroundColor: folder?.color ?? "#b8c0b9" }} />{folder?.name || "Tanpa folder"}</span></td><td className="px-4 py-4"><StatusBadge status={doc.status} /></td><td className="whitespace-nowrap px-4 py-4 text-[10px] text-[#849087]">{formatDate(doc.updatedAt)}</td><td className="relative px-4 py-4"><button onClick={() => setMenuId(menuId === doc.id ? null : doc.id)} className="grid h-8 w-8 place-items-center rounded-lg text-[#87928a] hover:bg-[#edf1eb]"><MoreHorizontal size={17} /></button>{renderDocumentMenu(doc)}</td></tr>; })}</tbody>
                  </table>
                </div>
              )}
            </section>

            <aside className="space-y-5 xl:sticky xl:top-[98px]">
              <section className="rounded-2xl border border-[#e0e5dd] bg-white p-5">
                <div className="flex items-center justify-between"><h2 className="font-serif text-[18px] font-bold">Aktivitas terbaru</h2><History size={16} className="text-[#8b968e]" /></div>
                <div className="mt-5 space-y-5">
                  {activities.slice(0, 6).map((activity, index) => {
                    const doc = documents.find((item) => item.id === activity.documentId);
                    const content = <div className="relative flex gap-3"><span className={`relative z-10 mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full ${index === 0 ? "bg-[#e7f2dc] text-[#5a8735]" : "bg-[#f0f2ed] text-[#829087]"}`}>{activity.action === "finalized" ? <CheckCircle2 size={13} /> : activity.action === "version" ? <History size={13} /> : <FileText size={13} />}</span><div className="min-w-0"><p className="text-[11px] leading-[1.55] text-[#5e6d63]">{activity.detail}</p><p className="mt-1.5 text-[9px] font-medium text-[#9aa39c]">{relativeDate(activity.createdAt)}</p></div></div>;
                    return doc ? <Link key={activity.id} href={`/documents/${doc.id}`} className="block transition hover:opacity-70">{content}</Link> : <div key={activity.id}>{content}</div>;
                  })}
                </div>
              </section>
              <section className="overflow-hidden rounded-2xl bg-[#e8edff] p-5">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/70 text-[#3157d5]"><FileCheck2 size={17} /></span>
                <h2 className="mt-4 font-serif text-[19px] font-bold leading-tight text-[#263b72]">Dari draf hingga final, tanpa kehilangan jejak.</h2>
                <ol className="mt-4 space-y-3 text-[11px] leading-5 text-[#53658e]">
                  <li className="flex gap-2.5"><span className="font-bold text-[#3157d5]">01</span>Edit langsung pada halaman; perubahan disimpan otomatis.</li>
                  <li className="flex gap-2.5"><span className="font-bold text-[#3157d5]">02</span>Simpan versi sebelum revisi besar atau pengesahan.</li>
                  <li className="flex gap-2.5"><span className="font-bold text-[#3157d5]">03</span>Ekspor ke Word, HTML, teks, atau cetak sebagai PDF.</li>
                </ol>
                <button onClick={() => setNewDocumentOpen(true)} className="mt-5 flex items-center gap-2 text-[11px] font-bold text-[#3157d5] hover:gap-3">Mulai dokumen baru <ArrowRight size={14} /></button>
              </section>
            </aside>
          </div>
        </div>
      </main>

      <NewDocumentDialog key={newDocumentOpen ? "open" : "closed"} open={newDocumentOpen} onClose={() => setNewDocumentOpen(false)} folders={folders} initialFolderId={folderId === "all" ? null : folderId} />
      <Modal open={newFolderOpen} onClose={() => setNewFolderOpen(false)} title="Buat folder baru" description="Kelompokkan laporan berdasarkan unit, program, atau jenis dokumen.">
        <div className="space-y-4 px-6 py-6 sm:px-7">
          <label className="block"><span className="mb-2 block text-[11px] font-bold uppercase tracking-[0.09em] text-[#66736b]">Nama folder</span><input autoFocus value={folderName} onChange={(event) => setFolderName(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") createFolder(); }} className="w-full rounded-xl border border-[#dce2da] bg-white px-3.5 py-3 text-sm outline-none focus:border-[#3157d5]" placeholder="Contoh: Laporan Tahunan" /></label>
          <label className="block"><span className="mb-2 block text-[11px] font-bold uppercase tracking-[0.09em] text-[#66736b]">Deskripsi</span><textarea value={folderDescription} onChange={(event) => setFolderDescription(event.target.value)} rows={3} className="w-full resize-none rounded-xl border border-[#dce2da] bg-white px-3.5 py-3 text-sm outline-none focus:border-[#3157d5]" placeholder="Jenis dokumen yang disimpan di folder ini" /></label>
          <div><span className="mb-2 block text-[11px] font-bold uppercase tracking-[0.09em] text-[#66736b]">Warna penanda</span><div className="flex gap-2">{["#3157d5", "#0f9f8f", "#e36b45", "#8b5cf6", "#d49b20", "#64748b"].map((color) => <button key={color} aria-label={`Pilih warna ${color}`} onClick={() => setFolderColor(color)} className={`grid h-8 w-8 place-items-center rounded-full transition ${folderColor === color ? "ring-2 ring-[#243b30] ring-offset-2" : ""}`} style={{ backgroundColor: color }}>{folderColor === color && <CheckCircle2 size={15} className="text-white" />}</button>)}</div></div>
        </div>
        <div className="flex justify-end gap-2 border-t border-[#e5e9e4] px-6 py-4 sm:px-7"><button onClick={() => setNewFolderOpen(false)} className="rounded-xl px-4 py-2.5 text-xs font-semibold text-[#68766d]">Batal</button><button disabled={!folderName.trim() || folderBusy} onClick={createFolder} className="flex items-center gap-2 rounded-xl bg-[#173f35] px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50">{folderBusy && <LoaderCircle size={14} className="animate-spin" />} Buat folder</button></div>
      </Modal>
      <ConfirmDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} title="Hapus dokumen secara permanen?" description={`“${deleteTarget?.title ?? ""}” beserta seluruh riwayat versinya akan dihapus. Tindakan ini tidak dapat dibatalkan.`} confirmLabel="Hapus permanen" onConfirm={deleteDocument} busy={deleteBusy} />
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
