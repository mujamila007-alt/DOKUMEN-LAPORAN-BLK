import { sql } from "drizzle-orm";
import { db } from "@/db";
import { activities, documents, folders } from "@/db/schema";
import { getContentStats, type DocumentContent } from "@/lib/document-types";

const p = (text = ""): DocumentContent => ({ type: "paragraph", content: text ? [{ type: "text", text }] : undefined });
const h = (level: number, text: string): DocumentContent => ({ type: "heading", attrs: { level }, content: [{ type: "text", text }] });
const list = (items: string[], ordered = false): DocumentContent => ({
  type: ordered ? "orderedList" : "bulletList",
  content: items.map((text) => ({ type: "listItem", content: [p(text)] })),
});
const table = (rows: string[][]): DocumentContent => ({
  type: "table",
  content: rows.map((cells, index) => ({
    type: "tableRow",
    content: cells.map((text) => ({ type: index === 0 ? "tableHeader" : "tableCell", content: [p(text)] })),
  })),
});
const doc = (...content: DocumentContent[]): DocumentContent => ({ type: "doc", content });

const folderSeed = [
  { id: "5a8463f2-daf6-45de-a512-0f4a22b1a001", name: "Kinerja & Keuangan", description: "Laporan capaian, anggaran, dan evaluasi berkala.", color: "#3157d5" },
  { id: "5a8463f2-daf6-45de-a512-0f4a22b1a002", name: "Program & Proyek", description: "Dokumen pelaksanaan program strategis dan proyek.", color: "#0f9f8f" },
  { id: "5a8463f2-daf6-45de-a512-0f4a22b1a003", name: "Audit & Kepatuhan", description: "Hasil pemeriksaan, inspeksi, dan tindak lanjut.", color: "#e36b45" },
  { id: "5a8463f2-daf6-45de-a512-0f4a22b1a004", name: "Sumber Daya Manusia", description: "Pengembangan pegawai dan laporan kepersonaliaan.", color: "#8b5cf6" },
  { id: "5a8463f2-daf6-45de-a512-0f4a22b1a005", name: "Layanan Pelanggan", description: "Umpan balik, survei, dan peningkatan kualitas layanan.", color: "#d49b20" },
];

