'use client';
import { useState, useEffect, Fragment } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { recognize } from 'tesseract.js';
import { TelkomLogo, TelkomFooter } from '../../../components/TelkomBrand';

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

const toInt = (v) => Math.max(0, parseInt(String(v ?? 0).replace(/\D/g, ''), 10) || 0);

export default function VisitCollectionPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [rows, setRows] = useState([]);
  const [periode, setPeriode] = useState('November 2026');
  const [posisiInfo, setPosisiInfo] = useState('Witel Priangan Timur • Posisi 20 November 2026, jam 16.25');
  const [achMode, setAchMode] = useState('target5'); // 'target5' | 'pickup'

  const [showModal, setShowModal] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [previewSrc, setPreviewSrc] = useState('');
  const [rawOcrText, setRawOcrText] = useState('');
  const [draftItems, setDraftItems] = useState([]);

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

  useEffect(() => {
    return () => {
      if (previewSrc && previewSrc.startsWith('blob:')) {
        URL.revokeObjectURL(previewSrc);
      }
    };
  }, [previewSrc]);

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
    return `${Math.round((l / 5) * 100)}%`;
  };

  // Bersihkan token angka umum dari hasil OCR (misal O -> 0, I/l -> 1, trailing % untuk ACH)
  const parseOcrLinesToItems = (text) => {
    const lines = String(text || '').split(/\r?\n/);
    const parsed = [];
    let currentDatel = 'BANJAR';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      const lower = line.toLowerCase();
      if (
        lower.includes('update performansi') ||
        lower.includes('witel priangan') ||
        lower.includes('grand total') ||
        (lower.includes('telda') && lower.includes('pickup') && lower.includes('lunas'))
      ) {
        continue;
      }

      const cleanUpper = line.replace(/[^A-Za-z\s]/g, '').replace(/\s+/g, ' ').trim().toUpperCase();
      const tokens = line.split(/\s+/).filter(Boolean);

      // Cari token yang menyerupai angka di bagian akhir baris
      const numericTokens = [];
      let splitIndex = tokens.length;

      for (let idx = tokens.length - 1; idx >= 0; idx--) {
        const tok = tokens[idx];
        // Abaikan kolom ACH% di paling kanan jika berakhiran '%'
        if (idx === tokens.length - 1 && tok.endsWith('%')) {
          splitIndex = idx;
          continue;
        }
        const normalizedNum = tok
          .replace(/[Oo]/g, '0')
          .replace(/[Il|]/g, '1')
          .replace(/[^0-9]/g, '');

        if (normalizedNum.length > 0 && normalizedNum.length <= 4) {
          numericTokens.unshift(parseInt(normalizedNum, 10) || 0);
          splitIndex = idx;
        } else {
          break;
        }
      }

      // Jika baris tidak punya angka sama sekali, anggap sebagai nama DATEL
      if (numericTokens.length === 0) {
        if (DATEL_NAMES.has(cleanUpper) || (cleanUpper.length >= 3 && cleanUpper.length <= 25)) {
          currentDatel = cleanUpper;
        }
        continue;
      }

      // Ambil minimal 5 angka terakhir: PICKUP, DIKUNJUNGI, BERTEMU, JANJI BAYAR, LUNAS
      if (numericTokens.length >= 5) {
        const lastFive = numericTokens.slice(-5);
        const extraLeadingNums = numericTokens.slice(0, -5);
        const namaParts = [...tokens.slice(0, splitIndex), ...extraLeadingNums.map(String)];
        const namaTelda = namaParts.join(' ').replace(/\s+/g, ' ').trim();

        if (namaTelda) {
          parsed.push({
            datel: currentDatel,
            nama_telda: namaTelda,
            pickup: lastFive[0],
            dikunjungi: lastFive[1],
            bertemu: lastFive[2],
            janji_bayar: lastFive[3],
            lunas: lastFive[4],
          });
        }
      }
    }

    return parsed;
  };

  const handleImageChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (previewSrc && previewSrc.startsWith('blob:')) {
      URL.revokeObjectURL(previewSrc);
    }
    const objectUrl = URL.createObjectURL(file);
    setPreviewSrc(objectUrl);

    setOcrLoading(true);
    setOcrProgress(0);
    setStatusMsg('');

    try {
      const result = await recognize(file, 'eng', {
        logger: (m) => {
          if (m.status === 'recognizing text' && typeof m.progress === 'number') {
            setOcrProgress(Math.round(m.progress * 100));
          }
        },
      });

      const text = result?.data?.text || '';
      setRawOcrText(text);
      const items = parseOcrLinesToItems(text);
      setDraftItems(items);

      if (items.length === 0) {
        setStatusMsg('⚠️ Gambar terbaca, tetapi baris angka belum terdeteksi otomatis. Cek hasil teks OCR di bawah atau tambah baris manual.');
      } else {
        setStatusMsg(`✅ OCR selesai mendeteksi ${items.length} baris data. Silakan periksa & klik Simpan Data.`);
      }
    } catch (err) {
      alert('❌ Gagal memproses gambar OCR: ' + (err?.message || err));
    } finally {
      setOcrLoading(false);
      e.target.value = '';
    }
  };

  const handleReParseRawText = () => {
    const items = parseOcrLinesToItems(rawOcrText);
    setDraftItems(items);
  };

  const updateDraftItem = (idx, field, value) => {
    setDraftItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        if (field === 'datel' || field === 'nama_telda') {
          return { ...item, [field]: value };
        }
        return { ...item, [field]: toInt(value) };
      })
    );
  };

  const addDraftItem = () => {
    setDraftItems((prev) => [
      ...prev,
      {
        datel: 'TASIKMALAYA',
        nama_telda: '',
        pickup: 0,
        dikunjungi: 0,
        bertemu: 0,
        janji_bayar: 0,
        lunas: 0,
      },
    ]);
  };

  const removeDraftItem = (idx) => {
    setDraftItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveDraft = async () => {
    const validItems = draftItems.filter((it) => String(it.nama_telda || '').trim().length > 0);
    if (validItems.length === 0) {
      alert('Belum ada baris data TELDA yang valid untuk disimpan.');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          periode,
          posisiInfo,
          items: validItems,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Gagal menyimpan data');

      setShowModal(false);
      setDraftItems([]);
      setRawOcrText('');
      setStatusMsg(`✅ Berhasil menyimpan ${json.count || validItems.length} baris dari hasil screenshot.`);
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
              >
                <option value="target5">ACH%: Lunas / 5 (Pola Gambar)</option>
                <option value="pickup">ACH%: Lunas / Pickup</option>
              </select>

              <button
                type="button"
                onClick={() => setShowModal(true)}
                className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-lg shadow-sm"
              >
                📸 Upload Screenshot (OCR)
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
                        Belum ada data performa. Klik <b>📸 Upload Screenshot (OCR)</b> di atas lalu pilih foto screenshot tabel.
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

      {/* Modal Upload Screenshot OCR */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="bg-[#1b365d] text-white px-5 py-3.5 flex justify-between items-center">
              <h2 className="text-sm font-bold">Scan Screenshot Tabel Visit Collection (OCR)</h2>
              <button type="button" onClick={() => setShowModal(false)} className="text-white/80 hover:text-white">
                ✖
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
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
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Pilih Foto Screenshot</label>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={ocrLoading}
                    onChange={handleImageChange}
                    className="w-full border rounded-lg p-1.5 text-[11px] bg-slate-50"
                  />
                </div>
              </div>

              {ocrLoading && (
                <div className="bg-blue-50 border border-blue-200 text-blue-900 p-3 rounded-xl font-bold">
                  🔍 Sedang membaca teks dari screenshot... {ocrProgress}%
                </div>
              )}

              {previewSrc && (
                <div className="border rounded-xl p-3 bg-slate-50">
                  <p className="font-bold text-slate-700 mb-2">Preview Screenshot:</p>
                  <img
                    src={previewSrc}
                    alt="Preview Screenshot Visit Collection"
                    className="max-h-48 object-contain rounded border bg-white"
                  />
                </div>
              )}

              {/* Pratinjau Baris Hasil OCR yang Bisa Diedit */}
              <div className="border rounded-xl p-3 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-slate-800">
                    Hasil Terbaca ({draftItems.length} baris) — bisa dikoreksi sebelum disimpan:
                  </span>
                  <button
                    type="button"
                    onClick={addDraftItem}
                    className="bg-slate-800 text-white font-bold px-3 py-1 rounded-lg text-[11px]"
                  >
                    + Tambah Baris
                  </button>
                </div>

                <div className="overflow-x-auto max-h-60 border rounded-lg">
                  <table className="w-full text-[11px] border-collapse">
                    <thead className="bg-slate-100 sticky top-0">
                      <tr>
                        <th className="p-1.5 border text-left">DATEL</th>
                        <th className="p-1.5 border text-left">TELDA / NAMA</th>
                        <th className="p-1.5 border text-center w-16">PICKUP</th>
                        <th className="p-1.5 border text-center w-16">DIKUNJUNGI</th>
                        <th className="p-1.5 border text-center w-16">BERTEMU</th>
                        <th className="p-1.5 border text-center w-16">JANJI</th>
                        <th className="p-1.5 border text-center w-16">LUNAS</th>
                        <th className="p-1.5 border text-center w-10">Hapus</th>
                      </tr>
                    </thead>
                    <tbody>
                      {draftItems.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="p-4 text-center text-slate-400">
                            Upload foto screenshot di atas untuk mengekstrak data secara otomatis.
                          </td>
                        </tr>
                      ) : (
                        draftItems.map((it, idx) => (
                          <tr key={idx}>
                            <td className="p-1 border">
                              <input
                                type="text"
                                value={it.datel}
                                onChange={(e) => updateDraftItem(idx, 'datel', e.target.value)}
                                className="w-full border rounded px-1.5 py-1 uppercase"
                              />
                            </td>
                            <td className="p-1 border">
                              <input
                                type="text"
                                value={it.nama_telda}
                                onChange={(e) => updateDraftItem(idx, 'nama_telda', e.target.value)}
                                className="w-full border rounded px-1.5 py-1"
                              />
                            </td>
                            <td className="p-1 border">
                              <input
                                type="number"
                                value={it.pickup}
                                onChange={(e) => updateDraftItem(idx, 'pickup', e.target.value)}
                                className="w-full border rounded px-1 py-1 text-center font-mono"
                              />
                            </td>
                            <td className="p-1 border">
                              <input
                                type="number"
                                value={it.dikunjungi}
                                onChange={(e) => updateDraftItem(idx, 'dikunjungi', e.target.value)}
                                className="w-full border rounded px-1 py-1 text-center font-mono"
                              />
                            </td>
                            <td className="p-1 border">
                              <input
                                type="number"
                                value={it.bertemu}
                                onChange={(e) => updateDraftItem(idx, 'bertemu', e.target.value)}
                                className="w-full border rounded px-1 py-1 text-center font-mono"
                              />
                            </td>
                            <td className="p-1 border">
                              <input
                                type="number"
                                value={it.janji_bayar}
                                onChange={(e) => updateDraftItem(idx, 'janji_bayar', e.target.value)}
                                className="w-full border rounded px-1 py-1 text-center font-mono"
                              />
                            </td>
                            <td className="p-1 border">
                              <input
                                type="number"
                                value={it.lunas}
                                onChange={(e) => updateDraftItem(idx, 'lunas', e.target.value)}
                                className="w-full border rounded px-1 py-1 text-center font-mono"
                              />
                            </td>
                            <td className="p-1 border text-center">
                              <button
                                type="button"
                                onClick={() => removeDraftItem(idx)}
                                className="text-rose-600 font-bold px-1.5"
                              >
                                ✕
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Teks Mentah OCR (Opsional untuk parse ulang jika diedit) */}
              <div className="space-y-1">
                <div className="flex justify-between items-center">
                  <label className="font-bold text-slate-600">Teks Mentah Hasil OCR</label>
                  <button
                    type="button"
                    onClick={handleReParseRawText}
                    className="text-blue-600 hover:underline font-bold text-[11px]"
                  >
                    Parse Ulang dari Teks
                  </button>
                </div>
                <textarea
                  rows={4}
                  value={rawOcrText}
                  onChange={(e) => setRawOcrText(e.target.value)}
                  placeholder="Hasil bacaan teks dari screenshot akan muncul di sini..."
                  className="w-full border rounded-lg p-2 font-mono text-[11px] bg-slate-50"
                />
              </div>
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
                disabled={saving || ocrLoading}
                onClick={handleSaveDraft}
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
