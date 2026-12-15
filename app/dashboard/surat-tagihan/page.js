'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function SuratTagihanPage() {
  const [user, setUser] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');

  // State Data Surat
  const [nomorSurat, setNomorSurat] = useState('C.Tel./CBN/YN.000/ T2W-0H000000/2025');
  const [tanggalSurat, setTanggalSurat] = useState(new Date().toISOString().slice(0, 10));
  const [namaPelanggan, setNamaPelanggan] = useState('');
  const [alamat, setAlamat] = useState('');
  const [nomorLayanan, setNomorLayanan] = useState('');
  
  // State Tagihan Dinamis
  const [tagihanList, setTagihanList] = useState([
    { bulan: 'Agustus 2025', jumlah: '0', keterangan: 'Pemakaian bulan Mei 2025' },
    { bulan: '9/1/2025', jumlah: '10000', keterangan: 'Pemakaian bulan Juni 2025' },
    { bulan: 'Oktober 2025', jumlah: '429570', keterangan: 'Pemakaian bulan Juli 2025' },
  ]);

  // State Footer
  const [batasWaktu, setBatasWaktu] = useState(new Date().toISOString().slice(0, 10));
  const [namaPic, setNamaPic] = useState('Shokikh');
  const [noPic, setNoPic] = useState('085137634949');
  const [namaGm, setNamaGm] = useState('Nugroho Setio Budi');
  const [jabatanGm, setJabatanGm] = useState('GM Witel Priangan Timur');
  const [ttdImage, setTtdImage] = useState('');

  const router = useRouter();

  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    if (!savedUser) {
      router.push('/login');
    } else {
      const parsedUser = JSON.parse(savedUser);
      setUser(parsedUser);
      fetchCustomers(parsedUser.id);
    }
  }, []);

  const fetchCustomers = async (userId) => {
    try {
      const res = await fetch(`/api/indibiz?userId=${userId}&mode=table&limit=10000`);
      const json = await res.json();
      if (res.ok) setCustomers(json.data || []);
    } catch (err) {
      console.error('Gagal memuat pelanggan:', err);
    }
  };

  const handleSelectCustomer = (custId) => {
    setSelectedCustomerId(custId);
    const found = customers.find((c) => String(c.id) === String(custId));
    if (found) {
      setNamaPelanggan(found.nama_pelanggan || '');
      setNomorLayanan(found.nomor_layanan || '');
      setAlamat(found.alamat || '');
    }
  };

  const handleAddRow = () => setTagihanList([...tagihanList, { bulan: '', jumlah: '', keterangan: '' }]);
  const handleRemoveRow = (idx) => { const newList = [...tagihanList]; newList.splice(idx, 1); setTagihanList(newList); };
  const handleChangeRow = (idx, field, value) => { const newList = [...tagihanList]; newList[idx][field] = value; setTagihanList(newList); };

  const handleUploadTtd = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => setTtdImage(evt.target.result);
    reader.readAsDataURL(file);
  };

  const totalTagihan = tagihanList.reduce((acc, curr) => acc + (parseInt(String(curr.jumlah).replace(/\D/g, ''), 10) || 0), 0);

  const formatRupiah = (val) => {
    const num = parseInt(String(val).replace(/\D/g, ''), 10);
    if (isNaN(num) || num === 0) return '-';
    return 'Rp ' + num.toLocaleString('id-ID');
  };

  const handlePrint = () => window.print();

  if (!user) return null;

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
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-[#ff1e2d] via-[#a8000a] to-[#0B192C] flex flex-col justify-between text-white selection:bg-white selection:text-[#990009] pb-12 print:bg-white print:text-black print:overflow-visible print:pb-0">
      {/* Ambient Wallpaper Glow ala macOS */}
      <div className="pointer-events-none absolute -top-36 -left-36 h-[28rem] w-[28rem] rounded-full bg-[#ff4d58]/35 blur-3xl print:hidden" />
      <div className="pointer-events-none absolute top-1/4 -right-32 h-[30rem] w-[30rem] rounded-full bg-[#7a0007]/55 blur-3xl print:hidden" />
      <div className="pointer-events-none absolute -bottom-40 left-1/4 h-[28rem] w-[28rem] rounded-full bg-[#0B192C]/85 blur-3xl print:hidden" />

      {/* macOS Top Menu Bar (NON-PRINT) */}
      <header className="relative z-30 sticky top-0 px-3 sm:px-6 pt-3 print:hidden">
        <div className="max-w-5xl mx-auto rounded-2xl bg-black/30 backdrop-blur-2xl border border-white/20 px-4 py-2.5 flex flex-wrap justify-between items-center gap-3 shadow-[0_10px_30px_rgba(0,0,0,0.35)]">
          <div className="flex items-center gap-3">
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
              <span className="font-black tracking-tight text-white">AUTO SURAT TAGIHAN</span>
              <span className="text-white/35">/</span>
              <span className="text-rose-100/80 font-medium">Format Resmi Telkom</span>
            </div>

            <Link
              href="/dashboard"
              className="text-xs bg-white/15 hover:bg-white text-white hover:text-[#990009] border border-white/25 font-extrabold px-3 py-1.5 rounded-xl transition"
            >
              &lt;- Menu Utama
            </Link>
          </div>

          <button
            type="button"
            onClick={handlePrint}
            className="bg-white hover:bg-rose-50 text-[#990009] font-black py-2 px-4 rounded-xl text-xs transition shadow-md cursor-pointer"
          >
            Cetak / PDF
          </button>
        </div>
      </header>

      {/* FORM INPUT (NON-PRINT) */}
      <div className="relative z-10 max-w-5xl w-full mx-auto px-3 sm:px-6 mt-5 space-y-4 print:hidden">
        <div className="rounded-[24px] bg-white/12 backdrop-blur-2xl border border-white/20 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.45)] p-5 space-y-4">
          <div className="border-b border-white/15 pb-3 flex justify-between items-center">
            <h3 className="font-black text-white text-sm">Input Data Surat</h3>
            <button
              type="button"
              onClick={handlePrint}
              className="bg-white hover:bg-rose-50 text-[#990009] font-black py-2 px-4 rounded-xl text-xs transition shadow cursor-pointer"
            >
              Cetak / PDF
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-extrabold text-amber-200 mb-1">
                Pilih dari Master Pelanggan
              </label>
              <select
                value={selectedCustomerId}
                onChange={(e) => handleSelectCustomer(e.target.value)}
                className="w-full border border-white/25 bg-black/35 rounded-xl p-2.5 text-xs font-bold text-white focus:border-white outline-none"
              >
                <option value="" className="bg-[#0B192C] text-white">
                  -- Pilih Pelanggan --
                </option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id} className="bg-[#0B192C] text-white">
                    {c.nama_pelanggan} ({c.nomor_layanan})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-rose-100/85 mb-1">
                  Nomor Surat
                </label>
                <input
                  type="text"
                  value={nomorSurat}
                  onChange={(e) => setNomorSurat(e.target.value)}
                  className="w-full bg-black/30 border border-white/20 text-white rounded-xl p-2 text-xs focus:border-white outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-rose-100/85 mb-1">
                  Tanggal Surat
                </label>
                <input
                  type="date"
                  value={tanggalSurat}
                  onChange={(e) => setTanggalSurat(e.target.value)}
                  className="w-full bg-black/30 border border-white/20 text-white font-mono rounded-xl p-2 text-xs focus:border-white outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-rose-100/85 mb-1">
                Nama Pelanggan
              </label>
              <input
                type="text"
                value={namaPelanggan}
                onChange={(e) => setNamaPelanggan(e.target.value)}
                className="w-full bg-black/30 border border-white/20 text-white rounded-xl p-2 text-xs font-bold focus:border-white outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-rose-100/85 mb-1">
                Nomor Layanan
              </label>
              <input
                type="text"
                value={nomorLayanan}
                onChange={(e) => setNomorLayanan(e.target.value)}
                className="w-full bg-black/30 border border-white/20 text-white rounded-xl p-2 text-xs font-mono focus:border-white outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-rose-100/85 mb-1">
                Alamat Pelanggan
              </label>
              <textarea
                value={alamat}
                onChange={(e) => setAlamat(e.target.value)}
                rows="2"
                className="w-full bg-black/30 border border-white/20 text-white rounded-xl p-2 text-xs focus:border-white outline-none"
              />
            </div>
          </div>

          <div className="mt-4">
            <div className="flex justify-between items-center mb-2">
              <label className="block text-xs font-black text-white">Rincian Tagihan</label>
              <button
                type="button"
                onClick={handleAddRow}
                className="text-xs bg-emerald-500/85 hover:bg-emerald-500 border border-emerald-200/40 text-white font-black px-3 py-1.5 rounded-xl transition cursor-pointer"
              >
                + Tambah Baris
              </button>
            </div>
            <div className="overflow-x-auto rounded-xl border border-white/15">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-black/35 text-rose-100">
                    <th className="p-2.5 border border-white/10">Bulan Tagihan</th>
                    <th className="p-2.5 border border-white/10">Jumlah (Rp)</th>
                    <th className="p-2.5 border border-white/10">Keterangan</th>
                    <th className="p-2.5 border border-white/10 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {tagihanList.map((row, idx) => (
                    <tr key={idx} className="border-b border-white/10 bg-black/20">
                      <td className="p-1.5 border border-white/10">
                        <input
                          type="text"
                          value={row.bulan}
                          onChange={(e) => handleChangeRow(idx, 'bulan', e.target.value)}
                          className="w-full bg-black/30 border border-white/20 text-white rounded-lg p-1.5 text-xs outline-none focus:border-white"
                        />
                      </td>
                      <td className="p-1.5 border border-white/10">
                        <input
                          type="number"
                          value={row.jumlah}
                          onChange={(e) => handleChangeRow(idx, 'jumlah', e.target.value)}
                          className="w-full bg-black/30 border border-white/20 text-white font-mono rounded-lg p-1.5 text-xs outline-none focus:border-white"
                        />
                      </td>
                      <td className="p-1.5 border border-white/10">
                        <input
                          type="text"
                          value={row.keterangan}
                          onChange={(e) => handleChangeRow(idx, 'keterangan', e.target.value)}
                          className="w-full bg-black/30 border border-white/20 text-white rounded-lg p-1.5 text-xs outline-none focus:border-white"
                        />
                      </td>
                      <td className="p-1.5 border border-white/10 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(idx)}
                          className="text-rose-200 hover:text-white bg-black/35 hover:bg-rose-600/70 border border-white/15 px-2.5 py-1 rounded-lg font-bold text-[11px] transition cursor-pointer"
                        >
                          Hapus
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-white/15 pt-4">
            <div>
              <label className="block text-xs font-semibold text-rose-100/85 mb-1">
                Batas Waktu Pembayaran
              </label>
              <input
                type="date"
                value={batasWaktu}
                onChange={(e) => setBatasWaktu(e.target.value)}
                className="w-full bg-black/30 border border-white/20 text-white font-mono rounded-xl p-2 text-xs focus:border-white outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-rose-100/85 mb-1">
                Nama PIC
              </label>
              <input
                type="text"
                value={namaPic}
                onChange={(e) => setNamaPic(e.target.value)}
                className="w-full bg-black/30 border border-white/20 text-white rounded-xl p-2 text-xs focus:border-white outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-rose-100/85 mb-1">
                No. HP PIC
              </label>
              <input
                type="text"
                value={noPic}
                onChange={(e) => setNoPic(e.target.value)}
                className="w-full bg-black/30 border border-white/20 text-white font-mono rounded-xl p-2 text-xs focus:border-white outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-rose-100/85 mb-1">
                Nama Penandatangan (GM)
              </label>
              <input
                type="text"
                value={namaGm}
                onChange={(e) => setNamaGm(e.target.value)}
                className="w-full bg-black/30 border border-white/20 text-white rounded-xl p-2 text-xs focus:border-white outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-rose-100/85 mb-1">
                Jabatan Penandatangan
              </label>
              <input
                type="text"
                value={jabatanGm}
                onChange={(e) => setJabatanGm(e.target.value)}
                className="w-full bg-black/30 border border-white/20 text-white rounded-xl p-2 text-xs focus:border-white outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold text-emerald-300 mb-1">
                Upload Tanda Tangan
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={handleUploadTtd}
                className="w-full bg-black/30 border border-emerald-300/35 rounded-xl p-1.5 text-xs text-emerald-200 cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>

      {/* AREA CETAK (PRINT) */}
      <div
        className="relative z-10 max-w-[210mm] mx-auto bg-white p-[20mm] shadow-2xl border border-white/30 rounded-2xl print:rounded-none print:shadow-none print:border-none print:p-[10mm] print:m-0 mt-5 text-black print-container print:h-[297mm] print:overflow-hidden"
        style={{ fontFamily: '"Times New Roman", Times, serif' }}
      >
        {/* Kop Surat */}
        <div className="flex justify-end mb-4">
          <div className="text-right">
            <img
              src="/logo-telkom.png"
              alt="Telkom Indonesia"
              className="h-20 ml-auto object-contain"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          </div>
        </div>

        {/* Header Surat */}
        <div className="mb-4 text-[12px] leading-snug">
          <p>Nomor : {nomorSurat}</p>
          <p className="mb-4">
            Cirebon,{' '}
            {new Date(tanggalSurat).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </p>

          <p>Kepada Yth,</p>
          <p className="font-bold">{namaPelanggan || '[Nama Pelanggan]'}</p>
          <p className="uppercase">{alamat || '[Alamat Pelanggan]'}</p>
        </div>

        {/* Isi Surat */}
        <div className="text-[11.5px] leading-snug text-justify space-y-2">
          <p>
            <span className="font-bold">
              Perihal : Penyelesaian Tunggakan Layanan Telkom dengan nomor{' '}
              {nomorLayanan || '[Nomor Layanan]'}
            </span>
          </p>

          <p>
            Sebelumnya kami mengucapkan banyak terimakasih atas kepercayaan Bapak/Ibu/Saudara/i
            menggunakan fasilitas jasa telekomunikasi dari PT. Telekomunikasi Indonesia. Kami
            menyadari dikarenakan kesibukan Bapak/Ibu/Sdr/i sehingga belum melakukan pembayaran
            tagihan internet. Untuk itu kami beritahukan bahwa sampai dengan saat ini didalam aplikasi
            kami Bapak/Ibu/Sdr/i masih memiliki tunggakan layanan internet dengan rincian sebagai
            berikut :
          </p>

          {/* Tabel Tagihan */}
          <table className="w-full border-collapse border border-black my-2 text-[11px]">
            <thead>
              <tr>
                <th className="border border-black p-1 text-center font-bold w-1/3">
                  Bulan Tagihan
                </th>
                <th className="border border-black p-1 text-center font-bold w-1/3">Jumlah</th>
                <th className="border border-black p-1 text-center font-bold w-1/3">Keterangan</th>
              </tr>
            </thead>
            <tbody>
              {tagihanList.map((row, idx) => (
                <tr key={idx}>
                  <td className="border border-black p-1 text-center">{row.bulan}</td>
                  <td className="border border-black p-1 text-right">
                    {formatRupiah(row.jumlah)}
                  </td>
                  <td className="border border-black p-1 text-left">{row.keterangan}</td>
                </tr>
              ))}
              <tr className="font-bold">
                <td className="border border-black p-1 text-center">Total</td>
                <td className="border border-black p-1 text-right">
                  {formatRupiah(totalTagihan)}
                </td>
                <td className="border border-black p-1"></td>
              </tr>
            </tbody>
          </table>
          <p className="text-[10px] italic mb-2">*Tagihan sudah termasuk Denda, Materai.</p>

          <p>
            Kami mengharapkan Bapak/Ibu/Sdr/i dapat meluangkan waktu untuk segera menyelesaikan
            pembayaran tunggakan layanan internet tersebut melalui Autodebet, ATM, Mobile Banking,
            Internet Banking dan SMS Banking. Pembayaran juga bisa dilakukan melalui gerai retail
            Indomaret, Alfamart dan channel e-commerce melalui Tokopedia, Shopee, Bukalapak, Gojek
            &amp; LinkAja dan Plasa Telkom.
          </p>

          <p>
            Perlu kami sampaikan juga bahwa konsekuensi bagi pelanggan internet Telkom yang
            mempunyai tunggakan tagihan, diantaranya :
            <br />
            1. Adanya mekanisme blacklist (daftar hitam) pelanggan, sehingga permintaan pasang baru
            ulang tidak bisa dilayani.
            <br />
            2. Adanya biaya pendaftaran pasang baru Internet Telkom, untuk permintaan pasang baru
            kembali.
            <br />
            3. Adanya denda penalti Rp 1.000.000,- bagi pelanggan yang berhenti berlangganan
            sebelum satu tahun.
          </p>

          <p>
            Apabila sampai dengan batas waktu pembayaran{' '}
            <span className="font-bold">
              {new Date(batasWaktu).toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </span>{' '}
            tunggakan Bapak / Ibu / Saudara (i) belum melakukan pembayaran, maka akan kami limpahkan
            kepada KUASA HUKUM untuk proses penanganan lebih lanjut.
          </p>

          <div className="flex justify-between items-start pt-2">
            <div>
              <p>
                Untuk informasi lebih lanjut dapat menghubungi pic : {namaPic} ({noPic}),
              </p>
              <p>Serta pembayaran lebih mudah dengan melakukan scan QR-Code disamping</p>
            </div>
            {/* QR CODE FINPAY */}
            <div className="bg-white">
              <img
                src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https%3A%2F%2Flive.finpay.id%2Fwidgetpg%2F001001%2Findibiz"
                alt="QR Code Pembayaran Finpay"
                className="w-[90px] h-[90px] object-contain"
              />
            </div>
          </div>

          <p>
            Mohon diabaikan pemberitahuan ini, apabila Bapak/Ibu/Sdr/i telah menyelesaikan
            pembayaran tagihan sebelum surat ini diterima.
          </p>

          <p>
            Demikian disampaikan, atas perhatian dan pengertiannya kami ucapkan terimaksih.
          </p>
        </div>

        {/* Tanda Tangan Kiri Bawah */}
        <div className="mt-4 flex justify-start">
          <div className="text-left text-[12.5px]">
            <p className="font-bold mb-2">Hormat Kami,</p>

            {/* Area Tanda Tangan & Nama Overlap */}
            <div className="relative w-56 pt-4 pb-0">
              {/* Gambar Tanda Tangan di atas nama (Overlap) */}
              <div className="absolute top-[-10px] left-0 z-20 pointer-events-none mix-blend-multiply">
                {ttdImage ? (
                  <img
                    src={ttdImage}
                    alt="Tanda Tangan"
                    className="h-20 object-contain -ml-4"
                  />
                ) : (
                  <span className="font-['Brush_Script_MT',cursive] text-3xl text-gray-800 opacity-60 -rotate-12 block mt-2 ml-2">
                    Ttd
                  </span>
                )}
              </div>

              {/* Nama & Jabatan di bawah (diberi z-10 agar teks tetap terbaca) */}
              <div className="relative z-10 pt-4">
                <p className="font-bold underline">{namaGm}</p>
                <p>{jabatanGm}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* CSS Print Khusus */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
        @media print {
          body { background-color: white !important; }
          @page { size: A4; margin: 15mm; }
          .print\\:hidden { display: none !important; }
          .print\\:shadow-none { box-shadow: none !important; }
          .print\\:border-none { border: none !important; }
          .print\\:p-0 { padding: 0 !important; }
          .print-container { width: 100% !important; max-width: 100% !important; }
        }
      `,
        }}
      />
    </div>
  );
}
