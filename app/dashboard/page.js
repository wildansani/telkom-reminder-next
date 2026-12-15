'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

const MODULES = [
  {
    href: '/dashboard/reminder',
    code: '01 • PENAWARAN',
    title: 'Reminder Penawaran',
    desc: 'Kelola aging proyek, filter broadcast per PIC, pantau status prospek, dan kirim reminder Telegram.',
    dockLabel: 'Penawaran',
    badgeKey: 'urgentOffers',
  },
  {
    href: '/dashboard/collection',
    code: '02 • COLLECTION',
    title: 'Collection & Bukpot',
    desc: 'Kelola piutang bulan berjalan, tunggakan, dan Bukpot PPh. Pantau Recovery Rate.',
    dockLabel: 'Collection',
    badgeKey: 'paidBills',
  },
  {
    href: '/dashboard/indibiz',
    code: '03 • INDIBIZ',
    title: 'Indibiz Reminder',
    desc: 'Auto-generator chat tagihan Indibiz. Pilih pelanggan, revisi nominal, dan kirim via WhatsApp.',
    dockLabel: 'Indibiz',
    badgeKey: 'indibizPending',
  },
  {
    href: '/dashboard/surat-tagihan',
    code: '04 • SURAT TAGIHAN',
    title: 'Surat Tagihan',
    desc: 'Buat surat resmi Penyelesaian Tunggakan Telkom lengkap dengan upload TTD, QR, dan PDF.',
    dockLabel: 'Surat A4',
    badgeKey: 'pdf',
  },
  {
    href: '/dashboard/caring',
    code: '05 • CARING',
    title: 'Laporan Caring',
    desc: 'Rekap data caring harian, mingguan, dan bulanan. Lengkap dengan grafik status & VOC.',
    dockLabel: 'Caring',
    badgeKey: null,
  },
  {
    href: '/dashboard/visit-collection',
    code: '06 • VISIT COLLECTION',
    title: 'Visit Collection',
    desc: 'Update performansi visit collection per Datel & Telda, delta pagi ke sore, dan salin rekap teks.',
    dockLabel: 'Visit',
    badgeKey: 'session',
  },
  {
    href: '/dashboard/mybrains',
    code: '07 • MYBRAINS',
    title: 'Saldo Tagihan (MyBrains)',
    desc: 'Update saldo tagihan, cash coll, %C3MR, %ACH, dan gap pagi/sore via screenshot OCR per tanggal.',
    dockLabel: 'MyBrains',
    badgeKey: 'session',
  },
];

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

  const renderBadge = (badgeKey) => {
    if (badgeKey === 'urgentOffers' && stats.urgentOffers > 0) {
      return (
        <span className="bg-amber-300 text-slate-950 text-[10px] font-extrabold px-2.5 py-1 rounded-full shadow-sm">
          {stats.urgentOffers} Urgent
        </span>
      );
    }
    if (badgeKey === 'paidBills') {
      return (
        <span className="bg-emerald-400/20 border border-emerald-300/40 text-emerald-200 text-[10px] font-extrabold px-2.5 py-1 rounded-full">
          {stats.paidBills} Lunas
        </span>
      );
    }
    if (badgeKey === 'indibizPending') {
      return (
        <span className="bg-amber-300/20 border border-amber-200/40 text-amber-200 text-[10px] font-extrabold px-2.5 py-1 rounded-full">
          {stats.indibizPending} Belum Chat
        </span>
      );
    }
    if (badgeKey === 'pdf') {
      return (
        <span className="bg-white/15 border border-white/25 text-white text-[10px] font-extrabold px-2.5 py-1 rounded-full">
          PDF A4 Resmi
        </span>
      );
    }
    if (badgeKey === 'session') {
      return (
        <span className="bg-sky-300/20 border border-sky-200/40 text-sky-100 text-[10px] font-extrabold px-2.5 py-1 rounded-full">
          Pagi &amp; Sore
        </span>
      );
    }
    return null;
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
          <div className="max-w-6xl mx-auto rounded-2xl bg-black/30 backdrop-blur-2xl border border-white/20 px-4 py-2.5 flex justify-between items-center gap-3 shadow-[0_10px_30px_rgba(0,0,0,0.35)]">
            <div className="flex items-center gap-3">
              {/* Traffic Lights macOS */}
              <div className="flex items-center gap-1.5 pr-1">
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Keluar dari sesi"
                  className="h-3 w-3 rounded-full bg-[#FF5F56] hover:brightness-110 transition cursor-pointer shadow-inner"
                />
                <span className="h-3 w-3 rounded-full bg-[#FFBD2E] shadow-inner" />
                <span className="h-3 w-3 rounded-full bg-[#27C93F] shadow-inner" />
              </div>

              <div className="bg-white/95 px-2.5 py-1 rounded-xl shadow-sm border border-white/60">
                <img
                  src={logoSrc}
                  alt="PT Telkom Indonesia"
                  onError={handleLogoError}
                  className="h-6 w-auto object-contain"
                />
              </div>

              <div className="hidden md:flex items-center gap-2 text-xs">
                <span className="font-black tracking-tight text-white">Finder • EBS Workspace</span>
                <span className="text-white/35">/</span>
                <span className="text-rose-100/80 font-medium">Enterprise &amp; Business Service</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden sm:flex flex-col text-right leading-tight">
                <span className="text-xs font-extrabold text-white">{displayName}</span>
                <span className="text-[10px] font-semibold text-rose-100/75">
                  Account Manager • EBS
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="text-xs bg-white/15 hover:bg-white text-white hover:text-[#990009] border border-white/25 font-extrabold px-3.5 py-1.5 rounded-xl transition cursor-pointer"
              >
                Logout
              </button>
            </div>
          </div>
        </header>

        {/* macOS Main Window Hero */}
        <div className="max-w-6xl mx-auto px-3 sm:px-6 mt-5">
          <div className="rounded-[28px] bg-white/12 backdrop-blur-2xl border border-white/25 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.5)] overflow-hidden">
            {/* Window Title Bar */}
            <div className="px-6 py-3 bg-white/10 border-b border-white/15 flex items-center justify-between text-[11px] text-rose-100/85">
              <div className="flex items-center gap-2 font-mono">
                <span className="h-2 w-2 rounded-full bg-emerald-300" />
                <span>session://ebs-portal</span>
              </div>
              <span className="font-semibold">{todayFormatted}</span>
            </div>

            {/* Hero Content */}
            <div className="p-6 md:p-8">
              <h1 className="text-2xl md:text-3xl font-black tracking-tight text-white">
                Semangat Pagi, {displayName}
              </h1>
              <p className="text-xs md:text-sm text-rose-100/85 mt-1.5 max-w-2xl leading-relaxed">
                Dashboard terpadu operasional Enterprise &amp; Business Service. Pantau prospek penawaran, collection piutang, dan pengingat tagihan Indibiz dalam satu pintu.
              </p>
            </div>
          </div>
        </div>

        {/* Pilihan Modul Utama (macOS Squircle Cards) */}
        <div className="max-w-6xl mx-auto px-3 sm:px-6 mt-7 pb-28">
          <div className="flex items-center justify-between mb-4 px-1">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-5 bg-white rounded-full" />
              <h2 className="text-sm font-black text-white uppercase tracking-wider">
                Pilih Modul Operasional
              </h2>
            </div>
            <span className="text-[11px] font-mono text-rose-100/75">
              {MODULES.length} Applications
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {MODULES.map((mod) => (
              <Link
                key={mod.href}
                href={mod.href}
                className="group rounded-[26px] bg-white/12 hover:bg-white/20 backdrop-blur-2xl shadow-[0_14px_35px_-12px_rgba(0,0,0,0.45)] hover:shadow-[0_22px_45px_-12px_rgba(0,0,0,0.6)] hover:-translate-y-1 transition-all duration-300 border border-white/20 hover:border-white/45 overflow-hidden flex flex-col justify-between text-white"
              >
                <div className="p-6">
                  <div className="flex justify-between items-center gap-2 mb-4">
                    <div className="px-3 py-1.5 rounded-2xl bg-black/25 border border-white/15 text-[10px] font-mono font-black tracking-widest text-rose-100">
                      {mod.code}
                    </div>
                    {renderBadge(mod.badgeKey)}
                  </div>
                  <h3 className="text-lg font-black text-white tracking-tight">{mod.title}</h3>
                  <p className="text-xs text-rose-100/85 mt-2 leading-relaxed">{mod.desc}</p>
                </div>

                <div className="bg-black/25 px-6 py-3.5 border-t border-white/10 flex justify-between items-center group-hover:bg-black/35 transition-colors">
                  <span className="text-xs font-bold text-white">Buka Modul</span>
                  <span className="text-xs font-mono font-bold text-amber-200 group-hover:translate-x-1 transition-transform">
                    -&gt;
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* macOS Floating Dock */}
      <div className="fixed bottom-4 inset-x-0 z-30 px-3 pointer-events-none">
        <nav
          aria-label="Dock Modul"
          className="pointer-events-auto max-w-fit mx-auto rounded-2xl bg-black/35 backdrop-blur-2xl border border-white/25 px-2.5 py-2 shadow-[0_18px_45px_rgba(0,0,0,0.55)] flex items-center gap-1 sm:gap-1.5 overflow-x-auto"
        >
          {MODULES.map((mod) => (
            <Link
              key={mod.href}
              href={mod.href}
              className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-rose-100/90 hover:text-white hover:bg-white/20 hover:-translate-y-0.5 transition-all whitespace-nowrap"
            >
              {mod.dockLabel}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
