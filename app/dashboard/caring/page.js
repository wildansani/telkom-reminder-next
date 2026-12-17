'use client';
import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

function toIsoDate(raw) {
  const s = String(raw || '').trim();
  if (!s) return new Date().toISOString().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (m) {
    const dd = m[1].padStart(2, '0');
    const mm = m[2].padStart(2, '0');
    return `${m[3]}-${mm}-${dd}`;
  }
  const dt = new Date(s);
  if (!Number.isNaN(dt.getTime())) return dt.toISOString().slice(0, 10);
  return new Date().toISOString().slice(0, 10);
}

function formatTanggalIndo(isoOrRaw) {
  const iso = toIsoDate(isoOrRaw);
  const dt = new Date(iso + 'T00:00:00Z');
  if (Number.isNaN(dt.getTime())) return isoOrRaw || '-';
  return dt.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatTanggalPanjang(isoOrRaw) {
  const iso = toIsoDate(isoOrRaw);
  const dt = new Date(iso + 'T00:00:00Z');
  if (Number.isNaN(dt.getTime())) return isoOrRaw || '-';
  return dt.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function parseIntVal(val) {
  const cleaned = String(val ?? '').replace(/[^\d-]/g, '');
  const n = parseInt(cleaned, 10);
  return Number.isNaN(n) ? 0 : n;
}

function emptyReport(defaultNama = 'Wildan Sani', defaultTgl = '') {
  return {
    nama_pic: defaultNama,
    tgl_report: defaultTgl || new Date().toISOString().slice(0, 10),
    total_konfirmasi: 0,
    hasil_caring_ulang: 0,
    not_contacted: 0,
    contacted: 0,
    reject: 0,
    tagihan_melonjak: 0,
    kendala_keuangan: 0,
    sudah_minta_cabut: 0,
    tidak_merasa_pasang: 0,
    janji_bayar: 0,
    tidak_ada_cp: 0,
    sudah_bayar: 0,
    caring_by_wa: 0,
  };
}

function parseReportCallingText(rawText, fallbackNama = 'Wildan Sani', fallbackTgl = '') {
  const base = emptyReport(fallbackNama, fallbackTgl);
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  for (const line of lines) {
    if (line.startsWith('#')) continue;
    const match = line.match(/^([^:]+?)\s*:\s*(.+)$/);
    if (!match) continue;

    const key = match[1]
      .replace(/^[^\p{L}\p{N}]+/gu, '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
    const val = match[2].trim();

    if (key === 'nama' || key === 'nama pic' || key === 'pic') {
      base.nama_pic = val || fallbackNama;
    } else if (key.startsWith('tgl') || key.includes('tanggal')) {
      base.tgl_report = toIsoDate(val);
    } else if (key.includes('total konfirmasi')) {
      base.total_konfirmasi = parseIntVal(val);
    } else if (key.includes('hasil') && key.includes('ulang')) {
      base.hasil_caring_ulang = parseIntVal(val);
    } else if (key.includes('not contacted')) {
      base.not_contacted = parseIntVal(val);
    } else if (key.includes('contacted')) {
      base.contacted = parseIntVal(val);
    } else if (key.includes('reject')) {
      base.reject = parseIntVal(val);
    } else if (key.includes('tagihan melonjak')) {
      base.tagihan_melonjak = parseIntVal(val);
    } else if (key.includes('kendala keuangan')) {
      base.kendala_keuangan = parseIntVal(val);
    } else if (key.includes('minta cabut')) {
      base.sudah_minta_cabut = parseIntVal(val);
    } else if (key.includes('tidak merasa pasang')) {
      base.tidak_merasa_pasang = parseIntVal(val);
    } else if (key.includes('janji bayar')) {
      base.janji_bayar = parseIntVal(val);
    } else if (key.includes('tidak ada cp')) {
      base.tidak_ada_cp = parseIntVal(val);
    } else if (key.includes('sudah bayar')) {
      base.sudah_bayar = parseIntVal(val);
    } else if (key.includes('wa') || key.includes('whatsapp')) {
      base.caring_by_wa = parseIntVal(val);
    }
  }

  return base;
}

function sumReportList(list) {
  return list.reduce(
    (acc, r) => {
      acc.total_konfirmasi += Number(r.total_konfirmasi || 0);
      acc.hasil_caring_ulang += Number(r.hasil_caring_ulang || 0);
      acc.not_contacted += Number(r.not_contacted || 0);
      acc.contacted += Number(r.contacted || 0);
      acc.reject += Number(r.reject || 0);
      acc.tagihan_melonjak += Number(r.tagihan_melonjak || 0);
      acc.kendala_keuangan += Number(r.kendala_keuangan || 0);
      acc.sudah_minta_cabut += Number(r.sudah_minta_cabut || 0);
      acc.tidak_merasa_pasang += Number(r.tidak_merasa_pasang || 0);
      acc.janji_bayar += Number(r.janji_bayar || 0);
      acc.tidak_ada_cp += Number(r.tidak_ada_cp || 0);
      acc.sudah_bayar += Number(r.sudah_bayar || 0);
      acc.caring_by_wa += Number(r.caring_by_wa || 0);
      return acc;
    },
    emptyReport('', '')
  );
}

const NUMERIC_FIELDS = [
  ['total_konfirmasi', 'Total Konfirmasi'],
  ['hasil_caring_ulang', 'Hasil Caring Ulang'],
  ['not_contacted', 'Not Contacted'],
  ['contacted', 'Contacted'],
  ['reject', 'Reject'],
  ['janji_bayar', 'Janji Bayar'],
  ['sudah_bayar', 'Sudah Bayar'],
  ['tidak_ada_cp', 'Tidak Ada CP'],
  ['kendala_keuangan', 'Kendala Keuangan'],
  ['tagihan_melonjak', 'Tagihan Melonjak'],
  ['sudah_minta_cabut', 'Sudah Minta Cabut'],
  ['tidak_merasa_pasang', 'Tidak Merasa Pasang'],
  ['caring_by_wa', 'Caring by WA'],
];

const BREAKDOWN_FIELDS = [
  ['total_konfirmasi', 'Total Pelanggan / Konfirmasi'],
  ['not_contacted', 'Not Contacted'],
  ['contacted', 'Contacted'],
  ['janji_bayar', 'Janji Bayar'],
  ['sudah_bayar', 'Sudah Bayar'],
  ['reject', 'Reject'],
  ['tidak_ada_cp', 'Tidak Ada CP'],
  ['kendala_keuangan', 'Kendala Keuangan'],
  ['tagihan_melonjak', 'Tagihan Melonjak'],
  ['sudah_minta_cabut', 'Sudah Minta Cabut'],
  ['tidak_merasa_pasang', 'Tidak Merasa Pasang'],
  ['hasil_caring_ulang', 'Hasil Caring Ulang'],
];

export default function CaringDashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [interns, setInterns] = useState([]);
  const [selectedInternId, setSelectedInternId] = useState('all');

  const [showModal, setShowModal] = useState(false);
  const [rawPaste, setRawPaste] = useState('');
  const [formData, setFormData] = useState(() => emptyReport('Wildan Sani'));
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const isMentor = String(user?.role || '').toLowerCase() === 'mentor';

  const loadReports = async (userObj, keepId = null, targetIntern = 'all') => {
    setLoading(true);
    try {
      const mentorMode = String(userObj?.role || '').toLowerCase() === 'mentor';
      const url = mentorMode ? '/api/caring?role=mentor&targetUserId=' + encodeURIComponent(targetIntern) : '/api/caring?userId=' + encodeURIComponent(userObj.id);
      const res = await fetch(url);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Gagal memuat laporan caring');
      const list = Array.isArray(json.data) ? json.data : [];
      setReports(list);
      if (Array.isArray(json.interns)) setInterns(json.interns);
      if (keepId) {
        setSelectedId(keepId);
      } else if (list.length > 0) {
        setSelectedId((prev) => prev || list[0].id);
      } else {
        setSelectedId(null);
      }
    } catch (err) {
      setStatusMsg('Gagal memuat data: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const saved = localStorage.getItem('user');
    if (!saved) {
      router.push('/login');
      return;
    }
    const parsed = JSON.parse(saved);
    setUser(parsed);
    loadReports(parsed, null, 'all');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  const handleLogoError = (e) => {
    const src = e.currentTarget.getAttribute('src') || '';
    if (src.endsWith('/logo-telkom.png')) {
      e.currentTarget.setAttribute('src', '/logo-telkom.svg');
    } else if (src.endsWith('/logo-telkom.svg')) {
      e.currentTarget.setAttribute('src', '/logo-telkom.webp');
    } else if (src.endsWith('/logo-telkom.webp')) {
      e.currentTarget.setAttribute('src', '/logo-telkom.jpg');
    } else {
      e.currentTarget.style.display = 'none';
    }
  };

  const openInputModal = () => {
    const defaultName = user?.nama_lengkap || user?.name || user?.username || 'Wildan Sani';
    setRawPaste('');
    setFormData(emptyReport(defaultName));
    setShowModal(true);
  };

  const handlePasteChange = (text) => {
    setRawPaste(text);
    const defaultName = user?.nama_lengkap || user?.name || user?.username || 'Wildan Sani';
    setFormData(parseReportCallingText(text, defaultName, formData.tgl_report));
  };

  const updateNumericField = (key, val) => {
    setFormData((prev) => ({ ...prev, [key]: parseIntVal(val) }));
  };

  const handleSaveReport = async (e) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setStatusMsg('');
    try {
      const payloadData = {
        ...formData,
        nama_pic: String(formData.nama_pic || '').trim() || 'Wildan Sani',
        tgl_report: toIsoDate(formData.tgl_report),
      };
      const res = await fetch('/api/caring', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, data: payloadData }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Gagal menyimpan laporan');

      setShowModal(false);
      setStatusMsg(
        `Laporan harian tersimpan: ${payloadData.nama_pic} (${formatTanggalIndo(payloadData.tgl_report)}) — Total Konfirmasi: ${payloadData.total_konfirmasi}.`
      );
      await loadReports(user, json.data?.id || null, selectedInternId);
    } catch (err) {
      setStatusMsg('Gagal menyimpan: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRow = async (id, e) => {
    e.stopPropagation();
    if (!confirm('Hapus laporan harian ini?')) return;
    try {
      const res = await fetch(`/api/caring?id=${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Gagal menghapus');
      setStatusMsg('Laporan harian dihapus.');
      if (selectedId === id) setSelectedId(null);
      await loadReports(user, null, selectedInternId);
    } catch (err) {
      setStatusMsg('Gagal menghapus: ' + err.message);
    }
  };

  // Total akumulasi seluruh data caring (semua laporan tersimpan)
  const allTimeTotals = useMemo(() => sumReportList(reports), [reports]);

  // Data sesuai rentang tanggal filter (bila difilter)
  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      const iso = toIsoDate(r.tgl_report);
      if (fromDate && iso < fromDate) return false;
      if (toDate && iso > toDate) return false;
      return true;
    });
  }, [reports, fromDate, toDate]);

  const filteredTotals = useMemo(() => sumReportList(filteredReports), [filteredReports]);

  // Grafik per tanggal (diurutkan kronologis tanggal agar mudah diklik per hari)
  const dailyChartItems = useMemo(() => {
    return [...filteredReports].sort((a, b) =>
      toIsoDate(a.tgl_report).localeCompare(toIsoDate(b.tgl_report))
    );
  }, [filteredReports]);

  const maxDailyTotal = useMemo(() => {
    return Math.max(1, ...dailyChartItems.map((r) => Number(r.total_konfirmasi || 0)));
  }, [dailyChartItems]);

  const selectedDetail = useMemo(() => {
    if (filteredReports.length === 0) return null;
    return filteredReports.find((r) => r.id === selectedId) || filteredReports[0];
  }, [filteredReports, selectedId]);

  if (!user) return null;

  const pctAllTime = (val) => {
    if (!allTimeTotals.total_konfirmasi) return '0%';
    return `${Math.round((Number(val || 0) / allTimeTotals.total_konfirmasi) * 100)}%`;
  };

  const statusDistribution = [
    ['Not Contacted', allTimeTotals.not_contacted],
    ['Contacted', allTimeTotals.contacted],
    ['Janji Bayar', allTimeTotals.janji_bayar],
    ['Sudah Bayar', allTimeTotals.sudah_bayar],
    ['Reject', allTimeTotals.reject],
    ['Tidak Ada CP', allTimeTotals.tidak_ada_cp],
  ];

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-[#ff1e2d] via-[#a8000a] to-[#0B192C] flex flex-col justify-between text-white selection:bg-white selection:text-[#990009] pb-12">
      {/* Ambient Wallpaper Glow ala macOS */}
      <div className="pointer-events-none absolute -top-36 -left-36 h-[28rem] w-[28rem] rounded-full bg-[#ff4d58]/35 blur-3xl" />
      <div className="pointer-events-none absolute top-1/4 -right-32 h-[30rem] w-[30rem] rounded-full bg-[#7a0007]/55 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 left-1/4 h-[28rem] w-[28rem] rounded-full bg-[#0B192C]/85 blur-3xl" />

      <div className="relative z-10">
        {/* macOS Top Menu Bar */}
        <header className="sticky top-0 z-30 px-3 sm:px-6 pt-3">
          <div className="max-w-7xl mx-auto rounded-2xl bg-black/30 backdrop-blur-2xl border border-white/20 px-4 py-2.5 flex flex-wrap justify-between items-center gap-3 shadow-[0_10px_30px_rgba(0,0,0,0.35)]">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 pr-1">
                <Link
                  href="/dashboard"
                  title="Kembali ke Dashboard"
                  className="h-3 w-3 rounded-full bg-[#FF5F56] hover:brightness-110 transition shadow-inner inline-block"
                />
                <span className="h-3 w-3 rounded-full bg-[#FFBD2E] shadow-inner inline-block" />
                <span className="h-3 w-3 rounded-full bg-[#27C93F] shadow-inner inline-block" />
              </div>

              <div className="bg-white/95 px-2.5 py-1 rounded-xl shadow-sm border border-white/60 flex items-center">
                <img
                  src="/logo-telkom.png"
                  alt="PT Telkom Indonesia"
                  onError={handleLogoError}
                  className="h-6 w-auto object-contain"
                />
              </div>

              <div className="hidden md:flex items-center gap-2 text-xs">
                <span className="font-black tracking-tight text-white">Caring Analytics Dashboard</span>
                <span className="text-white/35">/</span>
                <span className="text-rose-100/80 font-medium">
                  Rekap Harian (#Report_Calling) &amp; Akumulasi Hasil Caring
                </span>
              </div>

              <Link
                href="/dashboard"
                className="text-xs bg-white/15 hover:bg-white text-white hover:text-[#990009] border border-white/25 font-extrabold px-3 py-1.5 rounded-xl transition"
              >
                &lt;- Dashboard
              </Link>
            </div>

            <div className="flex items-center gap-2">
              {isMentor ? (
                <span className="text-[11px] font-black bg-emerald-400/20 border border-emerald-300/40 text-emerald-200 px-3 py-1.5 rounded-xl">
                  Mode Mentor • Read-Only
                </span>
              ) : (
                <button
                  type="button"
                  onClick={openInputModal}
                  className="text-xs bg-white hover:bg-rose-50 text-[#990009] font-black px-3.5 py-2 rounded-xl shadow-md transition cursor-pointer"
                >
                  + Input Laporan Harian
                </button>
              )}
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-3 sm:px-6 mt-5 space-y-5">
          {statusMsg && (
            <div className="rounded-2xl bg-white/15 backdrop-blur-xl border border-white/30 text-white text-xs font-bold px-4 py-3 shadow-lg flex justify-between items-center gap-2">
              <span>{statusMsg}</span>
              <button
                type="button"
                onClick={() => setStatusMsg('')}
                className="font-mono text-rose-100 hover:text-white cursor-pointer"
              >
                x
              </button>
            </div>
          )}

          {isMentor && (
            <div className="rounded-[24px] bg-white/12 backdrop-blur-2xl border border-white/20 p-4 shadow-[0_16px_40px_-14px_rgba(0,0,0,0.45)] flex flex-wrap justify-between items-center gap-3">
              <div>
                <h2 className="text-sm font-black text-white">Filter Progres Anak Magang</h2>
                <p className="text-[11px] text-rose-100/80">
                  Pilih semua anak magang atau pantau satu nama secara spesifik
                </p>
              </div>
              <select
                value={selectedInternId}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedInternId(val);
                  loadReports(user, null, val);
                }}
                className="bg-black/35 border border-white/25 rounded-xl px-3.5 py-2 text-xs font-bold text-white outline-none focus:border-white"
              >
                <option value="all" className="bg-[#0B192C] text-white">
                  Semua Anak Magang
                </option>
                {interns.map((it) => (
                  <option key={it.id} value={it.id} className="bg-[#0B192C] text-white">
                    {it.name} ({it.username})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Ringkasan Akumulasi Semua Data Caring */}
          <div className="rounded-[24px] bg-white/12 backdrop-blur-2xl border border-white/20 p-5 shadow-[0_16px_40px_-14px_rgba(0,0,0,0.45)] space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-2">
              <div>
                <h1 className="text-base sm:text-lg font-black text-white">
                  Akumulasi Hasil Caring (Semua Data)
                </h1>
                <p className="text-[11px] text-rose-100/80">
                  Total seluruh pelanggan/konfirmasi dan rincian status dari {reports.length} laporan harian tersimpan
                </p>
              </div>
              <span className="text-xs font-mono font-black bg-black/30 border border-white/15 px-3.5 py-1.5 rounded-full text-amber-200">
                Total Pelanggan (Semua Data): {allTimeTotals.total_konfirmasi}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {BREAKDOWN_FIELDS.map(([key, label]) => (
                <div
                  key={key}
                  className="bg-black/25 border border-white/15 rounded-2xl p-3 flex flex-col justify-between"
                >
                  <span className="text-[10px] font-bold text-rose-100/80">{label}</span>
                  <span className="text-xl font-mono font-black text-white mt-1">
                    {Number(allTimeTotals[key] || 0)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Filter Rentang Tanggal + Grafik Data Per Tanggal */}
          <div className="rounded-[24px] bg-white/12 backdrop-blur-2xl border border-white/20 p-5 shadow-[0_16px_40px_-14px_rgba(0,0,0,0.45)] space-y-4">
            <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-3 pb-3 border-b border-white/15">
              <div>
                <h2 className="text-sm font-black text-white">
                  Grafik Data Harian (Klik Tanggal untuk Cek Detail)
                </h2>
                <p className="text-[11px] text-rose-100/75">
                  Pilih tanggal pada grafik di bawah untuk menampilkan rincian lengkap hasil caring hari tersebut
                </p>
              </div>

              <div className="flex flex-wrap items-end gap-2.5 text-xs">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-rose-100/80 mb-1">
                    Dari:
                  </label>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="bg-black/30 border border-white/20 rounded-xl px-2.5 py-1.5 font-mono text-white outline-none focus:border-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-rose-100/80 mb-1">
                    Sampai:
                  </label>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="bg-black/30 border border-white/20 rounded-xl px-2.5 py-1.5 font-mono text-white outline-none focus:border-white"
                  />
                </div>
                {(fromDate || toDate) && (
                  <button
                    type="button"
                    onClick={() => {
                      setFromDate('');
                      setToDate('');
                    }}
                    className="bg-white/15 hover:bg-white text-white hover:text-[#990009] border border-white/20 font-bold px-3 py-1.5 rounded-xl transition cursor-pointer"
                  >
                    Reset Filter
                  </button>
                )}
              </div>
            </div>

            {/* Ringkasan Periode Terfilter */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
              <div className="bg-black/25 border border-white/15 rounded-xl px-3 py-2">
                <div className="text-[10px] text-rose-100/75 font-bold">Total Periode</div>
                <div className="font-mono font-black text-base text-white">
                  {filteredTotals.total_konfirmasi}
                </div>
              </div>
              <div className="bg-black/25 border border-white/15 rounded-xl px-3 py-2">
                <div className="text-[10px] text-rose-100/75 font-bold">Not Contacted</div>
                <div className="font-mono font-black text-base text-rose-200">
                  {filteredTotals.not_contacted}
                </div>
              </div>
              <div className="bg-black/25 border border-white/15 rounded-xl px-3 py-2">
                <div className="text-[10px] text-rose-100/75 font-bold">Contacted</div>
                <div className="font-mono font-black text-base text-sky-300">
                  {filteredTotals.contacted}
                </div>
              </div>
              <div className="bg-black/25 border border-white/15 rounded-xl px-3 py-2">
                <div className="text-[10px] text-rose-100/75 font-bold">Janji Bayar</div>
                <div className="font-mono font-black text-base text-amber-200">
                  {filteredTotals.janji_bayar}
                </div>
              </div>
              <div className="bg-black/25 border border-white/15 rounded-xl px-3 py-2">
                <div className="text-[10px] text-rose-100/75 font-bold">Sudah Bayar</div>
                <div className="font-mono font-black text-base text-emerald-300">
                  {filteredTotals.sudah_bayar}
                </div>
              </div>
            </div>

            {dailyChartItems.length === 0 ? (
              <div className="h-44 flex items-center justify-center text-xs text-rose-100/75">
                Belum ada laporan harian pada rentang ini. Klik &ldquo;+ Input Laporan Harian&rdquo; untuk menempel teks #Report_Calling.
              </div>
            ) : (
              <div className="h-64 flex items-end gap-3 overflow-x-auto pb-2 pt-4 border-b border-white/15">
                {dailyChartItems.map((item) => {
                  const tot = Number(item.total_konfirmasi || 0);
                  const nc = Number(item.not_contacted || 0);
                  const ct = Number(item.contacted || 0);
                  const jb = Number(item.janji_bayar || 0);
                  const sb = Number(item.sudah_bayar || 0);
                  const ulang = Number(item.hasil_caring_ulang || 0);
                  const isSelected = selectedDetail?.id === item.id;

                  const totH = Math.max(10, Math.round((tot / maxDailyTotal) * 100));
                  const ncH = Math.max(4, Math.round((nc / maxDailyTotal) * 100));
                  const ctH = Math.max(4, Math.round((ct / maxDailyTotal) * 100));
                  const jbH = Math.max(4, Math.round((jb / maxDailyTotal) * 100));

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`flex flex-col items-center justify-end h-full min-w-[104px] px-2 py-1.5 rounded-2xl border transition cursor-pointer ${
                        isSelected
                          ? 'bg-white/20 border-white shadow-lg'
                          : 'bg-black/20 hover:bg-black/30 border-white/10'
                      }`}
                    >
                      <div className="text-[10px] font-mono font-black text-white">
                        Tot: {tot}
                      </div>
                      <div className="text-[9px] font-mono text-amber-200">
                        JB:{jb} • SB:{sb} • Ulang:{ulang}
                      </div>

                      {/* Mini multi-bar per tanggal: Total | Not Contacted | Contacted | Janji Bayar */}
                      <div className="w-full h-28 flex items-end justify-center gap-1 mt-1.5 px-1">
                        <div
                          title={`Total Konfirmasi: ${tot}`}
                          className="w-2.5 rounded-t bg-white/95"
                          style={{ height: `${totH}%` }}
                        />
                        <div
                          title={`Not Contacted: ${nc}`}
                          className="w-2.5 rounded-t bg-rose-400/90"
                          style={{ height: `${ncH}%` }}
                        />
                        <div
                          title={`Contacted: ${ct}`}
                          className="w-2.5 rounded-t bg-sky-300/90"
                          style={{ height: `${ctH}%` }}
                        />
                        <div
                          title={`Janji Bayar: ${jb}`}
                          className="w-2.5 rounded-t bg-amber-300/95"
                          style={{ height: `${jbH}%` }}
                        />
                      </div>

                      <div
                        className={`text-[10px] font-black mt-1.5 px-2 py-0.5 rounded-full whitespace-nowrap ${
                          isSelected
                            ? 'bg-white text-[#990009]'
                            : 'text-rose-100/90 bg-black/25'
                        }`}
                      >
                        {formatTanggalIndo(item.tgl_report)}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap gap-4 text-[10px] font-bold text-rose-100/80 pt-1">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-white/95 inline-block" /> Total Konfirmasi
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-rose-400/90 inline-block" /> Not Contacted
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-sky-300/90 inline-block" /> Contacted
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-300/95 inline-block" /> Janji Bayar
              </span>
            </div>
          </div>

          {/* Detail Tanggal Terpilih + Distribusi Persentase Semua Data */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 rounded-[24px] bg-white/12 backdrop-blur-2xl border border-white/20 p-5 shadow-[0_16px_40px_-14px_rgba(0,0,0,0.45)]">
              <div className="flex flex-wrap justify-between items-center gap-2 mb-4">
                <div>
                  <h2 className="text-sm font-black text-white">
                    {selectedDetail
                      ? `Detail Tanggal: ${formatTanggalPanjang(selectedDetail.tgl_report)} (${selectedDetail.nama_pic})`
                      : 'Detail Tanggal Terpilih'}
                  </h2>
                  <p className="text-[11px] text-rose-100/75">
                    Klik tanggal pada grafik di atas atau baris pada riwayat di bawah untuk berganti tanggal
                  </p>
                </div>
                {selectedDetail && (
                  <span className="text-xs font-mono font-black bg-black/30 border border-white/15 px-3 py-1 rounded-full text-amber-200">
                    Total Konfirmasi: {selectedDetail.total_konfirmasi}
                  </span>
                )}
              </div>

              {!selectedDetail ? (
                <p className="text-xs text-rose-100/75">Belum ada tanggal yang dipilih.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {BREAKDOWN_FIELDS.map(([key, label]) => (
                    <div
                      key={key}
                      className="bg-black/25 border border-white/15 rounded-2xl p-3 text-center"
                    >
                      <div className="text-lg font-mono font-black text-white">
                        {Number(selectedDetail[key] || 0)}
                      </div>
                      <div className="text-[11px] font-bold text-rose-100/85 mt-0.5">{label}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-[24px] bg-white/12 backdrop-blur-2xl border border-white/20 p-5 shadow-[0_16px_40px_-14px_rgba(0,0,0,0.45)] flex flex-col justify-between">
              <div>
                <h2 className="text-sm font-black text-white mb-3.5">
                  Proporsi Status (Semua Data)
                </h2>
                <div className="space-y-2 text-xs">
                  {statusDistribution.map(([label, count]) => (
                    <div
                      key={label}
                      className="flex items-center justify-between bg-black/25 border border-white/10 rounded-xl px-3.5 py-2"
                    >
                      <span className="font-bold text-rose-100">{label}</span>
                      <span className="font-mono font-black text-white">
                        {count}{' '}
                        <span className="text-amber-200 font-bold">({pctAllTime(count)})</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-white/10 flex justify-between text-[11px] text-rose-100/80 font-mono">
                <span>Hasil Ulang: {allTimeTotals.hasil_caring_ulang}</span>
                <span>Total: {allTimeTotals.total_konfirmasi}</span>
              </div>
            </div>
          </div>

          {/* Riwayat Laporan Harian */}
          <div className="rounded-[24px] bg-white/12 backdrop-blur-2xl border border-white/20 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.5)] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-white/15 bg-black/20 flex justify-between items-center">
              <h2 className="text-sm font-black text-white">
                Riwayat Laporan Harian (Klik baris untuk cek detail tanggal)
              </h2>
              <span className="text-[11px] font-mono text-rose-100/80">
                {filteredReports.length} Laporan
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-black/35 text-rose-100">
                    <th className="py-2.5 px-3.5 text-left border border-white/10">Tanggal</th>
                    <th className="py-2.5 px-3.5 text-left border border-white/10">Nama PIC</th>
                    <th className="py-2.5 px-3.5 text-right border border-white/10">
                      Total Konfirmasi
                    </th>
                    <th className="py-2.5 px-3.5 text-right border border-white/10">
                      Not Contacted
                    </th>
                    <th className="py-2.5 px-3.5 text-right border border-white/10">Contacted</th>
                    <th className="py-2.5 px-3.5 text-right border border-white/10">Janji Bayar</th>
                    <th className="py-2.5 px-3.5 text-right border border-white/10">Sudah Bayar</th>
                    <th className="py-2.5 px-3.5 text-right border border-white/10">Hasil Ulang</th>
                    <th className="py-2.5 px-3.5 text-center border border-white/10">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-rose-100/80">
                        Memuat riwayat laporan...
                      </td>
                    </tr>
                  ) : filteredReports.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-rose-100/80">
                        Belum ada laporan harian caring.
                      </td>
                    </tr>
                  ) : (
                    filteredReports.map((r) => {
                      const active = selectedDetail?.id === r.id;
                      return (
                        <tr
                          key={r.id}
                          onClick={() => setSelectedId(r.id)}
                          className={`transition cursor-pointer ${
                            active
                              ? 'bg-white/20 text-white font-extrabold'
                              : 'hover:bg-white/10 text-rose-50'
                          }`}
                        >
                          <td className="py-2.5 px-3.5 border border-white/10 font-mono whitespace-nowrap">
                            {formatTanggalIndo(r.tgl_report)}
                          </td>
                          <td className="py-2.5 px-3.5 border border-white/10 font-bold">
                            {r.nama_pic}
                          </td>
                          <td className="py-2.5 px-3.5 border border-white/10 text-right font-mono font-black text-white">
                            {Number(r.total_konfirmasi || 0)}
                          </td>
                          <td className="py-2.5 px-3.5 border border-white/10 text-right font-mono text-rose-200">
                            {Number(r.not_contacted || 0)}
                          </td>
                          <td className="py-2.5 px-3.5 border border-white/10 text-right font-mono text-sky-300">
                            {Number(r.contacted || 0)}
                          </td>
                          <td className="py-2.5 px-3.5 border border-white/10 text-right font-mono font-bold text-amber-200">
                            {Number(r.janji_bayar || 0)}
                          </td>
                          <td className="py-2.5 px-3.5 border border-white/10 text-right font-mono font-bold text-emerald-300">
                            {Number(r.sudah_bayar || 0)}
                          </td>
                          <td className="py-2.5 px-3.5 border border-white/10 text-right font-mono">
                            {Number(r.hasil_caring_ulang || 0)}
                          </td>
                          <td className="py-2.5 px-3.5 border border-white/10 text-center">
                            {isMentor ? (
                              <span className="text-[10px] font-bold text-rose-100/60">Read-Only</span>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => handleDeleteRow(r.id, e)}
                                className="text-[11px] font-bold bg-black/35 hover:bg-white text-rose-200 hover:text-[#990009] border border-white/20 px-2.5 py-1 rounded-lg transition cursor-pointer"
                              >
                                Hapus
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      </div>

      {/* Modal Input / Paste #Report_Calling */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveReport}
            className="bg-gradient-to-br from-[#5c0409] via-[#2b0912] to-[#0B192C] text-white rounded-[26px] shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden border border-white/25"
          >
            <div className="bg-black/35 px-5 py-3.5 flex justify-between items-center border-b border-white/15">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="h-3 w-3 rounded-full bg-[#FF5F56] cursor-pointer"
                  />
                  <span className="h-3 w-3 rounded-full bg-[#FFBD2E]" />
                  <span className="h-3 w-3 rounded-full bg-[#27C93F]" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-white">
                    Input Laporan Harian Caring (#Report_Calling)
                  </h2>
                  <p className="text-[11px] text-rose-100/80">
                    Tempel format teks #Report_Calling untuk mengisi otomatis, lalu periksa sebelum disimpan
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-xs font-bold bg-white/15 hover:bg-white text-white hover:text-[#990009] px-3 py-1 rounded-lg transition cursor-pointer"
              >
                Tutup
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div>
                <label className="block font-bold text-rose-100 mb-1">
                  Tempel Teks #Report_Calling (Ctrl+V):
                </label>
                <textarea
                  rows={8}
                  value={rawPaste}
                  onChange={(e) => handlePasteChange(e.target.value)}
                  placeholder={`#Report_Calling\nNama : Wildan Sani\nTgl report : 15/12/2026\nTotal Konfirmasi : 115\nNot Contacted : 109\nContacted (Total Contacted) : 6\nTerhubung namun di reject : 0\nTagihan melonjak : 0\nKendala keuangan : 0\nSudah minta cabut : 0\nTidak merasa pasang : 0\nJanji Bayar : 6\nTidak ada CP : 0\nsudah bayar : 0`}
                  className="w-full bg-black/35 border border-white/20 rounded-xl p-3 font-mono text-[11px] text-white placeholder:text-white/40 focus:border-white outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-rose-100 mb-1">Nama PIC</label>
                  <input
                    type="text"
                    value={formData.nama_pic}
                    onChange={(e) => setFormData((prev) => ({ ...prev, nama_pic: e.target.value }))}
                    className="w-full bg-black/30 border border-white/20 rounded-xl px-3 py-2 text-white font-bold outline-none focus:border-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-rose-100 mb-1">Tanggal Report</label>
                  <input
                    type="date"
                    value={formData.tgl_report}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, tgl_report: toIsoDate(e.target.value) }))
                    }
                    className="w-full bg-black/30 border border-white/20 rounded-xl px-3 py-2 text-white font-mono outline-none focus:border-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {NUMERIC_FIELDS.map(([key, label]) => (
                  <div key={key} className="bg-black/25 border border-white/15 rounded-xl p-2.5">
                    <label className="block text-[10px] font-bold text-rose-100/80 mb-1">
                      {label}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={formData[key]}
                      onChange={(e) => updateNumericField(key, e.target.value)}
                      className="w-full bg-black/35 border border-white/15 rounded-lg px-2 py-1 font-mono font-bold text-white outline-none focus:border-white"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-black/35 px-5 py-3.5 border-t border-white/15 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-xs bg-white/15 hover:bg-white/25 text-white border border-white/20 font-bold px-4 py-2 rounded-xl transition cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="text-xs bg-white hover:bg-rose-50 text-[#990009] font-black px-5 py-2 rounded-xl disabled:opacity-40 shadow-md transition cursor-pointer"
              >
                {saving ? 'Menyimpan...' : 'Simpan Laporan Harian'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}




