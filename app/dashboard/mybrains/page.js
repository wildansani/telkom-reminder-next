'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { recognize } from 'tesseract.js';
import { TelkomLogo, TelkomFooter } from '../../../components/TelkomBrand';

const REPORT_PRESETS = [
  'C3MR TREG 2',
  'BINTANG 11 C3MR PRITI',
  'BINTANG 11 C3MR PER-USIA',
  'BINTANG 11 C3MR PER CATEGORY',
  'PRANPC',
  'BINTANG 9 PRANPC PRITI',
  'BINTANG 9 PRANPC PER-USIA',
];

const KNOWN_LABELS = [
  'JAKARTA INNER',
  'JAKARTA CENTRUM',
  'JAKARTA OUTER',
  'BANTEN',
  'PRIANGAN BARAT',
  'BEKASI KARAWANG',
  'BANDUNG',
  'PRIANGAN TIMUR',
  'TREG 2',
  'BANJAR',
  'GARUT',
  'INDRAMAYU',
  'KUNINGAN',
  'MAJALENGKA',
  'INNER - PRITI',
  'INNER - PRIANGAN',
  'SINGAPARNA',
  'TASIKMALAYA',
  'PRITI',
  '00-03 BLN',
  '04-06 BLN',
  '07-09 BLN',
  '10-12 BLN',
  '> 12 BLN',
  'PSB TGL 1-10',
  'PSB TGL 11-20',
  'PSB TGL 21-31',
  'EKSISTING',
  'PRANPC',
  'PSB',
  'WINBACK',
  'GRAND TOTAL',
];

function normalizeDateKey(val) {
  const s = String(val ?? '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : new Date().toISOString().slice(0, 10);
}

function formatTanggalIndo(dateKey) {
  const [y, m, d] = String(dateKey || '').split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatRupiah(val) {
  const n = Number(val ?? 0);
  if (!Number.isFinite(n)) return '0';
  return n.toLocaleString('id-ID');
}

function parseBigNum(raw) {
  const s = String(raw ?? '').trim();
  if (!s || s === '-' || s.toUpperCase().includes('VALUE')) return 0;
  const cleaned = s.replace(/[^0-9-]/g, '');
  if (!cleaned || cleaned === '-') return 0;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

async function prepareOcrCanvasImage(file, scaleFactor = 2.5, contrastFilter = 'contrast(1.35) brightness(1.05)') {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scaleFactor);
        canvas.height = Math.round(img.height * scaleFactor);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          resolve(file);
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.filter = contrastFilter;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => {
          URL.revokeObjectURL(url);
          resolve(blob || file);
        }, 'image/png');
      } catch {
        URL.revokeObjectURL(url);
        resolve(file);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

function matchKnownLabel(text) {
  const up = String(text || '').toUpperCase().replace(/[^A-Z0-9\s>-]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!up) return null;
  for (const lbl of KNOWN_LABELS) {
    if (up.includes(lbl)) return lbl;
  }
  if (up.includes('JAKARTA') && up.includes('INNER')) return 'JAKARTA INNER';
  if (up.includes('JAKARTA') && up.includes('CENT')) return 'JAKARTA CENTRUM';
  if (up.includes('JAKARTA') && up.includes('OUT')) return 'JAKARTA OUTER';
  if (up.includes('PRIANGAN') && up.includes('BAR')) return 'PRIANGAN BARAT';
  if (up.includes('BEKASI') || up.includes('KARAW')) return 'BEKASI KARAWANG';
  if (up.includes('PRIANGAN') && up.includes('TIM')) return 'PRIANGAN TIMUR';
  if (up.includes('TREG') && up.includes('2')) return 'TREG 2';
  if (up.includes('GRAND') && up.includes('TOTAL')) return 'GRAND TOTAL';
  return null;
}

function parseMyBrainsOcrText(text) {
  const lines = String(text || '').split(/\r?\n/);
  const parsed = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const lower = line.toLowerCase();
    if (
      (lower.includes('witel') && lower.includes('billing') && lower.includes('saldo')) ||
      lower.startsWith('target')
    ) {
      continue;
    }

    const tokens = line.split(/\s+/).filter(Boolean);
    if (tokens.length < 2) continue;

    // Ekstrak token persentase (misal 35.30%, -7.37%) dan angka besar (misal 13,799,846,593)
    const pctTokens = [];
    const bigNums = [];
    const labelTokens = [];
    let rankToken = '-';

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const normTok = tok.replace(/[Oo]/g, '0');

      if (/^-?\d+([.,]\d+)?%$/.test(normTok)) {
        pctTokens.push(normTok.replace(',', '.'));
      } else if (/^-?[\d,.]{4,}$/.test(normTok)) {
        bigNums.push(parseBigNum(normTok));
      } else if (i === tokens.length - 1 && /^\d{1,2}$/.test(normTok) && bigNums.length >= 2) {
        rankToken = normTok;
      } else if (normTok.toUpperCase().includes('VALUE')) {
        bigNums.push(0);
      } else if (normTok === '-') {
        // biarkan jika di tengah angka
      } else {
        labelTokens.push(tok);
      }
    }

    const rawLabel = labelTokens.join(' ').trim();
    const matchedLabel = matchKnownLabel(rawLabel) || rawLabel;
    if (!matchedLabel || /^\d+$/.test(matchedLabel)) continue;

    if (bigNums.length >= 2 || pctTokens.length >= 1) {
      const billing = bigNums[0] ?? 0;
      const cashColl = bigNums[1] ?? 0;
      const saldo = bigNums[2] ?? Math.max(0, billing - cashColl);
      const gap = bigNums[3] ?? saldo;

      const pctC3mr = pctTokens[0] ?? '0.00%';
      const pctAch = pctTokens[1] ?? pctC3mr;
      const growth = pctTokens.length >= 3 ? pctTokens[pctTokens.length - 1] : '0.00%';

      const upLabel = matchedLabel.toUpperCase();
      const isSummary =
        upLabel === 'PRIANGAN TIMUR' ||
        upLabel === 'TREG 2' ||
        upLabel === 'PRITI' ||
        upLabel === 'GRAND TOTAL' ||
        upLabel === 'TASIKMALAYA';

      parsed.push({
        item_label: matchedLabel,
        billing,
        cash_coll: cashColl,
        pct_c3mr: pctC3mr,
        pct_ach: pctAch,
        saldo,
        gap,
        growth,
        rank_label: rankToken,
        is_summary: isSummary,
      });
    }
  }

  return parsed;
}

