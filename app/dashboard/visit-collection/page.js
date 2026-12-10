'use client';
import { useState, useEffect, Fragment } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { recognize } from 'tesseract.js';
import { TelkomLogo, TelkomFooter } from '../../../components/TelkomBrand';

const KNOWN_DATELS = [
  'BANJAR',
  'CIREBON',
  'GARUT',
  'INDRAMAYU',
  'KUNINGAN',
  'MAJALENGKA',
  'SINGAPARNA',
  'TASIKMALAYA',
];

const DEFAULT_TEMPLATE_ITEMS = [
  { datel: 'BANJAR', nama_telda: 'Fajar Ramdhani Ishak', pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 },
  { datel: 'BANJAR', nama_telda: 'Nurhayati', pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 },
  { datel: 'BANJAR', nama_telda: 'Yessa Lorenza', pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 },
  { datel: 'CIREBON', nama_telda: 'Soni Yuniar', pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 },
  { datel: 'CIREBON', nama_telda: 'Ayu Nofikasari Zulkifli', pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 },
  { datel: 'CIREBON', nama_telda: 'Fitria', pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 },
  { datel: 'GARUT', nama_telda: 'Ahmad Ali Subarkah', pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 },
  { datel: 'INDRAMAYU', nama_telda: 'Shokikah', pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 },
  { datel: 'KUNINGAN', nama_telda: 'Muhammad Salman Al Faris', pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 },
  { datel: 'MAJALENGKA', nama_telda: 'Pipit Fitriani', pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 },
  { datel: 'MAJALENGKA', nama_telda: 'Mohamad allan sadat', pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 },
  { datel: 'MAJALENGKA', nama_telda: 'Dea Raudhah Jannah Sudrajat', pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 },
  { datel: 'MAJALENGKA', nama_telda: 'Nina rosana', pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 },
  { datel: 'MAJALENGKA', nama_telda: 'Fahry Muhammad Alghifari', pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 },
  { datel: 'SINGAPARNA', nama_telda: 'Aris Kurniawan', pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 },
  { datel: 'TASIKMALAYA', nama_telda: 'Wahyu Mulyadi', pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 },
  { datel: 'TASIKMALAYA', nama_telda: 'Agnes Prawesti Puspa Lestari', pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 },
  { datel: 'TASIKMALAYA', nama_telda: 'Merin Meriani', pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 },
  { datel: 'TASIKMALAYA', nama_telda: 'Yulyanti', pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 },
  { datel: 'TASIKMALAYA', nama_telda: 'Feri Oktapani Kristian', pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 },
];

const toInt = (v) => Math.max(0, parseInt(String(v ?? 0).replace(/\D/g, ''), 10) || 0);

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

function fuzzyMatchDatel(str) {
  const up = String(str || '').toUpperCase().replace(/[^A-Z]/g, '');
  if (!up) return null;
  for (const d of KNOWN_DATELS) {
    if (up.includes(d)) return d;
  }
  if (up.includes('BANJ')) return 'BANJAR';
  if (up.includes('CIREB')) return 'CIREBON';
  if (up.includes('GARU')) return 'GARUT';
  if (up.includes('INDRAM')) return 'INDRAMAYU';
  if (up.includes('KUNING')) return 'KUNINGAN';
  if (up.includes('MAJAL')) return 'MAJALENGKA';
  if (up.includes('SINGAP')) return 'SINGAPARNA';
  if (up.includes('TASIK')) return 'TASIKMALAYA';
  return null;
}

function normalizeDatel(raw) {
  return fuzzyMatchDatel(raw) || String(raw || '').toUpperCase().replace(/[^A-Z\s]/g, '').replace(/\s+/g, ' ').trim() || 'LAINNYA';
}

