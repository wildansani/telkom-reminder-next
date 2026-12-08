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
      if (res.ok) setReports(result.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const handleParseAndSave = async () => {
    if (!pasteText.trim()) return alert('Teks laporan masih kosong!');
    setIsLoading(true);

    try {
      const extractNum = (label) => {
        // Escape karakter khusus dan longgarkan pencarian
        const safeLabel = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(`${safeLabel}.*?:\\s*(\\d+)`, 'i');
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
        contacted: extractNum('Contacted \\\\(Total Contacted\\\\)'),
        reject: extractNum('Terhubung namun di reject'),
        tagihan_melonjak: extractNum('Tagihan melonjak'),
        kendala_keuangan: extractNum('Kendala keuangan'),
        sudah_minta_cabut: extractNum('Sudah minta cabut'),
        tidak_merasa_pasang: extractNum('Tidak merasa pasang'),
        janji_bayar: extractNum('Janji Bayar'),
        tidak_ada_cp: extractNum('Tidak ada CP'),
        sudah_bayar: extractNum('Sudah bayar'),
        caring_by_wa: extractNum('Carr?ing by WA'),
      };

      const res = await fetch('/api/caring', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, data: parsedData }),
      });

      if (res.ok) {
        alert('✅ Laporan berhasil disimpan dan divisualisasikan!');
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

  const handleDelete = async (id) => {
    if (!confirm('Hapus laporan ini?')) return;
    await fetch(`/api/caring?id=${id}`, { method: 'DELETE' });
    fetchReports(user.id);
  };

  if (!user) return null;

  const latest = reports[0];

  // Gauge Chart Component
  const Gauge = ({ value, max, label, color, inverseColor }) => {
    const percentage = Math.min((value / (max || 1)) * 100, 100);
    const radius = 40;
    const circumference = Math.PI * radius;
    const strokeDashoffset = circumference - (percentage / 100) * circumference;

    return (
      <div className="bg-white rounded-xl shadow-sm p-4 flex flex-col items-center justify-between border border-gray-100">
        <div className="relative w-32 h-16 overflow-hidden">
          <svg viewBox="0 0 100 50" className="w-full h-full">
            <path d="M 10,50 A 40,40 0 0,1 90,50" fill="none" stroke="#e5e7eb" strokeWidth="12" strokeLinecap="round" />
            <path d="M 10,50 A 40,40 0 0,1 90,50" fill="none" stroke={color} strokeWidth="12" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={strokeDashoffset} className="transition-all duration-1000 ease-out" />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-end pb-1">
            <span className="text-2xl font-black text-slate-800">{value}</span>
          </div>
        </div>
        <p className="text-[11px] font-bold text-slate-600 text-center mt-2 leading-tight">{label}</p>
      </div>
    );
  };

  return (
    <div className="bg-gradient-to-br from-slate-50 to-gray-200 min-h-screen pb-10 font-sans">
      <header className="bg-gradient-to-r from-slate-900 via-slate-800 to-black text-white shadow-md">
        <div className="max-w-6xl mx-auto p-4 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-black tracking-wide">Daily Caring Report</h1>
            <p className="text-xs text-slate-300">Input Cepat & Visualisasi Gauge Eksekutif</p>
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

      <div className="max-w-6xl mx-auto p-4 mt-6 space-y-6">
        
        {!latest ? (
          <div className="bg-white rounded-2xl shadow p-10 text-center">
            <h2 className="text-2xl font-black text-slate-700">Belum Ada Laporan</h2>
            <p className="text-slate-500 mt-2">Silakan klik tombol "Input Laporan Harian" di atas.</p>
          </div>
        ) : (
          <>
            {/* Header Laporan Terbaru */}
            <div className="bg-white rounded-2xl shadow-sm p-5 border-l-4 border-emerald-500 flex flex-col md:flex-row justify-between items-center">
              <div>
                <p className="text-xs text-slate-500 font-bold uppercase tracking-widest mb-1">Laporan Terbaru</p>
                <h2 className="text-2xl font-black text-slate-800">{latest.nama_pic}</h2>
                <p className="text-sm text-slate-600">Tanggal: {new Date(latest.tgl_report).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
              </div>
              <div className="flex gap-4 mt-4 md:mt-0">
                 <div className="text-center bg-slate-50 rounded-xl p-3 border">
                   <p className="text-[10px] font-bold text-slate-500">TOTAL KONFIRMASI</p>
                   <p className="text-xl font-black text-slate-800">{latest.total_konfirmasi}</p>
                 </div>
                 <div className="text-center bg-emerald-50 rounded-xl p-3 border border-emerald-200">
                   <p className="text-[10px] font-bold text-emerald-600">HASIL CARING ULANG</p>
                   <p className="text-xl font-black text-emerald-700">{latest.hasil_caring_ulang}</p>
                 </div>
              </div>
            </div>

            {/* Gauge Charts Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
              <Gauge value={latest.not_contacted} max={latest.total_konfirmasi} label="Not Contacted" color="#ef4444" />
              <Gauge value={latest.contacted} max={latest.total_konfirmasi} label="Contacted" color="#3b82f6" />
              <Gauge value={latest.reject} max={latest.total_konfirmasi} label="Reject" color="#8b5cf6" />
              <Gauge value={latest.caring_by_wa} max={latest.total_konfirmasi} label="Caring by WA" color="#10b981" />
              <Gauge value={latest.janji_bayar} max={latest.total_konfirmasi} label="Janji Bayar" color="#f59e0b" />
              
              <Gauge value={latest.sudah_bayar} max={latest.total_konfirmasi} label="Sudah Bayar" color="#059669" />
              <Gauge value={latest.tidak_ada_cp} max={latest.total_konfirmasi} label="Tidak Ada CP" color="#64748b" />
              <Gauge value={latest.kendala_keuangan} max={latest.total_konfirmasi} label="Kendala Keuangan" color="#d97706" />
              <Gauge value={latest.tagihan_melonjak} max={latest.total_konfirmasi} label="Tagihan Melonjak" color="#be123c" />
              <Gauge value={latest.sudah_minta_cabut} max={latest.total_konfirmasi} label="Minta Cabut" color="#475569" />
            </div>

            {/* Tabel Riwayat */}
            <div className="bg-white rounded-2xl shadow-sm p-5 border">
              <h3 className="font-bold text-slate-800 mb-4">Riwayat Laporan</h3>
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
                    {reports.map((r) => (
                      <tr key={r.id} className="border-b hover:bg-slate-50">
                        <td className="p-3 font-semibold">{new Date(r.tgl_report).toLocaleDateString('id-ID')}</td>
                        <td className="p-3 font-bold text-slate-800">{r.nama_pic}</td>
                        <td className="p-3 text-center font-bold text-blue-600">{r.total_konfirmasi}</td>
                        <td className="p-3 text-center font-bold text-emerald-600">{r.hasil_caring_ulang}</td>
                        <td className="p-3 text-center font-bold text-amber-600">{r.caring_by_wa}</td>
                        <td className="p-3 text-center">
                          <button onClick={() => handleDelete(r.id)} className="text-red-500 hover:text-red-700 font-bold">Hapus</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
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
                rows="12"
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

