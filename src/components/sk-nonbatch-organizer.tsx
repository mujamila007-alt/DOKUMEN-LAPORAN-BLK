"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, FileArchive, FileCheck2, FileText, LoaderCircle, Plus, ShieldCheck, Trash2 } from "lucide-react";
import {
  createSkNonBatchFields, generateSkNonBatchDocx, getSkNonBatchCategoryLabel, getSkNonBatchTotalJP,
  importSkNonBatchZip, loadSkNonBatchData, type SkNonBatchCategory, type SkNonBatchFields,
  type SkNonBatchRecord, type SkNonBatchRow,
} from "@/lib/sk-nonbatch-library";

const fieldClass = "mt-1.5 w-full rounded-xl border border-[#dce2da] bg-white px-3.5 py-3 text-sm outline-none focus:border-[#3157d5] focus:ring-3 focus:ring-[#3157d5]/10";
const categories: Array<{ value: SkNonBatchCategory; label: string }> = [
  { value: "instruktur", label: "SK Instruktur" },
  { value: "produktivitas", label: "SK Produktivitas" },
  { value: "softskill", label: "SK Soft Skill" },
  { value: "dudi", label: "SK DUDI / Industri" },
];

export function SkNonBatchOrganizer({ initialCategory }: { initialCategory: SkNonBatchCategory }) {
  const [records, setRecords] = useState<SkNonBatchRecord[]>([]);
  const [fields, setFields] = useState<SkNonBatchFields | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    loadSkNonBatchData().then(items => {
      if (!active) return;
      setRecords(items);
      const first = items.find(item => item.category === initialCategory) ?? items[0];
      if (first) setFields(createSkNonBatchFields(first));
    }).catch(err => {
      if (active) setError(err instanceof Error ? err.message : "Template gagal dimuat.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [initialCategory]);

  const programOptions = useMemo(() => {
    if (!fields) return [];
    return records.filter(item => item.category === fields.category)
      .map(item => ({ value: item.program, label: item.programName }))
      .filter((item, index, all) => all.findIndex(candidate => candidate.value === item.value) === index)
      .sort((a, b) => a.label.localeCompare(b.label, "id"));
  }, [records, fields?.category]);

  const totalJP = fields ? getSkNonBatchTotalJP(fields.rows) : 0;
  const counts = categories.map(item => ({ ...item, count: records.filter(record => record.category === item.value).length }));
  const title = fields ? getSkNonBatchCategoryLabel(fields.category) : getSkNonBatchCategoryLabel(initialCategory);

  function chooseCategory(category: SkNonBatchCategory) {
    if (!fields) return;
    const record = records.find(item => item.category === category && item.program === fields.program)
      ?? records.find(item => item.category === category);
    if (record) { setFields(createSkNonBatchFields(record)); setError(""); setMessage(""); }
  }
  function chooseProgram(program: string) {
    if (!fields) return;
    const record = records.find(item => item.category === fields.category && item.program === program);
    if (record) { setFields(createSkNonBatchFields(record)); setError(""); setMessage(""); }
  }
  function updateField<K extends keyof SkNonBatchFields>(key: K, value: SkNonBatchFields[K]) {
    setFields(current => current ? { ...current, [key]: value } : current);
  }
  function updateRow(index: number, key: keyof SkNonBatchRow, value: string) {
    setFields(current => current ? {
      ...current, rows: current.rows.map((row, i) => i === index ? { ...row, [key]: value } : row),
    } : current);
  }
  function addRow() {
    setFields(current => {
      if (!current) return current;
      const row: SkNonBatchRow = current.category === "instruktur"
        ? { no: "", unit: "", jp: "" }
        : { no: "", nama: "", jabatan: "", materi: "", jp: "" };
      return { ...current, rows: [...current.rows, row] };
    });
  }
  function removeRow(index: number) {
    setFields(current => current && current.rows.length > 1
      ? { ...current, rows: current.rows.filter((_, i) => i !== index) } : current);
  }
  async function importZip(file?: File) {
    if (!file) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const items = await importSkNonBatchZip(file);
      setRecords(items);
      const first = items.find(item => item.category === initialCategory) ?? items[0];
      if (first) setFields(createSkNonBatchFields(first));
      setMessage("36 template berhasil disimpan di browser ini. Impor tidak perlu diulang pada perangkat yang sama.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "ZIP template gagal dibaca.");
    } finally { setBusy(false); }
  }
  async function generate() {
    if (!fields) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const blob = await generateSkNonBatchDocx(fields);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = fields.category.toUpperCase() + "_" +
        fields.programName.replace(/[^a-z0-9]+/gi, "_") + "_" +
        fields.nomorSk.replace(/[^a-z0-9]+/gi, "_") + ".docx";
      document.body.appendChild(anchor); anchor.click(); anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("Dokumen Word berhasil dibuat. Periksa kembali data dan tata letak sebelum ditandatangani.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Dokumen SK gagal dibuat.");
    } finally { setBusy(false); }
  }

  const rowHeading = fields?.category === "produktivitas" ? "Instruktur produktivitas"
    : fields?.category === "softskill" ? "Narasumber soft skill" : "Narasumber dari industri";

  return (
    <main className="min-h-[calc(100vh-44px)] bg-[#f5f6f2] text-[#1d2b23]">
      <header className="flex h-[70px] items-center gap-3 border-b border-[#e3e7e0] bg-white px-4 sm:px-8">
        <Link href="/" aria-label="Kembali" className="grid h-9 w-9 place-items-center rounded-lg text-[#66756b] hover:bg-[#eff2ed]"><ArrowLeft size={18} /></Link>
        <div><p className="text-sm font-bold">{title}</p><p className="text-[11px] text-[#7c887f]">Laporan BLK Meulaboh (LBM)</p></div>
      </header>
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-8">
        <div className="mb-7">
          <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#668071]">36 dokumen sumber · 4 jenis SK</p>
          <h1 className="mt-2 font-serif text-3xl font-bold tracking-tight">Buat {title}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#748078]">Pilih program, ubah data yang diperlukan, lalu unduh dokumen Word dengan susunan dan lampiran mengikuti template sumber.</p>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 rounded-2xl border border-[#e0e5dd] bg-white p-6 text-sm text-[#7c887f]"><LoaderCircle className="animate-spin" size={17} /> Memeriksa template tersimpan…</div>
        ) : records.length === 0 ? (
          <div className="grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
            <section className="rounded-2xl border border-[#e0e5dd] bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2"><FileArchive size={18} /><h2 className="text-sm font-bold">Impor template SK Non Batch</h2></div>
              <p className="mt-3 text-sm leading-6 text-[#748078]">Pilih file <strong>SK BATCH.zip</strong> yang berisi 36 dokumen Word. Sistem membaca 9 template untuk setiap jenis SK dan menyimpannya pada browser ini.</p>
              <label className="mt-5 flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#173f35] px-4 py-3.5 text-sm font-bold text-white hover:bg-[#0e3028]">
                <FileArchive size={16} /> {busy ? "Memproses ZIP…" : "Pilih ZIP template"}
                <input type="file" accept=".zip,application/zip,application/x-zip-compressed" className="hidden" disabled={busy} onChange={event => { void importZip(event.target.files?.[0]); event.currentTarget.value = ""; }} />
              </label>
              {error && <p role="alert" className="mt-4 rounded-xl bg-[#fff0ed] px-3.5 py-3 text-sm text-[#a03b30]">{error}</p>}
            </section>
            <aside className="rounded-2xl border border-[#dce8de] bg-[#f0f6f0] p-5">
              <div className="flex items-center gap-2 text-[#315c3e]"><ShieldCheck size={17} /><h2 className="text-sm font-bold">Penyimpanan lokal</h2></div>
              <p className="mt-2 text-xs leading-5 text-[#59715f]">ZIP diproses langsung di browser. Dokumen dan data nama tidak dikirim ke server atau repository publik. Template tetap tersedia pada browser/perangkat yang sama.</p>
              <div className="mt-4 space-y-2">
                {categories.map(item => <div key={item.value} className="flex justify-between rounded-lg bg-white/70 px-3 py-2"><span className="text-xs font-semibold">{item.label}</span><span className="text-[11px]">9 dokumen</span></div>)}
              </div>
            </aside>
          </div>
        ) : fields ? (
          <div className="grid gap-5 lg:grid-cols-[1.15fr_.85fr]">
            <section className="rounded-2xl border border-[#e0e5dd] bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center gap-2"><FileText size={17} /><h2 className="text-sm font-bold">Identitas SK</h2></div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="text-xs font-semibold text-[#56645a]">Jenis SK
                  <select className={fieldClass} value={fields.category} onChange={event => chooseCategory(event.target.value as SkNonBatchCategory)}>
                    {categories.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
                  </select>
                </label>
                <label className="text-xs font-semibold text-[#56645a]">Program kejuruan
                  <select className={fieldClass} value={fields.program} onChange={event => chooseProgram(event.target.value)}>
                    {programOptions.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
                  </select>
                </label>
                <label className="text-xs font-semibold text-[#56645a]">Nomor SK
                  <input className={fieldClass} value={fields.nomorSk} onChange={event => updateField("nomorSk", event.target.value)} />
                </label>
                <label className="text-xs font-semibold text-[#56645a]">Tanggal penetapan
                  <input className={fieldClass} value={fields.tanggalPenetapan} onChange={event => updateField("tanggalPenetapan", event.target.value)} />
                </label>
                <label className="text-xs font-semibold text-[#56645a]">Kejuruan
                  <input className={fieldClass} value={fields.jurusan} onChange={event => updateField("jurusan", event.target.value)} />
                </label>
                <label className="text-xs font-semibold text-[#56645a]">Nama program
                  <input className={fieldClass} value={fields.programName} onChange={event => updateField("programName", event.target.value)} />
                </label>
                <label className="text-xs font-semibold text-[#56645a] sm:col-span-2">Lokasi pelatihan
                  <input className={fieldClass} value={fields.lokasiPelatihan} onChange={event => updateField("lokasiPelatihan", event.target.value)} />
                </label>
                {fields.category === "instruktur" ? <>
                  <label className="text-xs font-semibold text-[#56645a]">Tanggal mulai pelatihan
                    <input className={fieldClass} value={fields.tanggalMulaiPelatihan} onChange={event => updateField("tanggalMulaiPelatihan", event.target.value)} />
                  </label>
                  <label className="text-xs font-semibold text-[#56645a]">Tanggal selesai pelatihan
                    <input className={fieldClass} value={fields.tanggalSelesaiPelatihan} onChange={event => updateField("tanggalSelesaiPelatihan", event.target.value)} />
                  </label>
                </> : <label className="text-xs font-semibold text-[#56645a] sm:col-span-2">Tanggal pelaksanaan
                  <input className={fieldClass} value={fields.tanggalPelaksanaan} onChange={event => updateField("tanggalPelaksanaan", event.target.value)} />
                </label>}
              </div>

              {fields.category === "instruktur" ? (
                <section className="mt-7 border-t border-[#e7ebe5] pt-5">
                  <h3 className="text-sm font-bold">Data instruktur</h3>
                  <div className="mt-3 grid gap-4 sm:grid-cols-2">
                    <label className="text-xs font-semibold text-[#56645a]">Nama instruktur
                      <input className={fieldClass} value={fields.namaInstruktur} onChange={event => updateField("namaInstruktur", event.target.value)} />
                    </label>
                    <label className="text-xs font-semibold text-[#56645a]">Instruktur pengganti
                      <input className={fieldClass} value={fields.instrukturPengganti} onChange={event => updateField("instrukturPengganti", event.target.value)} />
                    </label>
                  </div>
                  <div className="mt-5 flex items-center justify-between"><h3 className="text-sm font-bold">Unit kompetensi</h3><span className="text-xs text-[#748078]">{fields.rows.length} unit</span></div>
                  <div className="mt-3 space-y-3">
                    {fields.rows.map((row, index) => <div key={index} className="rounded-xl border border-[#e3e8e0] bg-[#fbfcfa] p-3.5">
                      <div className="mb-2 flex justify-between"><p className="text-xs font-bold">Unit kompetensi {index + 1}</p><button type="button" disabled={fields.rows.length <= 1} onClick={() => removeRow(index)} className="text-xs text-[#a04b42] disabled:opacity-30"><Trash2 size={13} /></button></div>
                      <label className="block text-xs font-semibold text-[#56645a]">Nama unit
                        <textarea rows={2} className={fieldClass} value={row.unit ?? ""} onChange={event => updateRow(index, "unit", event.target.value)} />
                      </label>
                      <label className="mt-3 block text-xs font-semibold text-[#56645a]">Lama latihan
                        <input className={fieldClass} value={row.jp ?? ""} onChange={event => updateRow(index, "jp", event.target.value)} placeholder="15 JP" />
                      </label>
                    </div>)}
                  </div>
                  <button type="button" onClick={addRow} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[#dce2da] px-3 py-2 text-xs font-bold"><Plus size={14} /> Tambah unit kompetensi</button>
                </section>
              ) : (
                <section className="mt-7 border-t border-[#e7ebe5] pt-5">
                  <div className="flex items-center justify-between"><h3 className="text-sm font-bold">{rowHeading}</h3><span className="text-xs text-[#748078]">{fields.rows.length} baris</span></div>
                  <div className="mt-3 space-y-3">
                    {fields.rows.map((row, index) => <div key={index} className="rounded-xl border border-[#e3e8e0] bg-[#fbfcfa] p-3.5">
                      <div className="mb-2 flex justify-between"><p className="text-xs font-bold">{fields.category === "produktivitas" ? "Instruktur" : "Narasumber"} {index + 1}</p><button type="button" disabled={fields.rows.length <= 1} onClick={() => removeRow(index)} className="text-xs text-[#a04b42] disabled:opacity-30"><Trash2 size={13} /></button></div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="text-xs font-semibold text-[#56645a]">Nama
                          <input className={fieldClass} value={row.nama ?? ""} onChange={event => updateRow(index, "nama", event.target.value)} />
                        </label>
                        <label className="text-xs font-semibold text-[#56645a]">Jabatan / instansi
                          <input className={fieldClass} value={row.jabatan ?? ""} onChange={event => updateRow(index, "jabatan", event.target.value)} />
                        </label>
                        <label className="text-xs font-semibold text-[#56645a] sm:col-span-2">Materi
                          <textarea rows={2} className={fieldClass} value={row.materi ?? ""} onChange={event => updateRow(index, "materi", event.target.value)} />
                        </label>
                        <label className="text-xs font-semibold text-[#56645a]">Jumlah JP
                          <input className={fieldClass} value={row.jp ?? ""} onChange={event => updateRow(index, "jp", event.target.value)} placeholder="8 JP" />
                        </label>
                      </div>
                    </div>)}
                  </div>
                  <button type="button" onClick={addRow} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[#dce2da] px-3 py-2 text-xs font-bold"><Plus size={14} /> Tambah baris</button>
                </section>
              )}

              <div className="mt-5 flex items-center justify-between rounded-xl border border-[#e2e7df] bg-[#fafbf9] px-4 py-3">
                <div><p className="text-xs font-bold">Jumlah keseluruhan</p><p className="mt-1 text-[10px] text-[#829087]">Dihitung otomatis dari kolom JP</p></div>
                <p className="text-lg font-bold tabular-nums">{totalJP} JP</p>
              </div>
              <button disabled={busy} onClick={generate} className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#173f35] px-5 py-3.5 text-sm font-bold text-white hover:bg-[#0e3028] disabled:opacity-60">
                <Download size={16} /> {busy ? "Memproses…" : "Buat & unduh SK (.docx)"}
              </button>
              {error && <p role="alert" className="mt-4 rounded-xl bg-[#fff0ed] px-3.5 py-3 text-sm text-[#a03b30]">{error}</p>}
              {message && <p role="status" className="mt-4 rounded-xl bg-[#edf7ef] px-3.5 py-3 text-sm text-[#28623d]">{message}</p>}
            </section>

            <aside className="space-y-5">
              <section className="rounded-2xl border border-[#e0e5dd] bg-white p-5 shadow-sm">
                <div className="flex items-center gap-2"><FileArchive size={17} /><h2 className="text-sm font-bold">Pustaka template</h2></div>
                <p className="mt-2 text-xs leading-5 text-[#7a867e]">Impor ZIP satu kali. Semua template disimpan secara lokal di browser.</p>
                <label className="mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#dce2da] bg-[#fafbf9] px-4 py-3 text-xs font-bold">
                  <FileArchive size={15} /> {busy ? "Memproses…" : "Ganti / impor ulang ZIP"}
                  <input type="file" accept=".zip,application/zip,application/x-zip-compressed" className="hidden" disabled={busy} onChange={event => { void importZip(event.target.files?.[0]); event.currentTarget.value = ""; }} />
                </label>
                <div className="mt-4 space-y-2">
                  {counts.map(item => <div key={item.value} className="flex justify-between rounded-lg bg-[#fafbf9] px-3 py-2.5"><span className="text-xs font-semibold">{item.label}</span><span className="text-[11px]">{item.count} template</span></div>)}
                </div>
              </section>
              <section className="rounded-2xl border border-[#dce8de] bg-[#f0f6f0] p-5">
                <div className="flex items-center gap-2 text-[#315c3e]"><ShieldCheck size={17} /><h2 className="text-sm font-bold">Privasi dan format</h2></div>
                <ul className="mt-3 space-y-2 text-xs leading-5 text-[#59715f]">
                  <li>• File ZIP diproses di browser dan tidak dikirim ke server.</li>
                  <li>• Template tersimpan pada browser/perangkat yang digunakan.</li>
                  <li>• Format dokumen sumber dipertahankan; tabel mengikuti isian form.</li>
                  <li>• Periksa kembali data dan tata letak sebelum ditandatangani.</li>
                </ul>
              </section>
            </aside>
          </div>
        ) : <div className="rounded-2xl border bg-white p-6 text-sm text-[#a03b30]">{error || "Template belum tersedia."}</div>}
      </div>
    </main>
  );
}
