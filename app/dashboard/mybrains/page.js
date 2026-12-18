'use client';
import InfoTooltip from '@/components/InfoTooltip';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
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

const SUMMARY_KEYWORDS = [
  'PRIANGAN TIMUR',
  'TASIKMALAYA',
  'TREG 2',
  'PRITI',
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

function parseNum(raw) {
  const s = String(raw ?? '').trim();
  if (!s || s === '-' || s.toUpperCase().includes('VALUE') || s.toLowerCase().includes('detail')) return 0;
  const cleaned = s.replace(/[^0-9-]/g, '');
  if (!cleaned || cleaned === '-') return 0;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

function parsePastedMyBrains(rawText) {
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const items = [];

  for (const line of lines) {
    const lower = line.toLowerCase();
    if (
      (lower.includes('witel') && lower.includes('billing')) ||
      lower.startsWith('target') ||
      lower.startsWith('c3mr treg') ||
      lower.startsWith('bintang ')
    ) {
      continue;
    }

    // Prioritas 1: Tab-separated (hasil copy langsung dari Excel / Google Sheets / Tabel Web)
    let cells = line.includes('\t')
      ? line.split('\t').map((c) => c.trim())
      : line.split(/\s{2,}/).map((c) => c.trim());

    // Fallback jika dipisah spasi tunggal (misal copy dari chat WA/Telegram)
    if (cells.length < 3) {
      const tokens = line.split(/\s+/).filter(Boolean);
      const pcts = [];
      const nums = [];
      const labels = [];
      let rank = '-';

      for (let i = 0; i < tokens.length; i++) {
        const t = tokens[i];
        if (/^-?\d+([.,]\d+)?%$/.test(t)) {
          pcts.push(t.replace(',', '.'));
        } else if (/^-?[\d,.]{4,}$/.test(t)) {
          nums.push(parseNum(t));
        } else if (i === tokens.length - 1 && /^\d{1,2}$/.test(t) && nums.length >= 2) {
          rank = t;
        } else if (t.toUpperCase().includes('VALUE')) {
          nums.push(0);
        } else if (t !== '-') {
          labels.push(t);
        }
      }

      const itemLabel = labels.join(' ').trim();
      if (!itemLabel || (nums.length === 0 && pcts.length === 0)) continue;

      const billing = nums[0] ?? 0;
      const cashColl = nums[1] ?? 0;
      const saldo = nums[2] ?? Math.max(0, billing - cashColl);
      const gap = nums[3] ?? saldo;
      const pctC3mr = pcts[0] ?? '0.00%';
      const pctAch = pcts[1] ?? pctC3mr;
      const growth = pcts.length >= 3 ? pcts[pcts.length - 1] : '0.00%';
      const up = itemLabel.toUpperCase();

      items.push({
        item_label: itemLabel,
        billing,
        cash_coll: cashColl,
        pct_c3mr: pctC3mr,
        pct_ach: pctAch,
        saldo,
        gap,
        growth,
        rank_label: rank,
        is_summary: SUMMARY_KEYWORDS.some((k) => up === k),
      });
      continue;
    }

    // Format kolom terstruktur (9 kolom: WITEL | Billing | Cash Coll | %C3MR | % ACH | SALDO | GAP | GROWTH | RANK)
    const itemLabel = String(cells[0] || '').trim();
    if (!itemLabel || /^(witel|target)$/i.test(itemLabel)) continue;

    const billing = parseNum(cells[1]);
    const cashColl = parseNum(cells[2]);
    const pctC3mr = String(cells[3] || '').trim() || '0.00%';
    const pctAch = String(cells[4] || '').trim() || '0.00%';
    const saldo = cells.length > 5 ? parseNum(cells[5]) : Math.max(0, billing - cashColl);
    const gap = cells.length > 6 ? parseNum(cells[6]) : saldo;
    const growth = String(cells[7] || '').trim() || '-';
    const rankLabel = String(cells[8] || '').trim() || '-';
    const up = itemLabel.toUpperCase();

    items.push({
      item_label: itemLabel,
      billing,
      cash_coll: cashColl,
      pct_c3mr: pctC3mr,
      pct_ach: pctAch,
      saldo,
      gap,
      growth,
      rank_label: rankLabel,
      is_summary: SUMMARY_KEYWORDS.some((k) => up === k),
    });
  }

  return items;
}

export default function MyBrainsSaldoPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [interns, setInterns] = useState([]);
  const [selectedInternId, setSelectedInternId] = useState('all');
  const isMentor = String(user?.role || '').toLowerCase() === 'mentor';
  const [allRows, setAllRows] = useState([]);

  const [selectedTanggal, setSelectedTanggal] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedSesi, setSelectedSesi] = useState('Pagi');
  const [selectedJudul, setSelectedJudul] = useState('C3MR TREG 2');

  const [showModal, setShowModal] = useState(false);
  const [tanggalInput, setTanggalInput] = useState(() => new Date().toISOString().slice(0, 10));
  const [sesiInput, setSesiInput] = useState('Pagi');
  const [judulInput, setJudulInput] = useState('C3MR TREG 2');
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
    loadRows(parsed, null, null, null, 'all');
  }, [router]);

  const loadRows = async (userObj, targetTgl = null, targetSesi = null, targetJudul = null, targetIntern = selectedInternId) => {
    const uid = typeof userObj === 'object' ? userObj?.id : userObj;
    const mentorMode = typeof userObj === 'object' && String(userObj?.role || '').toLowerCase() === 'mentor';
    try {
      const fetchUrl = mentorMode ? '/api/mybrains?role=mentor&targetUserId=' + encodeURIComponent(targetIntern) : '/api/mybrains?userId=' + encodeURIComponent(uid);
      const res = await fetch(fetchUrl, { cache: 'no-store' });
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

  const openPasteModal = (sesiPreset = 'Pagi') => {
    setTanggalInput(selectedTanggal || new Date().toISOString().slice(0, 10));
    setSesiInput(sesiPreset);
    setJudulInput(selectedJudul || 'C3MR TREG 2');
    setPasteText('');
    setDraftItems([]);
    setShowModal(true);
  };

  const handlePasteChange = (val) => {
    setPasteText(val);
    setDraftItems(parsePastedMyBrains(val));
  };

  const updateDraftCell = (index, field, value) => {
    setDraftItems((prev) =>
      prev.map((row, i) => {
        if (i !== index) return row;
        if (['billing', 'cash_coll', 'saldo', 'gap'].includes(field)) {
          return { ...row, [field]: parseNum(value) };
        }
        return { ...row, [field]: value };
      })
    );
  };

  const handleSave = async () => {
    const valid = draftItems.filter((it) => String(it.item_label || '').trim().length > 0);
    if (valid.length === 0) {
      alert('Tempelkan tabel data terlebih dahulu.');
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

      setShowModal(false);
      setPasteText('');
      setDraftItems([]);
      setStatusMsg(`✅ Tersimpan: ${judulSave} • ${formatTanggalIndo(tglSave)} (${sesiSave}) — ${valid.length} baris.`);
      await loadRows(user.id, tglSave, sesiSave, judulSave);
    } catch (err) {
      alert('❌ Gagal menyimpan: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCopyPagiToSore = async () => {
    const pagiSource = allRows.filter(
      (r) => r.tanggal_key === selectedTanggal && r.sesi_label === 'Pagi' && r.judul_label === selectedJudul
    );
    if (pagiSource.length === 0) {
      alert('Data Sesi Pagi pada tanggal & laporan ini masih kosong.');
      return;
    }
    if (!confirm(`Salin ${pagiSource.length} baris dari Sesi Pagi ke Sesi Sore (${formatTanggalIndo(selectedTanggal)})?`)) {
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/mybrains', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          tanggalLaporan: selectedTanggal,
          sesi: 'Sore',
          judulLaporan: selectedJudul,
          items: pagiSource,
        }),
      });
      if (res.ok) {
        setStatusMsg(`✅ Data Sesi Pagi disalin ke Sesi Sore (${formatTanggalIndo(selectedTanggal)}).`);
        await loadRows(user.id, selectedTanggal, 'Sore', selectedJudul);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSnapshot = async () => {
    if (!confirm(`Hapus snapshot ${selectedJudul} pada ${formatTanggalIndo(selectedTanggal)} (${selectedSesi})?`)) return;
    try {
      const res = await fetch(
        `/api/mybrains?clearAllUserId=${user.id}&tanggal=${encodeURIComponent(selectedTanggal)}&sesi=${encodeURIComponent(selectedSesi)}&judul=${encodeURIComponent(selectedJudul)}`,
        { method: 'DELETE' }
      );
      if (res.ok) {
        setStatusMsg('🗑️ Snapshot terpilih dihapus.');
        await loadRows(user, null, null, null, selectedInternId);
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

  const pagiRows = allRows.filter(
    (r) => r.tanggal_key === selectedTanggal && r.sesi_label === 'Pagi' && r.judul_label === selectedJudul
  );
  const soreRows = allRows.filter(
    (r) => r.tanggal_key === selectedTanggal && r.sesi_label === 'Sore' && r.judul_label === selectedJudul
  );

  const pickSummaryTotal = (list, field) => {
    const sumRow = list.find((x) =>
      ['TREG 2', 'PRITI', 'GRAND TOTAL'].includes(String(x.item_label || '').toUpperCase())
    );
    if (sumRow) return Number(sumRow[field] || 0);
    return list.reduce((acc, x) => acc + Number(x[field] || 0), 0);
  };

  const pagiSaldo = pickSummaryTotal(pagiRows, 'saldo');
  const soreSaldo = pickSummaryTotal(soreRows, 'saldo');
  const pagiCash = pickSummaryTotal(pagiRows, 'cash_coll');
  const soreCash = pickSummaryTotal(soreRows, 'cash_coll');

  const handleLogoError = (e) => {
    const src = e.currentTarget.getAttribute('src') || '';
    if (src.endsWith('/logo-telkom.png')) {
      e.currentTarget.setAttribute('src', '/logo-telkom.svg');
    } else if (src.endsWith('/logo-telkom.svg')) {
      e.currentTarget.setAttribute('src', '/logo-telkom.webp');
    } else if (src.endsWith('/logo-telkom.webp')) {
      e.currentTarget.setAttribute('src', '/logo-telkom.jpg');
    } else {
      e.currentTarget.style.display = 'none';
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-[#ff1e2d] via-[#a8000a] to-[#0B192C] flex flex-col justify-between text-white selection:bg-white selection:text-[#990009]">
      {/* Ambient Wallpaper Glow ala macOS */}
      <div className="pointer-events-none absolute -top-36 -left-36 h-[28rem] w-[28rem] rounded-full bg-[#ff4d58]/35 blur-3xl" />
      <div className="pointer-events-none absolute top-1/4 -right-32 h-[30rem] w-[30rem] rounded-full bg-[#7a0007]/55 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 left-1/4 h-[28rem] w-[28rem] rounded-full bg-[#0B192C]/85 blur-3xl" />

      <div className="relative z-10">
        {/* macOS Top Menu Bar */}
        <header className="sticky top-0 z-30 px-3 sm:px-6 pt-3">
          <div className="max-w-7xl mx-auto rounded-2xl bg-black/30 backdrop-blur-2xl border border-white/20 px-4 py-2.5 flex flex-wrap justify-between items-center gap-3 shadow-[0_10px_30px_rgba(0,0,0,0.35)]">
            <div className="flex items-center gap-3">
              {/* Traffic Lights macOS */}
              <div className="flex items-center gap-1.5 pr-1">
                <Link
                  href="/dashboard"
                  title="Kembali ke Dashboard"
                  className="h-3 w-3 rounded-full bg-[#FF5F56] hover:brightness-110 transition shadow-inner inline-block"
                />
                <span className="h-3 w-3 rounded-full bg-[#FFBD2E] shadow-inner inline-block" />
                <span className="h-3 w-3 rounded-full bg-[#27C93F] shadow-inner inline-block" />
              </div>

              <div className="bg-white/95 px-2.5 py-1 rounded-xl shadow-sm border border-white/60 flex items-center">
                <img
                  src="/logo-telkom.png"
                  alt="PT Telkom Indonesia"
                  onError={handleLogoError}
                  className="h-6 w-auto object-contain"
                />
              </div>

              <div className="hidden md:flex items-center gap-2 text-xs">
                <span className="font-black tracking-tight text-white">MyBrains</span>
                <span className="text-white/35">/</span>
                <span className="text-rose-100/80 font-medium">
                  Enterprise &amp; Business Service • Collection
                </span>
              </div>

              <Link
                href="/dashboard"
                className="text-xs bg-white/15 hover:bg-white text-white hover:text-[#990009] border border-white/25 font-extrabold px-3 py-1.5 rounded-xl transition"
              >
                &lt;- Dashboard
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                hidden={isMentor}
                onClick={() => openPasteModal('Pagi')}
                className="text-xs bg-black/35 hover:bg-black/50 text-white border border-white/25 font-extrabold px-3.5 py-2 rounded-xl shadow-sm transition cursor-pointer"
              >
                Paste Data Pagi
              </button>

              <button
                type="button"
                hidden={isMentor}
                onClick={() => openPasteModal('Sore')}
                className="text-xs bg-white hover:bg-rose-50 text-[#990009] font-black px-3.5 py-2 rounded-xl shadow-md transition cursor-pointer"
              >
                Paste Data Sore
              </button>

              {pagiRows.length > 0 && soreRows.length === 0 && (
                <button
                  type="button"
                  hidden={isMentor}
                  onClick={handleCopyPagiToSore}
                  className="text-xs bg-white/15 hover:bg-white/25 text-white border border-white/25 font-bold px-3 py-2 rounded-xl transition cursor-pointer"
                >
                  Salin Pagi -&gt; Sore
                </button>
              )}
            </div>
          </div>
        </header>

              {isMentor && (
        <div className="max-w-7xl mx-auto px-3 sm:px-6 mt-4">
          <div className="rounded-2xl bg-black/30 backdrop-blur-xl border border-white/20 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="text-[11px] font-black uppercase tracking-wider bg-emerald-400/20 border border-emerald-300/40 text-emerald-200 px-2.5 py-1 rounded-lg">
                Mode Mentor • Read-Only
              </span>
              <span className="text-xs text-rose-100/85">Pantau update snapshot pagi/sore anak magang</span>
            </div>
            <select
              value={selectedInternId}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedInternId(val);
                loadRows(user, null, null, null, val);
              }}
              className="bg-black/45 border border-white/25 rounded-xl px-3 py-1.5 text-xs font-bold text-white outline-none"
            >
              <option value="all" className="bg-[#0B192C] text-white">Semua Anak Magang</option>
              {interns.map((it) => (
                <option key={it.id} value={it.id} className="bg-[#0B192C] text-white">
                  {it.name} ({it.username})
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
      <main className="max-w-7xl mx-auto px-3 sm:px-6 mt-5 mb-12 space-y-5">
          {statusMsg && (
            <div className="rounded-2xl bg-white/15 backdrop-blur-xl border border-white/30 text-white text-xs font-bold px-4 py-3 shadow-lg">
              {statusMsg}
            </div>
          )}

          {/* Tab Jenis Laporan MyBrains */}
          <div className="rounded-[24px] bg-white/12 backdrop-blur-2xl border border-white/20 p-4 shadow-[0_16px_40px_-14px_rgba(0,0,0,0.45)]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 px-1">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-100/85">
                Kategori Laporan MyBrains
              </span>
              <span className="text-[11px] font-mono font-bold text-amber-200">
                Aktif: {selectedJudul}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {REPORT_PRESETS.map((preset) => {
                const active = selectedJudul === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setSelectedJudul(preset)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      active
                        ? 'bg-white text-[#990009] shadow-md'
                        : 'bg-black/25 hover:bg-white/15 text-rose-100 border border-white/15'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
          </div>

          {/* KPI Executive Bar: Pagi vs Sore */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-[24px] bg-white/12 backdrop-blur-2xl border border-white/20 p-4 shadow-[0_16px_40px_-14px_rgba(0,0,0,0.45)]">
              <div className="text-[11px] font-bold uppercase tracking-wider text-rose-100/90">
                Posisi Saldo Tagihan ({formatTanggalIndo(selectedTanggal)})
              </div>
              <div className="text-[11px] font-mono font-bold text-amber-200 mt-0.5">
                {selectedJudul}
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                <div className="bg-black/25 p-2.5 rounded-xl border border-white/15">
                  <div className="text-[10px] font-bold text-rose-100/75">SESI PAGI</div>
                  <div className="font-mono font-black text-sm text-white mt-0.5">
                    {formatRupiah(pagiSaldo)}
                  </div>
                </div>
                <div className="bg-black/25 p-2.5 rounded-xl border border-white/15">
                  <div className="text-[10px] font-bold text-rose-100/75">SESI SORE</div>
                  <div className="font-mono font-black text-sm text-amber-200 mt-0.5">
                    {formatRupiah(soreSaldo)}
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-[24px] bg-white/12 backdrop-blur-2xl border border-white/20 p-4 shadow-[0_16px_40px_-14px_rgba(0,0,0,0.45)]">
              <div className="text-[11px] font-bold uppercase tracking-wider text-rose-100/90">
                Cash Collection ({formatTanggalIndo(selectedTanggal)})
              </div>
              <div className="text-[11px] font-mono font-bold text-emerald-200 mt-0.5">
                {selectedJudul}
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                <div className="bg-black/25 p-2.5 rounded-xl border border-white/15">
                  <div className="text-[10px] font-bold text-rose-100/75">SESI PAGI</div>
                  <div className="font-mono font-black text-sm text-white mt-0.5">
                    {formatRupiah(pagiCash)}
                  </div>
                </div>
                <div className="bg-black/25 p-2.5 rounded-xl border border-white/15">
                  <div className="text-[10px] font-bold text-rose-100/75">SESI SORE</div>
                  <div className="font-mono font-black text-sm text-emerald-300 mt-0.5">
                    {formatRupiah(soreCash)}
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-[24px] bg-black/35 backdrop-blur-2xl border border-white/20 text-white p-4 shadow-[0_16px_40px_-14px_rgba(0,0,0,0.5)] flex flex-col justify-between">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-rose-100/80">
                  Delta Pergerakan Pagi -&gt; Sore
                </div>
                <div className="text-[11px] font-mono font-bold text-amber-200 mt-0.5">
                  {selectedJudul}
                </div>
              </div>
              <div className="mt-2.5 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-rose-100/80">Selisih Saldo<InfoTooltip text='Sore dikurangi Pagi. Negatif berarti saldo menyusut (umumnya karena pembayaran, koreksi, atau rekonsiliasi).' />:</span>
                  <span className="font-mono font-black text-amber-300">
                    {soreSaldo - pagiSaldo > 0
                      ? `+${formatRupiah(soreSaldo - pagiSaldo)}`
                      : formatRupiah(soreSaldo - pagiSaldo)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-rose-100/80">Selisih Cash Coll<InfoTooltip text='Sore dikurangi Pagi. Positif berarti kas masuk bertambah; cek bila berlawanan persis dengan selisih saldo.' />:</span>
                  <span className="font-mono font-black text-emerald-300">
                    {soreCash - pagiCash > 0
                      ? `+${formatRupiah(soreCash - pagiCash)}`
                      : formatRupiah(soreCash - pagiCash)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Riwayat Tanggal & Sesi */}
          <div className="rounded-[24px] bg-white/12 backdrop-blur-2xl border border-white/20 shadow-[0_16px_40px_-14px_rgba(0,0,0,0.45)] p-4 sm:p-5">
            <div className="flex flex-wrap justify-between items-center gap-2 mb-3.5">
              <div>
                <h2 className="text-xs font-black uppercase tracking-wider text-white">
                  Arsip Snapshot Harian (Pagi &amp; Sore)
                </h2>
                <p className="text-[11px] text-rose-100/80">
                  Klik slot <b>Pagi</b> atau <b>Sore</b> untuk membuka data pada tanggal tersebut.
                </p>
              </div>
              <input
                type="date"
                value={selectedTanggal}
                onChange={(e) => setSelectedTanggal(normalizeDateKey(e.target.value))}
                className="text-xs bg-black/30 text-white border border-white/25 rounded-xl px-3 py-1.5 font-mono outline-none focus:border-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {dateList.map((item) => {
                const isPagiActive = selectedTanggal === item.tanggal && selectedSesi === 'Pagi';
                const isSoreActive = selectedTanggal === item.tanggal && selectedSesi === 'Sore';

                return (
                  <div
                    key={item.tanggal}
                    className="border border-white/15 rounded-2xl p-3 bg-black/25 flex flex-col justify-between gap-2.5"
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-extrabold text-white">
                        {formatTanggalIndo(item.tanggal)}
                      </span>
                      <span className="text-[10px] font-mono text-rose-100/70">{item.tanggal}</span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTanggal(item.tanggal);
                          setSelectedSesi('Pagi');
                        }}
                        className={`text-left px-2.5 py-2 rounded-xl border text-xs transition cursor-pointer ${
                          isPagiActive
                            ? 'bg-white text-[#0B192C] border-white font-black shadow-sm'
                            : 'bg-white/10 hover:bg-white/20 text-white border-white/15 font-bold'
                        }`}
                      >
                        <div>Pagi</div>
                        <div
                          className={`text-[10px] ${
                            isPagiActive ? 'text-slate-600' : 'text-rose-100/75'
                          }`}
                        >
                          {item.pagiCount > 0 ? `${item.pagiCount} baris` : 'Kosong'}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTanggal(item.tanggal);
                          setSelectedSesi('Sore');
                        }}
                        className={`text-left px-2.5 py-2 rounded-xl border text-xs transition cursor-pointer ${
                          isSoreActive
                            ? 'bg-white text-[#990009] border-white font-black shadow-sm'
                            : 'bg-white/10 hover:bg-white/20 text-white border-white/15 font-bold'
                        }`}
                      >
                        <div>Sore</div>
                        <div
                          className={`text-[10px] ${
                            isSoreActive ? 'text-rose-900' : 'text-rose-100/75'
                          }`}
                        >
                          {item.soreCount > 0 ? `${item.soreCount} baris` : 'Kosong'}
                        </div>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Tabel Laporan MyBrains */}
          <div className="rounded-[24px] bg-white/12 backdrop-blur-2xl border border-white/20 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.5)] overflow-hidden">
            <div className="px-5 py-4 border-b border-white/15 bg-black/20 flex flex-wrap justify-between items-center gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-black uppercase ${
                    selectedSesi === 'Sore'
                      ? 'bg-white text-[#990009]'
                      : 'bg-black/40 text-white border border-white/20'
                  }`}
                >
                  {selectedSesi}
                </span>
                <div>
                  <h1 className="text-base font-black text-white">
                    {selectedJudul} — {formatTanggalIndo(selectedTanggal)}
                  </h1>
                  <p className="text-[11px] text-rose-100/80">
                    Witel Priangan Timur • Regional II Jakarta
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold bg-black/30 border border-white/15 text-rose-100 px-3 py-1 rounded-full">
                  {activeRows.length} Baris
                </span>
                {activeRows.length > 0 && (
                  <button
                    type="button"
                    hidden={isMentor}
                    onClick={handleDeleteSnapshot}
                    className="text-[11px] font-bold bg-black/35 hover:bg-white text-rose-100 hover:text-[#990009] border border-white/20 px-3 py-1 rounded-xl transition cursor-pointer"
                  >
                    Hapus Sesi Ini
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-black/35 text-rose-100">
                    <th className="py-2.5 px-3 text-left border border-white/10">WITEL / ITEM</th>
                    <th className="py-2.5 px-2.5 text-right border border-white/10">Billing</th>
                    <th className="py-2.5 px-2.5 text-right border border-white/10">Cash Coll</th>
                    <th className="py-2.5 px-2 text-center border border-white/10">%C3MR</th>
                    <th className="py-2.5 px-2 text-center border border-white/10">% ACH</th>
                    <th className="py-2.5 px-2.5 text-right border border-white/10">SALDO</th>
                    <th className="py-2.5 px-2.5 text-right border border-white/10">GAP</th>
                    <th className="py-2.5 px-2 text-center border border-white/10">GROWTH</th>
                    <th className="py-2.5 px-2 text-center border border-white/10">RANK</th>
                  </tr>
                </thead>
                <tbody>
                  {activeRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="p-10 text-center text-rose-100/85">
                        Belum ada data <b>{selectedJudul}</b> pada{' '}
                        <b>
                          {formatTanggalIndo(selectedTanggal)} ({selectedSesi})
                        </b>
                        .
                        <div className="mt-3 flex justify-center gap-2">
                          <button
                            type="button"
                            hidden={isMentor}
                            onClick={() => openPasteModal(selectedSesi)}
                            className="bg-white hover:bg-rose-50 text-[#990009] text-xs font-black px-4 py-2 rounded-xl shadow-md transition cursor-pointer"
                          >
                            Paste Tabel Sekarang
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    activeRows.map((r) => {
                      const up = String(r.item_label || '').toUpperCase();
                      const isPritiHighlight = up === 'PRIANGAN TIMUR' || up === 'TASIKMALAYA';
                      const isGrandTotal = up === 'TREG 2' || up === 'PRITI' || up === 'GRAND TOTAL';

                      let rowClass = 'hover:bg-white/10 text-white';
                      if (isGrandTotal) rowClass = 'bg-black/45 text-amber-200 font-extrabold';
                      else if (isPritiHighlight || r.is_summary)
                        rowClass = 'bg-white/20 text-white font-extrabold';

                      return (
                        <tr key={r.id} className={rowClass}>
                          <td className="py-2 px-3 border border-white/10">{r.item_label}</td>
                          <td className="py-2 px-2.5 text-right border border-white/10 font-mono">
                            {formatRupiah(r.billing)}
                          </td>
                          <td className="py-2 px-2.5 text-right border border-white/10 font-mono">
                            {formatRupiah(r.cash_coll)}
                          </td>
                          <td className="py-2 px-2 text-center border border-white/10 font-mono">
                            {r.pct_c3mr}
                          </td>
                          <td className="py-2 px-2 text-center border border-white/10 font-mono">
                            {r.pct_ach}
                          </td>
                          <td className="py-2 px-2.5 text-right border border-white/10 font-mono">
                            {formatRupiah(r.saldo)}
                          </td>
                          <td className="py-2 px-2.5 text-right border border-white/10 font-mono">
                            {formatRupiah(r.gap)}
                          </td>
                          <td className="py-2 px-2 text-center border border-white/10 font-mono">
                            {r.growth}
                          </td>
                          <td className="py-2 px-2 text-center border border-white/10 font-mono font-bold">
                            {r.rank_label}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      </div>

      {/* Modal Smart Copy-Paste Tabel Glassmorphism */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-gradient-to-br from-[#5c0409] via-[#2b0912] to-[#0B192C] text-white rounded-[26px] shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden border border-white/25">
            <div className="bg-black/35 px-5 py-3.5 flex justify-between items-center border-b border-white/15">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="h-3 w-3 rounded-full bg-[#FF5F56] cursor-pointer"
                  />
                  <span className="h-3 w-3 rounded-full bg-[#FFBD2E]" />
                  <span className="h-3 w-3 rounded-full bg-[#27C93F]" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-white">
                    Copy-Paste Tabel MyBrains — {formatTanggalIndo(tanggalInput)} ({sesiInput})
                  </h2>
                  <p className="text-[11px] text-rose-100/80">
                    Blok baris tabel di Excel / Google Sheets / MyBrains lalu tekan Ctrl+C dan Ctrl+V di bawah
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-xs font-bold bg-white/15 hover:bg-white text-white hover:text-[#990009] px-3 py-1 rounded-lg transition cursor-pointer"
              >
                Tutup
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-rose-100 mb-1">Tanggal Laporan</label>
                  <input
                    type="date"
                    value={tanggalInput}
                    onChange={(e) => setTanggalInput(normalizeDateKey(e.target.value))}
                    className="w-full bg-black/30 border border-white/20 rounded-xl p-2 font-mono text-white outline-none focus:border-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-rose-100 mb-1">Sesi</label>
                  <select
                    value={sesiInput}
                    onChange={(e) => setSesiInput(e.target.value === 'Sore' ? 'Sore' : 'Pagi')}
                    className="w-full bg-black/30 border border-white/20 rounded-xl p-2 font-bold text-white outline-none focus:border-white"
                  >
                    <option value="Pagi" className="bg-[#0B192C] text-white">
                      Pagi
                    </option>
                    <option value="Sore" className="bg-[#0B192C] text-white">
                      Sore
                    </option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-rose-100 mb-1">Jenis Laporan</label>
                  <input
                    list="mybrains-presets"
                    type="text"
                    value={judulInput}
                    onChange={(e) => setJudulInput(e.target.value)}
                    className="w-full bg-black/30 border border-white/20 rounded-xl p-2 font-bold text-white outline-none focus:border-white"
                  />
                  <datalist id="mybrains-presets">
                    {REPORT_PRESETS.map((p) => (
                      <option key={p} value={p} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="font-bold text-rose-100">Tempel Data Tabel (Ctrl+V):</label>
                  <span className="text-[11px] font-bold text-amber-200">
                    {draftItems.length} baris siap disimpan
                  </span>
                </div>
                <textarea
                  rows={5}
                  value={pasteText}
                  onChange={(e) => handlePasteChange(e.target.value)}
                  placeholder={
                    'Contoh tempel langsung dari Excel/Sheets:\nBanjar\t1,365,086,388\t416,973,134\t30.55%\t31.17%\t948,113,254\t920,811,526\t4.13%\t1'
                  }
                  className="w-full border border-white/20 rounded-xl p-3 font-mono text-[11px] bg-black/30 text-white placeholder:text-white/40 focus:border-white outline-none"
                />
              </div>

              {draftItems.length > 0 && (
                <div className="border border-white/20 rounded-xl overflow-x-auto bg-black/25">
                  <table className="w-full text-[11px] border-collapse">
                    <thead>
                      <tr className="bg-black/45 text-rose-100">
                        <th className="p-2 text-left">WITEL / ITEM</th>
                        <th className="p-2 text-right">Billing</th>
                        <th className="p-2 text-right">Cash Coll</th>
                        <th className="p-2 text-center">%C3MR</th>
                        <th className="p-2 text-center">% ACH</th>
                        <th className="p-2 text-right">SALDO</th>
                        <th className="p-2 text-right">GAP</th>
                        <th className="p-2 text-center">GROWTH</th>
                        <th className="p-2 text-center">RANK</th>
                      </tr>
                    </thead>
                    <tbody>
                      {draftItems.map((row, idx) => (
                        <tr key={idx} className="border-t border-white/10">
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={row.item_label}
                              onChange={(e) => updateDraftCell(idx, 'item_label', e.target.value)}
                              className="w-36 bg-black/30 border border-white/15 rounded px-1.5 py-1 font-bold text-white"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={row.billing}
                              onChange={(e) => updateDraftCell(idx, 'billing', e.target.value)}
                              className="w-28 bg-black/30 border border-white/15 rounded px-1.5 py-1 text-right font-mono text-white"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={row.cash_coll}
                              onChange={(e) => updateDraftCell(idx, 'cash_coll', e.target.value)}
                              className="w-28 bg-black/30 border border-white/15 rounded px-1.5 py-1 text-right font-mono text-white"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={row.pct_c3mr}
                              onChange={(e) => updateDraftCell(idx, 'pct_c3mr', e.target.value)}
                              className="w-16 bg-black/30 border border-white/15 rounded px-1 py-1 text-center font-mono text-white"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={row.pct_ach}
                              onChange={(e) => updateDraftCell(idx, 'pct_ach', e.target.value)}
                              className="w-16 bg-black/30 border border-white/15 rounded px-1 py-1 text-center font-mono text-white"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={row.saldo}
                              onChange={(e) => updateDraftCell(idx, 'saldo', e.target.value)}
                              className="w-28 bg-black/30 border border-white/15 rounded px-1.5 py-1 text-right font-mono text-white"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={row.gap}
                              onChange={(e) => updateDraftCell(idx, 'gap', e.target.value)}
                              className="w-28 bg-black/30 border border-white/15 rounded px-1.5 py-1 text-right font-mono text-white"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={row.growth}
                              onChange={(e) => updateDraftCell(idx, 'growth', e.target.value)}
                              className="w-16 bg-black/30 border border-white/15 rounded px-1 py-1 text-center font-mono text-white"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={row.rank_label}
                              onChange={(e) => updateDraftCell(idx, 'rank_label', e.target.value)}
                              className="w-14 bg-black/30 border border-white/15 rounded px-1 py-1 text-center font-mono text-white"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="bg-black/35 px-5 py-3.5 border-t border-white/15 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-xs bg-white/15 hover:bg-white/25 text-white border border-white/20 font-bold px-4 py-2 rounded-xl transition cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={saving || draftItems.length === 0}
                hidden={isMentor}
                onClick={handleSave}
                className="text-xs bg-white hover:bg-rose-50 text-[#990009] font-black px-5 py-2 rounded-xl disabled:opacity-40 shadow-md transition cursor-pointer"
              >
                {saving ? 'Menyimpan...' : `Simpan (${draftItems.length} Baris)`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}




