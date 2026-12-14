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
  const s = String(val ?? '').trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dm = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dm) {
    const dd = dm[1].padStart(2, '0');
    const mm = dm[2].padStart(2, '0');
    return `${dm[3]}-${mm}-${dd}`;
  }
  return new Date().toISOString().slice(0, 10);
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

function formatSignedDelta(val) {
  const n = Number(val || 0);
  if (n > 0) return `+${n}`;
  return `${n}`;
}

function calcFallbackAch(lunas, pickup) {
  const l = Number(lunas || 0);
  const p = Number(pickup || 0);
  if (p <= 0) return '0%';
  return `${Math.round((l / p) * 100)}%`;
}

function formatPct(raw, lunas, pickup) {
  const clean = String(raw ?? '').trim();
  if (clean && clean !== '-') {
    return clean.endsWith('%') ? clean : `${clean}%`;
  }
  return calcFallbackAch(lunas, pickup);
}

function matchDatelName(text) {
  const clean = String(text || '')
    .toUpperCase()
    .replace(/[^A-Z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return null;
  for (const d of KNOWN_DATELS) {
    if (clean === d || clean.startsWith(d + ' ')) return d;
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
      (lower.includes('telda') && lower.includes('pickup'))
    ) {
      continue;
    }

    const cells = line.includes('\t')
      ? line.split('\t').map((c) => c.trim())
      : line.split(/\s{2,}/).map((c) => c.trim());

    let nameCol = '';
    let pickup = 0;
    let dikunjungi = 0;
    let bertemu = 0;
    let janjiBayar = 0;
    let lunas = 0;
    let achRaw = '';
    let kodeAr = '';

    if (cells.length >= 2) {
      nameCol = String(cells[0] || '').trim();
      pickup = Number(String(cells[1] || '0').replace(/[^0-9]/g, '')) || 0;
      dikunjungi = Number(String(cells[2] || '0').replace(/[^0-9]/g, '')) || 0;
      bertemu = Number(String(cells[3] || '0').replace(/[^0-9]/g, '')) || 0;
      janjiBayar = Number(String(cells[4] || '0').replace(/[^0-9]/g, '')) || 0;
      lunas = Number(String(cells[5] || '0').replace(/[^0-9]/g, '')) || 0;
      achRaw = String(cells[6] || '').trim();
      kodeAr = String(cells[7] || '').trim();
    } else {
      const tokens = line.split(/\s+/).filter(Boolean);
      let endIdx = tokens.length;

      if (endIdx > 0 && /^MN\d+$/i.test(tokens[endIdx - 1])) {
        kodeAr = tokens[endIdx - 1];
        endIdx -= 1;
      }
      if (endIdx > 0 && /^-?\d+(\.\d+)?%$/.test(tokens[endIdx - 1])) {
        achRaw = tokens[endIdx - 1];
        endIdx -= 1;
      }

      const nums = [];
      let splitIdx = endIdx;
      for (let i = endIdx - 1; i >= 0; i--) {
        if (/^\d{1,4}$/.test(tokens[i])) {
          nums.unshift(Number(tokens[i]));
          splitIdx = i;
        } else {
          break;
        }
      }

      nameCol = tokens.slice(0, splitIdx).join(' ').trim();
      if (nums.length >= 5) {
        const five = nums.slice(-5);
        pickup = five[0];
        dikunjungi = five[1];
        bertemu = five[2];
        janjiBayar = five[3];
        lunas = five[4];
      }
    }

    if (!nameCol) continue;

    const upName = nameCol.toUpperCase();
    if (upName.includes('GRAND TOTAL')) {
      items.push({
        datel: 'GRAND TOTAL',
        nama_telda: nameCol,
        pickup,
        dikunjungi,
        bertemu,
        janji_bayar: janjiBayar,
        lunas,
        ach_pct: achRaw,
        kode_ar: kodeAr,
        row_kind: 'grand_total',
      });
      continue;
    }

    const matchedDatel = matchDatelName(nameCol);
    if (matchedDatel) {
      currentDatel = matchedDatel;
      items.push({
        datel: matchedDatel,
        nama_telda: matchedDatel,
        pickup,
        dikunjungi,
        bertemu,
        janji_bayar: janjiBayar,
        lunas,
        ach_pct: achRaw,
        kode_ar: kodeAr,
        row_kind: 'datel',
      });
      continue;
    }

    items.push({
      datel: currentDatel,
      nama_telda: nameCol,
      pickup,
      dikunjungi,
      bertemu,
      janji_bayar: janjiBayar,
      lunas,
      ach_pct: achRaw,
      kode_ar: kodeAr,
      row_kind: 'telda',
    });
  }

  return items;
}

function extractSessionSummary(rows) {
  const teldaRows = rows.filter((r) => r.row_kind === 'telda');
  const grandTotalRow = rows.find((r) => r.row_kind === 'grand_total');

  const computedGrand = teldaRows.reduce(
    (acc, r) => ({
      pickup: acc.pickup + Number(r.pickup || 0),
      dikunjungi: acc.dikunjungi + Number(r.dikunjungi || 0),
      bertemu: acc.bertemu + Number(r.bertemu || 0),
      janji_bayar: acc.janji_bayar + Number(r.janji_bayar || 0),
      lunas: acc.lunas + Number(r.lunas || 0),
    }),
    { pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 }
  );

  const grand = grandTotalRow
    ? {
        pickup: Number(grandTotalRow.pickup || 0),
        dikunjungi: Number(grandTotalRow.dikunjungi || 0),
        bertemu: Number(grandTotalRow.bertemu || 0),
        janji_bayar: Number(grandTotalRow.janji_bayar || 0),
        lunas: Number(grandTotalRow.lunas || 0),
        ach: formatPct(grandTotalRow.ach_pct, grandTotalRow.lunas, grandTotalRow.pickup),
      }
    : {
        ...computedGrand,
        ach: calcFallbackAch(computedGrand.lunas, computedGrand.pickup),
      };

  const sections = [];
  const sectionMap = new Map();
  let activeDatelKey = 'BANJAR';

  for (const r of rows) {
    if (r.row_kind === 'grand_total') continue;

    if (r.row_kind === 'datel') {
      activeDatelKey = String(r.datel || r.nama_telda || 'LAINNYA').toUpperCase();
      const sec = { datel: activeDatelKey, headerRow: r, members: [] };
      sections.push(sec);
      sectionMap.set(activeDatelKey, sec);
    } else {
      const dk = String(r.datel || activeDatelKey).toUpperCase();
      if (!sectionMap.has(dk)) {
        const sec = { datel: dk, headerRow: null, members: [] };
        sections.push(sec);
        sectionMap.set(dk, sec);
      }
      sectionMap.get(dk).members.push(r);
    }
  }

  return { teldaRows, grand, sections };
}

export default function VisitCollectionPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [allRows, setAllRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedTanggal, setSelectedTanggal] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedSesi, setSelectedSesi] = useState('Pagi');

  const [showModal, setShowModal] = useState(false);
  const [tanggalInput, setTanggalInput] = useState(() => new Date().toISOString().slice(0, 10));
  const [sesiInput, setSesiInput] = useState('Pagi');
  const [pasteText, setPasteText] = useState('');
  const [draftItems, setDraftItems] = useState([]);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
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
    setLoading(true);
    try {
      const res = await fetch(`/api/visit?userId=${userId}`, { cache: 'no-store' });
      const json = await res.json();
      if (res.ok) {
        const list = (json.data || []).map((r) => ({
          ...r,
          tanggal_key: normalizeDateKey(r.tanggal_visit),
          sesi_label: String(r.sesi || '').toLowerCase() === 'sore' ? 'Sore' : 'Pagi',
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
    } finally {
      setLoading(false);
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
      setStatusMsg(`Tersimpan: ${formatTanggalIndo(tglSave)} (${sesiSave}) - ${valid.length} baris.`);
      await loadRows(user.id, tglSave, sesiSave);
    } catch (err) {
      alert('Gagal menyimpan: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSnapshot = async () => {
    const tglTarget = normalizeDateKey(selectedTanggal);
    const sesiTarget = selectedSesi === 'Sore' ? 'Sore' : 'Pagi';

    if (!confirm(`Hapus seluruh data Visit Collection pada ${formatTanggalIndo(tglTarget)} (${sesiTarget})?`)) {
      return;
    }

    setDeleting(true);
    try {
      const res = await fetch(
        `/api/visit?clearAllUserId=${encodeURIComponent(user.id)}&tanggal=${encodeURIComponent(tglTarget)}&sesi=${encodeURIComponent(sesiTarget)}`,
        { method: 'DELETE', cache: 'no-store' }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Gagal menghapus data');

      setAllRows((prev) =>
        prev.filter((r) => !(r.tanggal_key === tglTarget && r.sesi_label === sesiTarget))
      );
      setStatusMsg(`Sesi ${sesiTarget} tanggal ${formatTanggalIndo(tglTarget)} berhasil dihapus.`);
      await loadRows(user.id, tglTarget, sesiTarget);
    } catch (err) {
      alert('Gagal menghapus: ' + err.message);
    } finally {
      setDeleting(false);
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
  if (!dateMap.has(selectedTanggal)) {
    dateMap.set(selectedTanggal, { tanggal: selectedTanggal, pagiCount: 0, soreCount: 0 });
  }

  const dateList = [...dateMap.values()].sort((a, b) => b.tanggal.localeCompare(a.tanggal));

  const pagiRows = allRows.filter(
    (r) => r.tanggal_key === selectedTanggal && r.sesi_label === 'Pagi'
  );
  const soreRows = allRows.filter(
    (r) => r.tanggal_key === selectedTanggal && r.sesi_label === 'Sore'
  );

  const activeRows = selectedSesi === 'Sore' ? soreRows : pagiRows;
  const activeSummary = extractSessionSummary(activeRows);
  const pagiSummary = extractSessionSummary(pagiRows);
  const soreSummary = extractSessionSummary(soreRows);

  const deltaStats = {
    pickup: soreSummary.grand.pickup - pagiSummary.grand.pickup,
    dikunjungi: soreSummary.grand.dikunjungi - pagiSummary.grand.dikunjungi,
    bertemu: soreSummary.grand.bertemu - pagiSummary.grand.bertemu,
    janji_bayar: soreSummary.grand.janji_bayar - pagiSummary.grand.janji_bayar,
    lunas: soreSummary.grand.lunas - pagiSummary.grand.lunas,
  };

  const handleCopyBroadcastText = async () => {
    const lines = [
      `Update Performansi Visit Collection — ${formatTanggalIndo(selectedTanggal)} (${selectedSesi})`,
      `Witel Priangan Timur`,
      `----------------------------------------`,
    ];

    for (const sec of activeSummary.sections) {
      const sumMembers = sec.members.reduce(
        (acc, r) => ({
          pickup: acc.pickup + Number(r.pickup || 0),
          dikunjungi: acc.dikunjungi + Number(r.dikunjungi || 0),
          bertemu: acc.bertemu + Number(r.bertemu || 0),
          janji_bayar: acc.janji_bayar + Number(r.janji_bayar || 0),
          lunas: acc.lunas + Number(r.lunas || 0),
        }),
        { pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 }
      );
      const h = sec.headerRow;
      const dPickup = h ? Number(h.pickup || 0) : sumMembers.pickup;
      const dDikunjungi = h ? Number(h.dikunjungi || 0) : sumMembers.dikunjungi;
      const dBertemu = h ? Number(h.bertemu || 0) : sumMembers.bertemu;
      const dJanji = h ? Number(h.janji_bayar || 0) : sumMembers.janji_bayar;
      const dLunas = h ? Number(h.lunas || 0) : sumMembers.lunas;
      const dAch = h ? formatPct(h.ach_pct, dLunas, dPickup) : calcFallbackAch(dLunas, dPickup);

      lines.push(
        `*${sec.datel}* | P:${dPickup} | K:${dDikunjungi} | B:${dBertemu} | JB:${dJanji} | L:${dLunas} | ACH:${dAch}`
      );
      for (const m of sec.members) {
        const arTag = m.kode_ar ? ` (${m.kode_ar})` : '';
        lines.push(
          `  - ${m.nama_telda}${arTag}: P ${m.pickup} | K ${m.dikunjungi} | B ${m.bertemu} | JB ${m.janji_bayar} | L ${m.lunas} | ${formatPct(m.ach_pct, m.lunas, m.pickup)}`
        );
      }
    }

    lines.push(`----------------------------------------`);
    lines.push(
      `Grand Total: P ${activeSummary.grand.pickup} | K ${activeSummary.grand.dikunjungi} | B ${activeSummary.grand.bertemu} | JB ${activeSummary.grand.janji_bayar} | L ${activeSummary.grand.lunas} | ACH ${activeSummary.grand.ach}`
    );

    if (pagiRows.length > 0 && soreRows.length > 0) {
      lines.push(
        `Delta Pagi -> Sore: P ${formatSignedDelta(deltaStats.pickup)} | K ${formatSignedDelta(deltaStats.dikunjungi)} | B ${formatSignedDelta(deltaStats.bertemu)} | JB ${formatSignedDelta(deltaStats.janji_bayar)} | L ${formatSignedDelta(deltaStats.lunas)}`
      );
    }

    const textToCopy = lines.join('\n');
    try {
      await navigator.clipboard.writeText(textToCopy);
      setStatusMsg(`Rekap teks ${formatTanggalIndo(selectedTanggal)} (${selectedSesi}) berhasil disalin ke clipboard.`);
    } catch {
      alert(textToCopy);
    }
  };

  return (
    <div className="min-h-screen bg-[#f5f6f8] flex flex-col justify-between text-slate-900">
      <div>
        {/* Header Gradasi Merah Khas Telkom Indonesia */}
        <div className="h-2 w-full bg-gradient-to-r from-[#ff1e2d] via-[#E30613] to-[#7a0008]" />

        <header className="bg-gradient-to-r from-[#E30613] via-[#b8000b] to-[#0B192C] text-white shadow-md sticky top-0 z-20">
          <div className="max-w-7xl mx-auto px-4 py-3.5 flex flex-wrap justify-between items-center gap-3">
            <div className="flex items-center gap-3">
              <div className="bg-white px-2.5 py-1 rounded-lg shadow-sm">
                <TelkomLogo />
              </div>
              <div className="hidden sm:block h-6 w-px bg-white/25" />
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-widest text-rose-100">
                  Enterprise &amp; Business Service • Priangan Timur
                </div>
                <div className="text-sm font-black tracking-tight text-white">
                  Performansi Visit Collection
                </div>
              </div>
              <Link
                href="/dashboard"
                className="text-xs bg-black/25 hover:bg-black/40 text-white font-bold px-3 py-1.5 rounded-lg border border-white/25 transition"
              >
                Dashboard
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeRows.length > 0 && (
                <button
                  type="button"
                  onClick={handleCopyBroadcastText}
                  className="text-xs bg-white/15 hover:bg-white/25 text-white font-bold px-3.5 py-2 rounded-lg border border-white/30 transition"
                >
                  Salin Rekap Teks
                </button>
              )}

              <button
                type="button"
                onClick={() => openPasteModal('Pagi')}
                className="text-xs bg-[#0B192C] hover:bg-[#132947] text-white font-bold px-3.5 py-2 rounded-lg border border-white/20 shadow-sm transition"
              >
                Paste Data Pagi
              </button>

              <button
                type="button"
                onClick={() => openPasteModal('Sore')}
                className="text-xs bg-white hover:bg-rose-50 text-[#990009] font-extrabold px-3.5 py-2 rounded-lg shadow-sm transition"
              >
                Paste Data Sore
              </button>
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 mt-6 mb-12 space-y-5">
          {statusMsg && (
            <div className="bg-white border-l-4 border-[#E30613] border border-rose-200 text-slate-900 text-xs font-bold px-4 py-3 rounded-r-xl shadow-sm">
              {statusMsg}
            </div>
          )}

          {/* Ringkasan Pagi, Sore & Selisih Pagi -> Sore */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm border-t-4 border-t-[#0B192C]">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Posisi Sesi Pagi ({formatTanggalIndo(selectedTanggal)})
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-2 text-xs">
                <div className="bg-slate-50 p-2 rounded-lg border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-500">DIKUNJUNGI</div>
                  <div className="font-mono font-black text-sm text-[#0B192C] mt-0.5">
                    {pagiSummary.grand.dikunjungi}
                  </div>
                </div>
                <div className="bg-slate-50 p-2 rounded-lg border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-500">BERTEMU</div>
                  <div className="font-mono font-black text-sm text-[#0B192C] mt-0.5">
                    {pagiSummary.grand.bertemu}
                  </div>
                </div>
                <div className="bg-slate-50 p-2 rounded-lg border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-500">LUNAS</div>
                  <div className="font-mono font-black text-sm text-[#0B192C] mt-0.5">
                    {pagiSummary.grand.lunas}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm border-t-4 border-t-[#E30613]">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Posisi Sesi Sore ({formatTanggalIndo(selectedTanggal)})
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-2 text-xs">
                <div className="bg-rose-50/50 p-2 rounded-lg border border-rose-200/70">
                  <div className="text-[10px] font-bold text-slate-500">DIKUNJUNGI</div>
                  <div className="font-mono font-black text-sm text-[#990009] mt-0.5">
                    {soreSummary.grand.dikunjungi}
                  </div>
                </div>
                <div className="bg-rose-50/50 p-2 rounded-lg border border-rose-200/70">
                  <div className="text-[10px] font-bold text-slate-500">BERTEMU</div>
                  <div className="font-mono font-black text-sm text-[#990009] mt-0.5">
                    {soreSummary.grand.bertemu}
                  </div>
                </div>
                <div className="bg-rose-50/50 p-2 rounded-lg border border-rose-200/70">
                  <div className="text-[10px] font-bold text-slate-500">LUNAS</div>
                  <div className="font-mono font-black text-sm text-[#E30613] mt-0.5">
                    {soreSummary.grand.lunas}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-gradient-to-br from-[#990009] via-[#730006] to-[#0B192C] text-white rounded-xl p-4 shadow-sm flex flex-col justify-between">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-rose-100">
                Selisih Pagi ke Sore
              </div>
              <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-rose-100/80">Dikunjungi:</span>
                  <span className="font-mono font-black text-white">
                    {formatSignedDelta(deltaStats.dikunjungi)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-rose-100/80">Bertemu:</span>
                  <span className="font-mono font-black text-white">
                    {formatSignedDelta(deltaStats.bertemu)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-rose-100/80">Janji Bayar:</span>
                  <span className="font-mono font-black text-white">
                    {formatSignedDelta(deltaStats.janji_bayar)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-rose-100/80">Lunas:</span>
                  <span className="font-mono font-black text-amber-200">
                    {formatSignedDelta(deltaStats.lunas)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Arsip Tanggal & Sesi */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
            <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
              <div>
                <h2 className="text-xs font-black uppercase tracking-wider text-[#0B192C]">
                  Arsip Visit Collection Harian (Pagi &amp; Sore)
                </h2>
                <p className="text-[11px] text-slate-500">
                  Pilih slot <b>Pagi</b> atau <b>Sore</b> untuk menampilkan rekap pada tanggal yang dipilih.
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
                          {item.pagiCount > 0 ? `${item.pagiCount} baris` : 'Kosong'}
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
                            ? 'bg-gradient-to-r from-[#E30613] to-[#990009] text-white border-[#990009] font-extrabold'
                            : 'bg-white hover:bg-rose-50 text-slate-800 border-slate-200 font-bold'
                        }`}
                      >
                        <div>Sore</div>
                        <div className={`text-[10px] ${isSoreActive ? 'text-rose-100' : 'text-slate-400'}`}>
                          {item.soreCount > 0 ? `${item.soreCount} baris` : 'Kosong'}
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
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap justify-between items-center gap-2 bg-gradient-to-r from-white via-rose-50/40 to-white">
              <div className="flex items-center gap-2.5">
                <span
                  className={`px-2.5 py-1 rounded text-[11px] font-black uppercase ${
                    selectedSesi === 'Sore'
                      ? 'bg-gradient-to-r from-[#E30613] to-[#990009] text-white'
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

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold bg-slate-100 text-slate-700 px-3 py-1 rounded-full">
                  {activeSummary.teldaRows.length || activeSummary.sections.length} Baris TELDA
                </span>
                {activeRows.length > 0 && (
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={handleDeleteSnapshot}
                    className="text-[11px] font-bold bg-red-50 hover:bg-red-100 text-[#990009] border border-red-200 px-3 py-1 rounded-lg disabled:opacity-50"
                  >
                    {deleting ? 'Menghapus...' : 'Hapus Sesi Ini'}
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-gradient-to-r from-[#990009] via-[#E30613] to-[#0B192C] text-white">
                    <th className="py-2.5 px-3 text-left border border-white/15">TELDA</th>
                    <th className="py-2.5 px-2 text-center border border-white/15">PICKUP</th>
                    <th className="py-2.5 px-2 text-center border border-white/15">DIKUNJUNGI</th>
                    <th className="py-2.5 px-2 text-center border border-white/15">BERTEMU</th>
                    <th className="py-2.5 px-2 text-center border border-white/15">JANJI BAYAR</th>
                    <th className="py-2.5 px-2 text-center border border-white/15">LUNAS</th>
                    <th className="py-2.5 px-2 text-center border border-white/15">ACH%</th>
                    <th className="py-2.5 px-2 text-center border border-white/15">KODE AR</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-slate-500">
                        Memuat data Visit Collection...
                      </td>
                    </tr>
                  ) : activeRows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-10 text-center text-slate-500">
                        Belum ada data Visit Collection pada <b>{formatTanggalIndo(selectedTanggal)} ({selectedSesi})</b>.
                        <div className="mt-3">
                          <button
                            type="button"
                            onClick={() => openPasteModal(selectedSesi)}
                            className="bg-gradient-to-r from-[#E30613] to-[#990009] text-white text-xs font-bold px-4 py-2 rounded-lg"
                          >
                            Paste Tabel Sekarang
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    <>
                      {activeSummary.sections.map((sec) => {
                        const sumMembers = sec.members.reduce(
                          (acc, r) => ({
                            pickup: acc.pickup + Number(r.pickup || 0),
                            dikunjungi: acc.dikunjungi + Number(r.dikunjungi || 0),
                            bertemu: acc.bertemu + Number(r.bertemu || 0),
                            janji_bayar: acc.janji_bayar + Number(r.janji_bayar || 0),
                            lunas: acc.lunas + Number(r.lunas || 0),
                          }),
                          { pickup: 0, dikunjungi: 0, bertemu: 0, janji_bayar: 0, lunas: 0 }
                        );

                        const h = sec.headerRow;
                        const dPickup = h ? Number(h.pickup || 0) : sumMembers.pickup;
                        const dDikunjungi = h ? Number(h.dikunjungi || 0) : sumMembers.dikunjungi;
                        const dBertemu = h ? Number(h.bertemu || 0) : sumMembers.bertemu;
                        const dJanji = h ? Number(h.janji_bayar || 0) : sumMembers.janji_bayar;
                        const dLunas = h ? Number(h.lunas || 0) : sumMembers.lunas;
                        const dAch = h
                          ? formatPct(h.ach_pct, dLunas, dPickup)
                          : calcFallbackAch(dLunas, dPickup);

                        return (
                          <FragmentGroup
                            key={sec.datel}
                            datel={sec.datel}
                            stats={{
                              pickup: dPickup,
                              dikunjungi: dDikunjungi,
                              bertemu: dBertemu,
                              janji_bayar: dJanji,
                              lunas: dLunas,
                              ach: dAch,
                            }}
                            rows={sec.members}
                          />
                        );
                      })}
                      <tr className="bg-gradient-to-r from-[#0B192C] via-[#152843] to-[#990009] text-white font-extrabold">
                        <td className="py-2.5 px-3 border border-slate-700">Grand Total</td>
                        <td className="py-2.5 px-2 text-center border border-slate-700 font-mono">
                          {activeSummary.grand.pickup}
                        </td>
                        <td className="py-2.5 px-2 text-center border border-slate-700 font-mono">
                          {activeSummary.grand.dikunjungi}
                        </td>
                        <td className="py-2.5 px-2 text-center border border-slate-700 font-mono">
                          {activeSummary.grand.bertemu}
                        </td>
                        <td className="py-2.5 px-2 text-center border border-slate-700 font-mono">
                          {activeSummary.grand.janji_bayar}
                        </td>
                        <td className="py-2.5 px-2 text-center border border-slate-700 font-mono">
                          {activeSummary.grand.lunas}
                        </td>
                        <td className="py-2.5 px-2 text-center border border-slate-700 font-mono text-amber-200">
                          {activeSummary.grand.ach}
                        </td>
                        <td className="py-2.5 px-2 text-center border border-slate-700 font-mono" />
                      </tr>
                    </>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      </div>

      {/* Modal Paste Tabel */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
            <div className="bg-gradient-to-r from-[#E30613] via-[#990009] to-[#0B192C] text-white px-5 py-3.5 flex justify-between items-center">
              <div>
                <h2 className="text-sm font-black">
                  Paste Tabel Visit Collection — {formatTanggalIndo(tanggalInput)} ({sesiInput})
                </h2>
                <p className="text-[11px] text-rose-100">
                  Tempelkan blok tabel termasuk baris Datel &amp; Grand Total persis seperti aslinya
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-white/80 hover:text-white text-xs font-extrabold px-2.5 py-1 rounded bg-black/25"
              >
                Tutup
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
                    {draftItems.length} baris siap disimpan
                  </span>
                </div>
                <textarea
                  rows={6}
                  value={pasteText}
                  onChange={(e) => handlePasteChange(e.target.value)}
                  placeholder={"Tempelkan data Visit Collection di sini..."}
                  className="w-full border border-slate-300 rounded-xl p-3 font-mono text-[11px] bg-slate-50 focus:bg-white focus:border-[#E30613] outline-none"
                />
              </div>

              {draftItems.length > 0 && (
                <div className="border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-[11px] border-collapse">
                    <thead>
                      <tr className="bg-[#0B192C] text-white">
                        <th className="p-2 text-left">TIPE</th>
                        <th className="p-2 text-left">NAMA / DATEL</th>
                        <th className="p-2 text-center">PICKUP</th>
                        <th className="p-2 text-center">DIKUNJUNGI</th>
                        <th className="p-2 text-center">BERTEMU</th>
                        <th className="p-2 text-center">JANJI BAYAR</th>
                        <th className="p-2 text-center">LUNAS</th>
                        <th className="p-2 text-center">ACH%</th>
                        <th className="p-2 text-center">KODE AR</th>
                      </tr>
                    </thead>
                    <tbody>
                      {draftItems.map((row, idx) => (
                        <tr key={idx} className="border-t border-slate-200">
                          <td className="p-1.5 font-mono text-[10px] uppercase">{row.row_kind}</td>
                          <td className="p-1.5 font-bold">{row.nama_telda}</td>
                          <td className="p-1.5 text-center font-mono">{row.pickup}</td>
                          <td className="p-1.5 text-center font-mono">{row.dikunjungi}</td>
                          <td className="p-1.5 text-center font-mono">{row.bertemu}</td>
                          <td className="p-1.5 text-center font-mono">{row.janji_bayar}</td>
                          <td className="p-1.5 text-center font-mono">{row.lunas}</td>
                          <td className="p-1.5 text-center font-mono">
                            {formatPct(row.ach_pct, row.lunas, row.pickup)}
                          </td>
                          <td className="p-1.5 text-center font-mono">{row.kode_ar || '-'}</td>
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
                className="px-5 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#E30613] to-[#990009] rounded-lg disabled:opacity-50"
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

function FragmentGroup({ datel, stats, rows }) {
  return (
    <>
      <tr className="bg-gradient-to-r from-rose-100/90 via-rose-50 to-slate-100 font-extrabold text-[#0B192C]">
        <td className="py-1.5 px-3 border border-rose-200/80">{datel}</td>
        <td className="py-1.5 px-2 text-center border border-rose-200/80 font-mono">{stats.pickup}</td>
        <td className="py-1.5 px-2 text-center border border-rose-200/80 font-mono">{stats.dikunjungi}</td>
        <td className="py-1.5 px-2 text-center border border-rose-200/80 font-mono">{stats.bertemu}</td>
        <td className="py-1.5 px-2 text-center border border-rose-200/80 font-mono">{stats.janji_bayar}</td>
        <td className="py-1.5 px-2 text-center border border-rose-200/80 font-mono">{stats.lunas}</td>
        <td className="py-1.5 px-2 text-center border border-rose-200/80 font-mono text-[#990009]">
          {stats.ach}
        </td>
        <td className="py-1.5 px-2 text-center border border-rose-200/80 font-mono" />
      </tr>
      {rows.map((r) => (
        <tr key={r.id} className="hover:bg-rose-50/40 text-slate-800">
          <td className="py-1.5 px-3 pl-6 border border-slate-200">{r.nama_telda}</td>
          <td className="py-1.5 px-2 text-center border border-slate-200 font-mono">{r.pickup}</td>
          <td className="py-1.5 px-2 text-center border border-slate-200 font-mono">{r.dikunjungi}</td>
          <td className="py-1.5 px-2 text-center border border-slate-200 font-mono">{r.bertemu}</td>
          <td className="py-1.5 px-2 text-center border border-slate-200 font-mono">{r.janji_bayar}</td>
          <td className="py-1.5 px-2 text-center border border-slate-200 font-mono">{r.lunas}</td>
          <td className="py-1.5 px-2 text-center border border-slate-200 font-mono">
            {formatPct(r.ach_pct, r.lunas, r.pickup)}
          </td>
          <td className="py-1.5 px-2 text-center border border-slate-200 font-mono text-slate-600">
            {r.kode_ar || '-'}
          </td>
        </tr>
      ))}
    </>
  );
}
