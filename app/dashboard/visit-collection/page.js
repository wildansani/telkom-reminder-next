'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function VisitCollectionPage() {
  const [user, setUser] = useState(null);
  const [data, setData] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [periode, setPeriode] = useState('November 2026');
  const [ocrLoading, setOcrLoading] = useState(false);

  const router = useRouter();

  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    if (!savedUser) {
      router.push('/login');
    } else {
      const parsedUser = JSON.parse(savedUser);
      setUser(parsedUser);
      fetchData(parsedUser.id);
    }

    // Load Tesseract.js dari CDN
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
    document.body.appendChild(script);
  }, []);

  const fetchData = async (userId) => {
    try {
      const res = await fetch(`/api/visit?userId=${userId}`);
      const result = await res.json();
      if (res.ok) setData(result.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  // FUNGSI SCAN GAMBAR (OCR)
  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!window.Tesseract) {
      alert('Sistem OCR sedang dimuat, tunggu beberapa detik lagi.');
      return;
    }

    setOcrLoading(true);
    try {
      const result = await window.Tesseract.recognize(
        file,
        'eng', // Bahasa Inggris (karena angka dan nama biasanya terbaca baik)
        { logger: m => console.log(m) }
      );
      
      // Tesseract kadang membaca spasi sebagai TAB, kita normalkan
      const extractedText = result.data.text.replace(/[ ]{2,}/g, '\t');
      setPasteText(extractedText);
      alert('✅ Gambar berhasil di-scan! Silakan periksa teks di bawah, pastikan formatnya rapi (Datel lalu nama Telda), lalu klik Simpan.');
    } catch (err) {
      alert('❌ Gagal scan gambar: ' + err.message);
    }
    setOcrLoading(false);
    e.target.value = ''; // Reset input
  };

  const handlePasteAndSave = async () => {
    if (!pasteText.trim()) return alert('Teks masih kosong!');
    setIsLoading(true);
    try {
      const lines = pasteText.split('\n');
      const items = [];
      let currentDatel = '';

      for (let line of lines) {
        line = line.trim();
        if (!line) continue;

        // Deteksi nama Datel (tidak ada angka)
        if (!/\d/.test(line)) {
          currentDatel = line.replace(/[^a-zA-Z\s]/g, '').trim(); // Bersihkan karakter aneh
          continue;
        }

        // Pisahkan berdasarkan Tab atau spasi ganda
        const cols = line.split(/\t|\s{2,}/).map(c => c.trim()).filter(c => c);
        
        if (cols.length >= 6) {
          const [nama, pickup, dikunjungi, bertemu, janji, lunas] = cols;
          items.push({
            datel: currentDatel,
            nama_telda: nama,
            pickup: parseInt(pickup) || 0,
            dikunjungi: parseInt(dikunjungi) || 0,
            bertemu: parseInt(bertemu) || 0,
            janji_bayar: parseInt(janji) || 0,
            lunas: parseInt(lunas) || 0,
          });
        }
      }

      if (items.length === 0) {
        alert('⚠️ Format teks tidak dikenali. Pastikan ada nama Datel di atas, lalu baris berisi Nama dan 5 Angka.');
        setIsLoading(false);
        return;
      }

      const res = await fetch('/api/visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, items, periode }),
      });

      if (res.ok) {
        alert('✅ Data Performa berhasil disimpan!');
        setShowModal(false);
        setPasteText('');
        fetchData(user.id);
      } else {
        alert('❌ Gagal menyimpan data.');
      }
    } catch (err) {
      alert('❌ Error: ' + err.message);
    }
    setIsLoading(false);
  };

  const handleClearAll = async () => {
    if (!confirm('Hapus semua data performa?')) return;
    await fetch(`/api/visit?clearAllUserId=${user.id}`, { method: 'DELETE' });
    fetchData(user.id);
  };

  if (!user) return null;

  // Group Data by Datel
  const groupedData = data.reduce((acc, curr) => {
    if (!acc[curr.datel]) acc[curr.datel] = { total: { pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 }, rows: [] };
    acc[curr.datel].rows.push(curr);
    acc[curr.datel].total.pickup += curr.pickup;
    acc[curr.datel].total.dikunjungi += curr.dikunjungi;
    acc[curr.datel].total.bertemu += curr.bertemu;
    acc[curr.datel].total.janji_bayar += curr.janji_bayar;
    acc[curr.datel].total.lunas += curr.lunas;
    return acc;
  }, {});

  const grandTotal = data.reduce((acc, curr) => ({
    pickup: acc.pickup + curr.pickup,
    dikunjungi: acc.dikunjungi + curr.dikunjungi,
    bertemu: acc.bertemu + curr.bertemu,
    janji_bayar: acc.janji_bayar + curr.janji_bayar,
    lunas: acc.lunas + curr.lunas,
  }), { pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 });

  return (
    <div className="bg-slate-50 min-h-screen pb-10 font-sans">
      <header className="bg-[#1e3a5f] text-white shadow-md">
        <div className="max-w-7xl mx-auto p-4 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-black tracking-wide">Update Performa Visit Collection</h1>
            <p className="text-xs text-blue-200">Witel Priangan Timur • Periode {periode}</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setShowModal(true)} className="text-xs bg-emerald-500 hover:bg-emerald-600 text-white font-bold px-4 py-2 rounded-lg shadow transition">
              📸 Scan / Import Data
            </button>
            <button onClick={handleClearAll} className="text-xs bg-red-600 hover:bg-red-700 text-white font-bold px-4 py-2 rounded-lg shadow transition">
              🗑️ Hapus Semua
            </button>
            <Link href="/dashboard" className="text-xs bg-white/20 text-white font-bold px-4 py-2 rounded-lg hover:bg-white/30 transition">
              🔙 Dashboard
            </Link>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-4 mt-6">
        <div className="bg-white rounded-xl shadow-sm border overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#1e3a5f] text-white">
                <th className="p-3 border border-slate-600 w-1/3">TELDA</th>
                <th className="p-3 border border-slate-600 text-center">PICKUP</th>
                <th className="p-3 border border-slate-600 text-center">DIKUNJUNGI</th>
                <th className="p-3 border border-slate-600 text-center">BERTEMU</th>
                <th className="p-3 border border-slate-600 text-center">JANJI BAYAR</th>
                <th className="p-3 border border-slate-600 text-center">LUNAS</th>
                <th className="p-3 border border-slate-600 text-center">ACH%</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(groupedData).map(([datel, group], idx) => (
                <React.Fragment key={idx}>
                  {/* Baris Header Datel */}
                  <tr className="bg-[#d5e8d4] font-bold text-slate-800">
                    <td className="p-2 border border-slate-300">{datel}</td>
                    <td className="p-2 border border-slate-300 text-center">{group.total.pickup}</td>
                    <td className="p-2 border border-slate-300 text-center">{group.total.dikunjungi}</td>
                    <td className="p-2 border border-slate-300 text-center">{group.total.bertemu}</td>
                    <td className="p-2 border border-slate-300 text-center">{group.total.janji_bayar}</td>
                    <td className="p-2 border border-slate-300 text-center">{group.total.lunas}</td>
                    <td className="p-2 border border-slate-300 text-center">{group.total.pickup > 0 ? Math.round((group.total.lunas / group.total.pickup) * 100) : 0}%</td>
                  </tr>
                  {/* Baris Telda */}
                  {group.rows.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="p-2 border border-slate-200 pl-6">{r.nama_telda}</td>
                      <td className="p-2 border border-slate-200 text-center">{r.pickup}</td>
                      <td className="p-2 border border-slate-200 text-center">{r.dikunjungi}</td>
                      <td className="p-2 border border-slate-200 text-center">{r.bertemu}</td>
                      <td className="p-2 border border-slate-200 text-center">{r.janji_bayar}</td>
                      <td className="p-2 border border-slate-200 text-center">{r.lunas}</td>
                      <td className="p-2 border border-slate-200 text-center">{r.pickup > 0 ? Math.round((r.lunas / r.pickup) * 100) : 0}%</td>
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-[#f4cccc] font-bold text-slate-900 border-t-2 border-slate-400">
                <td className="p-3 border border-slate-300">Grand Total</td>
                <td className="p-3 border border-slate-300 text-center">{grandTotal.pickup}</td>
                <td className="p-3 border border-slate-300 text-center">{grandTotal.dikunjungi}</td>
                <td className="p-3 border border-slate-300 text-center">{grandTotal.bertemu}</td>
                <td className="p-3 border border-slate-300 text-center">{grandTotal.janji_bayar}</td>
                <td className="p-3 border border-slate-300 text-center">{grandTotal.lunas}</td>
                <td className="p-3 border border-slate-300 text-center">{grandTotal.pickup > 0 ? Math.round((grandTotal.lunas / grandTotal.pickup) * 100) : 0}%</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Modal Paste & OCR */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col">
            <div className="bg-[#1e3a5f] p-4 flex justify-between items-center text-white">
              <h3 className="font-bold">Scan Gambar / Paste Data Excel</h3>
              <button onClick={() => setShowModal(false)} className="text-white/70 hover:text-white">✖</button>
            </div>
            <div className="p-5">
              
              <div className="mb-4">
                <label className="block text-xs font-bold text-slate-600 mb-1">Periode Laporan</label>
                <input type="text" value={periode} onChange={(e) => setPeriode(e.target.value)} className="w-full border p-2 text-sm rounded-lg" />
              </div>

              {/* FITUR BARU: SCAN GAMBAR */}
              <div className="mb-4 bg-emerald-50 border border-emerald-200 p-3 rounded-xl flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-emerald-800">Metode 1: Scan Gambar (Screenshot)</p>
                  <p className="text-[10px] text-emerald-600">Upload foto tabel Excel Anda.</p>
                </div>
                <div className="relative">
                  <input type="file" accept="image/*" onChange={handleImageUpload} disabled={ocrLoading} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
                  <button className="bg-emerald-600 text-white text-xs font-bold px-3 py-1.5 rounded shadow">
                    {ocrLoading ? 'Memproses...' : 'Pilih Gambar 📸'}
                  </button>
                </div>
              </div>

              <div className="relative flex py-2 items-center">
                <div className="flex-grow border-t border-gray-300"></div>
                <span className="flex-shrink-0 mx-4 text-gray-400 text-xs">atau Paste Teks (Excel)</span>
                <div className="flex-grow border-t border-gray-300"></div>
              </div>

              <div className="mb-4">
                <p className="text-xs text-slate-500 mb-2">Copy dari Excel (Metode 2):</p>
                <textarea
                  rows="10"
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder="BANJAR&#10;Fajar Ramdhani Ishak&#9;10&#9;10&#9;10&#9;0&#9;2&#10;..."
                  className="w-full border-2 border-slate-200 rounded-xl p-3 text-xs font-mono outline-none focus:border-[#1e3a5f] focus:ring-2 focus:ring-slate-200 bg-slate-50"
                />
              </div>
            </div>
            <div className="bg-slate-50 p-4 border-t flex justify-end gap-2">
              <button onClick={() => setShowModal(false)} className="px-4 py-2 text-xs font-bold text-slate-600 bg-white border rounded-lg">Batal</button>
              <button onClick={handlePasteAndSave} disabled={isLoading} className="px-5 py-2 text-xs font-bold text-white bg-[#1e3a5f] hover:bg-[#152843] rounded-lg shadow-md disabled:opacity-50 transition">
                {isLoading ? 'Menyimpan...' : 'Simpan & Tampilkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
