'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function MainDashboardMenu() {
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState({
    activeOffers: 0,
    urgentOffers: 0,
    unpaidBills: 0,
    paidBills: 0,
    indibizPending: 0,
  });
  const [logoSrc, setLogoSrc] = useState('/logo-telkom.png');
  const router = useRouter();

  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    if (!savedUser) {
      router.push('/login');
    } else {
      const parsedUser = JSON.parse(savedUser);
      setUser(parsedUser);
      loadQuickStats(parsedUser.id);
    }
  }, []);

  const loadQuickStats = async (userId) => {
    try {
      const [resOffers, resPiutang, resIndibiz] = await Promise.all([
        fetch(`/api/penawaran?userId=${userId}`),
        fetch(`/api/piutang?userId=${userId}`),
        fetch(`/api/indibiz?userId=${userId}`),
      ]);
      const dataOffers = resOffers.ok ? (await resOffers.json()).data : [];
      const dataPiutang = resPiutang.ok ? (await resPiutang.json()).data : [];
      const dataIndibiz = resIndibiz.ok ? (await resIndibiz.json()).data : [];

      const active = (dataOffers || []).filter(
        (o) => !o.status_prospek || o.status_prospek === 'IN_PROGRESS'
      );
      const urgent = active.filter((o) => o.aging_hari >= 21);
      const unpaid = (dataPiutang || []).filter((p) => p.status_pembayaran === 'UNPAID');
      const paid = (dataPiutang || []).filter((p) => p.status_pembayaran === 'PAID');
      const indibizPending = (dataIndibiz || []).filter(
        (c) => !c.status_chat || c.status_chat === 'BELUM_CHAT'
      );

      setStats({
        activeOffers: active.length,
        urgentOffers: urgent.length,
        unpaidBills: unpaid.length,
        paidBills: paid.length,
        indibizPending: indibizPending.length,
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleLogoError = () => {
    if (logoSrc === '/logo-telkom.png') {
      setLogoSrc('/logo-telkom.svg');
    } else if (logoSrc === '/logo-telkom.svg') {
      setLogoSrc('/logo-telkom.webp');
    } else if (logoSrc === '/logo-telkom.webp') {
      setLogoSrc('/logo-telkom.jpg');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('user');
    router.push('/login');
  };

  if (!user) return null;

  const displayName = user.nama_lengkap || user.name || user.username || 'Account Manager';
  const todayFormatted = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-[#ff1e2d] via-[#a8000a] to-[#0B192C] flex flex-col justify-between text-white selection:bg-white selection:text-[#990009]">
      {/* Ambient Glow & Grid Halus */}
      <div className="pointer-events-none absolute -top-32 -left-32 h-96 w-96 rounded-full bg-[#ff4d58]/30 blur-3xl" />
      <div className="pointer-events-none absolute top-1/3 -right-28 h-[28rem] w-[28rem] rounded-full bg-[#7a0007]/50 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-36 left-1/4 h-96 w-96 rounded-full bg-[#0B192C]/80 blur-3xl" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />

      <div className="relative z-10">
        {/* Top Navbar Glass */}
        <header className="sticky top-0 z-30 bg-black/25 backdrop-blur-xl border-b border-white/15">
          <div className="max-w-6xl mx-auto px-4 py-3.5 flex justify-between items-center gap-3">
            <div className="flex items-center gap-3">
              <div className="bg-white/95 px-3 py-1.5 rounded-xl shadow-md border border-white/60">
                <img
                  src={logoSrc}
                  alt="PT Telkom Indonesia"
                  onError={handleLogoError}
                  className="h-7 w-auto object-contain"
                />
              </div>
              <div className="hidden sm:block h-6 w-px bg-white/20" />
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-rose-100/90">
                  Enterprise &amp; Business Service
                </div>
                <div className="text-sm font-black tracking-tight text-white">
                  Portal Operasional Telkom
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden sm:flex flex-col text-right">
                <span className="text-xs font-extrabold text-white">{displayName}</span>
                <span className="text-[10px] font-semibold text-rose-100/80">
                  Account Manager • EBS
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="text-xs bg-white/15 hover:bg-white text-white hover:text-[#990009] border border-white/25 font-extrabold px-4 py-2 rounded-xl transition cursor-pointer"
              >
                Logout
              </button>
            </div>
          </div>
        </header>

        {/* Hero Banner Glassmorphism */}
        <div className="max-w-6xl mx-auto px-4 mt-6">
          <div className="rounded-3xl bg-white/12 backdrop-blur-2xl border border-white/20 p-6 md:p-8 text-white shadow-[0_20px_50px_-15px_rgba(0,0,0,0.45)] relative overflow-hidden">
            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 bg-black/25 px-3 py-1 rounded-full text-[11px] font-semibold mb-3 border border-white/15 text-rose-100">
                <span>{todayFormatted}</span>
              </div>
              <h1 className="text-2xl md:text-3xl font-black tracking-tight text-white">
                Semangat Pagi, {displayName}
              </h1>
              <p className="text-xs md:text-sm text-rose-100/85 mt-1.5 max-w-2xl leading-relaxed">
                Dashboard terpadu operasional Enterprise &amp; Business Service. Pantau prospek penawaran, collection piutang, dan pengingat tagihan Indibiz dalam satu pintu.
              </p>
            </div>
          </div>
        </div>

        {/* Pilihan Modul Utama */}
        <div className="max-w-6xl mx-auto px-4 mt-8 mb-12">
          <div className="flex items-center gap-2 mb-4">
            <span className="w-1.5 h-5 bg-white rounded-full" />
            <h2 className="text-sm font-black text-white uppercase tracking-wider">
              Pilih Modul Operasional
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {/* Modul 1: Reminder Status Penawaran */}
            <Link
              href="/dashboard/reminder"
              className="group rounded-2xl bg-white/12 hover:bg-white/18 backdrop-blur-xl shadow-lg hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 border border-white/20 hover:border-white/45 overflow-hidden flex flex-col justify-between text-white"
            >
              <div className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div className="px-3 py-1.5 rounded-xl bg-black/25 border border-white/15 text-[10px] font-mono font-black tracking-widest text-rose-100">
                    01 • PENAWARAN
                  </div>
                  {stats.urgentOffers > 0 && (
                    <span className="bg-amber-300 text-slate-950 text-[10px] font-extrabold px-2.5 py-1 rounded-full">
                      {stats.urgentOffers} Urgent
                    </span>
                  )}
                </div>
                <h3 className="text-lg font-black text-white">Reminder Penawaran</h3>
                <p className="text-xs text-rose-100/85 mt-2 leading-relaxed">
                  Kelola aging proyek, filter broadcast per PIC, pantau status prospek, dan kirim reminder Telegram.
                </p>
              </div>
              <div className="bg-black/25 px-6 py-3.5 border-t border-white/10 flex justify-between items-center group-hover:bg-black/35 transition-colors">
                <span className="text-xs font-bold text-white">Buka Modul</span>
                <span className="text-xs font-mono font-bold text-amber-200 group-hover:translate-x-1 transition-transform">
                  -&gt;
                </span>
              </div>
            </Link>

            {/* Modul 2: Telkom Collection */}
            <Link
              href="/dashboard/collection"
              className="group rounded-2xl bg-white/12 hover:bg-white/18 backdrop-blur-xl shadow-lg hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 border border-white/20 hover:border-white/45 overflow-hidden flex flex-col justify-between text-white"
            >
              <div className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div className="px-3 py-1.5 rounded-xl bg-black/25 border border-white/15 text-[10px] font-mono font-black tracking-widest text-rose-100">
                    02 • COLLECTION
                  </div>
                  <span className="bg-emerald-400/20 border border-emerald-300/40 text-emerald-200 text-[10px] font-extrabold px-2.5 py-1 rounded-full">
                    {stats.paidBills} Lunas
                  </span>
                </div>
                <h3 className="text-lg font-black text-white">Collection &amp; Bukpot</h3>
                <p className="text-xs text-rose-100/85 mt-2 leading-relaxed">
                  Kelola piutang bulan berjalan, tunggakan, dan Bukpot PPh. Pantau Recovery Rate.
                </p>
              </div>
              <div className="bg-black/25 px-6 py-3.5 border-t border-white/10 flex justify-between items-center group-hover:bg-black/35 transition-colors">
                <span className="text-xs font-bold text-white">Buka Modul</span>
                <span className="text-xs font-mono font-bold text-amber-200 group-hover:translate-x-1 transition-transform">
                  -&gt;
                </span>
              </div>
            </Link>

            {/* Modul 3: Indibiz Billing */}
            <Link
              href="/dashboard/indibiz"
              className="group rounded-2xl bg-white/12 hover:bg-white/18 backdrop-blur-xl shadow-lg hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 border border-white/20 hover:border-white/45 overflow-hidden flex flex-col justify-between text-white"
            >
              <div className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div className="px-3 py-1.5 rounded-xl bg-black/25 border border-white/15 text-[10px] font-mono font-black tracking-widest text-rose-100">
                    03 • INDIBIZ
                  </div>
                  <span className="bg-amber-300/20 border border-amber-200/40 text-amber-200 text-[10px] font-extrabold px-2.5 py-1 rounded-full">
                    {stats.indibizPending} Belum Chat
                  </span>
                </div>
                <h3 className="text-lg font-black text-white">Indibiz Reminder</h3>
                <p className="text-xs text-rose-100/85 mt-2 leading-relaxed">
                  Auto-generator chat tagihan Indibiz. Pilih pelanggan, revisi nominal, dan kirim via WhatsApp.
                </p>
              </div>
              <div className="bg-black/25 px-6 py-3.5 border-t border-white/10 flex justify-between items-center group-hover:bg-black/35 transition-colors">
                <span className="text-xs font-bold text-white">Buka Modul</span>
                <span className="text-xs font-mono font-bold text-amber-200 group-hover:translate-x-1 transition-transform">
                  -&gt;
                </span>
              </div>
            </Link>

            {/* Modul 4: Auto Surat Tagihan */}
            <Link
              href="/dashboard/surat-tagihan"
              className="group rounded-2xl bg-white/12 hover:bg-white/18 backdrop-blur-xl shadow-lg hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 border border-white/20 hover:border-white/45 overflow-hidden flex flex-col justify-between text-white"
            >
              <div className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div className="px-3 py-1.5 rounded-xl bg-black/25 border border-white/15 text-[10px] font-mono font-black tracking-widest text-rose-100">
                    04 • SURAT TAGIHAN
                  </div>
                  <span className="bg-white/15 border border-white/25 text-white text-[10px] font-extrabold px-2.5 py-1 rounded-full">
                    PDF A4 Resmi
                  </span>
                </div>
                <h3 className="text-lg font-black text-white">Surat Tagihan</h3>
                <p className="text-xs text-rose-100/85 mt-2 leading-relaxed">
                  Buat surat resmi Penyelesaian Tunggakan Telkom lengkap dengan upload TTD, QR, dan PDF.
                </p>
              </div>
              <div className="bg-black/25 px-6 py-3.5 border-t border-white/10 flex justify-between items-center group-hover:bg-black/35 transition-colors">
                <span className="text-xs font-bold text-white">Buka Modul</span>
                <span className="text-xs font-mono font-bold text-amber-200 group-hover:translate-x-1 transition-transform">
                  -&gt;
                </span>
              </div>
            </Link>

            {/* Modul 5: Laporan Caring */}
            <Link
              href="/dashboard/caring"
              className="group rounded-2xl bg-white/12 hover:bg-white/18 backdrop-blur-xl shadow-lg hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 border border-white/20 hover:border-white/45 overflow-hidden flex flex-col justify-between text-white"
            >
              <div className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div className="px-3 py-1.5 rounded-xl bg-black/25 border border-white/15 text-[10px] font-mono font-black tracking-widest text-rose-100">
                    05 • CARING
                  </div>
                </div>
                <h3 className="text-lg font-black text-white">Laporan Caring</h3>
                <p className="text-xs text-rose-100/85 mt-2 leading-relaxed">
                  Rekap data caring harian, mingguan, dan bulanan. Lengkap dengan grafik status &amp; VOC.
                </p>
              </div>
              <div className="bg-black/25 px-6 py-3.5 border-t border-white/10 flex justify-between items-center group-hover:bg-black/35 transition-colors">
                <span className="text-xs font-bold text-white">Buka Laporan</span>
                <span className="text-xs font-mono font-bold text-amber-200 group-hover:translate-x-1 transition-transform">
                  -&gt;
                </span>
              </div>
            </Link>

            {/* Modul 6: Visit Collection */}
            <Link
              href="/dashboard/visit-collection"
              className="group rounded-2xl bg-white/12 hover:bg-white/18 backdrop-blur-xl shadow-lg hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 border border-white/20 hover:border-white/45 overflow-hidden flex flex-col justify-between text-white"
            >
              <div className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div className="px-3 py-1.5 rounded-xl bg-black/25 border border-white/15 text-[10px] font-mono font-black tracking-widest text-rose-100">
                    06 • VISIT COLLECTION
                  </div>
                  <span className="bg-emerald-400/20 border border-emerald-300/40 text-emerald-200 text-[10px] font-extrabold px-2.5 py-1 rounded-full">
                    Pagi &amp; Sore
                  </span>
                </div>
                <h3 className="text-lg font-black text-white">Visit Collection</h3>
                <p className="text-xs text-rose-100/85 mt-2 leading-relaxed">
                  Update performansi visit collection per Datel &amp; Telda, delta pagi ke sore, dan salin rekap teks.
                </p>
              </div>
              <div className="bg-black/25 px-6 py-3.5 border-t border-white/10 flex justify-between items-center group-hover:bg-black/35 transition-colors">
                <span className="text-xs font-bold text-white">Buka Modul</span>
                <span className="text-xs font-mono font-bold text-amber-200 group-hover:translate-x-1 transition-transform">
                  -&gt;
                </span>
              </div>
            </Link>

            {/* Modul 7: Saldo Tagihan MyBrains */}
            <Link
              href="/dashboard/mybrains"
              className="group rounded-2xl bg-white/12 hover:bg-white/18 backdrop-blur-xl shadow-lg hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 border border-white/20 hover:border-white/45 overflow-hidden flex flex-col justify-between text-white"
            >
              <div className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div className="px-3 py-1.5 rounded-xl bg-black/25 border border-white/15 text-[10px] font-mono font-black tracking-widest text-rose-100">
                    07 • MYBRAINS
                  </div>
                  <span className="bg-sky-300/20 border border-sky-200/40 text-sky-100 text-[10px] font-extrabold px-2.5 py-1 rounded-full">
                    Pagi &amp; Sore
                  </span>
                </div>
                <h3 className="text-lg font-black text-white">Saldo Tagihan (MyBrains)</h3>
                <p className="text-xs text-rose-100/85 mt-2 leading-relaxed">
                  Update saldo tagihan, cash coll, %C3MR, %ACH, dan gap pagi/sore via screenshot OCR per tanggal.
                </p>
              </div>
              <div className="bg-black/25 px-6 py-3.5 border-t border-white/10 flex justify-between items-center group-hover:bg-black/35 transition-colors">
                <span className="text-xs font-bold text-white">Buka Modul</span>
                <span className="text-xs font-mono font-bold text-amber-200 group-hover:translate-x-1 transition-transform">
                  -&gt;
                </span>
              </div>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
