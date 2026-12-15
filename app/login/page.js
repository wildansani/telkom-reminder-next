'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState('credentials'); // 'credentials' | 'pin'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [logoSrc, setLogoSrc] = useState('/logo-telkom.png');

  const handleLogoError = () => {
    if (logoSrc === '/logo-telkom.png') {
      setLogoSrc('/logo-telkom.svg');
    } else if (logoSrc === '/logo-telkom.svg') {
      setLogoSrc('/logo-telkom.webp');
    } else if (logoSrc === '/logo-telkom.webp') {
      setLogoSrc('/logo-telkom.jpg');
    }
  };

  const handleCredentialsSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'login',
          username: username.trim(),
          password,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Gagal memverifikasi akun');
      }

      if (data.requirePin) {
        setStep('pin');
        setPin('');
        setInfoMsg(data.message || 'PIN 6 digit telah dikirim ke Telegram Anda.');
        return;
      }

      localStorage.setItem('user', JSON.stringify(data.user));
      router.push('/dashboard');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePinSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'verify_pin',
          username: username.trim(),
          pin: pin.trim(),
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'PIN tidak valid');
      }

      localStorage.setItem('user', JSON.stringify(data.user));
      router.push('/dashboard');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-[#ff1e2d] via-[#b8000b] to-[#0B192C] flex flex-col justify-between text-white selection:bg-white selection:text-[#990009]">
      {/* Dekorasi Ambient Glow & Grid Halus */}
      <div className="pointer-events-none absolute -top-32 -left-32 h-96 w-96 rounded-full bg-[#ff4d58]/30 blur-3xl" />
      <div className="pointer-events-none absolute top-1/3 -right-28 h-[28rem] w-[28rem] rounded-full bg-[#7a0007]/50 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-36 left-1/4 h-96 w-96 rounded-full bg-[#0B192C]/80 blur-3xl" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />

      {/* Konten Utama */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-3xl bg-white/12 backdrop-blur-2xl border border-white/25 shadow-[0_25px_70px_-15px_rgba(0,0,0,0.55)] overflow-hidden">
          {/* Strip Aksen Atas */}
          <div className="h-1.5 w-full bg-gradient-to-r from-white/80 via-rose-200 to-white/40" />

          <div className="p-7 sm:p-8 space-y-6">
            {/* Header Logo & Identitas Portal */}
            <div className="flex flex-col items-center text-center space-y-3">
              <div className="bg-white/95 backdrop-blur-md px-4 py-2.5 rounded-2xl shadow-lg border border-white/60">
                <img
                  src={logoSrc}
                  alt="PT Telkom Indonesia"
                  onError={handleLogoError}
                  className="h-10 w-auto object-contain"
                />
              </div>

              <div className="space-y-1">
                <div className="inline-block px-3 py-0.5 rounded-full bg-black/25 border border-white/15 text-[10px] font-extrabold uppercase tracking-[0.2em] text-rose-100">
                  Enterprise &amp; Business Service
                </div>
                <h1 className="text-xl font-black tracking-tight text-white">
                  {step === 'credentials' ? 'Portal Operasional Priangan Timur' : 'Verifikasi PIN Telegram'}
                </h1>
                <p className="text-xs text-rose-100/80">
                  {step === 'credentials'
                    ? 'Masuk menggunakan akun Account Manager terdaftar'
                    : 'Masukkan 6 digit kode otentikasi yang dikirim ke Telegram'}
                </p>
              </div>
            </div>

            {/* Notifikasi Error / Info */}
            {errorMsg && (
              <div className="rounded-2xl bg-red-950/65 backdrop-blur-md border border-rose-300/40 text-rose-100 text-xs font-semibold px-4 py-3">
                {errorMsg}
              </div>
            )}

            {infoMsg && (
              <div className="rounded-2xl bg-black/35 backdrop-blur-md border border-white/25 text-white text-xs font-semibold px-4 py-3">
                {infoMsg}
              </div>
            )}

            {/* Form Tahap 1 atau Tahap 2 */}
            {step === 'credentials' ? (
              <form onSubmit={handleCredentialsSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="block font-bold uppercase tracking-wider text-[11px] text-rose-100 mb-1.5">
                    Username
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Masukkan username"
                    className="w-full rounded-2xl bg-white/15 border border-white/25 px-4 py-3 text-sm text-white placeholder:text-white/50 focus:bg-white/20 focus:border-white outline-none transition"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-[11px] text-rose-100 mb-1.5">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password"
                    className="w-full rounded-2xl bg-white/15 border border-white/25 px-4 py-3 text-sm text-white placeholder:text-white/50 focus:bg-white/20 focus:border-white outline-none transition"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-2 rounded-2xl bg-white hover:bg-rose-50 text-[#990009] font-black py-3.5 text-xs uppercase tracking-widest shadow-lg shadow-black/25 disabled:opacity-50 transition cursor-pointer"
                >
                  {loading ? 'Memverifikasi & Mengirim PIN...' : 'Lanjut ke Verifikasi PIN'}
                </button>
              </form>
            ) : (
              <form onSubmit={handlePinSubmit} className="space-y-4 text-xs">
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="font-bold uppercase tracking-wider text-[11px] text-rose-100">
                      Kode PIN 6 Digit
                    </label>
                    <span className="text-[11px] font-mono text-rose-200/90">
                      {username}
                    </span>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    autoFocus
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-full rounded-2xl bg-white/15 border-2 border-white/35 px-4 py-3.5 text-center font-mono text-2xl font-black tracking-[0.45em] text-white placeholder:text-white/35 focus:bg-white/20 focus:border-white outline-none transition"
                  />
                  <p className="text-[11px] text-rose-100/75 mt-2 text-center">
                    Kode berlaku selama 5 menit dan hanya dapat digunakan satu kali.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={loading || pin.length !== 6}
                  className="w-full rounded-2xl bg-white hover:bg-rose-50 text-[#990009] font-black py-3.5 text-xs uppercase tracking-widest shadow-lg shadow-black/25 disabled:opacity-50 transition cursor-pointer"
                >
                  {loading ? 'Memeriksa PIN...' : 'Verifikasi & Masuk Dashboard'}
                </button>

                <div className="flex justify-between items-center pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setStep('credentials');
                      setPin('');
                      setErrorMsg('');
                      setInfoMsg('');
                    }}
                    className="text-[11px] font-bold text-rose-100/85 hover:text-white transition"
                  >
                    Ganti Akun
                  </button>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleCredentialsSubmit}
                    className="text-[11px] font-bold text-white underline underline-offset-4 hover:text-rose-100 disabled:opacity-50 transition"
                  >
                    Kirim Ulang PIN
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </main>

      {/* Footer Transparan */}
      <footer className="relative z-10 py-4 px-4 text-center text-[11px] text-rose-100/80">
        <div className="font-bold text-white/95">
          PT Telkom Indonesia (Persero) Tbk — Enterprise &amp; Business Service Portal
        </div>
        <div className="text-[10px] tracking-widest uppercase text-rose-200/75 mt-0.5">
          AKHLAK • Amanah • Kompeten • Harmonis • Loyal • Adaptif • Kolaboratif
        </div>
      </footer>
    </div>
  );
}
