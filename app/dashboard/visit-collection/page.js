'use client';
import { useState, useEffect, Fragment } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { TelkomLogo, TelkomFooter } from '../../../components/TelkomBrand';

const SAMPLE_PASTE = `BANJAR
Fajar Ramdhani Ishak\t0\t0\t0\t0\t0
Nurhayati\t10\t10\t10\t0\t2
Yessa Lorenza\t0\t0\t0\t0\t0
CIREBON
Soni Yuniar\t0\t0\t0\t0\t0
Ayu Nofikasari Zulkifli\t0\t0\t0\t0\t0
Fitria\t0\t0\t0\t0\t0
GARUT
Ahmad Ali Subarkah\t1\t1\t1\t0\t0
INDRAMAYU
Shokikah\t7\t7\t6\t0\t1
KUNINGAN
Muhammad Salman Al Faris\t0\t0\t0\t0\t0
MAJALENGKA
Pipit Fitriani\t2\t0\t0\t0\t0
Mohamad allan sadat\t5\t4\t4\t0\t1
Dea Raudhah Jannah Sudrajat\t0\t0\t0\t0\t0
Nina rosana\t5\t3\t3\t0\t0
Fahry Muhammad Alghifari\t3\t0\t0\t0\t0
SINGAPARNA
Aris Kurniawan\t0\t0\t0\t0\t0
TASIKMALAYA
Wahyu Mulyadi\t11\t10\t10\t0\t3
Agnes Prawesti Puspa Lestari\t2\t2\t2\t0\t2
Merin Meriani\t1\t1\t0\t0\t0
Yulyanti\t2\t2\t2\t0\t1
Feri Oktapani Kristian\t0\t0\t0\t0\t0`;

const DATEL_NAMES = new Set([
  'BANJAR',
  'CIREBON',
  'GARUT',
  'INDRAMAYU',
  'KUNINGAN',
  'MAJALENGKA',
  'SINGAPARNA',
  'TASIKMALAYA',
]);

