// Copied from js/data_kalendar.js
/**
 * DATA KALENDAR PENERBITAN - MyLabourHub
 * Format: { tarikh: "YYYY-MM-DD", tajuk: "...", kategori: "..." }
 * Kategori: "penawaran-buruh", "permintaan-buruh", "produktiviti-buruh",
 *           "lmr", "ews", "gaji-upah", "sektor-informal", "siswazah"
 */

const dataKalendar = [
    // ── 2026 ──
    { tarikh: "2026-01-09", tajuk: "Statistik Tenaga Buruh, November 2025", kategori: "penawaran-buruh" },
    { tarikh: "2026-01-27", tajuk: "Statistik Upah Pekerja (Sektor Formal), Suku Tahun Ketiga 2025", kategori: "ews" },
    { tarikh: "2026-02-11", tajuk: "Statistik Tenaga Buruh, Disember 2025", kategori: "penawaran-buruh" },
    { tarikh: "2026-02-11", tajuk: "Survei Tenaga Buruh, Suku Tahun Keempat 2025", kategori: "penawaran-buruh" },
    { tarikh: "2026-02-12", tajuk: "Statistik Guna Tenaga, Suku Tahun Keempat 2025", kategori: "permintaan-buruh" },
    { tarikh: "2026-02-23", tajuk: "Produktiviti Buruh, Suku Tahun Keempat 2025", kategori: "produktiviti-buruh" },
    { tarikh: "2026-02-26", tajuk: "Sorotan Pasaran Buruh (LMR), Suku Keempat 2025", kategori: "lmr" },
    { tarikh: "2026-03-11", tajuk: "Statistik Tenaga Buruh, Januari 2026", kategori: "penawaran-buruh" },
    { tarikh: "2026-04-10", tajuk: "Statistik Tenaga Buruh, Februari 2026", kategori: "penawaran-buruh" },
    { tarikh: "2026-04-29", tajuk: "Statistik Upah Pekerja (Sektor Formal), Suku Tahun Keempat 2025", kategori: "ews" },
    { tarikh: "2026-05-12", tajuk: "Statistik Tenaga Buruh, Mac 2026", kategori: "penawaran-buruh" },
    { tarikh: "2026-05-12", tajuk: "Survei Tenaga Buruh, Suku Tahun Pertama 2026", kategori: "penawaran-buruh" },
    { tarikh: "2026-05-14", tajuk: "Statistik Guna Tenaga, Suku Tahun Pertama 2026", kategori: "permintaan-buruh" },
    { tarikh: "2026-05-21", tajuk: "Produktiviti Buruh, Suku Tahun Pertama 2026", kategori: "produktiviti-buruh" },
    { tarikh: "2026-05-22", tajuk: "Sorotan Pasaran Buruh (LMR), Suku Pertama 2026", kategori: "lmr" },
    { tarikh: "2026-06-11", tajuk: "Statistik Tenaga Buruh, April 2026", kategori: "penawaran-buruh" },
    { tarikh: "2026-06-26", tajuk: "Survei Tenaga Buruh 2025", kategori: "penawaran-buruh" },
    { tarikh: "2026-07-10", tajuk: "Statistik Tenaga Buruh, Mei 2026", kategori: "penawaran-buruh" },
    { tarikh: "2026-07-29", tajuk: "Statistik Upah Pekerja (Sektor Formal), Suku Tahun Pertama 2026", kategori: "ews" },
    { tarikh: "2026-08-11", tajuk: "Statistik Tenaga Buruh, Jun 2026", kategori: "penawaran-buruh" },
    { tarikh: "2026-08-11", tajuk: "Survei Tenaga Buruh, Suku Tahun Kedua 2026", kategori: "penawaran-buruh" },
    { tarikh: "2026-08-13", tajuk: "Statistik Guna Tenaga, Suku Tahun Kedua 2026", kategori: "permintaan-buruh" },
    { tarikh: "2026-08-20", tajuk: "Produktiviti Buruh, Suku Tahun Kedua 2026", kategori: "produktiviti-buruh" },
    { tarikh: "2026-08-27", tajuk: "Sorotan Pasaran Buruh (LMR), Suku Kedua 2026", kategori: "lmr" },
    { tarikh: "2026-09-09", tajuk: "Survei Sektor Informal dan Pekerjaan, 2025", kategori: "sektor-informal" },
    { tarikh: "2026-09-11", tajuk: "Statistik Tenaga Buruh, Julai 2026", kategori: "penawaran-buruh" },
    { tarikh: "2026-09-29", tajuk: "Survei Gaji dan Upah 2026", kategori: "gaji-upah" },
    { tarikh: "2026-10-09", tajuk: "Statistik Tenaga Buruh, Ogos 2026", kategori: "penawaran-buruh" },
    { tarikh: "2026-10-27", tajuk: "Statistik Upah Pekerja (Sektor Formal), Suku Tahun Kedua 2026", kategori: "ews" },
    { tarikh: "2026-11-05", tajuk: "Statistik Siswazah 2025", kategori: "siswazah" },
    { tarikh: "2026-11-11", tajuk: "Statistik Tenaga Buruh, September 2026", kategori: "penawaran-buruh" },
    { tarikh: "2026-11-11", tajuk: "Survei Tenaga Buruh, Suku Tahun Ketiga 2026", kategori: "penawaran-buruh" },
    { tarikh: "2026-11-12", tajuk: "Statistik Guna Tenaga, Suku Tahun Ketiga 2026", kategori: "permintaan-buruh" },
    { tarikh: "2026-11-24", tajuk: "Produktiviti Buruh, Suku Tahun Ketiga 2026", kategori: "produktiviti-buruh" },
    { tarikh: "2026-11-25", tajuk: "Sorotan Pasaran Buruh (LMR), Suku Ketiga 2026", kategori: "lmr" },
    { tarikh: "2026-12-11", tajuk: "Statistik Tenaga Buruh, Oktober 2026", kategori: "penawaran-buruh" },
];

