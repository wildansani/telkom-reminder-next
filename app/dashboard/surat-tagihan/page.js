'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import QRCode from 'qrcode';

const QR_TARGET_URL = 'https://live.finpay.id/widgetpg/001001/indibiz';

const toRupiah = (n) => 'Rp ' + (Number(n) || 0).toLocaleString('id-ID');

export default function SuratTagihanPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);

  const [noSurat, setNoSurat] = useState('TEL.01/EB.000/TML-1/2026');
  const [tglSurat, setTglSurat] = useState(() => new Date().toISOString().slice(0, 10));
  const [pelanggan, setPelanggan] = useState('');
  const [alamat, setAlamat] = useState('');
  const [noLayanan, setNoLayanan] = useState('');
  const [penandatangan, setPenandatangan] = useState('');
  const [jabatan, setJabatan] = useState('Account Manager EBS');

  const [rows, setRows] = useState([
    { periode: '', uraian: 'Tagihan Layanan Indibiz', nominal: 0 },
  ]);
  const [ttdBase64, setTtdBase64] = useState('');
  const [qrUrl, setQrUrl] = useState('');

  useEffect(() => {
    const saved = localStorage.getItem('user');
    if (!saved) {
      router.push('/login');
      return;
    }
    const parsed = JSON.parse(saved);
    setUser(parsed);
    setPenandatangan(parsed.nama_lengkap || '');
  }, [router]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(QR_TARGET_URL, { width: 240, margin: 1 })
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch((err) => console.error('QR error:', err));
    return () => {
      active = false;
    };
  }, []);

  const addRow = () => setRows((prev) => [...prev, { periode: '', uraian: '', nominal: 0 }]);
  const removeRow = (idx) => setRows((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  const editRow = (idx, key, val) => {
    setRows((prev) =>
      prev.map((r, i) =>
        i === idx
          ? { ...r, [key]: key === 'nominal' ? Number(String(val).replace(/\D/g, '')) || 0 : val }
          : r
      )
    );
  };

  const handleTtd = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setTtdBase64(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const total = rows.reduce((sum, r) => sum + (Number(r.nominal) || 0), 0);

  if (!user) return null;

  return (
    <div className="min-h-screen bg-slate-100 pb-12 print:bg-white print:pb-0">
      {/* Bar Atas */}
      <div className="bg-[#E4002B] text-white px-4 py-3 shadow print:hidden">
        <div className="max-w-5xl mx-auto flex justify-between items-center gap-3">
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="bg-white text-[#E4002B] text-xs font-bold px-3 py-1.5 rounded-lg">
              ← Menu Utama
            </Link>
            <h1 className="text-sm md:text-base font-black">SURAT TAGIHAN</h1>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2 rounded-lg"
          >
            🖨️ Cetak A4
          </button>
        </div>
      </div>

      {/* Form Input */}
      <div className="max-w-5xl mx-auto px-4 mt-5 space-y-4 print:hidden">
        <div className="bg-white rounded-xl shadow p-5 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Nomor Surat</label>
            <input type="text" value={noSurat} onChange={(e) => setNoSurat(e.target.value)} className="w-full border rounded-lg p-2" />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Tanggal Surat</label>
            <input type="date" value={tglSurat} onChange={(e) => setTglSurat(e.target.value)} className="w-full border rounded-lg p-2" />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Upload Tanda Tangan</label>
            <input type="file" accept="image/*" onChange={handleTtd} className="w-full border rounded-lg p-1.5 text-[11px]" />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Nama Pelanggan</label>
            <input type="text" value={pelanggan} onChange={(e) => setPelanggan(e.target.value)} placeholder="Nama pelanggan / instansi" className="w-full border rounded-lg p-2" />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Nomor Layanan</label>
            <input type="text" value={noLayanan} onChange={(e) => setNoLayanan(e.target.value)} placeholder="Nomor layanan / SND" className="w-full border rounded-lg p-2 font-mono" />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Alamat</label>
            <input type="text" value={alamat} onChange={(e) => setAlamat(e.target.value)} placeholder="Alamat pelanggan" className="w-full border rounded-lg p-2" />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Nama Penandatangan</label>
            <input type="text" value={penandatangan} onChange={(e) => setPenandatangan(e.target.value)} className="w-full border rounded-lg p-2" />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Jabatan</label>
            <input type="text" value={jabatan} onChange={(e) => setJabatan(e.target.value)} className="w-full border rounded-lg p-2" />
          </div>
        </div>

        <div className="bg-white rounded-xl shadow p-5 space-y-3 text-xs">
          <div className="flex justify-between items-center">
            <h2 className="font-bold text-slate-800">Rincian Tagihan</h2>
            <button type="button" onClick={addRow} className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-lg">
              + Tambah Baris
            </button>
          </div>
          {rows.map((r, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
              <input type="text" placeholder="Periode" value={r.periode} onChange={(e) => editRow(idx, 'periode', e.target.value)} className="sm:col-span-3 border rounded-lg p-2" />
              <input type="text" placeholder="Uraian" value={r.uraian} onChange={(e) => editRow(idx, 'uraian', e.target.value)} className="sm:col-span-5 border rounded-lg p-2" />
              <input type="number" placeholder="Nominal" value={r.nominal || ''} onChange={(e) => editRow(idx, 'nominal', e.target.value)} className="sm:col-span-3 border rounded-lg p-2 font-mono" />
              <button type="button" onClick={() => removeRow(idx)} className="sm:col-span-1 bg-rose-100 text-rose-700 font-bold py-2 rounded-lg">
                ✕
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Kertas A4 */}
      <div className="max-w-[210mm] mx-auto mt-6 bg-white shadow-lg p-8 text-slate-900 print:shadow-none print:mt-0 print:p-6">
        <div className="flex justify-between items-start gap-4 border-b-2 border-[#E4002B] pb-4">
          <img
            src="/logo-telkom.png"
            alt="Logo Telkom"
            className="w-48 h-32 md:w-60 md:h-36 object-contain"
          />
          <div className="text-right">
            <p className="text-xl font-black text-[#E4002B]">TELKOM INDONESIA</p>
            <p className="text-xs font-semibold text-slate-700">Enterprise & Business Service</p>
            <p className="text-[11px] text-slate-500 mt-1">No: {noSurat}</p>
            <p className="text-[11px] text-slate-500">Tanggal: {tglSurat}</p>
          </div>
        </div>

        <div className="mt-5 text-xs space-y-1">
          <p className="font-bold">Kepada Yth.</p>
          <p className="font-black text-sm">{pelanggan || 'NAMA PELANGGAN'}</p>
          <p className="text-slate-700">{alamat || 'Alamat pelanggan'}</p>
          {noLayanan && <p className="font-mono text-[11px] text-slate-600">No. Layanan: {noLayanan}</p>}
        </div>

        <table className="w-full mt-5 border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 border-y border-slate-300">
              <th className="p-2 text-left">No</th>
              <th className="p-2 text-left">Periode</th>
              <th className="p-2 text-left">Uraian</th>
              <th className="p-2 text-right">Nominal</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, idx) => (
              <tr key={idx} className="border-b border-slate-200">
                <td className="p-2">{idx + 1}</td>
                <td className="p-2">{r.periode || '-'}</td>
                <td className="p-2">{r.uraian || '-'}</td>
                <td className="p-2 text-right font-mono">{toRupiah(r.nominal)}</td>
              </tr>
            ))}
            <tr className="font-bold bg-slate-50">
              <td colSpan="3" className="p-2 text-right">Total Tagihan</td>
              <td className="p-2 text-right font-mono text-[#E4002B]">{toRupiah(total)}</td>
            </tr>
          </tbody>
        </table>

        <div className="mt-8 flex justify-between items-end gap-6 text-xs">
          <div className="space-y-2">
            <p className="text-slate-600">Hormat kami,</p>
            <p className="font-semibold text-slate-800">{jabatan}</p>
            <div className="h-16 flex items-center">
              {ttdBase64 ? (
                <img src={ttdBase64} alt="TTD" className="max-h-16 object-contain" />
              ) : (
                <span className="text-[11px] text-slate-400 italic">(TTD)</span>
              )}
            </div>
            <p className="font-bold underline">{penandatangan || 'Nama Penandatangan'}</p>
          </div>

          <div className="text-center">
            {qrUrl && (
              <img src={qrUrl} alt="QR Finpay Indibiz" className="w-28 h-28 mx-auto border border-slate-200 p-1 rounded" />
            )}
            <p className="text-[10px] text-slate-600 mt-1 font-semibold">Scan Bayar Finpay</p>
            <p className="text-[9px] font-mono text-slate-400 break-all max-w-[160px]">{QR_TARGET_URL}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
