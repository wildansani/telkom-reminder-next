export function parseTelkomWorkbook(XLSX, workbook, defaultUserName = 'Tim Billing', defaultPeriode = 'Tagihan Berjalan') {
  const parsedMap = new Map();

  // Fungsi membersihkan nomor HP (mengambil angka pertama jika ada titik koma)
  const cleanPhone = (raw) => {
    if (!raw) return '';
    // Ambil deret angka pertama sebelum titik koma, koma, atau spasi
    const str = String(raw).split(/[;, ]/)[0];
    const digits = str.replace(/\D/g, '');
    if (digits.length < 7) return '';
    return digits.startsWith('8') ? '0' + digits : digits;
  };

  const mapStatusCaring = (rawStatus) => {
    const s = String(rawStatus || '').toUpperCase().trim();
    if (!s || s === '-') return 'BELUM_CARING';
    if (s.includes('JANJI')) return 'JANJI_BAYAR';
    if (s.includes('COMPLAIN') || s.includes('KOMPLAIN')) return 'COMPLAIN_TARIF';
    return 'SUDAH_CARING';
  };

  // Membersihkan karakter aneh seperti &#39; menjadi petik biasa
  const cleanString = (str) => {
    return String(str || '')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')
      .trim();
  };

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    
    // 1. Coba baca sebagai JSON (jika ada header baris pertama)
    const objRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

    // Cek apakah ini Format Telkom (44 Kolom)
    if (objRows.length > 0 && ('SND' in objRows[0] || 'NAMA' in objRows[0] || 'TOTAL TGK' in objRows[0])) {
      for (const r of objRows) {
        const snd = String(r['SND'] || '').replace(/\D/g, '').trim();
        const nama = cleanString(r['NAMA'] || r['NAMA_NCLI'] || '');
        if (!snd || !nama) continue;

        const noWa = cleanPhone(r['CP']) || cleanPhone(r['K-KONTAK']);
        const tgk = parseInt(String(r['TOTAL TGK'] || '0').replace(/\D/g, ''), 10) || 0;
        
        parsedMap.set(snd, {
          nomorLayanan: snd,
          namaPelanggan: nama,
          noWa: noWa,
          periode: defaultPeriode,
          nominal: tgk,
          datelSto: cleanString(r['STO_DESC'] || r['DATEL'] || 'Priangan Timur'),
          statusCaring: mapStatusCaring(r['STATUS CARING']),
          statusVisit: 'BELUM_VISIT',
          umurTunggakan: '1 Bulan',
          picPetugas: cleanString(r['PIC CARING CALL']) || defaultUserName,
          alamat: cleanString(r['ALAMAT']),
          produk: cleanString(r['PRODUK'] || r['SUMMARY_PRODUK'] || 'Indibiz / Wireline'),
        });
      }
    } 
    // 2. Fallback Format Bebas / Raw (Tanpa Header, dipisah Tab/Spasi)
    else {
      const rawRows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
      
      for (const cols of rawRows) {
        if (!Array.isArray(cols) || cols.length === 0) continue;
        
        // Bersihkan setiap kolom dari spasi berlebih
        const cleanCols = cols.map(c => cleanString(c)).filter(c => c !== '');
        
        // Abaikan jika ini adalah baris header
        const joinedLower = cleanCols.join(' ').toLowerCase();
        if (joinedLower.includes('nomor layanan') || joinedLower.includes('nama pelanggan') || joinedLower.includes('snd')) continue;

        let nomor = '';
        let nama = '';
        let wa = '';
        let nominal = 0;

        // Deteksi posisi kolom berdasarkan isinya
        for (const val of cleanCols) {
          const digits = val.replace(/\D/g, '');
          
          // Deteksi Nomor Layanan (biasanya 10-12 digit angka murni, bukan berawalan 08)
          if (!nomor && digits.length >= 10 && digits.length <= 15 && !digits.startsWith('08')) {
            nomor = digits;
          } 
          // Deteksi No WA (berawalan 08 atau 62 atau ada titik koma)
          else if (!wa && (val.startsWith('08') || val.startsWith('62') || val.includes(';'))) {
            wa = cleanPhone(val);
          } 
          // Deteksi Nama Pelanggan (mengandung huruf, bukan sekadar angka)
          else if (!nama && /[a-zA-Z]{2,}/.test(val) && !/^(unpaid|paid|partial|lunas)$/i.test(val)) {
            nama = val;
          }
          // Deteksi Nominal (jika ada angka > 10000)
          else if (nominal === 0 && digits.length > 5 && !val.includes(';') && !digits.startsWith('08')) {
             nominal = parseInt(digits, 10);
          }
        }

        if (nomor && nama) {
          parsedMap.set(nomor, {
            nomorLayanan: nomor,
            namaPelanggan: nama,
            noWa: wa,
            periode: defaultPeriode,
            nominal: nominal,
            datelSto: 'Priangan Timur',
            statusCaring: 'BELUM_CARING',
            statusVisit: 'BELUM_VISIT',
            umurTunggakan: '1 Bulan',
            picPetugas: defaultUserName,
            alamat: '',
            produk: 'Indibiz / Wireline',
          });
        }
      }
    }
  }

  return Array.from(parsedMap.values());
}
