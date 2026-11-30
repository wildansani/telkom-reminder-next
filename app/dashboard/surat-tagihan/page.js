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
  
  // State Tagihan (Dynamic Rows)
  const [tagihanList, setTagihanList] = useState([
    { bulan: 'Agustus 2025', jumlah: '763000', keterangan: 'Pemakaian bulan Mei 2025' },
    { bulan: 'September 2025', jumlah: '763000', keterangan: 'Pemakaian bulan Juni 2025' },
    { bulan: 'Oktober 2025', jumlah: '777000', keterangan: 'Pemakaian bulan Juli 2025' },
  ]);
  
  // State Footer & Tanda Tangan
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
      if (res.ok) {
        setCustomers(json.data || []);
      }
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
      
      if (found.nominal) {
        setTagihanList([
          { 
            bulan: found.periode || 'Bulan Berjalan', 
            jumlah: String(found.nominal), 
            keterangan: found.produk || 'Pemakaian Indibiz' 
          }
        ]);
      }
    }
  };

  const handleAddRow = () => {
    setTagihanList([...tagihanList, { bulan: '', jumlah: '', keterangan: '' }]);
  };

  const handleRemoveRow = (index) => {
    const newList = [...tagihanList];
    newList.splice(index, 1);
    setTagihanList(newList);
  };

  const handleChangeRow = (index, field, value) => {
    const newList = [...tagihanList];
    newList[index][field] = value;
    setTagihanList(newList);
  };

  // Handle Upload Tanda Tangan (Konversi ke Base64)
  const handleUploadTtd = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      setTtdImage(evt.target.result);
    };
    reader.readAsDataURL(file);
  };

  const totalTagihan = tagihanList.reduce((acc, curr) => acc + (parseInt(String(curr.jumlah).replace(/\D/g, ''), 10) || 0), 0);

  const formatRupiah = (val) => {
    const num = parseInt(String(val).replace(/\D/g, ''), 10);
    if (isNaN(num)) return 'Rp 0';
    return 'Rp ' + num.toLocaleString('id-ID');
  };

  const handlePrint = () => {
    window.print();
  };

  if (!user) return null;

  return (
    <div className="bg-gray-100 min-h-screen pb-10 font-sans">
      {/* HEADER NON-PRINT */}
      <header className="bg-gradient-to-r from-[#E4002B] via-[#B80022] to-slate-900 text-white shadow-md print:hidden">
        <div className="max-w-5xl mx-auto p-4 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-black tracking-wide">AUTO SURAT TAGIHAN</h1>
            <p className="text-xs text-red-100">Format Resmi Telkom</p>
          </div>
          <Link href="/dashboard" className="text-xs bg-white text-[#E4002B] font-bold px-3 py-1.5 rounded hover:bg-gray-100 transition shadow">
            🔙 Menu Utama
          </Link>
        </div>
      </header>

      {/* FORM INPUT (NON-PRINT) */}
      <div className="max-w-5xl mx-auto p-4 mt-4 space-y-4 print:hidden">
        <div className="bg-white rounded-xl shadow p-5 space-y-4 border border-slate-200">
          <div className="border-b pb-3 flex justify-between items-center">
            <h3 className="font-bold text-gray-800 text-sm">📝 Input Data Surat</h3>
            <button onClick={handlePrint} className="bg-[#E4002B] hover:bg-[#B80022] text-white font-bold py-2 px-4 rounded-lg text-xs transition shadow">
              🖨️ Cetak / PDF
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#E4002B] mb-1">Pilih dari Master Pelanggan</label>
              <select
                value={selectedCustomerId}
                onChange={(e) => handleSelectCustomer(e.target.value)}
                className="w-full border-2 border-red-200 bg-red-50/40 rounded-lg p-2.5 text-xs font-bold text-gray-800 focus:border-[#E4002B] outline-none"
              >
                <option value="">-- Pilih Pelanggan --</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>{c.nama_pelanggan} ({c.nomor_layanan})</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Nomor Surat</label>
                <input type="text" value={nomorSurat} onChange={(e) => setNomorSurat(e.target.value)} className="w-full border rounded-lg p-2 text-xs focus:ring-2 focus:ring-[#E4002B] outline-none" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Tanggal Surat</label>
                <input type="date" value={tanggalSurat} onChange={(e) => setTanggalSurat(e.target.value)} className="w-full border rounded-lg p-2 text-xs focus:ring-2 focus:ring-[#E4002B] outline-none" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Nama Pelanggan</label>
              <input type="text" value={namaPelanggan} onChange={(e) => setNamaPelanggan(e.target.value)} className="w-full border rounded-lg p-2 text-xs font-bold focus:ring-2 focus:ring-[#E4002B] outline-none" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Nomor Layanan</label>
              <input type="text" value={nomorLayanan} onChange={(e) => setNomorLayanan(e.target.value)} className="w-full border rounded-lg p-2 text-xs font-mono focus:ring-2 focus:ring-[#E4002B] outline-none" />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-gray-600 mb-1">Alamat Pelanggan</label>
              <textarea value={alamat} onChange={(e) => setAlamat(e.target.value)} rows="2" className="w-full border rounded-lg p-2 text-xs focus:ring-2 focus:ring-[#E4002B] outline-none"></textarea>
            </div>
          </div>

          {/* Dynamic Table Input */}
          <div className="mt-4">
            <div className="flex justify-between items-center mb-2">
              <label className="block text-xs font-bold text-gray-800">📊 Rincian Tagihan</label>
              <button onClick={handleAddRow} className="text-xs bg-emerald-100 text-emerald-800 font-bold px-3 py-1 rounded-lg">+ Tambah Baris</button>
            </div>
            <table className="w-full text-left text-xs mb-4">
              <thead>
                <tr className="bg-gray-100">
                  <th className="p-2">Bulan Tagihan</th>
                  <th className="p-2">Jumlah (Rp)</th>
                  <th className="p-2">Keterangan</th>
                  <th className="p-2 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {tagihanList.map((row, idx) => (
                  <tr key={idx} className="border-b">
                    <td className="p-1"><input type="text" value={row.bulan} onChange={(e) => handleChangeRow(idx, 'bulan', e.target.value)} className="w-full border rounded p-1.5 text-xs" /></td>
                    <td className="p-1"><input type="number" value={row.jumlah} onChange={(e) => handleChangeRow(idx, 'jumlah', e.target.value)} className="w-full border rounded p-1.5 text-xs" /></td>
                    <td className="p-1"><input type="text" value={row.keterangan} onChange={(e) => handleChangeRow(idx, 'keterangan', e.target.value)} className="w-full border rounded p-1.5 text-xs" /></td>
                    <td className="p-1 text-center"><button onClick={() => handleRemoveRow(idx)} className="text-red-500 font-bold hover:text-red-700">Hapus</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t pt-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Batas Waktu Pembayaran</label>
              <input type="date" value={batasWaktu} onChange={(e) => setBatasWaktu(e.target.value)} className="w-full border rounded-lg p-2 text-xs focus:ring-2 focus:ring-[#E4002B] outline-none" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Nama PIC</label>
              <input type="text" value={namaPic} onChange={(e) => setNamaPic(e.target.value)} className="w-full border rounded-lg p-2 text-xs focus:ring-2 focus:ring-[#E4002B] outline-none" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">No. HP PIC</label>
              <input type="text" value={noPic} onChange={(e) => setNoPic(e.target.value)} className="w-full border rounded-lg p-2 text-xs focus:ring-2 focus:ring-[#E4002B] outline-none" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Nama Penandatangan (GM)</label>
              <input type="text" value={namaGm} onChange={(e) => setNamaGm(e.target.value)} className="w-full border rounded-lg p-2 text-xs focus:ring-2 focus:ring-[#E4002B] outline-none" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Jabatan Penandatangan</label>
              <input type="text" value={jabatanGm} onChange={(e) => setJabatanGm(e.target.value)} className="w-full border rounded-lg p-2 text-xs focus:ring-2 focus:ring-[#E4002B] outline-none" />
            </div>
            <div>
              <label className="block text-xs font-bold text-emerald-700 mb-1">Upload Tanda Tangan (Opsional)</label>
              <input type="file" accept="image/*" onChange={handleUploadTtd} className="w-full border rounded-lg p-1.5 text-xs bg-emerald-50 text-emerald-900 cursor-pointer" />
              {ttdImage && <span className="text-[10px] text-emerald-600 font-bold mt-1 block">✓ Tanda tangan siap dicetak</span>}
            </div>
          </div>
        </div>
      </div>

      {/* AREA HASIL PRINT */}
      <div className="max-w-[210mm] mx-auto bg-white p-[20mm] shadow-lg border print:shadow-none print:border-none print:p-0 print:m-0 mt-6 text-black print-container">
        
        {/* Kop Surat */}
        <div className="flex justify-end mb-6">
          <div className="text-right">
            <img src="/logo-telkom.png" alt="Telkom Indonesia" className="h-16 ml-auto object-contain" onError={(e) => { e.target.style.display = 'none'; }} />
            <p className="text-[10px] italic mt-1 font-serif text-gray-700">the world in your hand</p>
          </div>
        </div>

        {/* Header Surat */}
        <div className="mb-6 font-serif text-[13px] leading-relaxed">
          <p>Nomor : {nomorSurat}</p>
          <p className="mb-4">Cirebon, {new Date(tanggalSurat).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
          
          <p>Kepada Yth,</p>
          <p className="font-bold">{namaPelanggan || '[Nama Pelanggan]'}</p>
          <p className="uppercase">{alamat || '[Alamat Pelanggan]'}</p>
        </div>

        {/* Isi Surat */}
        <div className="font-serif text-[12px] leading-snug text-justify space-y-2">
          <p><span className="font-bold">Perihal : Penyelesaian Tunggakan Layanan Telkom dengan nomor {nomorLayanan || '[Nomor Layanan]'}</span></p>

          <p>
            Sebelumnya kami mengucapkan banyak terimakasih atas kepercayaan Bapak/Ibu/Saudara/i menggunakan fasilitas jasa telekomunikasi dari PT. Telekomunikasi Indonesia. Kami menyadari dikarenakan kesibukan Bapak/Ibu/Sdr/i sehingga belum melakukan pembayaran tagihan internet. Untuk itu kami beritahukan bahwa sampai dengan saat ini didalam aplikasi kami Bapak/Ibu/Sdr/i masih memiliki tunggakan layanan internet dengan rincian sebagai berikut :
          </p>

          {/* Tabel Tagihan */}
          <table className="w-full border-collapse border border-gray-400 my-4 text-[12px] font-sans">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-gray-400 p-1.5 text-center w-1/3">Bulan Tagihan</th>
                <th className="border border-gray-400 p-1.5 text-center w-1/3">Jumlah</th>
                <th className="border border-gray-400 p-1.5 text-center w-1/3">Keterangan</th>
              </tr>
            </thead>
            <tbody>
              {tagihanList.map((row, idx) => (
                <tr key={idx}>
                  <td className="border border-gray-400 p-1.5 text-center">{row.bulan}</td>
                  <td className="border border-gray-400 p-1.5 text-right">{formatRupiah(row.jumlah)}</td>
                  <td className="border border-gray-400 p-1.5">{row.keterangan}</td>
                </tr>
              ))}
              <tr className="bg-gray-50 font-bold">
                <td className="border border-gray-400 p-1.5 text-center">Total</td>
                <td className="border border-gray-400 p-1.5 text-right">{formatRupiah(totalTagihan)}</td>
                <td className="border border-gray-400 p-1.5"></td>
              </tr>
            </tbody>
          </table>
          <p className="text-[11px] italic">*Tagihan sudah termasuk Denda, Materai.</p>

          <p>
            Kami mengharapkan Bapak/Ibu/Sdr/i dapat meluangkan waktu untuk segera menyelesaikan pembayaran tunggakan layanan internet tersebut melalui Autodebet, ATM, Mobile Banking, Internet Banking dan SMS Banking. Pembayaran juga bisa dilakukan melalui gerai retail Indomaret, Alfamart dan channel e-commerce melalui Tokopedia, Shopee, Bukalapak, Gojek & LinkAja dan Plasa Telkom.
          </p>

          <p>
            Perlu kami sampaikan juga bahwa konsekuensi bagi pelanggan internet Telkom yang mempunyai tunggakan tagihan, diantaranya :
            <br />1. Adanya mekanisme blacklist (daftar hitam) pelanggan, sehingga permintaan pasang baru ulang tidak bisa dilayani.
            <br />2. Adanya biaya pendaftaran pasang baru Internet Telkom, untuk permintaan pasang baru kembali.
            <br />3. Adanya denda penalti Rp 1.000.000,- bagi pelanggan yang berhenti berlangganan sebelum satu tahun.
          </p>

          <p>
            Apabila sampai dengan batas waktu pembayaran <span className="font-bold">{new Date(batasWaktu).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</span> tunggakan Bapak / Ibu / Saudara (i) belum melakukan pembayaran, maka akan kami limpahkan kepada KUASA HUKUM untuk proses penanganan lebih lanjut.
          </p>

          <div className="flex justify-between items-start pt-2">
            <div>
              <p>Untuk informasi lebih lanjut dapat menghubungi pic : {namaPic} ({noPic}),</p>
              <p>Serta pembayaran lebih mudah dengan melakukan scan QR-Code disamping</p>
            </div>
            {/* QR Code disesuaikan dengan kotak hitam putih persis di foto */}
            <div className="border-none bg-white">
               <img src="https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=TelkomPayment" alt="QR Code" className="w-20 h-20 mix-blend-multiply grayscale contrast-200" />
            </div>
          </div>

          <p>
            Mohon diabaikan pemberitahuan ini, apabila Bapak/Ibu/Sdr/i telah menyelesaikan pembayaran tagihan sebelum surat ini diterima.
          </p>

          <p>
            Demikian disampaikan, atas perhatian dan pengertiannya kami ucapkan terimaksih.
          </p>
        </div>

        {/* Tanda Tangan Kiri Bawah */}
        <div className="mt-8 flex justify-start">
          <div className="text-left font-serif text-[13px]">
            <p className="font-bold">Hormat Kami,</p>
            <div className="h-16 flex items-center">
              {ttdImage ? (
                <img src={ttdImage} alt="Tanda Tangan" className="h-16 object-contain mix-blend-multiply" />
              ) : (
                <span className="font-['Brush_Script_MT',cursive] text-2xl text-gray-800 opacity-80">Nugroho</span>
              )}
            </div>
            <p className="font-bold underline mt-2">{namaGm}</p>
            <p>{jabatanGm}</p>
          </div>
        </div>

      </div>
      
      {/* CSS Print Khusus - Paksa Muat 1 Lembar A4 */}
      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          body { background-color: white !important; }
          @page { size: A4 portrait; margin: 10mm; }
          
          .print\\:hidden { display: none !important; }
          .print\\:shadow-none { box-shadow: none !important; }
          .print\\:border-none { border: none !important; }
          .print\\:p-0 { padding: 0 !important; }
          
          /* Trik memaksa 1 halaman: Skala konten agar pas */
          .print-container {
            transform: scale(0.88); /* Perkecil ukuran agar muat 1 halaman */
            transform-origin: top center;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            page-break-after: avoid;
          }
          
          /* Mencegah baris/tabel terpotong di tengah */
          table, tr, td, th, img { page-break-inside: avoid; }
        }
      `}} />
    </div>
  );
}