// Warna & label ikut kategori sebenar yang digunakan dalam dataKalendar di atas.
// "label" ialah teks kemas yang dipaparkan pada badge (elak papar slug mentah
// macam "penawaran-buruh"). Kategori baru yang ditambah pada dataKalendar tapi
// tak disenaraikan di sini akan jatuh balik ke warna kelabu default dalam
// script kalendar (index_v2.php).
const warnKategori = {
    "penawaran-buruh":    { label: "Penawaran Buruh",              bg: "#dbeafe", text: "#1d4ed8", dot: "#3b82f6" }, // biru
    "permintaan-buruh":   { label: "Permintaan Buruh",             bg: "#ffe4e6", text: "#9f1239", dot: "#f43f5e" }, // rose
    "produktiviti-buruh": { label: "Produktiviti Buruh",           bg: "#fef9c3", text: "#854d0e", dot: "#eab308" }, // kuning
    "lmr":                { label: "Sorotan Pasaran Buruh (LMR)", bg: "#f3e8ff", text: "#6b21a8", dot: "#a855f7" }, // ungu
    "ews":                { label: "Statistik Upah (EWS)",        bg: "#ccfbf1", text: "#0f766e", dot: "#14b8a6" }, // teal
    "gaji-upah":          { label: "Gaji & Upah",                  bg: "#ffedd5", text: "#9a3412", dot: "#f97316" }, // oren
    "sektor-informal":    { label: "Sektor Informal",              bg: "#dcfce7", text: "#15803d", dot: "#22c55e" }, // hijau
    "siswazah":           { label: "Siswazah",                     bg: "#e0e7ff", text: "#4338ca", dot: "#6366f1" }, // indigo
};

// Label bulan BM
const namaBulan = ["Januari","Februari","Mac","April","Mei","Jun","Jul","Ogos","September","Oktober","November","Disember"];
const namaHari  = ["Ahad","Isnin","Selasa","Rabu","Khamis","Jumaat","Sabtu"];

export { dataKalendar, warnKategori, namaBulan, namaHari };