const documentSeed = [
  {
    id: "d1f74bd5-0bca-4f15-a501-000000000001", folderId: folderSeed[0].id,
    title: "Laporan Kinerja Operasional Triwulan I 2026", documentNumber: "LKO/OPS/I/2026/014",
    summary: "Evaluasi capaian delapan indikator operasional, ketepatan layanan, dan tindak lanjut kendala selama Januari–Maret 2026.",
    category: "Kinerja", status: "final", reportDate: "2026-03-31", author: "Rani Kusuma", department: "Biro Operasional",
    tags: ["triwulan", "operasional", "kinerja"], isFavorite: true,
    updatedAt: new Date("2026-04-03T08:40:00+07:00"),
    content: doc(
      h(1, "Laporan Kinerja Operasional Triwulan I 2026"),
      p("Biro Operasional · Periode 1 Januari–31 Maret 2026 · Nomor LKO/OPS/I/2026/014"),
      h(2, "Ringkasan eksekutif"),
      p("Pada Triwulan I 2026, enam dari delapan indikator utama mencapai atau melampaui target. Rata-rata waktu penyelesaian layanan membaik dari 3,8 menjadi 3,1 hari kerja. Dua indikator yang masih memerlukan perhatian adalah penyelesaian tindak lanjut lintas unit dan kelengkapan bukti digital."),
      h(2, "Capaian indikator utama"),
      table([
        ["Indikator", "Target", "Realisasi", "Capaian"],
        ["Permintaan layanan selesai tepat waktu", "95%", "96,4%", "Melampaui target"],
        ["Dokumen terverifikasi dalam 2 hari", "90%", "92,1%", "Melampaui target"],
        ["Tindak lanjut lintas unit selesai", "90%", "84,6%", "Perlu perbaikan"],
        ["Bukti digital lengkap", "98%", "94,8%", "Perlu perbaikan"],
        ["Insiden operasional berulang", "≤ 2 kasus", "1 kasus", "Sesuai target"],
      ]),
      h(2, "Capaian dan perbaikan proses"),
      list([
        "Penerapan antrean prioritas mengurangi waktu tunggu verifikasi sebesar 18% dibandingkan Triwulan IV 2025.",
        "Validasi berjenjang pada 12 jenis formulir menurunkan pengembalian dokumen dari 11,2% menjadi 7,6%.",
        "Rekonsiliasi mingguan bersama unit keuangan menyelesaikan 37 selisih pencatatan tanpa eskalasi lebih lanjut.",
      ]),
      h(2, "Kendala yang memerlukan perhatian"),
      p("Keterlambatan tindak lanjut terutama terjadi pada permintaan yang membutuhkan data dari lebih dari dua unit. Kelengkapan bukti digital juga belum seragam karena penamaan berkas masih dilakukan manual oleh sebagian petugas."),
      h(2, "Rencana Triwulan II"),
      list(["Menetapkan satu penghubung tindak lanjut pada setiap unit.", "Menerapkan konvensi nama berkas dan validasi kelengkapan sebelum unggah.", "Melakukan evaluasi indikator setiap dua pekan hingga capaian stabil di atas target."], true),
    ),
  },
  {
    id: "d1f74bd5-0bca-4f15-a501-000000000002", folderId: folderSeed[0].id,
    title: "Laporan Realisasi Anggaran Triwulan I 2026", documentNumber: "LRA/KEU/I/2026/008",
    summary: "Perbandingan anggaran dan realisasi belanja per program, analisis deviasi, serta proyeksi serapan sampai akhir semester.",
    category: "Keuangan", status: "review", reportDate: "2026-03-31", author: "Dimas Prakoso", department: "Bagian Keuangan",
    tags: ["anggaran", "keuangan", "triwulan"], isFavorite: true,
    updatedAt: new Date("2026-04-02T14:15:00+07:00"),
    content: doc(
      h(1, "Laporan Realisasi Anggaran Triwulan I 2026"),
      p("Disusun oleh Bagian Keuangan berdasarkan buku besar dan dokumen pertanggungjawaban yang diterima sampai 31 Maret 2026."),
      h(2, "Ikhtisar realisasi"),
      table([
        ["Program", "Anggaran (Rp juta)", "Realisasi (Rp juta)", "Serapan"],
        ["Penguatan layanan operasional", "4.800", "1.104", "23,0%"],
        ["Transformasi digital", "3.200", "896", "28,0%"],
        ["Pengembangan sumber daya", "1.500", "255", "17,0%"],
        ["Pemeliharaan sarana kantor", "900", "162", "18,0%"],
        ["Total", "10.400", "2.417", "23,2%"],
      ]),
      h(2, "Analisis deviasi"),
      p("Realisasi konsolidasi sebesar 23,2% berada 1,8 poin di bawah proyeksi linier. Deviasi paling besar terdapat pada program pengembangan sumber daya karena dua angkatan pelatihan dijadwalkan ulang ke Mei 2026. Program transformasi digital mencatat serapan lebih tinggi setelah pembayaran termin kedua dipercepat sesuai hasil uji penerimaan."),
      h(2, "Kualitas pertanggungjawaban"),
      list(["Sebanyak 94 dari 98 dokumen pertanggungjawaban telah lengkap dan terverifikasi.", "Empat dokumen menunggu koreksi bukti perjalanan dinas tanpa selisih nilai material.", "Tidak ditemukan pengeluaran di luar pagu program pada periode ini."]),
      h(2, "Proyeksi dan tindak lanjut"),
      p("Dengan memperhitungkan kontrak berjalan dan jadwal pelatihan revisi, proyeksi serapan Semester I adalah 48,6%. Bagian Keuangan akan memperbarui proyeksi arus kas pada 15 April dan meminta konfirmasi rencana penagihan dari seluruh pemilik program paling lambat 10 April 2026."),
    ),
  },
  {
    id: "d1f74bd5-0bca-4f15-a501-000000000003", folderId: folderSeed[1].id,
    title: "Progres Implementasi Digitalisasi Arsip", documentNumber: "PROYEK/DIGI/2026/021",
    summary: "Status migrasi arsip aktif, pengembangan modul katalog, uji pengguna, dan mitigasi risiko proyek digitalisasi.",
    category: "Proyek", status: "review", reportDate: "2026-04-01", author: "Alya Mahendra", department: "Unit Transformasi Digital",
    tags: ["digitalisasi", "arsip", "proyek"], isFavorite: false,
    updatedAt: new Date("2026-04-01T16:25:00+07:00"),
    content: doc(
      h(1, "Progres Implementasi Digitalisasi Arsip"),
      p("Periode pelaporan: 16–31 Maret 2026 · Manajer proyek: Alya Mahendra · Status keseluruhan: sesuai jadwal dengan satu risiko sedang."),
      h(2, "Status pekerjaan"),
      table([
        ["Milestone", "Rencana selesai", "Progres", "Keterangan"],
        ["Inventarisasi arsip aktif", "28 Februari 2026", "100%", "18.420 dokumen terinventarisasi"],
        ["Pemindaian dan indeksasi", "30 April 2026", "62%", "11.437 dokumen selesai diperiksa"],
        ["Pengembangan modul katalog", "15 April 2026", "84%", "Fitur pencarian lanjutan dalam pengujian"],
        ["Uji penerimaan pengguna", "10 Mei 2026", "25%", "12 dari 48 skenario telah diuji"],
      ]),
      h(2, "Hasil periode berjalan"),
      list(["Rata-rata produktivitas pemindaian meningkat menjadi 780 halaman per hari setelah penataan ulang meja kerja.", "Pemeriksaan kualitas otomatis menandai 126 halaman buram; seluruhnya telah dipindai ulang.", "Uji awal pencarian menemukan dokumen dalam rata-rata 1,4 detik pada sampel 11 ribu arsip."]),
      h(2, "Risiko dan mitigasi"),
      p("Ketersediaan satu operator indeksasi berkurang selama dua pekan karena penugasan lain. Tim telah mengalihkan 30% antrean ke operator cadangan dan memprioritaskan arsip dengan retensi permanen. Risiko keterlambatan saat ini dinilai sedang dan belum mengubah tanggal serah terima."),
      h(2, "Kebutuhan keputusan"),
      p("Pimpinan unit diminta menyetujui tambahan enam skenario uji untuk hak akses dokumen terbatas sebelum 8 April 2026. Persetujuan diperlukan agar pengujian keamanan dapat berjalan bersamaan dengan uji fungsional."),
    ),
  },
  {
    id: "d1f74bd5-0bca-4f15-a501-000000000004", folderId: folderSeed[2].id,
    title: "Laporan Audit Internal Pengelolaan Aset 2025", documentNumber: "AUDIT/AST/2026/003",
    summary: "Hasil audit kepatuhan pencatatan, pemanfaatan, dan pemeliharaan aset beserta rekomendasi dan jadwal tindak lanjut.",
    category: "Audit & Kepatuhan", status: "final", reportDate: "2026-02-20", author: "Fadli Ramadhan", department: "Satuan Audit Internal",
    tags: ["audit", "aset", "rekomendasi"], isFavorite: false,
    updatedAt: new Date("2026-02-24T10:05:00+07:00"),
    content: doc(
      h(1, "Laporan Audit Internal Pengelolaan Aset 2025"),
      h(2, "Tujuan dan ruang lingkup"),
      p("Audit dilakukan pada 3–14 Februari 2026 untuk menilai kecukupan pengendalian atas pencatatan, keberadaan fisik, pemanfaatan, dan pemeliharaan aset tahun buku 2025. Sampel mencakup 60 aset pada empat unit dengan nilai buku gabungan Rp3,72 miliar."),
      h(2, "Kesimpulan"),
      p("Pengendalian umum telah berjalan, namun pemutakhiran lokasi aset dan dokumentasi pemeliharaan belum konsisten. Dari empat temuan, satu dikategorikan risiko tinggi, dua risiko sedang, dan satu risiko rendah."),
      h(2, "Temuan dan rekomendasi"),
      table([
        ["Kode", "Kondisi", "Risiko", "Rekomendasi"],
        ["AST-01", "7 aset berpindah ruangan tanpa berita acara", "Tinggi", "Rekonsiliasi lokasi dan wajibkan persetujuan digital"],
        ["AST-02", "9 label aset terkelupas atau tidak terbaca", "Sedang", "Cetak ulang label tahan lama dan verifikasi foto"],
        ["AST-03", "Riwayat servis 4 kendaraan belum terpusat", "Sedang", "Konsolidasi bukti servis dalam register aset"],
        ["AST-04", "2 kartu inventaris memakai kode lama", "Rendah", "Pemutakhiran kode dan pemeriksaan silang"],
      ]),
      h(2, "Tanggapan manajemen"),
      p("Bagian Umum menyetujui seluruh rekomendasi. Rekonsiliasi tujuh aset berisiko tinggi telah selesai pada 18 Februari 2026. Pencetakan label dan konsolidasi bukti servis ditargetkan selesai pada 31 Maret 2026, dengan verifikasi audit lanjutan pada minggu kedua April."),
      h(2, "Rencana pemantauan"),
      list(["AST-01: verifikasi berita acara dan bukti foto — selesai.", "AST-02 dan AST-03: pemeriksaan bukti penyelesaian pada 10 April 2026.", "AST-04: konfirmasi pemutakhiran register pada akhir Maret 2026."], true),
    ),
  },
  {
    id: "d1f74bd5-0bca-4f15-a501-000000000005", folderId: folderSeed[3].id,
    title: "Evaluasi Pelatihan Kepemimpinan Dasar Angkatan II", documentNumber: "SDM/DIKLAT/2026/017",
    summary: "Evaluasi reaksi dan pembelajaran 28 peserta pelatihan kepemimpinan dasar, termasuk rekomendasi penguatan pascapelatihan.",
    category: "SDM", status: "draft", reportDate: "2026-03-28", author: "Nadia Putri", department: "Pusat Pengembangan SDM",
    tags: ["pelatihan", "kepemimpinan", "evaluasi"], isFavorite: false,
    updatedAt: new Date("2026-03-30T09:50:00+07:00"),
    content: doc(
      h(1, "Evaluasi Pelatihan Kepemimpinan Dasar Angkatan II"),
      p("Pelaksanaan: 23–27 Maret 2026 · Jumlah peserta: 28 orang · Fasilitator: Pusat Pengembangan SDM dan Learning Partner Nusantara."),
      h(2, "Ringkasan pelaksanaan"),
      p("Seluruh peserta menyelesaikan 36 jam pembelajaran yang mencakup kepemimpinan situasional, komunikasi umpan balik, pengambilan keputusan, dan pengelolaan kinerja tim. Tingkat kehadiran rata-rata mencapai 98,2%."),
      h(2, "Hasil evaluasi"),
      table([
        ["Aspek", "Hasil", "Target", "Catatan"],
        ["Kepuasan keseluruhan", "4,62 / 5", "≥ 4,30", "26 tanggapan valid"],
        ["Peningkatan nilai pre-test ke post-test", "+21,4 poin", "+15 poin", "Rata-rata 64,1 menjadi 85,5"],
        ["Kelulusan studi kasus", "26 dari 28 peserta", "≥ 90%", "Dua peserta mengikuti remedial"],
        ["Relevansi dengan tugas", "4,48 / 5", "≥ 4,20", "Simulasi dinilai paling bermanfaat"],
      ]),
      h(2, "Umpan balik peserta"),
      list(["Simulasi percakapan kinerja membantu peserta mempraktikkan umpan balik yang spesifik.", "Peserta meminta tambahan contoh pengelolaan tim lintas lokasi dan shift.", "Materi pengambilan keputusan perlu dialokasikan lebih lama untuk membahas kasus nyata."]),
      h(2, "Rekomendasi"),
      p("Tambahkan sesi klinik kasus selama 90 menit pada angkatan berikutnya dan dampingan kelompok selama enam pekan. Atasan peserta diminta meninjau satu rencana pengembangan individu pada 17 April 2026 sebagai bukti penerapan pembelajaran."),
    ),
  },
  {
    id: "d1f74bd5-0bca-4f15-a501-000000000006", folderId: folderSeed[2].id,
    title: "Laporan Inspeksi Keselamatan Area Produksi", documentNumber: "K3/INSP/2026/011",
    summary: "Catatan inspeksi housekeeping, alat pelindung diri, jalur evakuasi, dan tindakan korektif pada area produksi.",
    category: "Keselamatan Kerja", status: "final", reportDate: "2026-03-18", author: "Bagas Wicaksono", department: "Tim K3",
    tags: ["K3", "inspeksi", "produksi"], isFavorite: true,
    updatedAt: new Date("2026-03-19T13:30:00+07:00"),
    content: doc(
      h(1, "Laporan Inspeksi Keselamatan Area Produksi"),
      p("Tanggal inspeksi: 18 Maret 2026, pukul 09.00–11.30 · Area: Lini 1, Lini 2, gudang bahan, dan jalur evakuasi utama."),
      h(2, "Hasil umum"),
      p("Kondisi keselamatan secara umum terkendali. Tidak ditemukan kondisi yang memerlukan penghentian pekerjaan. Inspeksi menghasilkan dua tindakan korektif segera dan tiga tindakan perbaikan terjadwal."),
      h(2, "Rincian hasil inspeksi"),
      table([
        ["Lokasi", "Temuan", "Tindakan", "Target"],
        ["Gudang bahan", "Satu kotak menghalangi sebagian akses APAR", "Kotak dipindahkan saat inspeksi", "Selesai"],
        ["Lini 2", "Dua operator belum memakai pelindung telinga", "Edukasi dan pemasangan pengingat visual", "Selesai"],
        ["Jalur timur", "Lampu tanda keluar kurang terang", "Penggantian modul lampu", "22 Maret"],
        ["Lini 1", "Catatan pemeriksaan harian mesin terlambat diisi", "Briefing ulang petugas shift", "20 Maret"],
        ["Area bongkar", "Garis batas pejalan kaki mulai pudar", "Pengecatan ulang marka", "27 Maret"],
      ]),
      h(2, "Verifikasi tindakan"),
      p("Tim K3 akan memverifikasi seluruh tindakan melalui foto dan pemeriksaan lapangan pada 30 Maret 2026. Temuan berulang pada periode berikutnya akan dieskalasikan kepada kepala area untuk evaluasi disiplin prosedur."),
    ),
  },
  {
    id: "d1f74bd5-0bca-4f15-a501-000000000007", folderId: folderSeed[4].id,
    title: "Survei Kepuasan Pelanggan Semester I 2026", documentNumber: "CS/SURVEI/2026/006",
    summary: "Analisis 412 tanggapan pelanggan mengenai ketepatan, kemudahan, kompetensi petugas, dan kualitas penyelesaian keluhan.",
    category: "Layanan", status: "review", reportDate: "2026-03-25", author: "Sinta Maharani", department: "Manajemen Layanan",
    tags: ["pelanggan", "survei", "layanan"], isFavorite: false,
    updatedAt: new Date("2026-03-27T11:20:00+07:00"),
    content: doc(
      h(1, "Survei Kepuasan Pelanggan Semester I 2026"),
      p("Pengumpulan data: 2–20 Maret 2026 · Metode: survei daring setelah layanan selesai · Tanggapan valid: 412 dari 438 tanggapan."),
      h(2, "Hasil utama"),
      p("Indeks kepuasan gabungan mencapai 88,6 dari 100, naik 3,2 poin dibandingkan periode yang sama tahun lalu. Aspek kompetensi petugas memperoleh nilai tertinggi, sedangkan kejelasan informasi status permintaan menjadi prioritas perbaikan."),
      table([
        ["Dimensi layanan", "Skor", "Perubahan tahunan", "Jumlah komentar"],
        ["Ketepatan waktu penyelesaian", "87,2", "+4,1", "68"],
        ["Kemudahan proses", "86,9", "+2,5", "74"],
        ["Kompetensi dan keramahan petugas", "92,4", "+1,8", "51"],
        ["Kejelasan informasi status", "82,7", "+3,9", "96"],
        ["Penyelesaian keluhan", "89,1", "+4,6", "33"],
      ]),
      h(2, "Temuan kualitatif"),
      list(["Pelanggan menghargai konfirmasi penerimaan berkas yang kini diberikan pada hari yang sama.", "Sebanyak 41 komentar meminta notifikasi otomatis saat status permintaan berubah.", "Waktu layanan pada loket pagi dinilai lebih konsisten daripada periode setelah pukul 14.00."]),
      h(2, "Rencana peningkatan"),
      list(["Meluncurkan notifikasi perubahan status pada kanal layanan sebelum akhir April.", "Menambah satu petugas pendamping pada periode pukul 14.00–16.00.", "Menguji templat penjelasan penyelesaian keluhan yang lebih ringkas dan mudah dipahami."], true),
    ),
  },
];

