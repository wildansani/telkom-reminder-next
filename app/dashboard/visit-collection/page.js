'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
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

function calcAchPct(lunas, pickup) {
  const l = Number(lunas || 0);
  const p = Number(pickup || 0);
  if (p <= 0) return '0%';
  return `${Math.round((l / p) * 100)}%`;
}

function detectDatelHeader(text) {
  const up = String(text || '').toUpperCase().replace(/[^A-Z\s]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!up) return null;
  for (const d of KNOWN_DATELS) {
    if (up === d || up.startsWith(d + ' ')) return d;
  }
  return null;
}

function parsePastedVisitText(rawText) {
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const items = [];
  let currentDatel = 'BANJAR';

  for (const line of lines) {
    const lower = line.toLowerCase();
    if (
      lower.includes('update performansi') ||
      lower.includes('periode ') ||
      lower.includes('witel priangan') ||
      lower.includes('grand total') ||
      (lower.includes('telda') && lower.includes('pickup'))
    ) {
      continue;
    }

    // Jika baris dipisah Tab (copy dari Excel/Sheets)
    if (line.includes('\t')) {
      const cells = line.split('\t').map((c) => c.trim());
      const firstUp = String(cells[0] || '').toUpperCase();
      const matchedDatel = detectDatelHeader(firstUp);

      if (matchedDatel) {
        currentDatel = matchedDatel;
        // Jika baris Datel hanya ringkasan grup (seperti BANJAR 10 10 10 0 3 60%), lewati agar tidak dobel dengan baris TELDA
        continue;
      }

      const namaTelda = String(cells[0] || '').trim();
      if (!namaTelda || /^\d+$/.test(namaTelda)) continue;

      const pickup = Number(String(cells[1] || '0').replace(/[^0-9]/g, '')) || 0;
      const dikunjungi = Number(String(cells[2] || '0').replace(/[^0-9]/g, '')) || 0;
      const bertemu = Number(String(cells[3] || '0').replace(/[^0-9]/g, '')) || 0;
      const janjiBayar = Number(String(cells[4] || '0').replace(/[^0-9]/g, '')) || 0;
      const lunas = Number(String(cells[5] || '0').replace(/[^0-9]/g, '')) || 0;

      items.push({
        datel: currentDatel,
        nama_telda: namaTelda,
        pickup,
        dikunjungi,
        bertemu,
        janji_bayar: janjiBayar,
        lunas,
      });
      continue;
    }

    // Jika baris dipisah spasi (copy dari pesan WA/Telegram/tabel teks)
    const tokens = line.split(/\s+/).filter(Boolean);
    const nums = [];
    let splitIdx = tokens.length;

    for (let i = tokens.length - 1; i >= 0; i--) {
      const tok = tokens[i];
      if (i === tokens.length - 1 && tok.endsWith('%')) {
        splitIdx = i;
        continue;
      }
      if (/^\d{1,4}$/.test(tok)) {
        nums.unshift(Number(tok));
        splitIdx = i;
      } else {
        break;
      }
    }

    const prefix = tokens.slice(0, splitIdx).join(' ').trim();
    const matchedDatel = detectDatelHeader(prefix);

    if (matchedDatel) {
      currentDatel = matchedDatel;
      continue;
    }

    if (nums.length >= 5 && prefix && !/^\d+$/.test(prefix)) {
      const five = nums.slice(-5);
      items.push({
        datel: currentDatel,
        nama_telda: prefix,
        pickup: five[0],
        dikunjungi: five[1],
        bertemu: five[2],
        janji_bayar: five[3],
        lunas: five[4],
      });
    }
  }

  return items;
}

