'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { parseTelkomWorkbook } from '../../../lib/telkomExcelParser';
import { uploadItemsInChunks } from '../../../lib/chunkedSync';

export default function IndibizBillingPage() {
  const [user, setUser] = useState(null);
  const [customers, setCustomers] = useState([]);

  const defaultPeriode = new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  const currentHour = new Date().getHours();
  const autoGreeting = currentHour < 11 ? 'Selamat Pagi' : currentHour < 15 ? 'Selamat Siang' : currentHour < 18 ? 'Selamat Sore' : 'Selamat Malam';

  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [greeting, setGreeting] = useState(autoGreeting);
  const [genNomorLayanan, setGenNomorLayanan] = useState('131236110447');
  const [genNamaPelanggan, setGenNamaPelanggan] = useState('MTSN 1 CIREBON');
  const [genNoWa, setGenNoWa] = useState('');
  const [genPeriode, setGenPeriode] = useState(defaultPeriode);
  const [genNominal, setGenNominal] = useState('909090');
  const [editableMessage, setEditableMessage] = useState('');

  const [newNomor, setNewNomor] = useState('');
  const [newNama, setNewNama] = useState('');
  const [newWa, setNewWa] = useState('');
  const [newNominal, setNewNominal] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [dropdownSearch, setDropdownSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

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
      const res = await fetch(`/api/indibiz?userId=${userId}&mode=table&limit=10000`);
      const result = await res.json();
      if (res.ok) {
        setCustomers(result.data || []);
      } else {
        alert('❌ Gagal memuat data dari server: ' + (result.message || 'Error'));
      }
    } catch (err) {
      console.error('Gagal mengambil data pelanggan:', err);
    }
  };

  const formatRupiah = (angka) => {
    const num = parseInt(String(angka).replace(/\D/g, ''), 10);
    if (isNaN(num)) return 'Rp 0';
    return 'Rp ' + num.toLocaleString('id-ID');
  };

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
      if (found.periode) setGenPeriode(found.periode);
      if (found.nominal) setGenNominal(String(found.nominal));
    }
  };

  const handleSaveAndSyncCustomer = async (newStatus = 'SUDAH_CHAT') => {
    if (!selectedCustomerId) return;
    const found = customers.find((c) => String(c.id) === String(selectedCustomerId));
    if (!found) return;

    await fetch('/api/indibiz', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: found.id,
        nomorLayanan: genNomorLayanan,
        namaPelanggan: genNamaPelanggan,
        noWa: genNoWa,
        periode: genPeriode,
        nominal: parseInt(String(genNominal).replace(/\D/g, ''), 10) || 0,
        statusChat: newStatus,
      }),
    });
    fetchCustomers(user.id);
  };

  const handleOpenWhatsApp = async () => {
    const cleanPhone = String(genNoWa).replace(/\D/g, '');
    let waPhone = cleanPhone;
    if (waPhone.startsWith('0')) {
      waPhone = '62' + waPhone.slice(1);
    }

    if (selectedCustomerId) {
      await handleSaveAndSyncCustomer('SUDAH_CHAT');
    }

    const encodedText = encodeURIComponent(editableMessage);
    const waUrl = waPhone
      ? `https://wa.me/${waPhone}?text=${encodedText}`
      : `https://wa.me/?text=${encodedText}`;

    window.open(waUrl, '_blank');
  };

  const handleAddCustomer = async (e) => {
    e.preventDefault();
    if (!newNomor || !newNama) return;

    try {
      const res = await fetch('/api/indibiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          nomorLayanan: newNomor,
          namaPelanggan: newNama,
          noWa: newWa,
          periode: defaultPeriode,
          nominal: parseInt(String(newNominal).replace(/\D/g, ''), 10) || 0,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        setNewNomor('');
        setNewNama('');
        setNewWa('');
        setNewNominal('');
        fetchCustomers(user.id);
        alert('✅ Data berhasil disimpan!');
      } else {
        alert('❌ Gagal menyimpan: ' + (data.message || data.error || 'Error tidak diketahui'));
      }
    } catch (err) {
      alert('❌ Gagal terhubung ke server: ' + err.message);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file || !window.XLSX) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const bstr = evt.target.result;
        const wb = window.XLSX.read(bstr, { type: 'binary' });
        const itemsToSync = parseTelkomWorkbook(window.XLSX, wb, user.nama_lengkap, defaultPeriode);

        if (itemsToSync.length === 0) {
          alert('⚠️ Parser tidak menemukan data. Pastikan format kolom benar.');
          e.target.value = '';
          return;
        }

        alert(`Membaca ${itemsToSync.length} data. Memulai upload...`);

        await uploadItemsInChunks({
          userId: user.id,
          items: itemsToSync,
          upsert: true,
          chunkSize: 200,
        });

        alert(`🚀 Berhasil mengimpor ${itemsToSync.length} data!`);
        fetchCustomers(user.id);
      } catch (err) {
        alert('❌ Gagal dari server: ' + err.message);
      }
      e.target.value = '';
    };
    reader.readAsBinaryString(file);
  };

  const handleStatusChange = async (cust, newStatus) => {
    const res = await fetch('/api/indibiz', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: cust.id,
        nomorLayanan: cust.nomor_layanan,
        namaPelanggan: cust.nama_pelanggan,
        noWa: cust.no_wa || '',
        periode: cust.periode || defaultPeriode,
        nominal: cust.nominal || 0,
        statusChat: newStatus,
      }),
    });
    if (res.ok) fetchCustomers(user.id);
  };

  const handleClearAll = async () => {
    if (!confirm('⚠️ Yakin ingin mengosongkan SEMUA data?')) return;
    const res = await fetch(`/api/indibiz?clearAllUserId=${user.id}`, { method: 'DELETE' });
    if (res.ok) {
      setSelectedCustomerId('');
      fetchCustomers(user.id);
      alert('🧹 Semua data berhasil dikosongkan!');
    }
  };

  const handleDeleteCustomer = async (id) => {
    if (!confirm('Hapus data pelanggan ini?')) return;
    const res = await fetch(`/api/indibiz?id=${id}`, { method: 'DELETE' });
    if (res.ok) fetchCustomers(user.id);
  };

  if (!user) return null;

  const filteredCustomers = customers.filter((c) => {
    const matchesSearch =
      (c.nama_pelanggan || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.nomor_layanan || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || (c.status_chat || 'BELUM_CHAT') === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="bg-gradient-to-br from-rose-50 via-red-50/60 to-slate-200 min-h-screen pb-10">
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
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#E4002B] mb-1">1. Pilih Pelanggan</label>
                <input
                  type="text"
                  placeholder="Ketik untuk mencari..."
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
                        {c.nama_pelanggan} ({c.nomor_layanan})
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
                  <label className="block text-xs font-bold text-emerald-700 mb-1">Nominal</label>
                  <input type="number" value={genNominal} onChange={(e) => setGenNominal(e.target.value)} className="w-full border-2 border-emerald-300 bg-emerald-50/40 rounded-lg p-2 text-xs font-extrabold text-emerald-900 outline-none" />
                </div>
              </div>
            </div>
          </div>

          <div className="bg-gray-900 text-emerald-300 p-5 rounded-xl shadow flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-gray-300 font-bold text-xs">💬 Preview Pesan:</span>
                <button
                  onClick={async () => {
                    navigator.clipboard.writeText(editableMessage);
                    if (selectedCustomerId) await handleSaveAndSyncCustomer('SUDAH_CHAT');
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
            <button onClick={handleOpenWhatsApp} className="w-full mt-4 bg-emerald-600 text-white font-bold py-2.5 rounded-lg text-xs">
              📲 Kirim ke WhatsApp
            </button>
          </div>
        </div>

        {/* Master Data */}
        <div className="bg-white rounded-xl shadow p-5 space-y-4">
          <div className="flex flex-col md:flex-row justify-between border-b pb-3 gap-2">
            <h3 className="font-bold text-gray-800 text-sm">🗂️ Master Data Pelanggan</h3>
            <div className="flex gap-2">
              <label className="cursor-pointer bg-emerald-600 text-white text-xs font-bold px-3.5 py-2 rounded-lg">
                📥 Import Excel
                <input type="file" accept=".xlsx, .xls, .csv" onChange={handleFileUpload} className="hidden" />
              </label>
              <button onClick={handleClearAll} className="bg-rose-600 text-white text-xs font-bold px-3.5 py-2 rounded-lg">
                🗑️ Reset
              </button>
            </div>
          </div>

          <form onSubmit={handleAddCustomer} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 bg-gray-50 p-3 rounded-xl border">
            <input type="text" placeholder="Nomor Layanan" value={newNomor} onChange={(e) => setNewNomor(e.target.value)} required className="border rounded-lg p-2 text-xs outline-none" />
            <input type="text" placeholder="Nama Pelanggan" value={newNama} onChange={(e) => setNewNama(e.target.value)} required className="border rounded-lg p-2 text-xs outline-none" />
            <input type="text" placeholder="No. WA" value={newWa} onChange={(e) => setNewWa(e.target.value)} className="border rounded-lg p-2 text-xs outline-none" />
            <input type="number" placeholder="Tagihan" value={newNominal} onChange={(e) => setNewNominal(e.target.value)} className="border rounded-lg p-2 text-xs outline-none" />
            <button type="submit" className="bg-[#E4002B] text-white font-bold rounded-lg p-2 text-xs">+ Tambah</button>
          </form>

          <div className="flex justify-between items-center py-2">
            <div className="flex gap-1 text-xs font-bold">
              <button onClick={() => setStatusFilter('ALL')} className={`px-2 py-1 rounded ${statusFilter === 'ALL' ? 'bg-slate-800 text-white' : 'bg-gray-100'}`}>Semua ({customers.length})</button>
              <button onClick={() => setStatusFilter('BELUM_CHAT')} className={`px-2 py-1 rounded ${statusFilter === 'BELUM_CHAT' ? 'bg-[#E4002B] text-white' : 'bg-gray-100'}`}>Belum Chat</button>
              <button onClick={() => setStatusFilter('SUDAH_CHAT')} className={`px-2 py-1 rounded ${statusFilter === 'SUDAH_CHAT' ? 'bg-amber-600 text-white' : 'bg-gray-100'}`}>Sudah Chat</button>
              <button onClick={() => setStatusFilter('LUNAS')} className={`px-2 py-1 rounded ${statusFilter === 'LUNAS' ? 'bg-emerald-600 text-white' : 'bg-gray-100'}`}>Lunas</button>
            </div>
            <input type="text" placeholder="Cari..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="border rounded-lg p-2 text-xs w-48 outline-none" />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b bg-gray-50 text-gray-600">
                  <th className="p-2">No</th>
                  <th className="p-2">Layanan</th>
                  <th className="p-2">Nama</th>
                  <th className="p-2">WA</th>
                  <th className="p-2">Tagihan</th>
                  <th className="p-2">Status</th>
                  <th className="p-2 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.length === 0 ? (
                  <tr><td colSpan="7" className="text-center p-4 text-gray-500">Belum ada data.</td></tr>
                ) : (
                  filteredCustomers.map((row, idx) => (
                    <tr key={row.id} className="border-b hover:bg-gray-50">
                      <td className="p-2 font-semibold">{idx + 1}</td>
                      <td className="p-2 font-mono font-bold">{row.nomor_layanan}</td>
                      <td className="p-2 font-bold text-gray-800">{row.nama_pelanggan}</td>
                      <td className="p-2 font-mono">{row.no_wa || '-'}</td>
                      <td className="p-2 font-bold text-emerald-700">{formatRupiah(row.nominal)}</td>
                      <td className="p-2">
                        <select
                          value={row.status_chat || 'BELUM_CHAT'}
                          onChange={(e) => handleStatusChange(row, e.target.value)}
                          className="p-1 rounded font-bold border outline-none text-[11px]"
                        >
                          <option value="BELUM_CHAT">Belum Chat</option>
                          <option value="SUDAH_CHAT">Sudah Chat</option>
                          <option value="LUNAS">Lunas</option>
                        </select>
                      </td>
                      <td className="p-2 text-center space-x-1">
                        <button onClick={() => { handleSelectCustomer(row.id); window.scrollTo(0,0); }} className="bg-blue-600 text-white font-bold px-2 py-1 rounded text-[10px]">Pilih</button>
                        <button onClick={() => handleDeleteCustomer(row.id)} className="bg-[#E4002B] text-white font-bold px-2 py-1 rounded text-[10px]">Hapus</button>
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
