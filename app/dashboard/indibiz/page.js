'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function IndibizBillingPage() {
  const [user, setUser] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  // State Generator Chat Cepat
  const defaultPeriode = new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  const currentHour = new Date().getHours();
  const autoGreeting = currentHour < 11 ? 'Selamat Pagi' : currentHour < 15 ? 'Selamat Siang' : currentHour < 18 ? 'Selamat Sore' : 'Selamat Malam';

  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [greeting, setGreeting] = useState(autoGreeting);
  const [genNomorLayanan, setGenNomorLayanan] = useState('');
  const [genNamaPelanggan, setGenNamaPelanggan] = useState('');
  const [genNoWa, setGenNoWa] = useState('');
  const [genPeriode, setGenPeriode] = useState(defaultPeriode);
  const [genNominal, setGenNominal] = useState('0');
  const [editableMessage, setEditableMessage] = useState('');

  // State Form Manual
  const [newNomor, setNewNomor] = useState('');
  const [newNama, setNewNama] = useState('');
  const [newWa, setNewWa] = useState('');
  const [newNominal, setNewNominal] = useState('');
  
  // State Pencarian Dropdown
  const [dropdownSearch, setDropdownSearch] = useState('');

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

    const scriptXlsx = document.createElement('script');
    scriptXlsx.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
    document.body.appendChild(scriptXlsx);
  }, []);

  const fetchCustomers = async (userId) => {
    try {
      const res = await fetch(`/api/indibiz?userId=${userId}`);
      const result = await res.json();
      if (res.ok) setCustomers(result.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const formatRupiah = (angka) => {
    const num = parseInt(String(angka).replace(/\D/g, ''), 10);
    if (isNaN(num)) return 'Rp 0';
    return 'Rp ' + num.toLocaleString('id-ID');
  };

  // GENERATOR TEMPLATE CHAT
  useEffect(() => {
    const formattedTotal = formatRupiah(genNominal);
    const msg = `${greeting} ${genNamaPelanggan}
Yth. Bapak/Ibu 
Mohon izin melakukan tindak lanjut pengingat pembayaran tagihan layanan Indibiz. Berdasarkan pengecekan pada sistem kami, saat ini belum terdapat catatan pembayaran untuk nomor layanan [${genNomorLayanan}] a.n [${genNamaPelanggan}] dengan rincian sebagai berikut:
Periode Tagihan: ${genPeriode}
Total Tagihan: ${formattedTotal}

Izin mengingatkan dan mengonfirmasi kembali terkait rencana pembayaran tagihan tersebut ya Pak/Bu. Apabila sudah melakukan pembayaran, mohon abaikan pesan ini atau dapat mengirimkan bukti transfernya.

Terima kasih.

Billing Telkom Priangan Timur`;

    setEditableMessage(msg);
  }, [greeting, genNomorLayanan, genNamaPelanggan, genPeriode, genNominal]);

  const handleSelectCustomer = (custId) => {
    setSelectedCustomerId(custId);
    const found = customers.find((c) => String(c.id) === String(custId));
    if (found) {
      setGenNomorLayanan(found.nomor_layanan);
      setGenNamaPelanggan(found.nama_pelanggan);
      setGenNoWa(found.no_wa || '');
      setGenNominal(String(found.nominal || 0));
    }
  };

  // SIMPAN PERUBAHAN NOMINAL KE DATABASE
  const handleSaveNominal = async () => {
    if (!selectedCustomerId) return alert('Pilih pelanggan terlebih dahulu!');
    setIsLoading(true);
    
    const found = customers.find((c) => String(c.id) === String(selectedCustomerId));
    try {
      await fetch('/api/indibiz', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: found.id,
          nomorLayanan: genNomorLayanan,
          namaPelanggan: genNamaPelanggan,
          noWa: genNoWa,
          nominal: parseInt(String(genNominal).replace(/\D/g, ''), 10) || 0,
          statusChat: found.status_chat || 'BELUM_CHAT'
        }),
      });
      alert('✅ Nominal tagihan berhasil diperbarui!');
      fetchCustomers(user.id);
    } catch (err) {
      alert('❌ Gagal menyimpan: ' + err.message);
    }
    setIsLoading(false);
  };

  // KIRIM WA & TANDAI SUDAH CHAT
  const handleOpenWhatsApp = async () => {
    if (!selectedCustomerId) return alert('Pilih pelanggan terlebih dahulu!');
    
    const found = customers.find((c) => String(c.id) === String(selectedCustomerId));
    
    // 1. Update status ke SUDAH_CHAT dan simpan nominal
    try {
      await fetch('/api/indibiz', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: found.id,
          nomorLayanan: genNomorLayanan,
          namaPelanggan: genNamaPelanggan,
          noWa: genNoWa,
          nominal: parseInt(String(genNominal).replace(/\D/g, ''), 10) || 0,
          statusChat: 'SUDAH_CHAT'
        }),
      });
      fetchCustomers(user.id);
    } catch (err) {
      console.error(err);
    }

    // 2. Buka WhatsApp
    let waPhone = String(genNoWa).split(/[;, ]/)[0].replace(/\D/g, '');
    if (waPhone.startsWith('0')) waPhone = '62' + waPhone.slice(1);

    const encodedText = encodeURIComponent(editableMessage);
    const waUrl = waPhone ? `https://wa.me/${waPhone}?text=${encodedText}` : `https://wa.me/?text=${encodedText}`;
    window.open(waUrl, '_blank');
  };

  // UBAH STATUS MANUAL DI TABEL (misal: tandai LUNAS)
  const handleStatusChange = async (cust, newStatus) => {
    try {
      await fetch('/api/indibiz', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: cust.id,
          nomorLayanan: cust.nomor_layanan,
          namaPelanggan: cust.nama_pelanggan,
          noWa: cust.no_wa || '',
          nominal: cust.nominal || 0,
          statusChat: newStatus,
        }),
      });
      fetchCustomers(user.id);
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddManual = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const res = await fetch('/api/indibiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id, nomorLayanan: newNomor, namaPelanggan: newNama, noWa: newWa,
          nominal: parseInt(String(newNominal).replace(/\D/g, ''), 10) || 0,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        alert('✅ Berhasil disimpan!');
        setNewNomor(''); setNewNama(''); setNewWa(''); setNewNominal('');
        fetchCustomers(user.id);
      } else {
        alert('❌ GAGAL: ' + data.message);
      }
    } catch (err) {
      alert('❌ ERROR JARINGAN: ' + err.message);
    }
    setIsLoading(false);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file || !window.XLSX) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      setIsLoading(true);
      try {
        const bstr = evt.target.result;
        const wb = window.XLSX.read(bstr, { type: 'binary' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        
        const rawData = window.XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
        
        const validData = rawData.filter(row => {
          const snd = String(row[0] || '').trim();
          const nama = String(row[1] || '').trim();
          return snd.length > 5 && nama.length > 2 && !nama.includes('Nama Pelanggan');
        });

        if (validData.length === 0) {
          alert('⚠️ Tidak ada data valid di Excel.');
          e.target.value = '';
          setIsLoading(false);
          return;
        }

        const items = validData.map(row => ({
          nomorLayanan: String(row[0] || '').trim(),
          namaPelanggan: String(row[1] || '').trim(),
          noWa: String(row[2] || '').trim(),
          nominal: 0
        }));

        alert(`Membaca ${items.length} data valid. Mengirim ke server...`);

        const res = await fetch('/api/indibiz', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: user.id, items }),
        });

        const data = await res.json();
        if (res.ok) {
          alert(`🚀 Sukses! ${data.count} data berhasil disimpan.`);
          fetchCustomers(user.id);
        } else {
          alert('❌ GAGAL: ' + data.message);
        }
      } catch (err) {
        alert('❌ ERROR: ' + err.message);
      }
      setIsLoading(false);
      e.target.value = '';
    };
    reader.readAsBinaryString(file);
  };

  const handleClearAll = async () => {
    if (!confirm('Hapus semua data?')) return;
    await fetch(`/api/indibiz?clearAllUserId=${user.id}`, { method: 'DELETE' });
    fetchCustomers(user.id);
  };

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
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-[#ff1e2d] via-[#a8000a] to-[#0B192C] flex flex-col justify-between text-white selection:bg-white selection:text-[#990009] pb-12">
      {/* Ambient Wallpaper Glow ala macOS */}
      <div className="pointer-events-none absolute -top-36 -left-36 h-[28rem] w-[28rem] rounded-full bg-[#ff4d58]/35 blur-3xl" />
      <div className="pointer-events-none absolute top-1/4 -right-32 h-[30rem] w-[30rem] rounded-full bg-[#7a0007]/55 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 left-1/4 h-[28rem] w-[28rem] rounded-full bg-[#0B192C]/85 blur-3xl" />

      <div className="relative z-10">
        {/* macOS Top Menu Bar */}
        <header className="sticky top-0 z-30 px-3 sm:px-6 pt-3">
          <div className="max-w-6xl mx-auto rounded-2xl bg-black/30 backdrop-blur-2xl border border-white/20 px-4 py-2.5 flex flex-wrap justify-between items-center gap-3 shadow-[0_10px_30px_rgba(0,0,0,0.35)]">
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
                <span className="font-black tracking-tight text-white">
                  INDIBIZ BILLING REMINDER
                </span>
                <span className="text-white/35">/</span>
                <span className="text-rose-100/80 font-medium">
                  Auto Chat Generator • Billing Telkom Priangan Timur
                </span>
              </div>

              <Link
                href="/dashboard"
                className="text-xs bg-white/15 hover:bg-white text-white hover:text-[#990009] border border-white/25 font-extrabold px-3 py-1.5 rounded-xl transition"
              >
                &lt;- Menu Utama
              </Link>
            </div>

            <span className="text-xs bg-black/30 border border-white/15 text-rose-100 px-3 py-1 rounded-full font-bold hidden sm:inline">
              {user.nama_lengkap}
            </span>
          </div>
        </header>

        <div className="max-w-6xl mx-auto px-3 sm:px-6 space-y-6 mt-5">
          {/* Generator Chat */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-[24px] bg-white/12 backdrop-blur-2xl border border-white/20 shadow-[0_16px_40px_-14px_rgba(0,0,0,0.45)] p-5 space-y-4">
              <div className="border-b border-white/15 pb-3">
                <h3 className="font-black text-white text-sm">Generator Chat Pengingat</h3>
                <p className="text-[11px] text-rose-100/80 mt-0.5">
                  Pilih pelanggan, isi nominal tagihan, lalu simpan atau kirim.
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-extrabold text-amber-200 mb-1">
                    1. Pilih Pelanggan
                  </label>
                  <input
                    type="text"
                    placeholder="Ketik nama / nomor layanan untuk mencari..."
                    value={dropdownSearch}
                    onChange={(e) => setDropdownSearch(e.target.value)}
                    className="w-full bg-black/30 border border-white/20 text-white placeholder:text-white/40 rounded-xl p-2 text-xs mb-2 outline-none focus:border-white"
                  />
                  <select
                    value={selectedCustomerId}
                    onChange={(e) => handleSelectCustomer(e.target.value)}
                    className="w-full border border-white/25 bg-black/35 rounded-xl p-2.5 text-xs font-bold text-white focus:border-white outline-none"
                  >
                    <option value="" className="bg-[#0B192C] text-white">
                      -- Pilih Pelanggan ({customers.length} Tersimpan) --
                    </option>
                    {customers
                      .filter(
                        (c) =>
                          (c.nama_pelanggan || '')
                            .toLowerCase()
                            .includes(dropdownSearch.toLowerCase()) ||
                          (c.nomor_layanan || '').includes(dropdownSearch)
                      )
                      .slice(0, 100)
                      .map((c) => (
                        <option key={c.id} value={c.id} className="bg-[#0B192C] text-white">
                          {c.nama_pelanggan} ({c.nomor_layanan}){' '}
                          {c.status_chat === 'SUDAH_CHAT' ? '[SUDAH CHAT]' : ''}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-rose-100/85 mb-1">
                      Sapaan
                    </label>
                    <select
                      value={greeting}
                      onChange={(e) => setGreeting(e.target.value)}
                      className="w-full bg-black/30 border border-white/20 text-white rounded-xl p-2 text-xs outline-none focus:border-white"
                    >
                      <option value="Selamat Pagi" className="bg-[#0B192C] text-white">
                        Selamat Pagi
                      </option>
                      <option value="Selamat Siang" className="bg-[#0B192C] text-white">
                        Selamat Siang
                      </option>
                      <option value="Selamat Sore" className="bg-[#0B192C] text-white">
                        Selamat Sore
                      </option>
                      <option value="Selamat Malam" className="bg-[#0B192C] text-white">
                        Selamat Malam
                      </option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-rose-100/85 mb-1">
                      Periode
                    </label>
                    <input
                      type="text"
                      value={genPeriode}
                      onChange={(e) => setGenPeriode(e.target.value)}
                      className="w-full bg-black/30 border border-white/20 text-white rounded-xl p-2 text-xs outline-none focus:border-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-rose-100/85 mb-1">
                      Nomor Layanan
                    </label>
                    <input
                      type="text"
                      value={genNomorLayanan}
                      onChange={(e) => setGenNomorLayanan(e.target.value)}
                      className="w-full bg-black/30 border border-white/20 text-white rounded-xl p-2 text-xs font-mono outline-none focus:border-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-rose-100/85 mb-1">
                      No. WA
                    </label>
                    <input
                      type="text"
                      value={genNoWa}
                      onChange={(e) => setGenNoWa(e.target.value)}
                      className="w-full bg-black/30 border border-white/20 text-white rounded-xl p-2 text-xs font-mono outline-none focus:border-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-rose-100/85 mb-1">
                      Nama
                    </label>
                    <input
                      type="text"
                      value={genNamaPelanggan}
                      onChange={(e) => setGenNamaPelanggan(e.target.value)}
                      className="w-full bg-black/30 border border-white/20 text-white rounded-xl p-2 text-xs font-bold outline-none focus:border-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-extrabold text-emerald-300 mb-1">
                      Nominal Tagihan (Rp)
                    </label>
                    <input
                      type="number"
                      value={genNominal}
                      onChange={(e) => setGenNominal(e.target.value)}
                      className="w-full bg-black/35 border border-emerald-300/40 rounded-xl p-2 text-xs font-mono font-black text-emerald-300 outline-none focus:border-emerald-300"
                    />
                  </div>
                </div>

                {/* TOMBOL SIMPAN PERUBAHAN */}
                {selectedCustomerId && (
                  <button
                    type="button"
                    onClick={handleSaveNominal}
                    disabled={isLoading}
                    className="w-full bg-black/40 hover:bg-white text-white hover:text-[#990009] border border-white/25 font-extrabold py-2.5 rounded-xl text-xs transition shadow disabled:opacity-50 cursor-pointer"
                  >
                    Simpan Perubahan Nominal ke Database
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-[24px] bg-black/35 backdrop-blur-2xl border border-white/20 text-emerald-300 p-5 shadow-[0_16px_40px_-14px_rgba(0,0,0,0.5)] flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-rose-100 font-bold text-xs">Preview Pesan:</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(editableMessage);
                      alert('Pesan disalin!');
                    }}
                    className="bg-white hover:bg-rose-50 text-[#990009] px-3 py-1.5 rounded-xl text-xs font-black shadow transition cursor-pointer"
                  >
                    Copy
                  </button>
                </div>
                <textarea
                  rows="12"
                  value={editableMessage}
                  onChange={(e) => setEditableMessage(e.target.value)}
                  className="w-full bg-black/35 border border-white/15 text-white p-3 rounded-xl text-xs font-sans outline-none focus:border-white"
                />
              </div>

              {/* TOMBOL KIRIM WA & TANDAI SUDAH CHAT */}
              <button
                type="button"
                onClick={handleOpenWhatsApp}
                className="w-full mt-4 bg-emerald-500/85 hover:bg-emerald-500 border border-emerald-200/40 text-white font-black py-2.5 rounded-xl text-xs shadow transition cursor-pointer"
              >
                Kirim ke WhatsApp &amp; Tandai Sudah Chat
              </button>
            </div>
          </div>

          {/* Master Data & Upload */}
          <div className="rounded-[24px] bg-white/12 backdrop-blur-2xl border border-white/20 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.5)] p-5 space-y-4">
            <div className="flex flex-col md:flex-row justify-between border-b border-white/15 pb-3 gap-2">
              <h3 className="font-black text-white text-sm">Master Data &amp; Upload</h3>
              <div className="flex gap-2">
                <label className="cursor-pointer bg-emerald-500/85 hover:bg-emerald-500 border border-emerald-200/40 text-white text-xs font-black px-3.5 py-2 rounded-xl shadow transition">
                  Import Excel
                  <input
                    type="file"
                    accept=".xlsx, .xls, .csv"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="bg-black/35 hover:bg-white text-rose-200 hover:text-[#990009] border border-white/20 text-xs font-bold px-3.5 py-2 rounded-xl shadow transition cursor-pointer"
                >
                  Hapus Semua
                </button>
              </div>
            </div>

            <form
              onSubmit={handleAddManual}
              className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 bg-black/25 p-3 rounded-2xl border border-white/15"
            >
              <input
                type="text"
                placeholder="Nomor Layanan"
                value={newNomor}
                onChange={(e) => setNewNomor(e.target.value)}
                required
                className="bg-black/30 border border-white/20 text-white placeholder:text-white/40 rounded-xl p-2 text-xs outline-none focus:border-white"
              />
              <input
                type="text"
                placeholder="Nama Pelanggan"
                value={newNama}
                onChange={(e) => setNewNama(e.target.value)}
                required
                className="bg-black/30 border border-white/20 text-white placeholder:text-white/40 rounded-xl p-2 text-xs outline-none focus:border-white"
              />
              <input
                type="text"
                placeholder="No WA"
                value={newWa}
                onChange={(e) => setNewWa(e.target.value)}
                className="bg-black/30 border border-white/20 text-white placeholder:text-white/40 rounded-xl p-2 text-xs outline-none focus:border-white"
              />
              <input
                type="number"
                placeholder="Nominal"
                value={newNominal}
                onChange={(e) => setNewNominal(e.target.value)}
                className="bg-black/30 border border-white/20 text-white placeholder:text-white/40 rounded-xl p-2 text-xs outline-none focus:border-white"
              />
              <button
                type="submit"
                disabled={isLoading}
                className="bg-white hover:bg-rose-50 text-[#990009] font-black rounded-xl p-2 text-xs disabled:opacity-50 shadow transition cursor-pointer"
              >
                {isLoading ? 'Menyimpan...' : '+ Tambah Pelanggan'}
              </button>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/15 bg-black/35 text-rose-100">
                    <th className="p-3 border border-white/10">No</th>
                    <th className="p-3 border border-white/10">Nomor Layanan</th>
                    <th className="p-3 border border-white/10">Nama Pelanggan</th>
                    <th className="p-3 border border-white/10">No. WA</th>
                    <th className="p-3 border border-white/10">Nominal Tagihan</th>
                    <th className="p-3 border border-white/10">Status Chat</th>
                    <th className="p-3 border border-white/10 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="text-center p-4 text-rose-100/80">
                        Belum ada data. Upload Excel atau tambah manual.
                      </td>
                    </tr>
                  ) : (
                    customers.map((row, idx) => (
                      <tr
                        key={idx}
                        className="border-b border-white/10 hover:bg-white/10 text-white transition"
                      >
                        <td className="p-3 border border-white/10 font-semibold">{idx + 1}</td>
                        <td className="p-3 border border-white/10 font-mono font-bold text-amber-200">
                          {row.nomor_layanan}
                        </td>
                        <td className="p-3 border border-white/10 font-bold text-white">
                          {row.nama_pelanggan}
                        </td>
                        <td className="p-3 border border-white/10 font-mono text-rose-100/85">
                          {row.no_wa || '-'}
                        </td>
                        <td className="p-3 border border-white/10 font-mono font-black text-emerald-300">
                          {formatRupiah(row.nominal)}
                        </td>
                        <td className="p-3 border border-white/10">
                          <select
                            value={row.status_chat || 'BELUM_CHAT'}
                            onChange={(e) => handleStatusChange(row, e.target.value)}
                            className={`p-1.5 rounded-lg font-bold text-[11px] border outline-none ${
                              row.status_chat === 'LUNAS'
                                ? 'bg-emerald-400/20 text-emerald-200 border-emerald-300/40'
                                : row.status_chat === 'SUDAH_CHAT'
                                ? 'bg-amber-300/20 text-amber-200 border-amber-200/40'
                                : 'bg-black/35 text-rose-200 border-white/20'
                            }`}
                          >
                            <option value="BELUM_CHAT" className="bg-[#0B192C] text-white">
                              Belum Di-Chat
                            </option>
                            <option value="SUDAH_CHAT" className="bg-[#0B192C] text-white">
                              Sudah Di-Chat
                            </option>
                            <option value="LUNAS" className="bg-[#0B192C] text-white">
                              Lunas
                            </option>
                          </select>
                        </td>
                        <td className="p-3 border border-white/10 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              handleSelectCustomer(row.id);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className="bg-white hover:bg-rose-50 text-[#990009] font-black px-2.5 py-1 rounded-lg text-[11px] transition shadow cursor-pointer"
                          >
                            Pilih &amp; Chat
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