export default function VisitCollectionPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [allRows, setAllRows] = useState([]);

  const [selectedTanggal, setSelectedTanggal] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedSesi, setSelectedSesi] = useState('Pagi');

  const [showModal, setShowModal] = useState(false);
  const [tanggalInput, setTanggalInput] = useState(() => new Date().toISOString().slice(0, 10));
  const [sesiInput, setSesiInput] = useState('Pagi');
  const [pasteText, setPasteText] = useState('');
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

  const loadRows = async (userId, targetTgl = null, targetSesi = null) => {
    try {
      const res = await fetch(`/api/visit?userId=${userId}`);
      const json = await res.json();
      if (res.ok) {
        const list = (json.data || []).map((r) => ({
          ...r,
          tanggal_key: normalizeDateKey(r.tanggal_visit),
          sesi_label: r.sesi === 'Sore' ? 'Sore' : 'Pagi',
        }));
        setAllRows(list);

        if (targetTgl && targetSesi) {
          setSelectedTanggal(targetTgl);
          setSelectedSesi(targetSesi);
        } else if (list.length > 0) {
          setSelectedTanggal(list[0].tanggal_key);
          setSelectedSesi(list[0].sesi_label);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const openPasteModal = (sesiPreset = 'Pagi') => {
    setTanggalInput(selectedTanggal || new Date().toISOString().slice(0, 10));
    setSesiInput(sesiPreset);
    setPasteText('');
    setDraftItems([]);
    setShowModal(true);
  };

  const handlePasteChange = (val) => {
    setPasteText(val);
    setDraftItems(parsePastedVisitText(val));
  };

  const updateDraftCell = (index, field, value) => {
    setDraftItems((prev) =>
      prev.map((row, i) => {
        if (i !== index) return row;
        if (['pickup', 'dikunjungi', 'bertemu', 'janji_bayar', 'lunas'].includes(field)) {
          return { ...row, [field]: Number(value) || 0 };
        }
        return { ...row, [field]: value };
      })
    );
  };

  const handleSave = async () => {
    const valid = draftItems.filter((it) => String(it.nama_telda || '').trim().length > 0);
    if (valid.length === 0) {
      alert('Tempelkan data Visit Collection terlebih dahulu.');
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
          tanggalVisit: tglSave,
          sesi: sesiSave,
          items: valid,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Gagal menyimpan');

      setShowModal(false);
      setPasteText('');
      setDraftItems([]);
      setStatusMsg(`✅ Tersimpan: ${formatTanggalIndo(tglSave)} (${sesiSave}) — ${valid.length} baris TELDA.`);
      await loadRows(user.id, tglSave, sesiSave);
    } catch (err) {
      alert('❌ Gagal menyimpan: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSnapshot = async () => {
    if (!confirm(`Hapus data Visit Collection ${formatTanggalIndo(selectedTanggal)} (${selectedSesi})?`)) return;
    try {
      const res = await fetch(
        `/api/visit?clearAllUserId=${user.id}&tanggal=${encodeURIComponent(selectedTanggal)}&sesi=${encodeURIComponent(selectedSesi)}`,
        { method: 'DELETE' }
      );
      if (res.ok) {
        setStatusMsg('🗑️ Sesi terpilih dihapus.');
        await loadRows(user.id);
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
    (r) => r.tanggal_key === selectedTanggal && r.sesi_label === selectedSesi
  );

  const groupedByDatel = new Map();
  for (const r of activeRows) {
    const d = String(r.datel || 'LAINNYA').toUpperCase();
    if (!groupedByDatel.has(d)) groupedByDatel.set(d, []);
    groupedByDatel.get(d).push(r);
  }

  const datelOrder = [
    ...KNOWN_DATELS.filter((d) => groupedByDatel.has(d)),
    ...[...groupedByDatel.keys()].filter((d) => !KNOWN_DATELS.includes(d)),
  ];

  const grandTotals = activeRows.reduce(
    (acc, r) => ({
      pickup: acc.pickup + Number(r.pickup || 0),
      dikunjungi: acc.dikunjungi + Number(r.dikunjungi || 0),
      bertemu: acc.bertemu + Number(r.bertemu || 0),
      janji_bayar: acc.janji_bayar + Number(r.janji_bayar || 0),
      lunas: acc.lunas + Number(r.lunas || 0),
    }),
    { pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 }
  );

  return (
    <div className="min-h-screen bg-[#f4f6f9] flex flex-col justify-between text-slate-900">
      <div>
        <div className="h-1.5 w-full bg-gradient-to-r from-[#E30613] via-[#b8000b] to-[#0B192C]" />

        <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
          <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap justify-between items-center gap-3">
            <div className="flex items-center gap-3">
              <TelkomLogo />
              <div className="hidden sm:block h-6 w-px bg-slate-200" />
              <div className="hidden sm:block">
                <div className="text-[10px] font-extrabold uppercase tracking-widest text-[#E30613]">
                  Enterprise &amp; Business Service
                </div>
                <div className="text-xs font-black text-[#0B192C]">Performansi Visit Collection</div>
              </div>
              <Link
                href="/dashboard"
                className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold px-3 py-1.5 rounded-lg border border-slate-200"
              >
                ← Dashboard
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openPasteModal('Pagi')}
                className="text-xs bg-[#0B192C] hover:bg-[#162b4a] text-white font-bold px-3.5 py-2 rounded-lg shadow-sm"
              >
                📋 Paste Data Pagi
              </button>

              <button
                type="button"
                onClick={() => openPasteModal('Sore')}
                className="text-xs bg-[#E30613] hover:bg-[#c20410] text-white font-bold px-3.5 py-2 rounded-lg shadow-sm"
              >
                📋 Paste Data Sore
              </button>
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 mt-6 mb-12 space-y-5">
          {statusMsg && (
            <div className="bg-white border-l-4 border-[#E30613] border border-slate-200 text-slate-900 text-xs font-bold px-4 py-3 rounded-r-xl shadow-sm">
              {statusMsg}
            </div>
          )}

          {/* Riwayat Tanggal & Sesi */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
            <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
              <div>
                <h2 className="text-xs font-black uppercase tracking-wider text-[#0B192C]">
                  Arsip Visit Collection Harian (Pagi &amp; Sore)
                </h2>
                <p className="text-[11px] text-slate-500">
                  Klik <b>Pagi</b> atau <b>Sore</b> untuk menampilkan rekap pada tanggal yang dipilih.
                </p>
              </div>
              <input
                type="date"
                value={selectedTanggal}
                onChange={(e) => setSelectedTanggal(normalizeDateKey(e.target.value))}
                className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 font-mono"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {dateList.map((item) => {
                const isPagiActive = selectedTanggal === item.tanggal && selectedSesi === 'Pagi';
                const isSoreActive = selectedTanggal === item.tanggal && selectedSesi === 'Sore';

                return (
                  <div
                    key={item.tanggal}
                    className="border border-slate-200 rounded-xl p-3 bg-slate-50/70 flex flex-col justify-between gap-2"
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-extrabold text-[#0B192C]">
                        {formatTanggalIndo(item.tanggal)}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">{item.tanggal}</span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTanggal(item.tanggal);
                          setSelectedSesi('Pagi');
                        }}
                        className={`text-left px-2.5 py-1.5 rounded-lg border text-xs transition ${
                          isPagiActive
                            ? 'bg-[#0B192C] text-white border-[#0B192C] font-extrabold'
                            : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-200 font-bold'
                        }`}
                      >
                        <div>Pagi</div>
                        <div className={`text-[10px] ${isPagiActive ? 'text-slate-300' : 'text-slate-400'}`}>
                          {item.pagiCount > 0 ? `${item.pagiCount} TELDA` : 'Kosong'}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTanggal(item.tanggal);
                          setSelectedSesi('Sore');
                        }}
                        className={`text-left px-2.5 py-1.5 rounded-lg border text-xs transition ${
                          isSoreActive
                            ? 'bg-[#E30613] text-white border-[#E30613] font-extrabold'
                            : 'bg-white hover:bg-red-50 text-slate-800 border-slate-200 font-bold'
                        }`}
                      >
                        <div>Sore</div>
                        <div className={`text-[10px] ${isSoreActive ? 'text-red-100' : 'text-slate-400'}`}>
                          {item.soreCount > 0 ? `${item.soreCount} TELDA` : 'Kosong'}
                        </div>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Tabel Rekap */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap justify-between items-center gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`px-2.5 py-1 rounded text-[11px] font-black uppercase ${
                    selectedSesi === 'Sore'
                      ? 'bg-[#E30613] text-white'
                      : 'bg-[#0B192C] text-white'
                  }`}
                >
                  {selectedSesi}
                </span>
                <div>
                  <h1 className="text-base font-black text-[#0B192C]">
                    Update Performansi Visit Collection — {formatTanggalIndo(selectedTanggal)}
                  </h1>
                  <p className="text-[11px] text-slate-500">Witel Priangan Timur • Rekap Per Datel &amp; TELDA</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold bg-slate-100 text-slate-700 px-3 py-1 rounded-full">
                  {activeRows.length} Baris TELDA
                </span>
                {activeRows.length > 0 && (
                  <button
                    type="button"
                    onClick={handleDeleteSnapshot}
                    className="text-[11px] font-bold bg-red-50 hover:bg-red-100 text-[#E30613] border border-red-200 px-3 py-1 rounded-lg"
                  >
                    Hapus Sesi Ini
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[#0B192C] text-white">
                    <th className="py-2.5 px-3 text-left border border-slate-700">TELDA</th>
                    <th className="py-2.5 px-2 text-center border border-slate-700">PICKUP</th>
                    <th className="py-2.5 px-2 text-center border border-slate-700">DIKUNJUNGI</th>
                    <th className="py-2.5 px-2 text-center border border-slate-700">BERTEMU</th>
                    <th className="py-2.5 px-2 text-center border border-slate-700">JANJI BAYAR</th>
                    <th className="py-2.5 px-2 text-center border border-slate-700">LUNAS</th>
                    <th className="py-2.5 px-2 text-center border border-slate-700">ACH%</th>
                  </tr>
                </thead>
                <tbody>
                  {activeRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-10 text-center text-slate-500">
                        Belum ada data Visit Collection pada <b>{formatTanggalIndo(selectedTanggal)} ({selectedSesi})</b>.
                        <div className="mt-3">
                          <button
                            type="button"
                            onClick={() => openPasteModal(selectedSesi)}
                            className="bg-[#E30613] hover:bg-[#c20410] text-white text-xs font-bold px-4 py-2 rounded-lg"
                          >
                            📋 Paste Tabel Sekarang
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    <>
                      {datelOrder.map((datel) => {
                        const rows = groupedByDatel.get(datel) || [];
                        const sub = rows.reduce(
                          (acc, r) => ({
                            pickup: acc.pickup + Number(r.pickup || 0),
                            dikunjungi: acc.dikunjungi + Number(r.dikunjungi || 0),
                            bertemu: acc.bertemu + Number(r.bertemu || 0),
                            janji_bayar: acc.janji_bayar + Number(r.janji_bayar || 0),
                            lunas: acc.lunas + Number(r.lunas || 0),
                          }),
                          { pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 }
                        );

                        return (
                          <FragmentGroup
                            key={datel}
                            datel={datel}
                            sub={sub}
                            rows={rows}
                          />
                        );
                      })}
                      <tr className="bg-[#0B192C] text-white font-extrabold">
                        <td className="py-2.5 px-3 border border-slate-700">Grand Total</td>
                        <td className="py-2.5 px-2 text-center border border-slate-700 font-mono">{grandTotals.pickup}</td>
                        <td className="py-2.5 px-2 text-center border border-slate-700 font-mono">{grandTotals.dikunjungi}</td>
                        <td className="py-2.5 px-2 text-center border border-slate-700 font-mono">{grandTotals.bertemu}</td>
                        <td className="py-2.5 px-2 text-center border border-slate-700 font-mono">{grandTotals.janji_bayar}</td>
                        <td className="py-2.5 px-2 text-center border border-slate-700 font-mono">{grandTotals.lunas}</td>
                        <td className="py-2.5 px-2 text-center border border-slate-700 font-mono text-amber-300">
                          {calcAchPct(grandTotals.lunas, grandTotals.pickup)}
                        </td>
                      </tr>
                    </>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      </div>

      {/* Modal Copy-Paste */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
            <div className="bg-[#0B192C] text-white px-5 py-3.5 flex justify-between items-center border-b-4 border-[#E30613]">
              <div>
                <h2 className="text-sm font-black">
                  Copy-Paste Tabel Visit Collection — {formatTanggalIndo(tanggalInput)} ({sesiInput})
                </h2>
                <p className="text-[11px] text-slate-300">
                  Tempel langsung dari Excel, Google Sheets, atau laporan teks WhatsApp/Telegram
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-white/80 hover:text-white text-sm font-bold px-2"
              >
                ✖
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tanggal Visit</label>
                  <input
                    type="date"
                    value={tanggalInput}
                    onChange={(e) => setTanggalInput(normalizeDateKey(e.target.value))}
                    className="w-full border border-slate-300 rounded-lg p-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Sesi</label>
                  <select
                    value={sesiInput}
                    onChange={(e) => setSesiInput(e.target.value === 'Sore' ? 'Sore' : 'Pagi')}
                    className="w-full border border-slate-300 rounded-lg p-2 bg-white font-bold"
                  >
                    <option value="Pagi">Pagi</option>
                    <option value="Sore">Sore</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="font-bold text-slate-700">Tempel Data Tabel (Ctrl+V):</label>
                  <span className="text-[11px] font-bold text-[#E30613]">
                    {draftItems.length} baris TELDA siap disimpan
                  </span>
                </div>
                <textarea
                  rows={5}
                  value={pasteText}
                  onChange={(e) => handlePasteChange(e.target.value)}
                  placeholder={"Tempelkan tabel Visit Collection di sini (mendukung format Excel/Sheets maupun teks WA)..."}
                  className="w-full border border-slate-300 rounded-xl p-3 font-mono text-[11px] bg-slate-50 focus:bg-white focus:border-[#E30613] outline-none"
                />
              </div>

              {draftItems.length > 0 && (
                <div className="border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-[11px] border-collapse">
                    <thead>
                      <tr className="bg-slate-800 text-white">
                        <th className="p-2 text-left">DATEL</th>
                        <th className="p-2 text-left">NAMA TELDA</th>
                        <th className="p-2 text-center">PICKUP</th>
                        <th className="p-2 text-center">DIKUNJUNGI</th>
                        <th className="p-2 text-center">BERTEMU</th>
                        <th className="p-2 text-center">JANJI BAYAR</th>
                        <th className="p-2 text-center">LUNAS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {draftItems.map((row, idx) => (
                        <tr key={idx} className="border-t border-slate-200">
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={row.datel}
                              onChange={(e) => updateDraftCell(idx, 'datel', e.target.value.toUpperCase())}
                              className="w-28 border border-slate-200 rounded px-1.5 py-1 font-bold"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={row.nama_telda}
                              onChange={(e) => updateDraftCell(idx, 'nama_telda', e.target.value)}
                              className="w-44 border border-slate-200 rounded px-1.5 py-1"
                            />
                          </td>
                          <td className="p-1.5 text-center">
                            <input
                              type="number"
                              value={row.pickup}
                              onChange={(e) => updateDraftCell(idx, 'pickup', e.target.value)}
                              className="w-14 border border-slate-200 rounded px-1 py-1 text-center font-mono"
                            />
                          </td>
                          <td className="p-1.5 text-center">
                            <input
                              type="number"
                              value={row.dikunjungi}
                              onChange={(e) => updateDraftCell(idx, 'dikunjungi', e.target.value)}
                              className="w-14 border border-slate-200 rounded px-1 py-1 text-center font-mono"
                            />
                          </td>
                          <td className="p-1.5 text-center">
                            <input
                              type="number"
                              value={row.bertemu}
                              onChange={(e) => updateDraftCell(idx, 'bertemu', e.target.value)}
                              className="w-14 border border-slate-200 rounded px-1 py-1 text-center font-mono"
                            />
                          </td>
                          <td className="p-1.5 text-center">
                            <input
                              type="number"
                              value={row.janji_bayar}
                              onChange={(e) => updateDraftCell(idx, 'janji_bayar', e.target.value)}
                              className="w-14 border border-slate-200 rounded px-1 py-1 text-center font-mono"
                            />
                          </td>
                          <td className="p-1.5 text-center">
                            <input
                              type="number"
                              value={row.lunas}
                              onChange={(e) => updateDraftCell(idx, 'lunas', e.target.value)}
                              className="w-14 border border-slate-200 rounded px-1 py-1 text-center font-mono"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="bg-slate-50 px-5 py-3.5 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-300 rounded-lg"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={saving || draftItems.length === 0}
                onClick={handleSave}
                className="px-5 py-2 text-xs font-bold text-white bg-[#E30613] hover:bg-[#c20410] rounded-lg disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : `Simpan ${draftItems.length} Baris`}
              </button>
            </div>
          </div>
        </div>
      )}

      <TelkomFooter />
    </div>
  );
}

function FragmentGroup({ datel, sub, rows }) {
  return (
    <>
      <tr className="bg-slate-200/80 font-extrabold text-[#0B192C]">
        <td className="py-1.5 px-3 border border-slate-300">{datel}</td>
        <td className="py-1.5 px-2 text-center border border-slate-300 font-mono">{sub.pickup}</td>
        <td className="py-1.5 px-2 text-center border border-slate-300 font-mono">{sub.dikunjungi}</td>
        <td className="py-1.5 px-2 text-center border border-slate-300 font-mono">{sub.bertemu}</td>
        <td className="py-1.5 px-2 text-center border border-slate-300 font-mono">{sub.janji_bayar}</td>
        <td className="py-1.5 px-2 text-center border border-slate-300 font-mono">{sub.lunas}</td>
        <td className="py-1.5 px-2 text-center border border-slate-300 font-mono text-[#E30613]">
          {calcAchPct(sub.lunas, sub.pickup)}
        </td>
      </tr>
      {rows.map((r) => (
        <tr key={r.id} className="hover:bg-slate-50 text-slate-800">
          <td className="py-1.5 px-3 pl-6 border border-slate-200">{r.nama_telda}</td>
          <td className="py-1.5 px-2 text-center border border-slate-200 font-mono">{r.pickup}</td>
          <td className="py-1.5 px-2 text-center border border-slate-200 font-mono">{r.dikunjungi}</td>
          <td className="py-1.5 px-2 text-center border border-slate-200 font-mono">{r.bertemu}</td>
          <td className="py-1.5 px-2 text-center border border-slate-200 font-mono">{r.janji_bayar}</td>
          <td className="py-1.5 px-2 text-center border border-slate-200 font-mono">{r.lunas}</td>
          <td className="py-1.5 px-2 text-center border border-slate-200 font-mono">
            {calcAchPct(r.lunas, r.pickup)}
          </td>
        </tr>
      ))}
    </>
  );
}
