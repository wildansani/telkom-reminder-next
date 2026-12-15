'use client';
import { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { readWorkbookFromFile, loadXlsx } from '../../../lib/xlsxLoader';
import { parseCaringWorkbook } from '../../../lib/caringParser';
import { uploadItemsInChunks } from '../../../lib/chunkedSync';

const PAGE_SIZE = 50;
const BAR_COLORS = [
  'bg-sky-400',
  'bg-emerald-400',
  'bg-amber-300',
  'bg-fuchsia-400',
  'bg-rose-300',
  'bg-slate-300',
];
const FILTERS = [
  ['ALL', 'Semua data'],
  ['HARI_INI', 'Hari ini'],
  ['MINGGU_INI', 'Minggu ini'],
  ['BULAN_INI', 'Bulan ini'],
];

// Semua perhitungan tanggal memakai WIB (UTC+7), konsisten di server maupun browser.
function wibToday() {
  const wib = new Date(Date.now() + 7 * 3600 * 1000);
  const today = wib.toISOString().slice(0, 10);
  const dow = wib.getUTCDay() || 7; // Senin = 1
  const monday = new Date(wib);
  monday.setUTCDate(wib.getUTCDate() - (dow - 1));
  return {
    today,
    weekStart: monday.toISOString().slice(0, 10),
    monthStart: today.slice(0, 8) + '01',
  };
}

const formatTanggal = (iso) =>
  iso
    ? new Date(iso + 'T00:00:00Z').toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : '-';

export default function CaringLogPage() {
  const [user, setUser] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [filterMode, setFilterMode] = useState('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [progress, setProgress] = useState(null); // { done, total }
  const [toast, setToast] = useState(null); // { message, type }
  const fileRef = useRef(null);
  const timerRef = useRef(null);
  const router = useRouter();

  const show = (message, type = 'info', duration = 4500) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setToast({ message, type });
    if (duration > 0) {
      timerRef.current = setTimeout(() => setToast(null), duration);
    }
  };

  const fetchLogs = async (userId) => {
    setLoadingList(true);
    try {
      const res = await fetch(`/api/caring?userId=${userId}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setLogs(json.data || []);
    } catch (e) {
      show('Gagal memuat data caring: ' + e.message, 'error');
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    const saved = localStorage.getItem('user');
    if (!saved) return router.push('/login');
    const u = JSON.parse(saved);
    setUser(u);
    fetchLogs(u.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => setPage(1), [filterMode, search]);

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

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      show('Membaca file...', 'info', 0);
      const { XLSX, wb } = await readWorkbookFromFile(file);
      const { items, skipped, total } = parseCaringWorkbook(XLSX, wb);

      if (items.length === 0) {
        show(
          `Tidak ada baris valid dari ${total} baris. Pastikan ada kolom SND dan Tanggal (contoh header: Tgl Caring, SND, Nama, Status, Frekuensi, VOC).`,
          'error',
          9000
        );
        return;
      }

      setProgress({ done: 0, total: items.length });
      const result = await uploadItemsInChunks({
        userId: user.id,
        items,
        endpoint: '/api/caring',
        chunkSize: 300,
        onProgress: (done, tot) => setProgress({ done, total: tot }),
      });
      const dup = result.skipped ? `, ${result.skipped} sudah ada (dilewati)` : '';
      const bad = skipped ? `, ${skipped} baris tidak valid` : '';
      show(`Import selesai: ${result.synced} data baru${dup}${bad}.`, 'success', 8000);
      fetchLogs(user.id);
    } catch (err) {
      show('Import gagal: ' + err.message, 'error', 10000);
    } finally {
      setProgress(null);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleClearAll = async () => {
    if (!confirm('Hapus SEMUA data log caring? Tindakan ini tidak bisa dibatalkan.')) return;
    try {
      const res = await fetch(`/api/caring?clearAllUserId=${user.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error((await res.json()).message);
      show('Semua log caring dihapus.', 'success');
      fetchLogs(user.id);
    } catch (e) {
      show('Gagal menghapus: ' + e.message, 'error');
    }
  };

  const { today, weekStart, monthStart } = wibToday();

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      const d = l.tgl_caring || '';
      if (filterMode === 'HARI_INI' && d !== today) return false;
      if (filterMode === 'MINGGU_INI' && d < weekStart) return false;
      if (filterMode === 'BULAN_INI' && d < monthStart) return false;
      if (!q) return true;
      return [l.snd, l.nama_ncli, l.status_caring, l.voc].some((v) =>
        String(v || '').toLowerCase().includes(q)
      );
    });
  }, [logs, filterMode, search, today, weekStart, monthStart]);

  const statusChart = useMemo(() => {
    const m = {};
    filteredLogs.forEach((l) => {
      const s = l.status_caring || 'TANPA STATUS';
      m[s] = (m[s] || 0) + 1;
    });
    return Object.entries(m)
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [filteredLogs]);

  const monthChart = useMemo(() => {
    const m = {};
    logs.forEach((l) => {
      if (l.tgl_caring) m[l.tgl_caring.slice(0, 7)] = (m[l.tgl_caring.slice(0, 7)] || 0) + 1;
    });
    return Object.entries(m)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => ({
        count,
        label: new Date(key + '-01T00:00:00Z').toLocaleDateString('id-ID', {
          month: 'short',
          year: 'numeric',
          timeZone: 'UTC',
        }),
      }));
  }, [logs]);

  const exportExcel = async () => {
    let XLSX;
    try {
      XLSX = await loadXlsx();
    } catch (e) {
      return show(e.message, 'error');
    }
    const rows = filteredLogs.map((l, i) => ({
      No: i + 1,
      Tanggal: l.tgl_caring,
      SND: l.snd,
      'Nama Pelanggan': l.nama_ncli,
      Status: l.status_caring,
      Frekuensi: l.frekuensi,
      VOC: l.voc,
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Log Caring');
    XLSX.writeFile(wb, `Log_Caring_${filterMode}_${today}.xlsx`);
  };

  if (!user) return null;

  const totalFrek = filteredLogs.reduce((s, l) => s + (Number(l.frekuensi) || 0), 0);
  const uniqueSnd = new Set(filteredLogs.map((l) => l.snd)).size;
  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE));
  const pageRows = filteredLogs.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const maxStatus = Math.max(1, ...statusChart.map((d) => d.count));
  const maxMonth = Math.max(1, ...monthChart.map((d) => d.count));
  const busy = !!progress;
  const progressPct = progress
    ? Math.min(100, Math.round((progress.done / Math.max(1, progress.total)) * 100))
    : 0;

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-[#ff1e2d] via-[#a8000a] to-[#0B192C] flex flex-col justify-between text-white selection:bg-white selection:text-[#990009] pb-12">
      {/* Ambient Wallpaper Glow ala macOS */}
      <div className="pointer-events-none absolute -top-36 -left-36 h-[28rem] w-[28rem] rounded-full bg-[#ff4d58]/35 blur-3xl" />
      <div className="pointer-events-none absolute top-1/4 -right-32 h-[30rem] w-[30rem] rounded-full bg-[#7a0007]/55 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 left-1/4 h-[28rem] w-[28rem] rounded-full bg-[#0B192C]/85 blur-3xl" />

      <div className="relative z-10">
        {/* macOS Top Menu Bar */}
        <header className="sticky top-0 z-30 px-3 sm:px-6 pt-3">
          <div className="max-w-6xl mx-auto rounded-2xl bg-black/30 backdrop-blur-2xl border border-white/20 px-4 py-2.5 flex flex-wrap justify-between items-center gap-3 shadow-[0_10px_30px_rgba(0,0,0,0.35)]">
            <div className="flex items-center gap-3">
              {/* Traffic Lights macOS */}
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
                <span className="font-black tracking-tight text-white">Caring Activity &amp; Recap</span>
                <span className="text-white/35">/</span>
                <span className="text-rose-100/80 font-medium">
                  Log harian, mingguan, bulanan dan analitik VOC
                </span>
              </div>

              <Link
                href="/dashboard"
                className="text-xs bg-white/15 hover:bg-white text-white hover:text-[#990009] border border-white/25 font-extrabold px-3 py-1.5 rounded-xl transition"
              >
                &lt;- Dashboard
              </Link>
            </div>

            <div className="text-[11px] font-mono text-rose-100/80 hidden sm:block">
              Anak Magang • Collection EBS
            </div>
          </div>
        </header>

        <div className="max-w-6xl mx-auto px-3 sm:px-6 space-y-6 mt-5">
          {/* Kontrol Filter & Aksi */}
          <div className="rounded-[26px] bg-white/12 backdrop-blur-2xl border border-white/20 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.45)] p-5 space-y-4">
            <div className="flex flex-col md:flex-row justify-between gap-4">
              <div className="flex flex-wrap gap-2 text-xs font-bold" role="tablist">
                {FILTERS.map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilterMode(key)}
                    role="tab"
                    aria-selected={filterMode === key}
                    className={`px-3.5 py-2 rounded-xl transition cursor-pointer ${
                      filterMode === key
                        ? 'bg-white text-[#990009] font-black shadow-md'
                        : 'bg-black/25 hover:bg-white/15 text-rose-100 border border-white/15'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-2">
                <label
                  className={`text-xs font-black px-3.5 py-2 rounded-xl shadow transition text-white ${
                    busy
                      ? 'bg-white/20 cursor-not-allowed'
                      : 'bg-emerald-500/85 hover:bg-emerald-500 border border-emerald-200/40 cursor-pointer'
                  }`}
                >
                  Import Excel / CSV
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    disabled={busy}
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  onClick={exportExcel}
                  disabled={!filteredLogs.length}
                  className="bg-white hover:bg-rose-50 text-[#990009] disabled:opacity-40 text-xs font-black px-3.5 py-2 rounded-xl shadow transition cursor-pointer"
                >
                  Export hasil filter
                </button>

                <button
                  type="button"
                  onClick={handleClearAll}
                  disabled={busy || !logs.length}
                  className="bg-black/30 hover:bg-white text-rose-100 hover:text-[#990009] border border-white/20 disabled:opacity-40 text-xs font-bold px-3.5 py-2 rounded-xl transition cursor-pointer"
                >
                  Hapus semua
                </button>
              </div>
            </div>

            {progress && (
              <div className="space-y-1.5 bg-black/25 p-3 rounded-xl border border-white/15">
                <div className="flex justify-between text-xs font-bold text-rose-100">
                  <span>
                    Mengunggah {progress.done} dari {progress.total} baris
                  </span>
                  <span className="font-mono text-amber-200">{progressPct}%</span>
                </div>
                <div className="w-full h-2.5 bg-black/40 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-200"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            )}

            <input
              type="search"
              placeholder="Cari SND, nama, status, atau VOC..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-black/25 border border-white/20 rounded-xl p-2.5 text-sm text-white placeholder:text-rose-100/50 focus:border-white outline-none transition"
            />
          </div>

          {/* KPI + Status */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="rounded-[26px] bg-white/12 backdrop-blur-2xl border border-white/20 shadow-[0_16px_40px_-14px_rgba(0,0,0,0.45)] p-5 grid grid-cols-3 md:grid-cols-1 gap-4 text-center md:text-left">
              <div>
                <p className="text-xs text-rose-100/80 font-semibold">Log tercatat</p>
                <p className="text-3xl font-black text-white mt-0.5">{filteredLogs.length}</p>
              </div>
              <div>
                <p className="text-xs text-rose-100/80 font-semibold">Pelanggan unik (SND)</p>
                <p className="text-3xl font-black text-amber-200 mt-0.5">{uniqueSnd}</p>
              </div>
              <div>
                <p className="text-xs text-rose-100/80 font-semibold">Total frekuensi caring</p>
                <p className="text-3xl font-black text-emerald-300 mt-0.5">{totalFrek}</p>
              </div>
            </div>

            <div className="rounded-[26px] bg-white/12 backdrop-blur-2xl border border-white/20 shadow-[0_16px_40px_-14px_rgba(0,0,0,0.45)] p-5 md:col-span-2">
              <h3 className="font-black text-white text-sm mb-4">Distribusi status caring</h3>
              {statusChart.length === 0 ? (
                <p className="text-sm text-rose-100/75">Belum ada data untuk filter ini.</p>
              ) : (
                <div className="space-y-3.5">
                  {statusChart.map((d, i) => (
                    <div key={d.label}>
                      <div className="flex justify-between text-xs font-bold mb-1">
                        <span className="text-rose-100">{d.label}</span>
                        <span className="font-mono text-white">{d.count}</span>
                      </div>
                      <div className="w-full bg-black/30 h-3.5 rounded-full overflow-hidden border border-white/10">
                        <div
                          className={`h-full rounded-full ${BAR_COLORS[i % BAR_COLORS.length]}`}
                          style={{ width: `${(d.count / maxStatus) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Rekap Bulanan */}
          <div className="rounded-[26px] bg-white/12 backdrop-blur-2xl border border-white/20 shadow-[0_16px_40px_-14px_rgba(0,0,0,0.45)] p-5">
            <h3 className="font-black text-white text-sm mb-6">Aktivitas per bulan (semua data)</h3>
            <div className="h-48 flex items-end gap-4 border-b border-white/15 pb-2 overflow-x-auto px-2">
              {monthChart.length === 0 ? (
                <p className="text-sm text-rose-100/75 m-auto">
                  Belum ada data bulanan. Import file Excel untuk memulai.
                </p>
              ) : (
                monthChart.map((d) => (
                  <div
                    key={d.label}
                    className="flex flex-col items-center justify-end h-full min-w-[60px]"
                  >
                    <span className="text-xs font-mono font-black text-emerald-300 mb-1">
                      {d.count}
                    </span>
                    <div
                      className="w-12 bg-gradient-to-t from-emerald-500/80 to-emerald-300/90 rounded-t-xl border border-white/20"
                      style={{ height: `${Math.max(6, (d.count / maxMonth) * 80)}%` }}
                    />
                    <span className="text-[10px] font-bold text-rose-100/85 mt-2 whitespace-nowrap">
                      {d.label}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Tabel Log Caring */}
          <div className="rounded-[26px] bg-white/12 backdrop-blur-2xl border border-white/20 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.5)] p-5">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/15 bg-black/35 text-rose-100">
                    <th className="p-3">Tanggal</th>
                    <th className="p-3">SND / Layanan</th>
                    <th className="p-3">Nama pelanggan</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-center">Frekuensi</th>
                    <th className="p-3">VOC / Catatan</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingList ? (
                    <tr>
                      <td colSpan="6" className="text-center p-6 text-rose-100/80">
                        Memuat data...
                      </td>
                    </tr>
                  ) : pageRows.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="text-center p-6 text-rose-100/80">
                        Tidak ada log yang cocok dengan filter.
                      </td>
                    </tr>
                  ) : (
                    pageRows.map((l) => (
                      <tr
                        key={l.id}
                        className="border-b border-white/10 hover:bg-white/10 text-white transition"
                      >
                        <td className="p-3 font-semibold text-white whitespace-nowrap">
                          {formatTanggal(l.tgl_caring)}
                        </td>
                        <td className="p-3 font-mono font-bold text-amber-200">{l.snd}</td>
                        <td className="p-3 font-bold text-white">{l.nama_ncli}</td>
                        <td className="p-3">
                          <span className="bg-amber-300/20 border border-amber-200/40 text-amber-200 px-2.5 py-1 rounded-lg text-[10px] font-extrabold">
                            {l.status_caring || '-'}
                          </span>
                        </td>
                        <td className="p-3 font-mono font-black text-center text-base text-emerald-300">
                          {l.frekuensi}
                        </td>
                        <td className="p-3 text-rose-100/85 max-w-xs">
                          {l.voc ? `"${l.voc}"` : '-'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {filteredLogs.length > PAGE_SIZE && (
              <div className="flex flex-col sm:flex-row justify-between items-center gap-3 mt-4 pt-4 border-t border-white/15 text-xs">
                <span className="text-rose-100/80">
                  {(page - 1) * PAGE_SIZE + 1}-{Math.min(page * PAGE_SIZE, filteredLogs.length)} dari{' '}
                  {filteredLogs.length} data
                </span>
                <div className="flex gap-2 items-center">
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="px-3 py-1.5 font-bold bg-black/30 hover:bg-white text-white hover:text-[#990009] border border-white/20 rounded-xl disabled:opacity-40 transition cursor-pointer"
                  >
                    Sebelumnya
                  </button>
                  <span className="font-bold text-white">
                    Hal {page} / {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="px-3 py-1.5 font-bold bg-black/30 hover:bg-white text-white hover:text-[#990009] border border-white/20 rounded-xl disabled:opacity-40 transition cursor-pointer"
                  >
                    Berikutnya
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md rounded-2xl bg-black/80 backdrop-blur-xl border border-white/25 text-white px-4 py-3 text-xs font-bold shadow-2xl flex items-start justify-between gap-3">
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-rose-200 hover:text-white font-mono cursor-pointer"
          >
            x
          </button>
        </div>
      )}
    </div>
  );
}