let seedPromise: Promise<void> | null = null;

async function runSeed() {
  const existing = await db.select({ id: documents.id }).from(documents).limit(1);
  if (existing.length > 0) return;

  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(741992)`);
    const check = await tx.select({ id: documents.id }).from(documents).limit(1);
    if (check.length > 0) return;
    await tx.insert(folders).values(folderSeed);
    await tx.insert(documents).values(documentSeed.map((item) => {
      const stats = getContentStats(item.content);
      return { ...item, ...stats, createdAt: item.updatedAt, lastOpenedAt: item.updatedAt };
    }));
    await tx.insert(activities).values([
      { documentId: documentSeed[0].id, action: "finalized", detail: "Laporan Kinerja Operasional ditetapkan sebagai dokumen final.", createdAt: new Date("2026-04-03T08:40:00+07:00") },
      { documentId: documentSeed[2].id, action: "updated", detail: "Progres pemindaian dan indeksasi diperbarui menjadi 62%.", createdAt: new Date("2026-04-01T16:25:00+07:00") },
      { documentId: documentSeed[1].id, action: "review", detail: "Laporan realisasi anggaran dikirim untuk peninjauan.", createdAt: new Date("2026-04-02T14:15:00+07:00") },
      { documentId: documentSeed[6].id, action: "updated", detail: "Analisis 412 tanggapan survei ditambahkan.", createdAt: new Date("2026-03-27T11:20:00+07:00") },
    ]);
  });
}

export async function ensureSeed() {
  if (!seedPromise) {
    seedPromise = runSeed().catch((error) => {
      seedPromise = null;
      throw error;
    });
  }
  return seedPromise;
}