export default function MyBrainsSaldoPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [allRows, setAllRows] = useState([]);

  const [selectedTanggal, setSelectedTanggal] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedSesi, setSelectedSesi] = useState('Pagi');
  const [selectedJudul, setSelectedJudul] = useState('C3MR TREG 2');

  const [tanggalInput, setTanggalInput] = useState(() => new Date().toISOString().slice(0, 10));
  const [sesiInput, setSesiInput] = useState('Pagi');
  const [judulInput, setJudulInput] = useState('C3MR TREG 2');

  const [showModal, setShowModal] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [previewSrc, setPreviewSrc] = useState('');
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

  const loadRows = async (userId, targetTgl = null, targetSesi = null, targetJudul = null) => {
    try {
      const res = await fetch(`/api/mybrains?userId=${userId}`);
      const json = await res.json();
      if (res.ok) {
        const list = (json.data || []).map((r) => ({
          ...r,
          tanggal_key: normalizeDateKey(r.tanggal_laporan),
          sesi_label: r.sesi === 'Sore' ? 'Sore' : 'Pagi',
          judul_label: String(r.judul_laporan || 'C3MR TREG 2'),
        }));
        setAllRows(list);

        if (targetTgl && targetSesi) {
          setSelectedTanggal(targetTgl);
          setSelectedSesi(targetSesi);
          if (targetJudul) setSelectedJudul(targetJudul);
        } else if (list.length > 0) {
          setSelectedTanggal(list[0].tanggal_key);
          setSelectedSesi(list[0].sesi_label);
          setSelectedJudul(list[0].judul_label);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const resetDraft = () => {
    setPreviewSrc((prev) => {
      if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
      return '';
    });
    setDraftItems([]);
  };

  const openModal = (sesiPreset = 'Pagi') => {
    resetDraft();
    setTanggalInput(selectedTanggal || new Date().toISOString().slice(0, 10));
    setSesiInput(sesiPreset);
    setJudulInput(selectedJudul || 'C3MR TREG 2');
    setShowModal(true);
  };

  const handleImageChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (previewSrc && previewSrc.startsWith('blob:')) {
      URL.revokeObjectURL(previewSrc);
    }
    setPreviewSrc(URL.createObjectURL(file));

    setOcrLoading(true);
    setOcrProgress(10);
    setStatusMsg('');

    try {
      const img1 = await prepareOcrCanvasImage(file, 2.5, 'contrast(1.3) brightness(1.05)');
      const res1 = await recognize(img1, 'eng', {
        tessedit_pageseg_mode: '6',
        logger: (m) => {
          if (m.status === 'recognizing text' && typeof m.progress === 'number') {
            setOcrProgress(Math.min(55, 10 + Math.round(m.progress * 45)));
          }
        },
      });

      const img2 = await prepareOcrCanvasImage(file, 3.0, 'grayscale() contrast(1.6) brightness(1.08)');
      const res2 = await recognize(img2, 'eng', {
        tessedit_pageseg_mode: '4',
        logger: (m) => {
          if (m.status === 'recognizing text' && typeof m.progress === 'number') {
            setOcrProgress(Math.min(95, 55 + Math.round(m.progress * 40)));
          }
        },
      });

      const list1 = parseMyBrainsOcrText(res1?.data?.text || '');
      const list2 = parseMyBrainsOcrText(res2?.data?.text || '');
      const combined = [...list1];
      const seen = new Set(list1.map((x) => x.item_label.toUpperCase()));
      for (const it of list2) {
        const k = it.item_label.toUpperCase();
        if (!seen.has(k)) {
          seen.add(k);
          combined.push(it);
        }
      }

      setDraftItems(combined);
      setOcrProgress(100);
      setStatusMsg(`✅ OCR membaca ${combined.length} baris untuk ${judulInput} (${formatTanggalIndo(tanggalInput)} • ${sesiInput}).`);
    } catch (err) {
      alert('❌ Gagal scan OCR: ' + (err?.message || err));
    } finally {
      setOcrLoading(false);
      e.target.value = '';
    }
  };

  const handleSave = async () => {
    const valid = draftItems.filter((it) => String(it.item_label || '').trim().length > 0);
    if (valid.length === 0) {
      alert('Belum ada baris data yang terbaca untuk disimpan.');
      return;
    }

    const tglSave = normalizeDateKey(tanggalInput);
    const sesiSave = sesiInput === 'Sore' ? 'Sore' : 'Pagi';
    const judulSave = String(judulInput || 'C3MR TREG 2').trim() || 'C3MR TREG 2';

    setSaving(true);
    try {
      const res = await fetch('/api/mybrains', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          tanggalLaporan: tglSave,
          sesi: sesiSave,
          judulLaporan: judulSave,
          items: valid,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Gagal menyimpan');

      resetDraft();
      setShowModal(false);
      setStatusMsg(`✅ Tersimpan: ${judulSave} • ${formatTanggalIndo(tglSave)} (${sesiSave}).`);
      await loadRows(user.id, tglSave, sesiSave, judulSave);
    } catch (err) {
      alert('❌ Gagal menyimpan: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSnapshot = async () => {
    if (!confirm(`Hapus data ${selectedJudul} pada ${formatTanggalIndo(selectedTanggal)} (${selectedSesi})?`)) return;
    try {
      const res = await fetch(
        `/api/mybrains?clearAllUserId=${user.id}&tanggal=${encodeURIComponent(selectedTanggal)}&sesi=${encodeURIComponent(selectedSesi)}&judul=${encodeURIComponent(selectedJudul)}`,
        { method: 'DELETE' }
      );
      if (res.ok) {
        setStatusMsg('🗑️ Snapshot terpilih dihapus.');
        await loadRows(user.id);
      }
    } catch (err) {
      alert('❌ Gagal menghapus: ' + err.message);
    }
  };

  const handleClearAll = async () => {
    if (!confirm('Hapus SELURUH riwayat Saldo Tagihan MyBrains?')) return;
    try {
      const res = await fetch(`/api/mybrains?clearAllUserId=${user.id}`, { method: 'DELETE' });
      if (res.ok) {
        setAllRows([]);
        setStatusMsg('🗑️ Seluruh data Saldo Tagihan MyBrains dihapus.');
      }
    } catch (err) {
      alert('❌ Gagal menghapus: ' + err.message);
    }
  };

  if (!user) return null;

  const dateMap = new Map();
  for (const r of allRows) {
    const dk = r.tanggal_key;
    if (!dateMap.has(dk)) {
      dateMap.set(dk, { tanggal: dk, pagiCount: 0, soreCount: 0 });
    }
    const entry = dateMap.get(dk);
    if (r.sesi_label === 'Sore') entry.soreCount += 1;
    else entry.pagiCount += 1;
  }

  const todayKey = new Date().toISOString().slice(0, 10);
  if (!dateMap.has(todayKey)) {
    dateMap.set(todayKey, { tanggal: todayKey, pagiCount: 0, soreCount: 0 });
  }

  const dateList = [...dateMap.values()].sort((a, b) => b.tanggal.localeCompare(a.tanggal));

  const activeRows = allRows.filter(
    (r) =>
      r.tanggal_key === selectedTanggal &&
      r.sesi_label === selectedSesi &&
      r.judul_label === selectedJudul
  );

  // Hitung ringkasan Pagi vs Sore untuk tanggal & judul terpilih
  const pagiRows = allRows.filter(
    (r) => r.tanggal_key === selectedTanggal && r.sesi_label === 'Pagi' && r.judul_label === selectedJudul
  );
  const soreRows = allRows.filter(
    (r) => r.tanggal_key === selectedTanggal && r.sesi_label === 'Sore' && r.judul_label === selectedJudul
  );

  const pickSummaryTotal = (list, field) => {
    const sumRow = list.find(
      (x) =>
        ['TREG 2', 'PRITI', 'GRAND TOTAL'].includes(String(x.item_label || '').toUpperCase())
    );
    if (sumRow) return Number(sumRow[field] || 0);
    return list.reduce((acc, x) => acc + Number(x[field] || 0), 0);
  };

  const pagiSaldo = pickSummaryTotal(pagiRows, 'saldo');
  const soreSaldo = pickSummaryTotal(soreRows, 'saldo');
  const pagiCash = pickSummaryTotal(pagiRows, 'cash_coll');
  const soreCash = pickSummaryTotal(soreRows, 'cash_coll');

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
                value={selectedJudul}
                onChange={(e) => setSelectedJudul(e.target.value)}
                className="text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-white font-bold text-slate-800"
              >
                {REPORT_PRESETS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => openModal('Pagi')}
                className="text-xs bg-amber-500 hover:bg-amber-600 text-white font-bold px-3.5 py-2 rounded-lg shadow-sm"
              >
                ☀️ Input Pagi (OCR)
              </button>

              <button
                type="button"
                onClick={() => openModal('Sore')}
                className="text-xs bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-3.5 py-2 rounded-lg shadow-sm"
              >
                🌇 Input Sore (OCR)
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

        <main className="max-w-7xl mx-auto px-4 mt-6 mb-10 space-y-5">
          {statusMsg && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold px-4 py-2.5 rounded-xl">
              {statusMsg}
            </div>
          )}

          {/* Perbandingan Pagi vs Sore di Tanggal Terpilih */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-sm">
              <div className="text-[11px] font-bold text-slate-500 uppercase">
                Perbandingan SALDO ({selectedJudul} • {formatTanggalIndo(selectedTanggal)})
              </div>
              <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
                <span>Pagi: <b>{formatRupiah(pagiSaldo)}</b></span>
                <span>Sore: <b>{formatRupiah(soreSaldo)}</b></span>
                <span className="font-mono font-extrabold text-[#1b365d]">
                  Selisih: {formatRupiah(soreSaldo - pagiSaldo)}
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-sm">
              <div className="text-[11px] font-bold text-slate-500 uppercase">
                Perbandingan Cash Coll ({selectedJudul} • {formatTanggalIndo(selectedTanggal)})
              </div>
              <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
                <span>Pagi: <b>{formatRupiah(pagiCash)}</b></span>
                <span>Sore: <b>{formatRupiah(soreCash)}</b></span>
                <span className="font-mono font-extrabold text-emerald-700">
                  Selisih: {formatRupiah(soreCash - pagiCash)}
                </span>
              </div>
            </div>
          </div>

          {/* Riwayat Tanggal & Sesi */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
            <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
              <div>
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-800">
                  Riwayat Tanggal &amp; Sesi Saldo Tagihan MyBrains (Klik Pagi / Sore)
                </h2>
                <p className="text-[11px] text-slate-500">
                  Menyimpan data terpisah untuk <b>Pagi</b> dan <b>Sore</b> per tanggal.
                </p>
              </div>
              <input
                type="date"
                value={selectedTanggal}
                onChange={(e) => {
                  const val = normalizeDateKey(e.target.value);
                  setSelectedTanggal(val);
                  setTanggalInput(val);
                }}
                className="text-xs border rounded-lg px-2.5 py-1.5 font-mono"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {dateList.map((item) => {
                const isPagiActive = selectedTanggal === item.tanggal && selectedSesi === 'Pagi';
                const isSoreActive = selectedTanggal === item.tanggal && selectedSesi === 'Sore';

                return (
                  <div
                    key={item.tanggal}
                    className="border border-slate-200 rounded-xl p-3 bg-slate-50/70 flex flex-col justify-between gap-2.5"
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-extrabold text-slate-900">
                        📅 {formatTanggalIndo(item.tanggal)}
                      </span>
                      <span className="text-[10px] font-mono text-slate-500">{item.tanggal}</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTanggal(item.tanggal);
                          setSelectedSesi('Pagi');
                        }}
                        className={`text-left px-3 py-2 rounded-lg border text-xs transition ${
                          isPagiActive
                            ? 'bg-amber-500 text-white border-amber-600 font-extrabold shadow-sm'
                            : 'bg-white hover:bg-amber-50 text-slate-800 border-slate-200 font-bold'
                        }`}
                      >
                        <div>☀️ Pagi</div>
                        <div className={`text-[10px] mt-0.5 ${isPagiActive ? 'text-amber-100' : 'text-slate-500'}`}>
                          {item.pagiCount > 0 ? `${item.pagiCount} baris` : 'Kosong'}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTanggal(item.tanggal);
                          setSelectedSesi('Sore');
                        }}
                        className={`text-left px-3 py-2 rounded-lg border text-xs transition ${
                          isSoreActive
                            ? 'bg-indigo-600 text-white border-indigo-700 font-extrabold shadow-sm'
                            : 'bg-white hover:bg-indigo-50 text-slate-800 border-slate-200 font-bold'
                        }`}
                      >
                        <div>🌇 Sore</div>
                        <div className={`text-[10px] mt-0.5 ${isSoreActive ? 'text-indigo-100' : 'text-slate-500'}`}>
                          {item.soreCount > 0 ? `${item.soreCount} baris` : 'Kosong'}
                        </div>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Tabel Utama MyBrains */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap justify-between items-center gap-2">
              <div>
                <h1 className="text-base md:text-lg font-black text-slate-900">
                  {selectedJudul} — {formatTanggalIndo(selectedTanggal)} ({selectedSesi})
                </h1>
                <p className="text-xs text-slate-500">Pemantauan Saldo Tagihan &amp; Cash Collection MyBrains</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold bg-slate-100 text-slate-700 px-3 py-1 rounded-full">
                  {activeRows.length} Baris
                </span>
                {activeRows.length > 0 && (
                  <button
                    type="button"
                    onClick={handleDeleteSnapshot}
                    className="text-[11px] font-bold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 px-3 py-1 rounded-lg"
                  >
                    Hapus Sesi {selectedSesi} Ini
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[#1b365d] text-white">
                    <th className="py-2.5 px-3 text-left border border-[#142847]">WITEL / ITEM</th>
                    <th className="py-2.5 px-2 text-right border border-[#142847]">Billing</th>
                    <th className="py-2.5 px-2 text-right border border-[#142847]">Cash Coll</th>
                    <th className="py-2.5 px-2 text-center border border-[#142847]">%C3MR</th>
                    <th className="py-2.5 px-2 text-center border border-[#142847]">% ACH</th>
                    <th className="py-2.5 px-2 text-right border border-[#142847]">SALDO</th>
                    <th className="py-2.5 px-2 text-right border border-[#142847]">GAP</th>
                    <th className="py-2.5 px-2 text-center border border-[#142847]">GROWTH</th>
                    <th className="py-2.5 px-2 text-center border border-[#142847]">RANK</th>
                  </tr>
                </thead>
                <tbody>
                  {activeRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-slate-500">
                        Belum ada data <b>{selectedJudul}</b> untuk <b>{formatTanggalIndo(selectedTanggal)}</b> sesi <b>{selectedSesi}</b>.
                        Klik <b>☀️ Input Pagi (OCR)</b> atau <b>🌇 Input Sore (OCR)</b>.
                      </td>
                    </tr>
                  ) : (
                    activeRows.map((r) => (
                      <tr
                        key={r.id}
                        className={
                          r.is_summary
                            ? 'bg-amber-100/80 font-extrabold text-slate-900'
                            : 'hover:bg-slate-50 text-slate-800'
                        }
                      >
                        <td className="py-1.5 px-3 border border-slate-200">{r.item_label}</td>
                        <td className="py-1.5 px-2 text-right border border-slate-200 font-mono">
                          {formatRupiah(r.billing)}
                        </td>
                        <td className="py-1.5 px-2 text-right border border-slate-200 font-mono">
                          {formatRupiah(r.cash_coll)}
                        </td>
                        <td className="py-1.5 px-2 text-center border border-slate-200 font-mono">{r.pct_c3mr}</td>
                        <td className="py-1.5 px-2 text-center border border-slate-200 font-mono">{r.pct_ach}</td>
                        <td className="py-1.5 px-2 text-right border border-slate-200 font-mono">
                          {formatRupiah(r.saldo)}
                        </td>
                        <td className="py-1.5 px-2 text-right border border-slate-200 font-mono">
                          {formatRupiah(r.gap)}
                        </td>
                        <td className="py-1.5 px-2 text-center border border-slate-200 font-mono">{r.growth}</td>
                        <td className="py-1.5 px-2 text-center border border-slate-200 font-mono">{r.rank_label}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      </div>

      {/* Modal Upload Screenshot OCR */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="bg-[#1b365d] text-white px-5 py-3.5 flex justify-between items-center">
              <h2 className="text-sm font-bold">
                Upload Screenshot MyBrains (OCR) — {formatTanggalIndo(tanggalInput)} ({sesiInput})
              </h2>
              <button
                type="button"
                onClick={() => {
                  resetDraft();
                  setShowModal(false);
                }}
                className="text-white/80 hover:text-white"
              >
                ✖
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tanggal Laporan</label>
                  <input
                    type="date"
                    value={tanggalInput}
                    onChange={(e) => {
                      resetDraft();
                      setTanggalInput(normalizeDateKey(e.target.value));
                    }}
                    className="w-full border rounded-lg p-2"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Sesi</label>
                  <select
                    value={sesiInput}
                    onChange={(e) => {
                      resetDraft();
                      setSesiInput(e.target.value === 'Sore' ? 'Sore' : 'Pagi');
                    }}
                    className="w-full border rounded-lg p-2 bg-white font-bold"
                  >
                    <option value="Pagi">☀️ Pagi</option>
                    <option value="Sore">🌇 Sore</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Jenis Tabel / Judul</label>
                  <input
                    list="mybrains-presets"
                    type="text"
                    value={judulInput}
                    onChange={(e) => setJudulInput(e.target.value)}
                    className="w-full border rounded-lg p-2 font-bold"
                  />
                  <datalist id="mybrains-presets">
                    {REPORT_PRESETS.map((p) => (
                      <option key={p} value={p} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Pilih Foto Screenshot MyBrains</label>
                <input
                  type="file"
                  accept="image/*"
                  disabled={ocrLoading || saving}
                  onChange={handleImageChange}
                  className="w-full border rounded-lg p-2 text-xs bg-slate-50"
                />
              </div>

              {ocrLoading && (
                <div className="bg-blue-50 border border-blue-200 text-blue-900 p-3 rounded-xl font-bold">
                  🔍 Sedang scan otomatis (2 pass OCR)... {ocrProgress}%
                </div>
              )}

              {previewSrc && (
                <div className="border rounded-xl p-3 bg-slate-50 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-slate-700">Foto Screenshot:</span>
                    <span className="font-bold text-emerald-700">{draftItems.length} baris terdeteksi</span>
                  </div>
                  <img
                    src={previewSrc}
                    alt="Preview Screenshot MyBrains"
                    className="max-h-56 object-contain rounded border bg-white mx-auto"
                  />
                </div>
              )}
            </div>

            <div className="bg-slate-50 px-5 py-3.5 border-t flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  resetDraft();
                  setShowModal(false);
                }}
                className="px-4 py-2 text-xs font-bold text-slate-700 bg-white border rounded-lg"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={saving || ocrLoading || draftItems.length === 0}
                onClick={handleSave}
                className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : `Simpan Data (${draftItems.length})`}
              </button>
            </div>
          </div>
        </div>
      )}

      <TelkomFooter />
    </div>
  );
}
