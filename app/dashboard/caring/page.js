'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function CaringReportPage() {
  const [user, setUser] = useState(null);
  const [reports, setReports] = useState([]);
  const [pasteText, setPasteText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);

  // State untuk Filter Tanggal & Laporan yang dipilih
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedReport, setSelectedReport] = useState(null);

  const router = useRouter();

  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    if (!savedUser) {
      router.push('/login');
    } else {
      const parsedUser = JSON.parse(savedUser);
      setUser(parsedUser);
      fetchReports(parsedUser.id);
    }
  }, []);

  const fetchReports = async (userId) => {
    try {
      const res = await fetch(`/api/caring?userId=${userId}`);
      const result = await res.json();
      if (res.ok) {
        setReports(result.data || []);
        if (result.data && result.data.length > 0) setSelectedReport(result.data[0]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleParseAndSave = async () => {
    if (!pasteText.trim()) return alert('Teks laporan masih kosong!');
    setIsLoading(true);

    try {
      const extractNum = (label) => {
        // Hapus karakter khusus dari label
        const safeLabel = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        // RegEx mencari label, boleh ada spasi/karakter apapun sebelum titik dua, lalu ambil angkanya
        const regex = new RegExp(`${safeLabel}[\\s\\S]*?:\\s*(\\d+)`, 'i');
        const match = pasteText.match(regex);
        return match ? parseInt(match[1], 10) : 0;
      };

      const namaMatch = pasteText.match(/Nama\s*:\s*([^\n\r]+)/i);
      const nama_pic = namaMatch ? namaMatch[1].trim() : user.nama_lengkap;

      const tglMatch = pasteText.match(/Tgl report\s*:\s*([^\n\r]+)/i);
      let tgl_report = new Date().toISOString().split('T')[0];
      if (tglMatch) {
        const parts = tglMatch[1].trim().split(/[\/\-]/);
        if (parts.length === 3) {
          if (parts[0].length === 2) tgl_report = `${parts[2]}-${parts[1].padStart(2,'0')}-${parts[0].padStart(2,'0')}`;
          else tgl_report = `${parts[0]}-${parts[1].padStart(2,'0')}-${parts[2].padStart(2,'0')}`;
        }
      }

      const parsedData = {
        nama_pic,
        tgl_report,
        total_konfirmasi: extractNum('Total Konfirmasi'),
        hasil_caring_ulang: extractNum('Hasil Caring ulang'),
        not_contacted: extractNum('Not Contacted'),
        contacted: extractNum('Contacted'),
        reject: extractNum('Terhubung namun di reject'),
        tagihan_melonjak: extractNum('Tagihan melonjak'),
        kendala_keuangan: extractNum('Kendala keuangan'),
        sudah_minta_cabut: extractNum('Sudah minta cabut'),
        tidak_merasa_pasang: extractNum('Tidak merasa pasang'),
        janji_bayar: extractNum('Janji Bayar'),
        tidak_ada_cp: extractNum('Tidak ada CP'),
        sudah_bayar: extractNum('Sudah bayar'),
        caring_by_wa: extractNum('Car+ing by WA'),
      };

      const res = await fetch('/api/caring', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, data: parsedData }),
      });

      if (res.ok) {
        alert('✅ Laporan berhasil disimpan!');
        setPasteText('');
        setShowModal(false);
        fetchReports(user.id);
      } else {
        alert('❌ Gagal menyimpan laporan.');
      }
    } catch (err) {
      alert('❌ Error parsing: ' + err.message);
    }
    setIsLoading(false);
  };

  const handleDelete = async (id, e) => {
    e.stopPropagation(); // Mencegah trigger klik baris
    if (!confirm('Hapus laporan ini?')) return;
    await fetch(`/api/caring?id=${id}`, { method: 'DELETE' });
    fetchReports(user.id);
  };

  if (!user) return null;

  // --- LOGIKA FILTER BERDASARKAN RENTANG TANGGAL ---
  const filteredReports = reports.filter(r => {
    let match = true;
    if (startDate) match = match && (r.tgl_report >= startDate);
    if (endDate) match = match && (r.tgl_report <= endDate);
    return match;
  });

  // --- DATA UNTUK CHART GABUNGAN (DONUT & BAR) ---
  const aggregate = filteredReports.reduce((acc, curr) => {
    acc.total += curr.total_konfirmasi;
    acc.not_contacted += curr.not_contacted;
    acc.contacted += curr.contacted;
    acc.reject += curr.reject;
    acc.janji_bayar += curr.janji_bayar;
    acc.sudah_bayar += curr.sudah_bayar;
    acc.caring_by_wa += curr.caring_by_wa;
    return acc;
  }, { total: 0, not_contacted: 0, contacted: 0, reject: 0, janji_bayar: 0, sudah_bayar: 0, caring_by_wa: 0 });

  // Data Bar Chart (Tren Harian)
  const barChartData = [...filteredReports].reverse(); 
  const maxBar = Math.max(1, ...barChartData.map(d => Math.max(d.total_konfirmasi, d.hasil_caring_ulang)));

  // Gauge Chart Component
  const Gauge = ({ value, max, label, color }) => {
    const percentage = Math.min((value / (max || 1)) * 100, 100);
    const radius = 40;
    const circumference = Math.PI * radius;
    const strokeDashoffset = circumference - (percentage / 100) * circumference;

    return (
      <div className="bg-white rounded-xl shadow-sm p-4 flex flex-col items-center justify-between border border-gray-100 hover:shadow-md transition">
        <div className="relative w-28 h-14 overflow-hidden">
          <svg viewBox="0 0 100 50" className="w-full h-full">
            <path d="M 10,50 A 40,40 0 0,1 90,50" fill="none" stroke="#e5e7eb" strokeWidth="12" strokeLinecap="round" />
            <path d="M 10,50 A 40,40 0 0,1 90,50" fill="none" stroke={color} strokeWidth="12" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={strokeDashoffset} className="transition-all duration-1000 ease-out" />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-end pb-1">
            <span className="text-xl font-black text-slate-800">{value}</span>
          </div>
        </div>
        <p className="text-[10px] font-bold text-slate-600 text-center mt-2 leading-tight">{label}</p>
      </div>
    );
  };

  return (
    <div className="bg-gradient-to-br from-slate-50 to-gray-200 min-h-screen pb-10 font-sans">
      <header className="bg-gradient-to-r from-slate-900 via-slate-800 to-black text-white shadow-md">
        <div className="max-w-7xl mx-auto p-4 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-black tracking-wide">Caring Analytics Dashboard</h1>
            <p className="text-xs text-slate-300">Visualisasi Data Harian & Tren</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setShowModal(true)} className="text-xs bg-emerald-500 hover:bg-emerald-600 text-white font-bold px-4 py-2 rounded-lg shadow transition">
              + Input Laporan Harian
            </button>
            <Link href="/dashboard" className="text-xs bg-white/20 text-white font-bold px-4 py-2 rounded-lg hover:bg-white/30 transition">
              🔙 Dashboard
            </Link>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-4 mt-6 space-y-6">
        
        {/* Panel Filter Tanggal */}
        <div className="bg-white rounded-xl shadow-sm p-4 flex flex-col md:flex-row items-center gap-4 border-l-4 border-slate-800">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-600">Dari:</span>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="border p-1.5 rounded text-xs" />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-600">Sampai:</span>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="border p-1.5 rounded text-xs" />
          </div>
          <button onClick={() => { setStartDate(''); setEndDate(''); }} className="text-xs text-red-500 font-bold hover:underline ml-auto">
            Reset Filter
          </button>
        </div>

        {/* Ringkasan Total (Berdasarkan Filter) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-gradient-to-br from-blue-500 to-blue-700 text-white rounded-xl p-4 shadow-lg">
            <p className="text-[10px] font-bold uppercase tracking-wider opacity-80">Total Konfirmasi</p>
            <p className="text-3xl font-black mt-1">{aggregate.total}</p>
          </div>
          <div className="bg-gradient-to-br from-emerald-500 to-emerald-700 text-white rounded-xl p-4 shadow-lg">
            <p className="text-[10px] font-bold uppercase tracking-wider opacity-80">Caring by WA</p>
            <p className="text-3xl font-black mt-1">{aggregate.caring_by_wa}</p>
          </div>
          <div className="bg-gradient-to-br from-amber-500 to-amber-600 text-white rounded-xl p-4 shadow-lg">
            <p className="text-[10px] font-bold uppercase tracking-wider opacity-80">Janji Bayar</p>
            <p className="text-3xl font-black mt-1">{aggregate.janji_bayar}</p>
          </div>
          <div className="bg-gradient-to-br from-indigo-500 to-indigo-700 text-white rounded-xl p-4 shadow-lg">
            <p className="text-[10px] font-bold uppercase tracking-wider opacity-80">Sudah Bayar</p>
            <p className="text-3xl font-black mt-1">{aggregate.sudah_bayar}</p>
          </div>
        </div>

        {/* Grid: Bar Chart & Donut Chart */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Bar Chart (Tren Harian) */}
          <div className="bg-white rounded-2xl shadow-sm p-5 border lg:col-span-2">
            <h3 className="font-bold text-slate-800 text-sm mb-4">Tren Konfirmasi Harian</h3>
            <div className="h-64 flex items-end justify-start gap-4 border-b border-gray-200 pb-2 overflow-x-auto px-2">
              {barChartData.length === 0 ? (
                <p className="text-xs text-gray-400 m-auto">Belum ada data.</p>
              ) : (
                barChartData.map((d, i) => {
                  const hTotal = Math.max(10, (d.total_konfirmasi / maxBar) * 100);
                  const hUlang = Math.max(10, (d.hasil_caring_ulang / maxBar) * 100);
                  const dateObj = new Date(d.tgl_report);
                  const dateLabel = dateObj.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
                  
                  return (
                    <div key={i} className="flex flex-col items-center min-w-[40px] group relative cursor-pointer pt-6">
                      {/* Tooltip */}
                      <div className="absolute -top-8 bg-slate-800 text-white text-[10px] p-2 rounded opacity-0 group-hover:opacity-100 transition pointer-events-none z-10 w-24 text-center shadow-lg">
                        Total: {d.total_konfirmasi} <br/> Ulang: {d.hasil_caring_ulang}
                      </div>
                      
                      <div className="flex items-end gap-1 w-full justify-center h-40">
                        <div className="w-5 bg-blue-500 rounded-t-sm transition-all hover:bg-blue-600" style={{ height: `${hTotal}%` }}></div>
                        <div className="w-5 bg-emerald-400 rounded-t-sm transition-all hover:bg-emerald-500" style={{ height: `${hUlang}%` }}></div>
                      </div>
                      <span className="text-[10px] font-bold text-slate-600 mt-2 whitespace-nowrap">
                        {dateLabel}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
            <div className="flex gap-4 mt-4 justify-center text-xs font-bold">
              <span className="flex items-center gap-1"><span className="w-3 h-3 bg-blue-500 rounded"></span> Total Konfirmasi</span>
              <span className="flex items-center gap-1"><span className="w-3 h-3 bg-emerald-400 rounded"></span> Hasil Ulang</span>
            </div>
          </div>

          {/* Donut Chart (Komposisi Status) */}
          <div className="bg-white rounded-2xl shadow-sm p-5 border">
            <h3 className="font-bold text-slate-800 text-sm mb-4">Total Distribusi Status</h3>
            <div className="space-y-3 mt-4">
              {[
                { label: 'Not Contacted', val: aggregate.not_contacted, color: 'bg-red-500' },
                { label: 'Contacted', val: aggregate.contacted, color: 'bg-blue-500' },
                { label: 'Reject', val: aggregate.reject, color: 'bg-purple-500' },
                { label: 'Janji Bayar', val: aggregate.janji_bayar, color: 'bg-amber-500' },
                { label: 'Sudah Bayar', val: aggregate.sudah_bayar, color: 'bg-emerald-500' },
              ].map((item, idx) => {
                const pct = aggregate.total ? Math.round((item.val / aggregate.total) * 100) : 0;
                return (
                  <div key={idx}>
                    <div className="flex justify-between text-xs font-bold mb-1">
                      <span className="text-slate-700">{item.label}</span>
                      <span className="text-slate-900">{item.val} ({pct}%)</span>
                    </div>
                    <div className="w-full bg-gray-100 h-2.5 rounded-full overflow-hidden">
                      <div className={`h-full ${item.color} rounded-full`} style={{ width: `${pct}%` }}></div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Gauge Charts Laporan Terpilih */}
        {selectedReport && (
          <div className="bg-white rounded-2xl shadow-sm p-5 border-t-4 border-[#E4002B]">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-slate-800 text-sm">
                Detail Laporan: <span className="text-[#E4002B]">{selectedReport.nama_pic}</span> ({new Date(selectedReport.tgl_report).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })})
              </h3>
              <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-1 rounded font-bold">Klik tabel di bawah untuk ganti tanggal</span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
              <Gauge value={selectedReport.not_contacted} max={selectedReport.total_konfirmasi} label="Not Contacted" color="#ef4444" />
              <Gauge value={selectedReport.contacted} max={selectedReport.total_konfirmasi} label="Contacted" color="#3b82f6" />
              <Gauge value={selectedReport.reject} max={selectedReport.total_konfirmasi} label="Reject" color="#8b5cf6" />
              <Gauge value={selectedReport.caring_by_wa} max={selectedReport.total_konfirmasi} label="Caring by WA" color="#10b981" />
              <Gauge value={selectedReport.janji_bayar} max={selectedReport.total_konfirmasi} label="Janji Bayar" color="#f59e0b" />
              <Gauge value={selectedReport.sudah_bayar} max={selectedReport.total_konfirmasi} label="Sudah Bayar" color="#059669" />
              <Gauge value={selectedReport.tidak_ada_cp} max={selectedReport.total_konfirmasi} label="Tidak Ada CP" color="#64748b" />
              <Gauge value={selectedReport.kendala_keuangan} max={selectedReport.total_konfirmasi} label="Kendala Keuangan" color="#d97706" />
              <Gauge value={selectedReport.tagihan_melonjak} max={selectedReport.total_konfirmasi} label="Tagihan Melonjak" color="#be123c" />
              <Gauge value={selectedReport.sudah_minta_cabut} max={selectedReport.total_konfirmasi} label="Minta Cabut" color="#475569" />
            </div>
          </div>
        )}

        {/* Tabel Riwayat */}
        <div className="bg-white rounded-2xl shadow-sm p-5 border">
          <h3 className="font-bold text-slate-800 mb-4">Riwayat Laporan (Klik baris untuk melihat detail)</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 border-b">
                  <th className="p-3">Tanggal</th>
                  <th className="p-3">Nama PIC</th>
                  <th className="p-3 text-center">Total Konfirmasi</th>
                  <th className="p-3 text-center">Hasil Ulang</th>
                  <th className="p-3 text-center">WA Blast</th>
                  <th className="p-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredReports.length === 0 ? (
                   <tr><td colSpan="6" className="text-center p-4 text-slate-500">Tidak ada data pada rentang tanggal ini.</td></tr>
                ) : filteredReports.map((r) => (
                  <tr 
                    key={r.id} 
                    onClick={() => setSelectedReport(r)}
                    className={`border-b cursor-pointer transition-colors ${selectedReport?.id === r.id ? 'bg-blue-50 border-blue-200' : 'hover:bg-slate-50'}`}
                  >
                    <td className="p-3 font-semibold">{new Date(r.tgl_report).toLocaleDateString('id-ID')}</td>
                    <td className="p-3 font-bold text-slate-800">{r.nama_pic}</td>
                    <td className="p-3 text-center font-bold text-blue-600">{r.total_konfirmasi}</td>
                    <td className="p-3 text-center font-bold text-emerald-600">{r.hasil_caring_ulang}</td>
                    <td className="p-3 text-center font-bold text-amber-600">{r.caring_by_wa}</td>
                    <td className="p-3 text-center">
                      <button onClick={(e) => handleDelete(r.id, e)} className="text-red-500 hover:text-red-700 font-bold px-2 py-1 bg-red-50 rounded">Hapus</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

      </div>

      {/* Modal Input */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col">
            <div className="bg-slate-900 p-4 flex justify-between items-center text-white">
              <h3 className="font-bold">Paste Laporan Harian</h3>
              <button onClick={() => setShowModal(false)} className="text-white/70 hover:text-white">✖</button>
            </div>
            <div className="p-5">
              <p className="text-xs text-slate-500 mb-2">Copy teks laporan dari WhatsApp, lalu paste di sini:</p>
              <textarea
                rows="10"
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="Nama : Wildan Sani&#10;Tgl report : 04-12-2026&#10;Total Konfirmasi : 74&#10;..."
                className="w-full border-2 border-slate-200 rounded-xl p-3 text-xs font-mono outline-none focus:border-slate-800 focus:ring-2 focus:ring-slate-200 bg-slate-50"
              />
            </div>
            <div className="bg-slate-50 p-4 border-t flex justify-end gap-2">
              <button onClick={() => setShowModal(false)} className="px-4 py-2 text-xs font-bold text-slate-600 bg-white border rounded-lg">Batal</button>
              <button onClick={handleParseAndSave} disabled={isLoading} className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-md disabled:opacity-50 transition">
                {isLoading ? 'Memproses...' : 'Simpan & Visualisasikan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

