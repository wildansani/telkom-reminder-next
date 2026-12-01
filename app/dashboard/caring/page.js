'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function CaringLogPage() {
  const [user, setUser] = useState(null);
  const [logs, setLogs] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [filterMode, setFilterMode] = useState('ALL'); // ALL, HARI_INI, MINGGU_INI, BULAN_INI

  const router = useRouter();

  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    if (!savedUser) {
      router.push('/login');
    } else {
      const parsedUser = JSON.parse(savedUser);
      setUser(parsedUser);
      fetchLogs(parsedUser.id);
    }

    const scriptXlsx = document.createElement('script');
    scriptXlsx.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
    document.body.appendChild(scriptXlsx);
  }, []);

  const fetchLogs = async (userId) => {
    try {
      const res = await fetch(`/api/caring?userId=${userId}`);
      const result = await res.json();
      if (res.ok) setLogs(result.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file || !window.XLSX) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      setIsLoading(true);
      try {
        const bstr = evt.target.result;
        const wb = window.XLSX.read(bstr, { type: 'binary' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        
        const rawData = window.XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
        const validRows = rawData.filter(row => row.length > 0 && String(row[0]).trim() !== '');

        if (validRows.length === 0) {
          alert('⚠️ File Excel kosong.');
          e.target.value = '';
          setIsLoading(false);
          return;
        }

        const firstRow = validRows[0].map(c => String(c).toLowerCase());
        const isHeader = firstRow.some(c => c.includes('snd') || c.includes('nama') || c.includes('tgl') || c.includes('tanggal'));
        const dataRows = isHeader ? validRows.slice(1) : validRows;

        const items = dataRows.map(row => {
          let dateVal = '', sndVal = '', namaVal = '', statusVal = '', freqVal = '1', vocVal = '';

          if (isHeader) {
            const header = validRows[0];
            row.forEach((val, idx) => {
              const colName = String(header[idx]).toLowerCase();
              if (colName.includes('tgl') || colName.includes('tanggal')) dateVal = val;
              if (colName.includes('snd') || colName.includes('layanan')) sndVal = val;
              if (colName.includes('nama')) namaVal = val;
              if (colName.includes('status')) statusVal = val;
              if (colName.includes('frekuensi') || colName.includes('frek')) freqVal = val;
              if (colName.includes('voc') || colName.includes('catatan')) vocVal = val;
            });
          } else {
            dateVal = row[0] || '';
            sndVal = row[1] || '';
            namaVal = row[2] || '';
            statusVal = row[3] || '';
            freqVal = row[4] || '1';
            vocVal = row[5] || '';
          }

          let finalDate = '';
          if (typeof dateVal === 'number') {
            const dateObj = new Date(Math.round((dateVal - 25569) * 86400 * 1000));
            finalDate = dateObj.toISOString().split('T')[0];
          } else if (dateVal) {
            const parts = String(dateVal).trim().split(/[\/\-]/);
            if (parts.length === 3) {
              if (parts[2].length === 4) finalDate = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
              else if (parts[0].length === 4) finalDate = `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
            }
          }

          return {
            tgl_caring: finalDate,
            snd: String(sndVal).trim(),
            nama_ncli: String(namaVal).trim(),
            status_caring: String(statusVal).trim(),
            frekuensi: parseInt(String(freqVal).replace(/\D/g, ''), 10) || 1,
            voc: String(vocVal).trim()
          };
        }).filter(i => i.snd && i.tgl_caring);

        if (items.length === 0) {
          alert('⚠️ Tidak ada data valid.');
          e.target.value = '';
          setIsLoading(false);
          return;
        }

        alert(`Membaca ${items.length} data. Memulai upload...`);
        const res = await fetch('/api/caring', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: user.id, items }),
        });
        const data = await res.json();

        if (res.ok) {
          alert(`🚀 Sukses! ${data.count} data caring berhasil diimpor.`);
          fetchLogs(user.id);
        } else {
          alert('❌ GAGAL: ' + data.message);
        }
      } catch (err) {
        alert('❌ ERROR: ' + err.message);
      }
      setIsLoading(false);
      e.target.value = '';
    };
    reader.readAsBinaryString(file);
  };

  const handleClearAll = async () => {
    if (!confirm('Hapus semua data log caring?')) return;
    await fetch(`/api/caring?clearAllUserId=${user.id}`, { method: 'DELETE' });
    fetchLogs(user.id);
  };

  if (!user) return null;

  // --- LOGIKA TANGGAL (WIB) ---
  const getWibDate = (dateObj) => {
    // Ubah ke zona waktu WIB (UTC+7) lalu ambil string YYYY-MM-DD
    const wib = new Date(dateObj.getTime() + (7 * 60 * 60 * 1000));
    return wib.toISOString().split('T')[0];
  };

  const now = new Date();
  const todayStr = getWibDate(now);
  
  // Hitung awal minggu (Senin) & awal bulan
  const startOfWeek = new Date(now);
  const day = now.getDay() || 7; 
  if (day !== 1) startOfWeek.setHours(-24 * (day - 1));
  const startOfWeekStr = getWibDate(startOfWeek);
  
  const startOfMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;

  // --- FILTER DATA UTAMA ---
  const filteredLogs = logs.filter(log => {
    if (filterMode === 'ALL') return true;
    if (filterMode === 'HARI_INI') return log.tgl_caring === todayStr;
    if (filterMode === 'MINGGU_INI') return log.tgl_caring >= startOfWeekStr;
    if (filterMode === 'BULAN_INI') return log.tgl_caring >= startOfMonthStr;
    return true;
  });

  // --- DATA CHART: DISTRIBUSI STATUS ---
  const statusMap = {};
  filteredLogs.forEach(log => {
    const status = log.status_caring || 'TANPA STATUS';
    statusMap[status] = (statusMap[status] || 0) + 1;
  });
  const statusChart = Object.entries(statusMap).map(([label, count]) => ({ label, count })).sort((a,b) => b.count - a.count);
  const maxStatusVal = Math.max(1, ...statusChart.map(d => d.count));
  
  // Warna Bar Chart Status
  const statusColors = ['bg-blue-500', 'bg-emerald-500', 'bg-amber-500', 'bg-purple-500', 'bg-rose-500'];

  // --- DATA CHART: REKAP BULANAN ---
  const monthMap = {};
  logs.forEach(log => {
    if (!log.tgl_caring) return;
    const monthKey = log.tgl_caring.substring(0, 7); // Ambil YYYY-MM
    monthMap[monthKey] = (monthMap[monthKey] || 0) + 1;
  });
  
  // Urutkan bulan dari yang terlama ke terbaru
  const monthChart = Object.entries(monthMap)
    .map(([month, count]) => {
      const [y, m] = month.split('-');
      const dateObj = new Date(y, parseInt(m) - 1, 1);
      const label = dateObj.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' }); // ex: Des 2026
      return { label, count, monthStr: month };
    })
    .sort((a, b) => a.monthStr.localeCompare(b.monthStr)); // Urutkan kronologis

  const maxMonthVal = Math.max(1, ...monthChart.map(d => d.count));

  // --- FORMAT TANGGAL TABEL ---
  const formatTanggal = (isoString) => {
    if (!isoString) return '-';
    const d = new Date(isoString);
    return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });
  };

  return (
    <div className="bg-gradient-to-br from-rose-50 via-red-50/60 to-slate-200 min-h-screen pb-10">
      <header className="bg-gradient-to-r from-[#E4002B] via-[#B80022] to-slate-900 text-white shadow-md">
        <div className="max-w-6xl mx-auto p-4 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-black tracking-wide">Caring Activity & Recap</h1>
            <p className="text-xs text-red-100">Log Harian, Mingguan, Bulanan & Analitik VOC</p>
          </div>
          <Link href="/dashboard" className="text-xs bg-white text-[#E4002B] font-bold px-3 py-1.5 rounded hover:bg-gray-100 transition shadow">
            🔙 Menu Utama
          </Link>
        </div>
      </header>

      <div className="max-w-6xl mx-auto p-4 space-y-6 mt-4">
        
        {/* Panel Kontrol & Upload */}
        <div className="bg-white rounded-xl shadow p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex flex-wrap gap-2 text-xs font-bold">
            <button onClick={() => setFilterMode('ALL')} className={`px-3 py-1.5 rounded-lg ${filterMode === 'ALL' ? 'bg-slate-800 text-white' : 'bg-gray-100 text-gray-700'}`}>Semua Data</button>
            <button onClick={() => setFilterMode('HARI_INI')} className={`px-3 py-1.5 rounded-lg ${filterMode === 'HARI_INI' ? 'bg-[#E4002B] text-white' : 'bg-gray-100 text-gray-700'}`}>Hari Ini</button>
            <button onClick={() => setFilterMode('MINGGU_INI')} className={`px-3 py-1.5 rounded-lg ${filterMode === 'MINGGU_INI' ? 'bg-amber-500 text-white' : 'bg-gray-100 text-gray-700'}`}>Minggu Ini</button>
            <button onClick={() => setFilterMode('BULAN_INI')} className={`px-3 py-1.5 rounded-lg ${filterMode === 'BULAN_INI' ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-700'}`}>Bulan Ini</button>
          </div>
          <div className="flex gap-2">
            <label className="cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2 rounded-lg shadow transition">
              📥 Import Excel Caring
              <input type="file" accept=".xlsx, .xls, .csv" onChange={handleFileUpload} className="hidden" />
            </label>
            <button onClick={handleClearAll} className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-3.5 py-2 rounded-lg shadow transition">
              🗑️ Hapus Semua
            </button>
          </div>
        </div>

        {/* Baris 1: Ringkasan & Grafik Status */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Total KPI */}
          <div className="bg-white rounded-xl shadow p-5 flex flex-col justify-center items-center border-t-4 border-[#E4002B]">
            <h3 className="font-bold text-gray-800 text-sm mb-4">Total Caring ({filterMode.replace('_', ' ')})</h3>
            <div className="w-32 h-32 rounded-full border-8 border-amber-400 flex items-center justify-center">
              <span className="text-4xl font-black text-slate-800">{filteredLogs.length}</span>
            </div>
            <p className="text-xs text-gray-500 mt-3">Log tercatat</p>
          </div>

          {/* Grafik Distribusi Status (Progress Bars) */}
          <div className="bg-white rounded-xl shadow p-5 border-t-4 border-indigo-500 md:col-span-2">
            <h3 className="font-bold text-gray-800 text-sm mb-4">Distribusi Status Caring</h3>
            <div className="space-y-4">
              {statusChart.length === 0 ? (
                <p className="text-xs text-gray-500">Belum ada data.</p>
              ) : (
                statusChart.slice(0, 5).map((d, i) => (
                  <div key={i}>
                    <div className="flex justify-between text-xs font-bold mb-1">
                      <span className="text-slate-700">{d.label}</span>
                      <span className="text-slate-900">{d.count} data</span>
                    </div>
                    <div className="w-full bg-gray-100 h-4 rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full ${statusColors[i % statusColors.length]}`} 
                        style={{ width: `${(d.count / maxStatusVal) * 100}%` }}
                      ></div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Baris 2: Grafik Rekap Bulanan (Bar Chart) */}
        <div className="bg-white rounded-xl shadow p-5 border-t-4 border-emerald-500">
          <h3 className="font-bold text-gray-800 text-sm mb-6">Grafik Rekap Aktivitas Per Bulan (Total Keseluruhan)</h3>
          <div className="h-48 flex items-end justify-start gap-4 border-b border-gray-200 pb-2 overflow-x-auto px-2">
            {monthChart.length === 0 ? (
              <p className="text-xs text-gray-500 m-auto">Belum ada data bulanan.</p>
            ) : (
              monthChart.map((d, i) => {
                const heightPct = Math.max(10, (d.count / maxMonthVal) * 100);
                return (
                  <div key={i} className="flex flex-col items-center min-w-[60px]">
                    <span className="text-xs font-black text-emerald-700 mb-1">{d.count}</span>
                    <div 
                      className="w-12 bg-gradient-to-t from-emerald-600 to-emerald-400 rounded-t-lg transition-all hover:from-emerald-700 hover:to-emerald-500 shadow-sm" 
                      style={{ height: `${heightPct}%` }}
                    ></div>
                    <span className="text-[10px] font-bold text-gray-600 mt-2 whitespace-nowrap">{d.label}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Tabel Data */}
        <div className="bg-white rounded-xl shadow p-5">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b bg-gray-50 text-gray-600">
                  <th className="p-3">Tanggal</th>
                  <th className="p-3">SND / Layanan</th>
                  <th className="p-3">Nama Pelanggan</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-center">Frekuensi</th>
                  <th className="p-3">VOC / Catatan</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.length === 0 ? (
                  <tr><td colSpan="6" className="text-center p-4 text-gray-500">Tidak ada log aktivitas.</td></tr>
                ) : (
                  filteredLogs.map((log, idx) => (
                    <tr key={idx} className="border-b hover:bg-gray-50">
                      <td className="p-3 font-semibold text-gray-800">{formatTanggal(log.tgl_caring)}</td>
                      <td className="p-3 font-mono font-bold text-slate-700">{log.snd}</td>
                      <td className="p-3 font-bold text-gray-800">{log.nama_ncli}</td>
                      <td className="p-3">
                        <span className="bg-amber-100 text-amber-800 px-2.5 py-1 rounded-md text-[10px] font-bold">
                          {log.status_caring || '-'}
                        </span>
                      </td>
                      <td className="p-3 font-bold text-center text-lg text-emerald-700">{log.frekuensi}</td>
                      <td className="p-3 text-gray-600 italic">"{log.voc || '-'}"</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
}