export default function VisitCollectionPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [rows, setRows] = useState([]);
  const [periode, setPeriode] = useState('November 2026');
  const [posisiInfo, setPosisiInfo] = useState('Witel Priangan Timur • Posisi 20 November 2026, jam 16.25');
  const [achMode, setAchMode] = useState('target5'); // 'target5' | 'pickup'
  const [showModal, setShowModal] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    const saved = localStorage.getItem('user');
    if (!saved) {
      router.push('/login');
      return;
    }
    const parsed = JSON.parse(saved);
    setUser(parsed);
    loadRows(parsed.id);
  }, [router]);

  const loadRows = async (userId) => {
    try {
      const res = await fetch(`/api/visit?userId=${userId}`);
      const json = await res.json();
      if (res.ok) {
        const list = json.data || [];
        setRows(list);
        if (list[0]?.periode) setPeriode(list[0].periode);
        if (list[0]?.posisi_info) setPosisiInfo(list[0].posisi_info);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const calcAch = (lunas, pickup) => {
    const l = Number(lunas) || 0;
    const p = Number(pickup) || 0;
    if (achMode === 'pickup') {
      return p > 0 ? `${Math.round((l / p) * 100)}%` : '0%';
    }
    // Sesuai pola pada gambar (target 5 per unit/pickup)
    return `${Math.round((l / 5) * 100)}%`;
  };

  const parsePasteText = (text) => {
    const lines = text.split(/\r?\n/);
    const parsedItems = [];
    let currentDatel = 'LAINNYA';

    for (let rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      const upper = line.replace(/[^A-Za-z\s]/g, '').trim().toUpperCase();
      if (DATEL_NAMES.has(upper) || (!/\d/.test(line) && line.length <= 25 && !line.includes('\t'))) {
        if (upper) currentDatel = upper;
        continue;
      }

      // Pisahkan berdasarkan TAB atau minimal 2 spasi
      let parts = line.split('\t').map((c) => c.trim()).filter(Boolean);
      if (parts.length < 6) {
        parts = line.split(/\s{2,}/).map((c) => c.trim()).filter(Boolean);
      }

      if (parts.length >= 6) {
        const lunas = parseInt(parts[parts.length - 1], 10) || 0;
        const janji = parseInt(parts[parts.length - 2], 10) || 0;
        const bertemu = parseInt(parts[parts.length - 3], 10) || 0;
        const dikunjungi = parseInt(parts[parts.length - 4], 10) || 0;
        const pickup = parseInt(parts[parts.length - 5], 10) || 0;
        const namaTelda = parts.slice(0, parts.length - 5).join(' ').trim();

        if (namaTelda) {
          parsedItems.push({
            datel: currentDatel,
            nama_telda: namaTelda,
            pickup,
            dikunjungi,
            bertemu,
            janji_bayar: janji,
            lunas,
          });
        }
      }
    }
    return parsedItems;
  };

  const handleSavePaste = async () => {
    if (!pasteText.trim()) {
      alert('Silakan paste data dari Excel terlebih dahulu.');
      return;
    }
    const items = parsePasteText(pasteText);
    if (items.length === 0) {
      alert('Format belum dikenali. Pastikan setiap baris data memiliki Nama TELDA dan 5 angka (Pickup, Dikunjungi, Bertemu, Janji Bayar, Lunas).');
      return;
    }

    setSaving(true);
    setStatusMsg('');
    try {
      const res = await fetch('/api/visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          periode,
          posisiInfo,
          items,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Gagal menyimpan');

      setShowModal(false);
      setPasteText('');
      setStatusMsg(`✅ Berhasil menyimpan ${json.count || items.length} baris data Visit Collection.`);
      await loadRows(user.id);
    } catch (err) {
      alert('❌ Gagal menyimpan: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleClearAll = async () => {
    if (!confirm('Hapus semua data Visit Collection?')) return;
    try {
      const res = await fetch(`/api/visit?clearAllUserId=${user.id}`, { method: 'DELETE' });
      if (res.ok) {
        setRows([]);
        setStatusMsg('🗑️ Semua data Visit Collection telah dihapus.');
      }
    } catch (err) {
      alert('❌ Gagal menghapus: ' + err.message);
    }
  };

  if (!user) return null;

  // Pertahankan urutan Datel sesuai kemunculan data
  const grouped = {};
  const datelOrder = [];
  for (const r of rows) {
    const d = r.datel || 'LAINNYA';
    if (!grouped[d]) {
      grouped[d] = {
        rows: [],
        total: { pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 },
      };
      datelOrder.push(d);
    }
    grouped[d].rows.push(r);
    grouped[d].total.pickup += Number(r.pickup) || 0;
    grouped[d].total.dikunjungi += Number(r.dikunjungi) || 0;
    grouped[d].total.bertemu += Number(r.bertemu) || 0;
    grouped[d].total.janji_bayar += Number(r.janji_bayar) || 0;
    grouped[d].total.lunas += Number(r.lunas) || 0;
  }

  const grandTotal = rows.reduce(
    (acc, r) => ({
      pickup: acc.pickup + (Number(r.pickup) || 0),
      dikunjungi: acc.dikunjungi + (Number(r.dikunjungi) || 0),
      bertemu: acc.bertemu + (Number(r.bertemu) || 0),
      janji_bayar: acc.janji_bayar + (Number(r.janji_bayar) || 0),
      lunas: acc.lunas + (Number(r.lunas) || 0),
    }),
    { pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 }
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      <div>
        <header className="bg-white border-b border-slate-200 sticky top-0 z-20 shadow-sm">
          <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap justify-between items-center gap-3">
            <div className="flex items-center gap-3">
              <TelkomLogo />
              <Link
                href="/dashboard"
                className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold px-3 py-1.5 rounded-lg"
              >
                ← Dashboard
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={achMode}
                onChange={(e) => setAchMode(e.target.value)}
                className="text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-white font-semibold text-slate-700"
                title="Mode perhitungan ACH%"
              >
                <option value="target5">ACH%: Lunas / 5 (Pola Gambar)</option>
                <option value="pickup">ACH%: Lunas / Pickup</option>
              </select>

              <button
                type="button"
                onClick={() => setShowModal(true)}
                className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-lg shadow-sm"
              >
                📥 Paste Data Excel
              </button>

              <button
                type="button"
                onClick={handleClearAll}
                className="text-xs bg-rose-600 hover:bg-rose-700 text-white font-bold px-3.5 py-2 rounded-lg shadow-sm"
              >
                🗑️ Hapus Semua
              </button>
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 mt-6 mb-10">
          {statusMsg && (
            <div className="mb-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold px-4 py-2.5 rounded-xl">
              {statusMsg}
            </div>
          )}

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            {/* Header Judul Laporan */}
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap justify-between items-center gap-2 bg-white">
              <div>
                <h1 className="text-base md:text-lg font-black text-slate-900">
                  Update Performansi Visit Collection — Periode {periode}
                </h1>
                <p className="text-xs text-slate-500">{posisiInfo}</p>
              </div>
              <span className="text-[11px] font-bold bg-slate-100 text-slate-700 px-3 py-1 rounded-full">
                {rows.length} Baris TELDA
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[#1b365d] text-white">
                    <th className="py-2.5 px-3 text-left border border-[#142847] w-1/3">TELDA</th>
                    <th className="py-2.5 px-2 text-center border border-[#142847]">PICKUP</th>
                    <th className="py-2.5 px-2 text-center border border-[#142847]">DIKUNJUNGI</th>
                    <th className="py-2.5 px-2 text-center border border-[#142847]">BERTEMU</th>
                    <th className="py-2.5 px-2 text-center border border-[#142847]">JANJI BAYAR</th>
                    <th className="py-2.5 px-2 text-center border border-[#142847]">LUNAS</th>
                    <th className="py-2.5 px-2 text-center border border-[#142847]">ACH%</th>
                  </tr>
                </thead>
                <tbody>
                  {datelOrder.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-500">
                        Belum ada data performa. Klik <b>📥 Paste Data Excel</b> di atas untuk mengimpor data.
                      </td>
                    </tr>
                  ) : (
                    datelOrder.map((datel) => {
                      const grp = grouped[datel];
                      return (
                        <Fragment key={datel}>
                          <tr className="bg-[#cfe8cf] font-extrabold text-slate-900">
                            <td className="py-1.5 px-3 border border-slate-300">{datel}</td>
                            <td className="py-1.5 px-2 text-center border border-slate-300">{grp.total.pickup}</td>
                            <td className="py-1.5 px-2 text-center border border-slate-300">{grp.total.dikunjungi}</td>
                            <td className="py-1.5 px-2 text-center border border-slate-300">{grp.total.bertemu}</td>
                            <td className="py-1.5 px-2 text-center border border-slate-300">{grp.total.janji_bayar}</td>
                            <td className="py-1.5 px-2 text-center border border-slate-300">{grp.total.lunas}</td>
                            <td className="py-1.5 px-2 text-center border border-slate-300">
                              {calcAch(grp.total.lunas, grp.total.pickup)}
                            </td>
                          </tr>
                          {grp.rows.map((r) => (
                            <tr key={r.id} className="hover:bg-slate-50 text-slate-800">
                              <td className="py-1.5 px-3 pl-5 border border-slate-200">{r.nama_telda}</td>
                              <td className="py-1.5 px-2 text-center border border-slate-200">{r.pickup}</td>
                              <td className="py-1.5 px-2 text-center border border-slate-200">{r.dikunjungi}</td>
                              <td className="py-1.5 px-2 text-center border border-slate-200">{r.bertemu}</td>
                              <td className="py-1.5 px-2 text-center border border-slate-200">{r.janji_bayar}</td>
                              <td className="py-1.5 px-2 text-center border border-slate-200">{r.lunas}</td>
                              <td className="py-1.5 px-2 text-center border border-slate-200">
                                {calcAch(r.lunas, r.pickup)}
                              </td>
                            </tr>
                          ))}
                        </Fragment>
                      );
                    })
                  )}
                </tbody>
                {rows.length > 0 && (
                  <tfoot>
                    <tr className="bg-[#f3cccc] font-extrabold text-slate-900 border-t-2 border-slate-400">
                      <td className="py-2 px-3 border border-slate-300">Grand Total</td>
                      <td className="py-2 px-2 text-center border border-slate-300">{grandTotal.pickup}</td>
                      <td className="py-2 px-2 text-center border border-slate-300">{grandTotal.dikunjungi}</td>
                      <td className="py-2 px-2 text-center border border-slate-300">{grandTotal.bertemu}</td>
                      <td className="py-2 px-2 text-center border border-slate-300">{grandTotal.janji_bayar}</td>
                      <td className="py-2 px-2 text-center border border-slate-300">{grandTotal.lunas}</td>
                      <td className="py-2 px-2 text-center border border-slate-300">
                        {calcAch(grandTotal.lunas, grandTotal.pickup)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </main>
      </div>

      {/* Modal Paste Excel */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden">
            <div className="bg-[#1b365d] text-white px-5 py-3.5 flex justify-between items-center">
              <h2 className="text-sm font-bold">Paste Data Performa Visit Collection (Excel)</h2>
              <button type="button" onClick={() => setShowModal(false)} className="text-white/80 hover:text-white">
                ✖
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Periode</label>
                  <input
                    type="text"
                    value={periode}
                    onChange={(e) => setPeriode(e.target.value)}
                    className="w-full border rounded-lg p-2"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Keterangan Posisi / Witel</label>
                  <input
                    type="text"
                    value={posisiInfo}
                    onChange={(e) => setPosisiInfo(e.target.value)}
                    className="w-full border rounded-lg p-2"
                  />
                </div>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-slate-600">
                  Copy baris DATEL & TELDA dari Excel (kolom: Nama, Pickup, Dikunjungi, Bertemu, Janji Bayar, Lunas):
                </span>
                <button
                  type="button"
                  onClick={() => setPasteText(SAMPLE_PASTE)}
                  className="text-blue-600 hover:underline font-bold"
                >
                  Isi Contoh Data Gambar
                </button>
              </div>

              <textarea
                rows={11}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder={"BANJAR\nFajar Ramdhani Ishak\t0\t0\t0\t0\t0\nNurhayati\t10\t10\t10\t0\t2"}
                className="w-full border-2 border-slate-200 rounded-xl p-3 font-mono text-xs bg-slate-50 focus:border-[#1b365d] outline-none"
              />
            </div>

            <div className="bg-slate-50 px-5 py-3.5 border-t flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 text-xs font-bold text-slate-700 bg-white border rounded-lg"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSavePaste}
                className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : 'Simpan Data'}
              </button>
            </div>
          </div>
        </div>
      )}

      <TelkomFooter />
    </div>
  );
}
