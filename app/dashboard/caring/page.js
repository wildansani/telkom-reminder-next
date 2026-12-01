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
        
        // Baca sebagai array mentah (baris dan kolom) tanpa asumsi header
        const rawData = window.XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });

        // Filter baris kosong
        const validRows = rawData.filter(row => row.length > 0 && String(row[0]).trim() !== '');

        if (validRows.length === 0) {
          alert('⚠️ File Excel kosong.');
          e.target.value = '';
          setIsLoading(false);
          return;
        }

        // Cek apakah baris pertama adalah header (mengandung kata kunci SND/Nama/Tgl)
        const firstRow = validRows[0].map(c => String(c).toLowerCase());
        const isHeader = firstRow.some(c => c.includes('snd') || c.includes('nama') || c.includes('tgl') || c.includes('tanggal'));

        // Mulai baca dari baris ke-2 jika ada header, atau baris ke-1 jika tidak ada
        const dataRows = isHeader ? validRows.slice(1) : validRows;

        // Proses Mapping
        const items = dataRows.map(row => {
          let dateVal = '';
          let sndVal = '';
          let namaVal = '';
          let statusVal = '';
          let freqVal = '1';
          let vocVal = '';

          // Jika ada header, kita petakan berdasarkan nama kolom (jika ada)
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
            // Jika tidak ada header, baca berdasarkan urutan posisi kolom: Tgl, SND, Nama, Status, Frekuensi, VOC
            dateVal = row[0] || '';
            sndVal = row[1] || '';
            namaVal = row[2] || '';
            statusVal = row[3] || '';
            freqVal = row[4] || '1';
            vocVal = row[5] || '';
          }

          // Format Tanggal (Mengubah format Excel atau DD/MM/YYYY menjadi YYYY-MM-DD)
          let finalDate = '';
          if (typeof dateVal === 'number') {
            // Konversi serial date Excel
            const dateObj = new Date(Math.round((dateVal - 25569) * 86400 * 1000));
            finalDate = dateObj.toISOString().split('T')[0];
          } else if (dateVal) {
            const parts = String(dateVal).trim().split(/[\/\-]/);
            if (parts.length === 3) {
              if (parts[2].length === 4) finalDate = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
              else if (parts[0].length === 4) finalDate = `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
            }
          }

          // Bersihkan frekuensi dari huruf (misal '3x' jadi 3)
          const cleanFreq = parseInt(String(freqVal).replace(/\D/g, ''), 10) || 1;

          return {
            tgl_caring: finalDate,
            snd: String(sndVal).trim(),
            nama_ncli: String(namaVal).trim(),
            status_caring: String(statusVal).trim(),
            frekuensi: cleanFreq,
            voc: String(vocVal).trim()
          };
        }).filter(i => i.snd && i.tgl_caring);

        if (items.length === 0) {
          alert('⚠️ Gagal membaca data. Pastikan format tanggal (DD/MM/YYYY) dan kolom SND/Nama terisi.');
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

  // FILTER DATA UNTUK REKAP & GRAFIK
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];
  const startOfWeek = new Date(now.setDate(now.getDate() - now.getDay() + 1)); // Senin
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const filteredLogs = logs.filter(log => {
    if (filterMode === 'ALL') return true;
    const logDate = new Date(log.tgl_caring);
    if (filterMode === 'HARI_INI') return log.tgl_caring === todayStr;
    if (filterMode === 'MINGGU_INI') return logDate >= startOfWeek;
    if (filterMode === 'BULAN_INI') return logDate >= startOfMonth;
    return true;
  });

  // DATA UNTUK CHART (Distribusi Status Caring)
  const chartDataMap = {};
  filteredLogs.forEach(log => {
    const status = log.status_caring || 'TANPA STATUS';
    chartDataMap[status] = (chartDataMap[status] || 0) + 1;
  });
  const chartData = Object.entries(chartDataMap).map(([label, count]) => ({ label, count })).sort((a,b) => b.count - a.count);
  const maxChartVal = Math.max(1, ...chartData.map(d => d.count));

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
          <div className="flex gap-2 text-xs font-bold">
            <button onClick={() => setFilterMode('ALL')} className={`px-3 py-1.5 rounded-lg ${filterMode === 'ALL' ? 'bg-slate-800 text-white' : 'bg-gray-100'}`}>Semua Data</button>
            <button onClick={() => setFilterMode('HARI_INI')} className={`px-3 py-1.5 rounded-lg ${filterMode === 'HARI_INI' ? 'bg-[#E4002B] text-white' : 'bg-gray-100'}`}>Hari Ini</button>
            <button onClick={() => setFilterMode('MINGGU_INI')} className={`px-3 py-1.5 rounded-lg ${filterMode === 'MINGGU_INI' ? 'bg-amber-500 text-white' : 'bg-gray-100'}`}>Minggu Ini</button>
            <button onClick={() => setFilterMode('BULAN_INI')} className={`px-3 py-1.5 rounded-lg ${filterMode === 'BULAN_INI' ? 'bg-emerald-600 text-white' : 'bg-gray-100'}`}>Bulan Ini</button>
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

        {/* Ringkasan Statistik & Grafik */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl shadow p-5 flex flex-col justify-center items-center">
            <h3 className="font-bold text-gray-800 text-sm mb-4">Total Aktivitas Caring ({filterMode.replace('_', ' ')})</h3>
            <div className="w-40 h-40 rounded-full border-8 border-amber-400 flex items-center justify-center">
              <span className="text-4xl font-black text-slate-800">{filteredLogs.length}</span>
            </div>
            <p className="text-xs text-gray-500 mt-3">Log tercatat</p>
          </div>

          <div className="bg-white rounded-xl shadow p-5">
            <h3 className="font-bold text-gray-800 text-sm mb-4">Distribusi Status Caring</h3>
            <div className="space-y-3">
              {chartData.length === 0 ? (
                <p className="text-xs text-gray-500">Belum ada data.</p>
              ) : (
                chartData.slice(0, 5).map((d, i) => (
                  <div key={i}>
                    <div className="flex justify-between text-xs font-bold mb-1">
                      <span className="text-slate-700">{d.label}</span>
                      <span className="text-slate-900">{d.count} data</span>
                    </div>
                    <div className="w-full bg-gray-100 h-3 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-amber-400 to-amber-600 rounded-full" 
                        style={{ width: `${(d.count / maxChartVal) * 100}%` }}
                      ></div>
                    </div>
                  </div>
                ))
              )}
            </div>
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
                  <th className="p-3">Frekuensi</th>
                  <th className="p-3">VOC / Catatan</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.length === 0 ? (
                  <tr><td colSpan="6" className="text-center p-4 text-gray-500">Tidak ada log aktivitas.</td></tr>
                ) : (
                  filteredLogs.map((log, idx) => (
                    <tr key={idx} className="border-b hover:bg-gray-50">
                      <td className="p-3 font-mono">{log.tgl_caring}</td>
                      <td className="p-3 font-mono font-bold text-slate-700">{log.snd}</td>
                      <td className="p-3 font-bold text-gray-800">{log.nama_ncli}</td>
                      <td className="p-3">
                        <span className="bg-amber-100 text-amber-800 px-2 py-0.5 rounded text-[10px] font-bold">
                          {log.status_caring || '-'}
                        </span>
                      </td>
                      <td className="p-3 font-bold text-center">{log.frekuensi}</td>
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
