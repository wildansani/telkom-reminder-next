'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import QRCode from 'qrcode';

const TARGET_QR_URL = 'https://live.finpay.id/widgetpg/001001/indibiz';

const formatRupiah = (val) => {
  const num = Number(String(val ?? 0).replace(/\D/g, '')) || 0;
  return 'Rp ' + num.toLocaleString('id-ID');
};

export default function SuratTagihanPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);

  // Header & info surat
  const [nomorSurat, setNomorSurat] = useState('TEL.01/EB.000/TML-1/2026');
  const [tanggalSurat, setTanggalSurat] = useState(() => new Date().toISOString().slice(0, 10));
  const [namaPelanggan, setNamaPelanggan] = useState('');
  const [alamatPelanggan, setAlamatPelanggan] = useState('');
  const [noLayanan, setNoLayanan] = useState('');
  const [penandatangan, setPenandatangan] = useState('');
  const [jabatan, setJabatan] = useState('Account Manager EBS');

  // Gambar dari folder public/ (ganti nama file sesuai isi folder public/)
  const [publicImageSrc, setPublicImageSrc] = useState('/banner-surat.png');

  // Rincian tagihan dinamis
  const [items, setItems] = useState([
    { periode: '', keterangan: 'Tagihan Layanan Indibiz', nominal: 0 },
  ]);

  // Upload TTD (Base64) & QR Code asli ke Finpay
  const [signatureBase64, setSignatureBase64] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');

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
    QRCode.toDataURL(TARGET_QR_URL, {
      width: 220,
      margin: 1,
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch((err) => console.error('Gagal generate QR:', err));
    return () => {
      active = false;
    };
  }, []);

  const addRow = () => {
    setItems((prev) => [...prev, { periode: '', keterangan: '', nominal: 0 }]);
  };

  const updateRow = (idx, field, value) => {
    setItems((prev) =>
      prev.map((row, i) =>
        i === idx
          ? { ...row, [field]: field === 'nominal' ? Number(String(value).replace(/\D/g, '')) || 0 : value }
          : row
      )
    );
  };

  const removeRow = (idx) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const handleSignatureUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSignatureBase64(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const totalTagihan = items.reduce((sum, r) => sum + (Number(r.nominal) || 0), 0);

  if (!user) return null;

  return (
    <div className="min-h-screen bg-slate-100 pb-12 print:bg-white print:pb-0">
      {/* Toolbar (disembunyikan saat cetak) */}
      <div className="bg-[#E4002B] text-white px-4 py-3 shadow print:hidden">
        <div className="max-w-5xl mx-auto flex flex-wrap justify-between items-center gap-3">
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="bg-white text-[#E4002B] text-xs font-bold px-3 py-1.5 rounded-lg">
              ← Dashboard
            </Link>
            <h1 className="text-sm md:text-base font-black">SURAT TAGIHAN RESMI</h1>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2 rounded-lg"
          >
            🖨️ Cetak / Simpan PDF (A4)
          </button>
        </div>
      </div>

      {/* Form Input (disembunyikan saat cetak) */}
      <div className="max-w-5xl mx-auto px-4 mt-5 space-y-4 print:hidden">
        <div className="bg-white rounded-xl shadow p-5 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Nomor Surat</label>
            <input
              type="text"
              value={nomorSurat}
              onChange={(e) => setNomorSurat(e.target.value)}
              className="w-full border rounded-lg p-2"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Tanggal Surat</label>
            <input
              type="date"
              value={tanggalSurat}
              onChange={(e) => setTanggalSurat(e.target.value)}
              className="w-full border rounded-lg p-2"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Path Gambar di public/ (misal /logo.png)</label>
            <input
              type="text"
              value={publicImageSrc}
              onChange={(e) => setPublicImageSrc(e.target.value)}
              className="w-full border rounded-lg p-2 font-mono"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Nama Pelanggan</label>
            <input
              type="text"
              value={namaPelanggan}
              onChange={(e) => setNamaPelanggan(e.target.value)}
              placeholder="PT / Instansi / Nama Pelanggan"
              className="w-full border rounded-lg p-2"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Nomor Layanan / SND</label>
            <input
              type="text"
              value={noLayanan}
              onChange={(e) => setNoLayanan(e.target.value)}
              placeholder="Contoh: 131234567890"
              className="w-full border rounded-lg p-2 font-mono"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Alamat Pelanggan</label>
            <input
              type="text"
              value={alamatPelanggan}
              onChange={(e) => setAlamatPelanggan(e.target.value)}
              placeholder="Alamat lengkap pelanggan"
              className="w-full border rounded-lg p-2"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Nama Penandatangan</label>
            <input
              type="text"
              value={penandatangan}
              onChange={(e) => setPenandatangan(e.target.value)}
              className="w-full border rounded-lg p-2"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Jabatan</label>
            <input
              type="text"
              value={jabatan}
              onChange={(e) => setJabatan(e.target.value)}
              className="w-full border rounded-lg p-2"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Upload Tanda Tangan (PNG/JPG)</label>
            <input
              type="file"
              accept="image/*"
              onChange={handleSignatureUpload}
              className="w-full border rounded-lg p-1.5 text-[11px]"
            />
          </div>
        </div>

        {/* Rincian Tagihan */}
        <div className="bg-white rounded-xl shadow p-5 space-y-3 text-xs">
          <div className="flex justify-between items-center">
            <h2 className="font-bold text-slate-800">Rincian Tagihan</h2>
            <button
              type="button"
              onClick={addRow}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-lg"
            >
              + Tambah Baris
            </button>
          </div>
          {items.map((row, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
              <input
                type="text"
                placeholder="Periode (misal: Nov 2026)"
                value={row.periode}
                onChange={(e) => updateRow(idx, 'periode', e.target.value)}
                className="sm:col-span-3 border rounded-lg p-2"
              />
              <input
                type="text"
                placeholder="Uraian / Keterangan"
                value={row.keterangan}
                onChange={(e) => updateRow(idx, 'keterangan', e.target.value)}
                className="sm:col-span-5 border rounded-lg p-2"
              />
              <input
                type="number"
                placeholder="Nominal"
                value={row.nominal || ''}
                onChange={(e) => updateRow(idx, 'nominal', e.target.value)}
                className="sm:col-span-3 border rounded-lg p-2 font-mono"
              />
              <button
                type="button"
                onClick={() => removeRow(idx)}
                className="sm:col-span-1 bg-rose-100 text-rose-700 font-bold py-2 rounded-lg"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Lembar Cetak A4 */}
      <div className="max-w-[210mm] mx-auto mt-6 bg-white shadow-lg p-8 text-slate-900 print:shadow-none print:mt-0 print:p-6">
        {/* Kop Kanan + Gambar dari public/ ukuran lebih besar */}
        <div className="flex justify-between items-start gap-4 border-b-2 border-[#E4002B] pb-4">
          <div className="flex items-center">
            {publicImageSrc && (
              <img
                src={publicImageSrc}
                alt="Lampiran Publik"
                className="w-44 h-28 md:w-52 md:h-32 object-contain"
              />
            )}
          </div>
          <div className="text-right">
            <p className="text-xl font-black tracking-tight text-[#E4002B]">TELKOM INDONESIA</p>
            <p className="text-xs font-semibold text-slate-700">Enterprise & Business Service</p>
            <p className="text-[11px] text-slate-500 mt-1">No: {nomorSurat}</p>
            <p className="text-[11px] text-slate-500">Tanggal: {tanggalSurat}</p>
          </div>
        </div>

        {/* Tujuan & Data Pelanggan */}
        <div className="mt-5 text-xs space-y-1">
          <p className="font-bold">Kepada Yth.</p>
          <p className="font-black text-sm">{namaPelanggan || 'NAMA PELANGGAN'}</p>
          <p className="text-slate-700">{alamatPelanggan || 'Alamat pelanggan'}</p>
          {noLayanan && <p className="font-mono text-[11px] text-slate-600">No. Layanan: {noLayanan}</p>}
        </div>

        {/* Tabel Tagihan */}
        <table className="w-full mt-5 border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 border-y border-slate-300">
              <th className="p-2 text-left">No</th>
              <th className="p-2 text-left">Periode</th>
              <th className="p-2 text-left">Keterangan</th>
              <th className="p-2 text-right">Nominal</th>
            </tr>
          </thead>
          <tbody>
            {items.map((row, idx) => (
              <tr key={idx} className="border-b border-slate-200">
                <td className="p-2">{idx + 1}</td>
                <td className="p-2">{row.periode || '-'}</td>
                <td className="p-2">{row.keterangan || '-'}</td>
                <td className="p-2 text-right font-mono">{formatRupiah(row.nominal)}</td>
              </tr>
            ))}
            <tr className="font-bold bg-slate-50">
              <td colSpan="3" className="p-2 text-right">Total Tagihan</td>
              <td className="p-2 text-right font-mono text-[#E4002B]">{formatRupiah(totalTagihan)}</td>
            </tr>
          </tbody>
        </table>

        {/* QR Code Asli ke Finpay + TTD Kiri Bawah */}
        <div className="mt-8 flex justify-between items-end gap-6 text-xs">
          <div className="space-y-2">
            <p className="text-slate-600">Hormat kami,</p>
            <p className="font-semibold text-slate-800">{jabatan}</p>
            <div className="h-16 flex items-center">
              {signatureBase64 ? (
                <img src={signatureBase64} alt="Tanda Tangan" className="max-h-16 object-contain" />
              ) : (
                <span className="text-[11px] text-slate-400 italic">(TTD)</span>
              )}
            </div>
            <p className="font-bold underline">{penandatangan || 'Nama Penandatangan'}</p>
          </div>

          <div className="text-center">
            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt="QR Pembayaran Finpay Indibiz"
                className="w-28 h-28 mx-auto border border-slate-200 p-1 rounded"
              />
            )}
            <p className="text-[10px] text-slate-600 mt-1 font-semibold">Scan Bayar / Portal Finpay</p>
            <p className="text-[9px] font-mono text-slate-400 break-all max-w-[160px]">{TARGET_QR_URL}</p>
          </div>
        </div>
      </div>
    </div>
  );
}


