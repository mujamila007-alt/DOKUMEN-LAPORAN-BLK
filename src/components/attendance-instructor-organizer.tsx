"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, FileArchive, FileSpreadsheet, LoaderCircle, Save, ShieldCheck } from "lucide-react";
import {
  generateAttendanceWorkbook, importAttendanceZip, loadAttendanceFields, loadAttendanceWorkbooks, saveAttendanceFields,
  type AttendanceFields, type AttendanceSession, type AttendanceWorkbookSummary,
} from "@/lib/attendance-instructor-library";

const fieldClass = "mt-1.5 w-full min-w-0 rounded-xl border border-[#dce2da] bg-white px-3.5 py-2.5 text-sm text-[#26352c] outline-none transition focus:border-[#3157d5] focus:ring-3 focus:ring-[#3157d5]/10";
const smallLabel = "block text-[11px] font-semibold text-[#647168]";
const signatureFields = [
  { key: "preparedBy", label: "Disiapkan oleh", nip: "preparedNip", position: "preparedPosition" },
  { key: "checkedBy", label: "Diperiksa oleh", nip: "checkedNip", position: "checkedPosition" },
  { key: "approvedBy", label: "Disahkan oleh", nip: "approvedNip", position: "approvedPosition" },
] as const;

export function AttendanceInstructorOrganizer() {
  const [workbooks, setWorkbooks] = useState<AttendanceWorkbookSummary[]>([]);
  const [fields, setFields] = useState<AttendanceFields | null>(null);
  const [selectedWorkbookId, setSelectedWorkbookId] = useState("");
  const [selectedSheetName, setSelectedSheetName] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function initialize() {
      try {
        const items = await loadAttendanceWorkbooks();
        if (!active) return;
        setWorkbooks(items);
        if (items.length) {
          const first = items[0];
          const sheet = first.sheets[0];
          setSelectedWorkbookId(first.id);
          setSelectedSheetName(sheet.name);
          const initial = await loadAttendanceFields(first.id, sheet.name);
          if (active) setFields(initial);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Template daftar hadir gagal dimuat.");
      } finally { if (active) setLoading(false); }
    }
    void initialize();
    return () => { active = false; };
  }, []);

  const selectedWorkbook = workbooks.find(item => item.id === selectedWorkbookId) ?? null;
  const selectedSheet = selectedWorkbook?.sheets.find(item => item.name === selectedSheetName) ?? null;
  const weekOptions = useMemo(() => selectedWorkbook?.sheets ?? [], [selectedWorkbook]);

  async function selectWorkbook(id: string) {
    const workbook = workbooks.find(item => item.id === id);
    if (!workbook) return;
    setSelectedWorkbookId(id);
    setSelectedSheetName(workbook.sheets[0]?.name ?? "");
    setFields(null); setLoading(true); setError(""); setMessage("");
    try {
      if (workbook.sheets[0]) setFields(await loadAttendanceFields(id, workbook.sheets[0].name));
    } catch (err) { setError(err instanceof Error ? err.message : "Lembar absensi gagal dibuka."); }
    finally { setLoading(false); }
  }
  async function selectSheet(name: string) {
    if (!selectedWorkbookId) return;
    setSelectedSheetName(name);
    setFields(null); setLoading(true); setError(""); setMessage("");
    try { setFields(await loadAttendanceFields(selectedWorkbookId, name)); }
    catch (err) { setError(err instanceof Error ? err.message : "Lembar absensi gagal dibuka."); }
    finally { setLoading(false); }
  }
  function updateField<K extends keyof AttendanceFields>(key: K, value: AttendanceFields[K]) {
    setFields(current => current ? { ...current, [key]: value } : current);
  }
  function updateDay(index: number, key: "day" | "date" | "totalJP" | "signature", value: string) {
    setFields(current => {
      if (!current) return current;
      const days = current.days.map((day, i) => i === index ? { ...day, [key]: value } : day);
      const total = days.reduce((sum, day) => sum + Number(day.totalJP.match(/\d+/)?.[0] ?? 0), 0);
      return { ...current, days, jumlahJP: total + " JP" };
    });
  }
  function updateSession(dayIndex: number, sessionIndex: 0 | 1, key: keyof AttendanceSession, value: string) {
    setFields(current => current ? {
      ...current,
      days: current.days.map((day, i) => i === dayIndex ? {
        ...day, sessions: day.sessions.map((session, j) => j === sessionIndex ? { ...session, [key]: value } : session) as [AttendanceSession, AttendanceSession],
      } : day),
    } : current);
  }
  async function importZip(file?: File) {
    if (!file) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const items = await importAttendanceZip(file);
      setWorkbooks(items);
      const first = items[0];
      if (first?.sheets[0]) {
        setSelectedWorkbookId(first.id); setSelectedSheetName(first.sheets[0].name);
        setFields(await loadAttendanceFields(first.id, first.sheets[0].name));
      }
      setMessage("4 workbook berhasil diimpor. Seluruh lembar mingguan tersimpan di browser ini.");
    } catch (err) { setError(err instanceof Error ? err.message : "ZIP template gagal dibaca."); }
    finally { setBusy(false); }
  }
  async function save() {
    if (!fields) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const items = await saveAttendanceFields(fields);
      setWorkbooks(items);
      setMessage("Perubahan minggu ini berhasil disimpan pada pustaka browser.");
    } catch (err) { setError(err instanceof Error ? err.message : "Perubahan gagal disimpan."); }
    finally { setBusy(false); }
  }
  async function download() {
    if (!fields || !selectedWorkbook) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const blob = await generateAttendanceWorkbook(fields);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = selectedWorkbook.fileName.replace(/\.xlsx$/i, "") + "_EDIT.xlsx";
      document.body.appendChild(anchor); anchor.click(); anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("Workbook Excel berhasil dibuat. Semua minggu pada file tetap disertakan.");
    } catch (err) { setError(err instanceof Error ? err.message : "File Excel gagal dibuat."); }
    finally { setBusy(false); }
  }

  const totalSheets = workbooks.reduce((sum, item) => sum + item.sheets.length, 0);

  return (
    <main className="min-h-[calc(100vh-44px)] bg-[#f5f6f2] text-[#1d2b23]">
      <header className="flex h-[70px] items-center gap-3 border-b border-[#e3e7e0] bg-white px-4 sm:px-8">
        <Link href="/" aria-label="Kembali" className="grid h-9 w-9 place-items-center rounded-lg text-[#66756b] hover:bg-[#eff2ed]"><ArrowLeft size={18} /></Link>
        <div><p className="text-sm font-bold">Daftar Hadir Instruktur</p><p className="text-[11px] text-[#7c887f]">Laporan BLK Meulaboh (LBM)</p></div>
      </header>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
        <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#668071]">Template Excel · 4 program kejuruan</p>
            <h1 className="mt-2 font-serif text-3xl font-bold tracking-tight">Daftar Hadir Instruktur</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#748078]">Pilih program dan minggu pelaksanaan, sesuaikan data instruktur serta jadwal, lalu simpan atau unduh workbook Excel.</p>
          </div>
          {workbooks.length > 0 && <div className="rounded-xl border border-[#e0e5dd] bg-white px-4 py-2.5 text-xs text-[#68756c]"><strong className="text-[#20382b]">{workbooks.length} program</strong><span className="px-2 text-[#b4bcb4]">·</span><strong className="text-[#20382b]">{totalSheets} lembar mingguan</strong></div>}
        </div>

        {loading && workbooks.length === 0 ? (
          <div className="flex items-center gap-2 rounded-2xl border border-[#e0e5dd] bg-white p-6 text-sm text-[#7c887f]"><LoaderCircle className="animate-spin" size={17} /> Memeriksa pustaka template…</div>
        ) : workbooks.length === 0 ? (
          <div className="grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
            <section className="rounded-2xl border border-[#e0e5dd] bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2"><FileArchive size={18} /><h2 className="text-sm font-bold">Impor template daftar hadir</h2></div>
              <p className="mt-3 text-sm leading-6 text-[#748078]">Pilih file <strong>DAFTAR HADIR INSTRUKTUR.zip</strong> yang berisi empat workbook Excel. Sistem akan membaca seluruh lembar minggu yang tersedia untuk setiap program.</p>
              <label className="mt-5 flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#173f35] px-4 py-3.5 text-sm font-bold text-white transition hover:bg-[#0e3028]">
                <FileArchive size={16} /> {busy ? "Memproses ZIP…" : "Pilih ZIP template"}
                <input type="file" accept=".zip,application/zip,application/x-zip-compressed" className="hidden" disabled={busy} onChange={event => { void importZip(event.target.files?.[0]); event.currentTarget.value = ""; }} />
              </label>
              {error && <p role="alert" className="mt-4 rounded-xl bg-[#fff0ed] px-3.5 py-3 text-sm text-[#a03b30]">{error}</p>}
            </section>
            <aside className="rounded-2xl border border-[#dce8de] bg-[#f0f6f0] p-5">
              <div className="flex items-center gap-2 text-[#315c3e]"><ShieldCheck size={17} /><h2 className="text-sm font-bold">Penyimpanan lokal</h2></div>
              <p className="mt-2 text-xs leading-5 text-[#59715f]">File ZIP diproses langsung di browser. Data nama instruktur dan jadwal tidak dikirim ke server atau repository publik. Template tersimpan pada browser/perangkat yang sama.</p>
              <div className="mt-4 space-y-2">
                {["Menjahit Pakaian Sesuai Style · 6 minggu", "Penata Rambut Junior · 4 minggu", "Peracikan Minuman Kopi I · 5 minggu", "Peracikan Minuman Kopi II · 5 minggu"].map(item => <div key={item} className="rounded-lg bg-white/70 px-3 py-2 text-xs font-semibold">{item}</div>)}
              </div>
            </aside>
          </div>
        ) : (
          <>
            <section className="mb-5 rounded-2xl border border-[#e0e5dd] bg-white p-4 shadow-sm sm:p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className={smallLabel}>Program kejuruan
                  <select className={fieldClass} value={selectedWorkbookId} disabled={busy} onChange={event => { void selectWorkbook(event.target.value); }}>
                    {workbooks.map(item => <option key={item.id} value={item.id}>{item.programName}</option>)}
                  </select>
                </label>
                <label className={smallLabel}>Minggu pelaksanaan
                  <select className={fieldClass} value={selectedSheetName} disabled={busy || !selectedWorkbook} onChange={event => { void selectSheet(event.target.value); }}>
                    {weekOptions.map(item => <option key={item.name} value={item.name}>{item.weekLabel || "Minggu " + item.weekNumber} · {item.dateRange}</option>)}
                  </select>
                </label>
              </div>
              {selectedSheet && <p className="mt-3 text-[11px] text-[#7b887e]">Lembar aktif: <strong className="text-[#425449]">{selectedSheet.name}</strong><span className="px-2 text-[#b4bcb4]">·</span>{selectedSheet.totalJP}</p>}
            </section>

            {loading || !fields ? (
              <div className="flex items-center gap-2 rounded-2xl border border-[#e0e5dd] bg-white p-6 text-sm text-[#7c887f]"><LoaderCircle className="animate-spin" size={17} /> Membuka lembar absensi…</div>
            ) : (
              <div className="grid items-start gap-5 lg:grid-cols-[1fr_300px]">
                <div className="space-y-5">
                  <section className="rounded-2xl border border-[#e0e5dd] bg-white p-5 shadow-sm sm:p-6">
                    <div className="flex items-center gap-2"><FileSpreadsheet size={17} /><h2 className="text-sm font-bold">Identitas pelaksanaan</h2></div>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <label className={smallLabel}>Kejuruan
                        <input className={fieldClass} value={fields.jurusan} onChange={event => updateField("jurusan", event.target.value)} />
                      </label>
                      <label className={smallLabel}>Sub. kejuruan / program
                        <input className={fieldClass} value={fields.subKejuruan} onChange={event => updateField("subKejuruan", event.target.value)} />
                      </label>
                      <label className={smallLabel}>Tanggal pelaksanaan
                        <input className={fieldClass} value={fields.tanggalPelaksanaan} onChange={event => updateField("tanggalPelaksanaan", event.target.value)} />
                      </label>
                      <label className={smallLabel}>Minggu ke
                        <input className={fieldClass} value={fields.mingguKe} onChange={event => updateField("mingguKe", event.target.value)} />
                      </label>
                      <label className={smallLabel}>Jumlah jam pelatihan (otomatis)
                        <input className={fieldClass} value={fields.jumlahJP} readOnly aria-readonly="true" />
                      </label>
                      <label className={smallLabel}>Bulan
                        <input className={fieldClass} value={fields.bulan} onChange={event => updateField("bulan", event.target.value)} />
                      </label>
                    </div>
                  </section>

                  <section className="rounded-2xl border border-[#e0e5dd] bg-white p-5 shadow-sm sm:p-6">
                    <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-center">
                      <div><h2 className="text-sm font-bold">Rincian kehadiran harian</h2><p className="mt-1 text-xs text-[#7b887e]">Setiap hari memiliki dua sesi jadwal yang dapat diisi terpisah.</p></div>
                      <span className="text-[11px] font-semibold text-[#668071]">6 hari · 12 sesi</span>
                    </div>
                    <div className="mt-4 space-y-4">
                      {fields.days.map((day, dayIndex) => (
                        <article key={dayIndex} className="rounded-xl border border-[#e2e7df] bg-[#fbfcfa] p-4">
                          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_130px]">
                            <label className={smallLabel}>Hari
                              <input className={fieldClass} value={day.day} onChange={event => updateDay(dayIndex, "day", event.target.value)} />
                            </label>
                            <label className={smallLabel}>Tanggal
                              <input className={fieldClass} value={day.date} onChange={event => updateDay(dayIndex, "date", event.target.value)} />
                            </label>
                            <label className={smallLabel}>Jumlah JP harian
                              <input className={fieldClass} value={day.totalJP} onChange={event => updateDay(dayIndex, "totalJP", event.target.value)} />
                            </label>
                          </div>
                          <div className="mt-4 space-y-3">
                            {day.sessions.map((session, sessionIndex) => (
                              <div key={sessionIndex} className="rounded-lg border border-[#e8ece6] bg-white p-3">
                                <p className="mb-2 text-[10px] font-bold uppercase tracking-[.12em] text-[#718078]">Sesi {sessionIndex + 1}</p>
                                <div className="grid gap-3 sm:grid-cols-2">
                                  <label className={smallLabel}>Nama instruktur / narasumber
                                    <input className={fieldClass} value={session.instructor} onChange={event => updateSession(dayIndex, sessionIndex as 0 | 1, "instructor", event.target.value)} />
                                  </label>
                                  <label className={smallLabel}>Jadwal
                                    <input className={fieldClass} value={session.schedule} onChange={event => updateSession(dayIndex, sessionIndex as 0 | 1, "schedule", event.target.value)} />
                                  </label>
                                  <label className={smallLabel + " sm:col-span-2"}>Kode unit kompetensi / keterangan
                                    <input className={fieldClass} value={session.unitCode} onChange={event => updateSession(dayIndex, sessionIndex as 0 | 1, "unitCode", event.target.value)} />
                                  </label>
                                </div>
                              </div>
                            ))}
                          </div>
                          <label className={smallLabel + " mt-3"}>Tanda tangan
                            <input className={fieldClass} value={day.signature} onChange={event => updateDay(dayIndex, "signature", event.target.value)} />
                          </label>
                        </article>
                      ))}
                    </div>
                  </section>

                  <section className="rounded-2xl border border-[#e0e5dd] bg-white p-5 shadow-sm sm:p-6">
                    <h2 className="text-sm font-bold">Pengesahan</h2>
                    <div className="mt-4 grid gap-4 md:grid-cols-3">
                      {signatureFields.map(item => (
                        <div key={item.key} className="rounded-xl border border-[#e4e9e2] bg-[#fbfcfa] p-3.5">
                          <p className="text-xs font-bold">{item.label}</p>
                          <label className={smallLabel + " mt-3"}>Nama
                            <input className={fieldClass} value={fields[item.key]} onChange={event => updateField(item.key, event.target.value)} />
                          </label>
                          <label className={smallLabel + " mt-3"}>Jabatan
                            <input className={fieldClass} value={fields[item.position]} onChange={event => updateField(item.position, event.target.value)} />
                          </label>
                          <label className={smallLabel + " mt-3"}>NIP / identitas
                            <input className={fieldClass} value={fields[item.nip]} onChange={event => updateField(item.nip, event.target.value)} />
                          </label>
                        </div>
                      ))}
                    </div>
                  </section>
                  {error && <p role="alert" className="rounded-xl bg-[#fff0ed] px-3.5 py-3 text-sm text-[#a03b30]">{error}</p>}
                  {message && <p role="status" className="rounded-xl bg-[#edf7ef] px-3.5 py-3 text-sm text-[#28623d]">{message}</p>}
                </div>

                <aside className="space-y-4 lg:sticky lg:top-5">
                  <section className="rounded-2xl border border-[#e0e5dd] bg-white p-5 shadow-sm">
                    <h2 className="text-sm font-bold">Simpan dan unduh</h2>
                    <p className="mt-2 text-xs leading-5 text-[#7a867e]">Simpan perubahan minggu ini pada pustaka lokal, lalu unduh workbook dengan semua lembar minggu tetap utuh.</p>
                    <button disabled={busy} onClick={() => { void save(); }} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#dce2da] bg-[#fafbf9] px-4 py-3 text-xs font-bold text-[#294536] hover:bg-[#f0f4ee] disabled:opacity-60">
                      <Save size={15} /> {busy ? "Memproses…" : "Simpan perubahan"}
                    </button>
                    <button disabled={busy} onClick={() => { void download(); }} className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#173f35] px-4 py-3 text-xs font-bold text-white hover:bg-[#0e3028] disabled:opacity-60">
                      <Download size={15} /> {busy ? "Memproses…" : "Unduh workbook Excel"}
                    </button>
                  </section>
                  <section className="rounded-2xl border border-[#dce8de] bg-[#f0f6f0] p-5">
                    <div className="flex items-center gap-2 text-[#315c3e]"><ShieldCheck size={17} /><h2 className="text-sm font-bold">Catatan template</h2></div>
                    <ul className="mt-3 space-y-2 text-xs leading-5 text-[#59715f]">
                      <li>• Tata letak, logo, format, dan seluruh lembar minggu pada Excel sumber dipertahankan.</li>
                      <li>• Dua sesi per hari dapat memakai nama instruktur dan kode unit yang berbeda.</li>
                      <li>• Simpan perubahan sebelum berpindah minggu agar data tetap tersimpan.</li>
                      <li>• Impor ZIP hanya satu kali pada browser/perangkat yang sama.</li>
                    </ul>
                  </section>
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#dce2da] bg-white px-4 py-3 text-xs font-bold text-[#536157] hover:bg-[#fafbf9]">
                    <FileArchive size={15} /> Impor ulang ZIP template
                    <input type="file" accept=".zip,application/zip,application/x-zip-compressed" className="hidden" disabled={busy} onChange={event => { void importZip(event.target.files?.[0]); event.currentTarget.value = ""; }} />
                  </label>
                </aside>
              </div>
            )}
          </>
        )}
        {workbooks.length === 0 && error && <p role="alert" className="mt-4 rounded-xl bg-[#fff0ed] px-3.5 py-3 text-sm text-[#a03b30]">{error}</p>}
      </div>
    </main>
  );
}
