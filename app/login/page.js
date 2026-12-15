'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { TelkomLogo, TelkomFooter } from '../../components/TelkomBrand';

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState('credentials'); // 'credentials' | 'pin'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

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
    <div className="min-h-screen bg-[#f4f6f9] flex flex-col justify-between text-slate-900">
      <div className="h-2 w-full bg-gradient-to-r from-[#ff1e2d] via-[#E30613] to-[#7a0008]" />

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
          <div className="bg-gradient-to-r from-[#E30613] via-[#a6000a] to-[#0B192C] px-6 py-5 text-white">
            <div className="inline-block bg-white px-2.5 py-1 rounded-lg shadow-sm mb-3">
              <TelkomLogo />
            </div>
            <div className="text-[10px] font-extrabold uppercase tracking-widest text-rose-100">
              Enterprise &amp; Business Service • Priangan Timur
            </div>
            <h1 className="text-lg font-black tracking-tight mt-0.5">
              {step === 'credentials' ? 'Masuk ke Portal Operasional' : 'Verifikasi PIN Telegram'}
            </h1>
          </div>

          <div className="p-6 space-y-4">
            {errorMsg && (
              <div className="bg-red-50 border-l-4 border-[#E30613] text-[#990009] text-xs font-bold px-3.5 py-2.5 rounded-r-lg">
                {errorMsg}
              </div>
            )}

            {infoMsg && (
              <div className="bg-slate-900 border-l-4 border-[#E30613] text-white text-xs font-semibold px-3.5 py-2.5 rounded-r-lg">
                {infoMsg}
              </div>
            )}

            {step === 'credentials' ? (
              <form onSubmit={handleCredentialsSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">Username</label>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Masukkan username"
                    className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:border-[#E30613] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">Password</label>
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password"
                    className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:border-[#E30613] outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-gradient-to-r from-[#E30613] to-[#990009] hover:from-[#c70410] hover:to-[#7a0007] text-white font-extrabold py-3 rounded-xl text-xs uppercase tracking-wider shadow-md disabled:opacity-50 transition"
                >
                  {loading ? 'Memverifikasi & Mengirim PIN...' : 'Lanjut ke Verifikasi PIN'}
                </button>
              </form>
            ) : (
              <form onSubmit={handlePinSubmit} className="space-y-4 text-xs">
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="font-bold text-slate-700">Kode PIN 6 Digit (Telegram)</label>
                    <span className="text-[11px] font-mono text-slate-500">User: {username}</span>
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
                    className="w-full border-2 border-slate-300 rounded-xl px-4 py-3 text-center font-mono text-2xl font-black tracking-[0.45em] text-[#0B192C] focus:border-[#E30613] outline-none"
                  />
                  <p className="text-[11px] text-slate-500 mt-1.5">
                    PIN berlaku selama 5 menit dan hanya dapat digunakan satu kali.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={loading || pin.length !== 6}
                  className="w-full bg-gradient-to-r from-[#E30613] to-[#990009] hover:from-[#c70410] hover:to-[#7a0007] text-white font-extrabold py-3 rounded-xl text-xs uppercase tracking-wider shadow-md disabled:opacity-50 transition"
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
                    className="text-[11px] font-bold text-slate-600 hover:text-slate-900"
                  >
                    Ganti Akun
                  </button>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleCredentialsSubmit}
                    className="text-[11px] font-bold text-[#E30613] hover:underline disabled:opacity-50"
                  >
                    Kirim Ulang PIN ke Telegram
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </main>

      <TelkomFooter />
    </div>
  );
}
