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

  return (
    <div className="bg-gradient-to-br from-rose-50 via-red-50/60 to-slate-200 min-h-screen pb-10 font-sans">
      <header className="bg-gradient-to-r from-[#E4002B] via-[#B80022] to-slate-900 text-white shadow-md">
        <div className="max-w-6xl mx-auto p-4 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-black tracking-wide">INDIBIZ BILLING REMINDER</h1>
            <p className="text-xs text-red-100">Auto Chat Generator • Billing Telkom Priangan Timur</p>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="text-xs bg-white text-[#E4002B] font-bold px-3 py-1.5 rounded hover:bg-gray-100 transition shadow">
              🔙 Menu Utama
            </Link>
            <span className="text-xs bg-black/30 px-3 py-1 rounded-full font-bold hidden sm:inline">
              {user.nama_lengkap}
            </span>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto p-4 space-y-6 mt-2">
        {/* Generator Chat */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl shadow p-5 space-y-4">
            <div className="border-b pb-3">
              <h3 className="font-bold text-gray-800 text-sm">⚡ Generator Chat Pengingat</h3>
              <p className="text-[11px] text-gray-500 mt-0.5">Pilih pelanggan, isi nominal tagihan, lalu simpan atau kirim.</p>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#E4002B] mb-1">1. Pilih Pelanggan</label>
                <input
                  type="text"
                  placeholder="Ketik nama / nomor layanan untuk mencari..."
                  value={dropdownSearch}
                  onChange={(e) => setDropdownSearch(e.target.value)}
                  className="w-full border rounded-lg p-2 text-xs mb-2 outline-none focus:ring-2 focus:ring-[#E4002B]"
                />
                <select
                  value={selectedCustomerId}
                  onChange={(e) => handleSelectCustomer(e.target.value)}
                  className="w-full border-2 border-red-200 bg-red-50/40 rounded-lg p-2.5 text-xs font-bold text-gray-800 focus:border-[#E4002B] outline-none"
                >
                  <option value="">-- Pilih Pelanggan ({customers.length} Tersimpan) --</option>
                  {customers
                    .filter(c => 
                      (c.nama_pelanggan || '').toLowerCase().includes(dropdownSearch.toLowerCase()) ||
                      (c.nomor_layanan || '').includes(dropdownSearch)
                    )
                    .slice(0, 100)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nama_pelanggan} ({c.nomor_layanan}) {c.status_chat === 'SUDAH_CHAT' ? '✅' : ''}
                      </option>
                    ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Sapaan</label>
                  <select value={greeting} onChange={(e) => setGreeting(e.target.value)} className="w-full border rounded-lg p-2 text-xs bg-white outline-none">
                    <option value="Selamat Pagi">Selamat Pagi</option>
                    <option value="Selamat Siang">Selamat Siang</option>
                    <option value="Selamat Sore">Selamat Sore</option>
                    <option value="Selamat Malam">Selamat Malam</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Periode</label>
                  <input type="text" value={genPeriode} onChange={(e) => setGenPeriode(e.target.value)} className="w-full border rounded-lg p-2 text-xs outline-none" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Nomor Layanan</label>
                  <input type="text" value={genNomorLayanan} onChange={(e) => setGenNomorLayanan(e.target.value)} className="w-full border rounded-lg p-2 text-xs font-mono outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">No. WA</label>
                  <input type="text" value={genNoWa} onChange={(e) => setGenNoWa(e.target.value)} className="w-full border rounded-lg p-2 text-xs font-mono outline-none" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Nama</label>
                  <input type="text" value={genNamaPelanggan} onChange={(e) => setGenNamaPelanggan(e.target.value)} className="w-full border rounded-lg p-2 text-xs font-bold outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-emerald-700 mb-1">Nominal Tagihan (Rp)</label>
                  <input type="number" value={genNominal} onChange={(e) => setGenNominal(e.target.value)} className="w-full border-2 border-emerald-300 bg-emerald-50/40 rounded-lg p-2 text-xs font-extrabold text-emerald-900 outline-none" />
                </div>
              </div>
              
              {/* TOMBOL SIMPAN PERUBAHAN */}
              {selectedCustomerId && (
                <button
                  type="button"
                  onClick={handleSaveNominal}
                  disabled={isLoading}
                  className="w-full bg-slate-800 hover:bg-slate-900 text-white font-bold py-2 rounded-lg text-xs transition shadow disabled:opacity-50"
                >
                  💾 Simpan Perubahan Nominal ke Database
                </button>
              )}
            </div>
          </div>

          <div className="bg-gray-900 text-emerald-300 p-5 rounded-xl shadow flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-gray-300 font-bold text-xs">💬 Preview Pesan:</span>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(editableMessage);
                    alert('📋 Pesan disalin!');
                  }}
                  className="bg-[#E4002B] text-white px-3 py-1.5 rounded text-xs font-bold"
                >
                  Copy
                </button>
              </div>
              <textarea
                rows="12"
                value={editableMessage}
                onChange={(e) => setEditableMessage(e.target.value)}
                className="w-full bg-gray-800 text-white p-3 rounded-lg text-xs font-sans outline-none"
              />
            </div>
            
            {/* TOMBOL KIRIM WA & TANDAI SUDAH CHAT */}
            <button onClick={handleOpenWhatsApp} className="w-full mt-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-lg text-xs shadow transition">
              📲 Kirim ke WhatsApp & Tandai Sudah Chat
            </button>
          </div>
        </div>

        {/* Master Data & Upload */}
        <div className="bg-white rounded-xl shadow p-5 space-y-4">
          <div className="flex flex-col md:flex-row justify-between border-b pb-3 gap-2">
            <h3 className="font-bold text-gray-800 text-sm">🗂️ Master Data & Upload</h3>
            <div className="flex gap-2">
              <label className="cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2 rounded-lg shadow transition">
                📥 Import Excel
                <input type="file" accept=".xlsx, .xls, .csv" onChange={handleFileUpload} className="hidden" />
              </label>
              <button onClick={handleClearAll} className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-3.5 py-2 rounded-lg shadow transition">
                🗑️ Hapus Semua
              </button>
            </div>
          </div>

          <form onSubmit={handleAddManual} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 bg-gray-50 p-3 rounded-xl border">
            <input type="text" placeholder="Nomor Layanan" value={newNomor} onChange={(e) => setNewNomor(e.target.value)} required className="border rounded-lg p-2 text-xs outline-none focus:ring-2 focus:ring-[#E4002B]" />
            <input type="text" placeholder="Nama Pelanggan" value={newNama} onChange={(e) => setNewNama(e.target.value)} required className="border rounded-lg p-2 text-xs outline-none focus:ring-2 focus:ring-[#E4002B]" />
            <input type="text" placeholder="No WA" value={newWa} onChange={(e) => setNewWa(e.target.value)} className="border rounded-lg p-2 text-xs outline-none focus:ring-2 focus:ring-[#E4002B]" />
            <input type="number" placeholder="Nominal" value={newNominal} onChange={(e) => setNewNominal(e.target.value)} className="border rounded-lg p-2 text-xs outline-none focus:ring-2 focus:ring-[#E4002B]" />
            <button type="submit" disabled={isLoading} className="bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg p-2 text-xs disabled:opacity-50 shadow transition">
              {isLoading ? 'Menyimpan...' : '+ Tambah Pelanggan'}
            </button>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b bg-gray-50 text-gray-600">
                  <th className="p-3">No</th>
                  <th className="p-3">Nomor Layanan</th>
                  <th className="p-3">Nama Pelanggan</th>
                  <th className="p-3">No. WA</th>
                  <th className="p-3">Nominal Tagihan</th>
                  <th className="p-3">Status Chat</th>
                  <th className="p-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {customers.length === 0 ? (
                  <tr><td colSpan="7" className="text-center p-4 text-gray-500">Belum ada data. Upload Excel atau tambah manual.</td></tr>
                ) : (
                  customers.map((row, idx) => (
                    <tr key={idx} className="border-b hover:bg-gray-50">
                      <td className="p-3 font-semibold">{idx + 1}</td>
                      <td className="p-3 font-mono font-bold text-slate-700">{row.nomor_layanan}</td>
                      <td className="p-3 font-bold text-gray-800">{row.nama_pelanggan}</td>
                      <td className="p-3 font-mono text-gray-600">{row.no_wa || '-'}</td>
                      <td className="p-3 font-bold text-[#E4002B]">{formatRupiah(row.nominal)}</td>
                      <td className="p-3">
                        <select
                          value={row.status_chat || 'BELUM_CHAT'}
                          onChange={(e) => handleStatusChange(row, e.target.value)}
                          className={`p-1.5 rounded-lg font-bold text-[11px] border outline-none ${
                            row.status_chat === 'LUNAS'
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                              : row.status_chat === 'SUDAH_CHAT'
                              ? 'bg-amber-100 text-amber-800 border-amber-300'
                              : 'bg-red-50 text-[#E4002B] border-red-200'
                          }`}
                        >
                          <option value="BELUM_CHAT">⏳ Belum Di-Chat</option>
                          <option value="SUDAH_CHAT">💬 Sudah Di-Chat</option>
                          <option value="LUNAS">✅ Lunas</option>
                        </select>
                      </td>
                      <td className="p-3 text-center">
                        <button
                          onClick={() => {
                            handleSelectCustomer(row.id);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-2.5 py-1 rounded text-[11px] transition shadow"
                        >
                          ⚡ Pilih & Chat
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
  );
}