function cleanTeldaName(rawName) {
  const tokens = String(rawName || '')
    .replace(/[|~`^*_+=<>[\]{}\\]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const filtered = tokens.filter((tok, i) => {
    const isPureNum = /^[0-9OoIl|]+$/.test(tok);
    if (!isPureNum) return true;
    return i > 0 && i < tokens.length - 1;
  });

  return filtered.join(' ').replace(/\s+/g, ' ').trim();
}

// Upscale gambar 2x dengan kontras ringan di canvas agar angka/huruf kecil pada screenshot lebih terbaca
async function upscaleImageForOcr(file) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const scale = img.width < 1600 ? 2 : 1.5;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          resolve(file);
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.filter = 'contrast(1.25) brightness(1.04)';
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

export default function VisitCollectionPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [allRows, setAllRows] = useState([]);

  const [selectedTanggal, setSelectedTanggal] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedSesi, setSelectedSesi] = useState('Pagi');

  const [tanggalInput, setTanggalInput] = useState(() => new Date().toISOString().slice(0, 10));
  const [sesiInput, setSesiInput] = useState('Pagi');
  const [periode, setPeriode] = useState('November 2026');
  const [posisiInfo, setPosisiInfo] = useState('Witel Priangan Timur • Posisi 24 November 2026');
  const [achMode, setAchMode] = useState('target5');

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
    loadAllRows(parsed.id);
  }, [router]);

  useEffect(() => {
    return () => {
      if (previewSrc && previewSrc.startsWith('blob:')) {
        URL.revokeObjectURL(previewSrc);
      }
    };
  }, [previewSrc]);

  const loadAllRows = async (userId, targetTanggal = null, targetSesi = null) => {
    try {
      const res = await fetch(`/api/visit?userId=${userId}`);
      const json = await res.json();
      if (res.ok) {
        const list = (json.data || []).map((r) => ({
          ...r,
          tanggal_key: normalizeDateKey(r.tanggal_laporan),
          sesi_label: r.sesi === 'Sore' ? 'Sore' : 'Pagi',
        }));
        setAllRows(list);

        if (targetTanggal && targetSesi) {
          setSelectedTanggal(targetTanggal);
          setSelectedSesi(targetSesi);
        } else if (list.length > 0) {
          setSelectedTanggal(list[0].tanggal_key);
          setSelectedSesi(list[0].sesi_label);
          if (list[0].periode) setPeriode(list[0].periode);
          if (list[0].posisi_info) setPosisiInfo(list[0].posisi_info);
        }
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

  const resetModalDraft = () => {
    setPreviewSrc((prev) => {
      if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
      return '';
    });
    setRawOcrText('');
    setDraftItems([]);
  };

  const openModalForSession = (sesiPreset = 'Pagi') => {
    resetModalDraft();
    setTanggalInput(selectedTanggal || new Date().toISOString().slice(0, 10));
    setSesiInput(sesiPreset);
    setShowModal(true);
  };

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

      const tokens = line.split(/\s+/).filter(Boolean);
      const numericTokens = [];
      let splitIndex = tokens.length;

      for (let idx = tokens.length - 1; idx >= 0; idx--) {
        const tok = tokens[idx];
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

      const prefixText = tokens.slice(0, splitIndex).join(' ').trim();
      const matchedKnownDatel = fuzzyMatchDatel(prefixText) || fuzzyMatchDatel(line);

      if (matchedKnownDatel) {
        currentDatel = matchedKnownDatel;
        continue;
      }

      if (numericTokens.length === 0) {
        if (prefixText.length >= 3 && prefixText.length <= 25) {
          currentDatel = normalizeDatel(prefixText);
        }
        continue;
      }

      if (numericTokens.length >= 5) {
        const lastFive = numericTokens.slice(-5);
        const extraLeadingNums = numericTokens.slice(0, -5);
        const namaParts = [...tokens.slice(0, splitIndex), ...extraLeadingNums.map(String)];
        const namaTelda = cleanTeldaName(namaParts.join(' '));

        if (namaTelda && !/^\d+$/.test(namaTelda)) {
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
    setPreviewSrc(URL.createObjectURL(file));

    setOcrLoading(true);
    setOcrProgress(0);
    setStatusMsg('');

    try {
      const processedInput = await upscaleImageForOcr(file);
      const result = await recognize(processedInput, 'eng', {
        tessedit_pageseg_mode: '6',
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
        setStatusMsg('⚠️ Gambar terbaca, tetapi baris angka belum terdeteksi otomatis. Cek hasil teks OCR atau pakai Template Lengkap.');
      } else {
        setStatusMsg(`✅ OCR selesai mendeteksi ${items.length} baris untuk ${formatTanggalIndo(tanggalInput)} (${sesiInput}). Periksa tabel pratinjau sebelum simpan.`);
      }
    } catch (err) {
      alert('❌ Gagal memproses gambar OCR: ' + (err?.message || err));
    } finally {
      setOcrLoading(false);
      e.target.value = '';
    }
  };

  const handleReParseRawText = () => {
    setDraftItems(parseOcrLinesToItems(rawOcrText));
  };

  const applyFullTemplate = () => {
    setDraftItems(DEFAULT_TEMPLATE_ITEMS.map((x) => ({ ...x })));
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

    const tglSave = normalizeDateKey(tanggalInput);
    const sesiSave = sesiInput === 'Sore' ? 'Sore' : 'Pagi';

    setSaving(true);
    try {
      const res = await fetch('/api/visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          periode,
          posisiInfo,
          tanggalLaporan: tglSave,
          sesi: sesiSave,
          items: validItems,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Gagal menyimpan data');

      resetModalDraft();
      setShowModal(false);
      setStatusMsg(`✅ Tersimpan: ${formatTanggalIndo(tglSave)} • Sesi ${sesiSave} (${json.count || validItems.length} baris).`);
      await loadAllRows(user.id, tglSave, sesiSave);
    } catch (err) {
      alert('❌ Gagal menyimpan: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSelectedSnapshot = async () => {
    if (!confirm(`Hapus data snapshot ${formatTanggalIndo(selectedTanggal)} (${selectedSesi})?`)) return;
    try {
      const res = await fetch(
        `/api/visit?clearAllUserId=${user.id}&tanggal=${encodeURIComponent(selectedTanggal)}&sesi=${encodeURIComponent(selectedSesi)}`,
        { method: 'DELETE' }
      );
      if (res.ok) {
        setStatusMsg(`🗑️ Snapshot ${formatTanggalIndo(selectedTanggal)} (${selectedSesi}) dihapus.`);
        await loadAllRows(user.id);
      }
    } catch (err) {
      alert('❌ Gagal menghapus: ' + err.message);
    }
  };

  const handleClearAll = async () => {
    if (!confirm('Hapus SELURUH riwayat data Visit Collection dari semua tanggal & sesi?')) return;
    try {
      const res = await fetch(`/api/visit?clearAllUserId=${user.id}`, { method: 'DELETE' });
      if (res.ok) {
        setAllRows([]);
        setStatusMsg('🗑️ Seluruh data Visit Collection telah dihapus.');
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
      dateMap.set(dk, { tanggal: dk, pagiCount: 0, soreCount: 0, periode: r.periode, posisi: r.posisi_info });
    }
    const entry = dateMap.get(dk);
    if (r.sesi_label === 'Sore') entry.soreCount += 1;
    else entry.pagiCount += 1;
  }

  const todayKey = new Date().toISOString().slice(0, 10);
  if (!dateMap.has(todayKey)) {
    dateMap.set(todayKey, { tanggal: todayKey, pagiCount: 0, soreCount: 0, periode, posisi: posisiInfo });
  }

  const dateList = [...dateMap.values()].sort((a, b) => b.tanggal.localeCompare(a.tanggal));

  const activeRows = allRows.filter(
    (r) => r.tanggal_key === selectedTanggal && r.sesi_label === selectedSesi
  );

  const grouped = {};
  const datelOrder = [];
  for (const r of activeRows) {
    const d = normalizeDatel(r.datel);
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

  const grandTotal = activeRows.reduce(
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
                onClick={() => openModalForSession('Pagi')}
                className="text-xs bg-amber-500 hover:bg-amber-600 text-white font-bold px-3.5 py-2 rounded-lg shadow-sm"
              >
                ☀️ Input Pagi (OCR)
              </button>

              <button
                type="button"
                onClick={() => openModalForSession('Sore')}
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

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
            <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
              <div>
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-800">
                  Riwayat Tanggal &amp; Sesi Visit Collection (Klik Pagi / Sore untuk Menampilkan)
                </h2>
                <p className="text-[11px] text-slate-500">
                  Setiap tanggal menyimpan dua data terpisah: <b>Pagi</b> dan <b>Sore</b>.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-[11px] font-bold text-slate-600">Pilih Tanggal:</label>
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
                          {item.pagiCount > 0 ? `${item.pagiCount} baris data` : 'Kosong'}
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
                          {item.soreCount > 0 ? `${item.soreCount} baris data` : 'Kosong'}
                        </div>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap justify-between items-center gap-2 bg-white">
              <div>
                <h1 className="text-base md:text-lg font-black text-slate-900">
                  Update Performansi Visit Collection — {formatTanggalIndo(selectedTanggal)} ({selectedSesi})
                </h1>
                <p className="text-xs text-slate-500">
                  Periode {periode} • {posisiInfo}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold bg-slate-100 text-slate-700 px-3 py-1 rounded-full">
                  {activeRows.length} Baris TELDA
                </span>
                {activeRows.length > 0 && (
                  <button
                    type="button"
                    onClick={handleDeleteSelectedSnapshot}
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
                        Belum ada data untuk <b>{formatTanggalIndo(selectedTanggal)}</b> sesi <b>{selectedSesi}</b>.
                        Klik <b>☀️ Input Pagi (OCR)</b> atau <b>🌇 Input Sore (OCR)</b> di atas.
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
                {activeRows.length > 0 && (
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

      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="bg-[#1b365d] text-white px-5 py-3.5 flex justify-between items-center">
              <h2 className="text-sm font-bold">
                Scan Screenshot OCR — {formatTanggalIndo(tanggalInput)} ({sesiInput})
              </h2>
              <button
                type="button"
                onClick={() => {
                  resetModalDraft();
                  setShowModal(false);
                }}
                className="text-white/80 hover:text-white"
              >
                ✖
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tanggal Laporan</label>
                  <input
                    type="date"
                    value={tanggalInput}
                    onChange={(e) => {
                      resetModalDraft();
                      setTanggalInput(normalizeDateKey(e.target.value));
                    }}
                    className="w-full border rounded-lg p-2"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Sesi (Pagi / Sore)</label>
                  <select
                    value={sesiInput}
                    onChange={(e) => {
                      resetModalDraft();
                      setSesiInput(e.target.value === 'Sore' ? 'Sore' : 'Pagi');
                    }}
                    className="w-full border rounded-lg p-2 bg-white font-bold"
                  >
                    <option value="Pagi">☀️ Pagi</option>
                    <option value="Sore">🌇 Sore</option>
                  </select>
                </div>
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

              <div>
                <label className="block font-bold text-slate-700 mb-1">Keterangan Posisi / Witel</label>
                <input
                  type="text"
                  value={posisiInfo}
                  onChange={(e) => setPosisiInfo(e.target.value)}
                  className="w-full border rounded-lg p-2"
                />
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

              <div className="border rounded-xl p-3 space-y-2">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <span className="font-bold text-slate-800">
                    Hasil Terbaca ({draftItems.length} baris) — wajib periksa sebelum disimpan:
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={applyFullTemplate}
                      className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-3 py-1 rounded-lg text-[11px]"
                    >
                      Isi Template 20 TELDA
                    </button>
                    <button
                      type="button"
                      onClick={addDraftItem}
                      className="bg-slate-800 text-white font-bold px-3 py-1 rounded-lg text-[11px]"
                    >
                      + Tambah Baris
                    </button>
                  </div>
                </div>

                {draftItems.length > 0 && (() => {
                  const dt = draftItems.reduce(
                    (a, x) => ({
                      pickup: a.pickup + (Number(x.pickup) || 0),
                      dikunjungi: a.dikunjungi + (Number(x.dikunjungi) || 0),
                      bertemu: a.bertemu + (Number(x.bertemu) || 0),
                      janji_bayar: a.janji_bayar + (Number(x.janji_bayar) || 0),
                      lunas: a.lunas + (Number(x.lunas) || 0),
                    }),
                    { pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 }
                  );
                  return (
                    <div className="flex flex-wrap justify-between items-center bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 text-[11px] font-bold text-slate-800">
                      <span>Cek Total Draft ({draftItems.length} baris):</span>
                      <span className="font-mono">
                        Pickup: {dt.pickup} ? Dikunjungi: {dt.dikunjungi} ? Bertemu: {dt.bertemu} ? Janji: {dt.janji_bayar} ? Lunas: {dt.lunas}
                      </span>
                    </div>
                  );
                })()}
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
                            Upload foto screenshot di atas atau klik <b>Isi Template 20 TELDA</b>.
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
                onClick={() => {
                  resetModalDraft();
                  setShowModal(false);
                }}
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

