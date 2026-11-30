'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { parseTelkomWorkbook } from '../../../lib/telkomExcelParser';

export default function IndibizBillingPage() {
  const [user, setUser] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  
  const [newNomor, setNewNomor] = useState('');
  const [newNama, setNewNama] = useState('');
  const [newWa, setNewWa] = useState('');
  const [newNominal, setNewNominal] = useState('');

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
      if (res.ok) {
        setCustomers(result.data || []);
      } else {
        alert('Gagal memuat data: ' + result.message);
      }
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
          userId: user.id,
          nomorLayanan: newNomor,
          namaPelanggan: newNama,
          noWa: newWa,
          nominal: parseInt(String(newNominal).replace(/\D/g, ''), 10) || 0,
        }),
      });
      
      const data = await res.json();
      if (res.ok) {
        alert('✅ Berhasil disimpan!');
        setNewNomor(''); setNewNama(''); setNewWa(''); setNewNominal('');
        fetchCustomers(user.id);
      } else {
        alert('❌ GAGAL DARI SERVER:\n' + data.message);
      }
    } catch (err) {
      alert('❌ ERROR JARINGAN:\n' + err.message);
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
        
        // BACA FILE & BUANG BARIS KOSONG
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rawData = window.XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
        const cleanData = rawData.filter(row => row.length > 0 && row[0] !== '' && row[1] !== '');

        if (cleanData.length === 0) {
          alert('⚠️ File Excel kosong atau format tidak sesuai.');
          e.target.value = '';
          setIsLoading(false);
          return;
        }

        // Susun ulang data menjadi format yang diminta API
        const items = cleanData.map(row => ({
          nomorLayanan: String(row[0] || ''),
          namaPelanggan: String(row[1] || ''),
          noWa: String(row[2] || ''),
          nominal: 0
        }));

        alert(`Membaca ${items.length} baris valid. Memulai upload...`);

        const res = await fetch('/api/indibiz', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: user.id, items }),
        });

        const data = await res.json();
        if (res.ok) {
          alert(`🚀 Sukses! ${data.count} data unik berhasil disimpan.`);
          fetchCustomers(user.id);
        } else {
          alert('❌ GAGAL DARI SERVER:\n' + data.message);
        }
      } catch (err) {
        alert('❌ ERROR:\n' + err.message);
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
    <div className="bg-gray-50 min-h-screen p-6 font-sans">
      <div className="max-w-4xl mx-auto space-y-6">
        
        <div className="flex justify-between items-center bg-white p-4 rounded-xl shadow">
          <h1 className="text-xl font-bold text-slate-800">Indibiz Master Data</h1>
          <Link href="/dashboard" className="text-sm bg-red-600 text-white px-4 py-2 rounded-lg">Kembali</Link>
        </div>

        <div className="bg-white p-6 rounded-xl shadow space-y-4">
          <div>
            <h2 className="font-bold text-slate-700 mb-2">1. Upload File Excel</h2>
            <input 
              type="file" 
              accept=".xlsx, .xls, .csv" 
              onChange={handleFileUpload} 
              disabled={isLoading}
              className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-emerald-600 file:text-white hover:file:bg-emerald-700 cursor-pointer" 
            />
          </div>

          <hr className="my-4" />

          <div>
            <h2 className="font-bold text-slate-700 mb-2">2. Tambah Manual</h2>
            <form onSubmit={handleAddManual} className="grid grid-cols-1 md:grid-cols-5 gap-3">
              <input type="text" placeholder="Nomor Layanan" value={newNomor} onChange={e => setNewNomor(e.target.value)} required className="border p-2 rounded text-sm" />
              <input type="text" placeholder="Nama Pelanggan" value={newNama} onChange={e => setNewNama(e.target.value)} required className="border p-2 rounded text-sm" />
              <input type="text" placeholder="No WA" value={newWa} onChange={e => setNewWa(e.target.value)} className="border p-2 rounded text-sm" />
              <input type="number" placeholder="Nominal" value={newNominal} onChange={e => setNewNominal(e.target.value)} className="border p-2 rounded text-sm" />
              <button type="submit" disabled={isLoading} className="bg-blue-600 text-white font-bold rounded px-4 py-2 hover:bg-blue-700 disabled:opacity-50">
                {isLoading ? 'Loading...' : '+ Simpan'}
              </button>
            </form>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-bold text-slate-700">Data Tersimpan ({customers.length})</h2>
            <button onClick={handleClearAll} className="text-sm bg-red-100 text-red-700 px-3 py-1 rounded hover:bg-red-200">
              Hapus Semua
            </button>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-100 text-slate-700">
                <tr>
                  <th className="p-3">Nomor Layanan</th>
                  <th className="p-3">Nama Pelanggan</th>
                  <th className="p-3">No WA</th>
                  <th className="p-3">Nominal</th>
                </tr>
              </thead>
              <tbody>
                {customers.length === 0 ? (
                  <tr><td colSpan="4" className="p-4 text-center text-slate-500">Belum ada data.</td></tr>
                ) : (
                  customers.map((c, idx) => (
                    <tr key={idx} className="border-b hover:bg-slate-50">
                      <td className="p-3 font-mono">{c.nomor_layanan}</td>
                      <td className="p-3 font-bold">{c.nama_pelanggan}</td>
                      <td className="p-3 font-mono">{c.no_wa || '-'}</td>
                      <td className="p-3">Rp {Number(c.nominal).toLocaleString('id-ID')}</td>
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
