export function parseTelkomWorkbook(XLSX, workbook, defaultUserName = 'Tim Billing', defaultPeriode = 'Tagihan Berjalan') {
  const parsedMap = new Map();

  const cleanString = (str) => {
    return String(str || '')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')
      .trim();
  };

  const cleanPhone = (raw) => {
    if (!raw) return '';
    const str = String(raw).split(/[;, ]/)[0]; 
    const digits = str.replace(/\D/g, '');
    if (digits.length < 7) return '';
    return digits.startsWith('8') ? '0' + digits : digits;
  };

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const rawRows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });

    for (const cols of rawRows) {
      if (!Array.isArray(cols) || cols.length === 0) continue;
      
      const cleanCols = cols.map(c => cleanString(c)).filter(c => c !== '');
      if (cleanCols.length < 2) continue; 
      
      const joinedLower = cleanCols.join(' ').toLowerCase();
      if (joinedLower.includes('nomor layanan') || joinedLower.includes('nama pelanggan') || joinedLower.includes('snd')) continue;

      let nomor = '';
      let nama = '';
      let wa = '';

      for (const val of cleanCols) {
        const digits = val.replace(/\D/g, '');
        
        if (!nomor && digits.length >= 9 && digits.length <= 16 && !digits.startsWith('08') && !digits.startsWith('62')) {
          nomor = digits;
        } 
        else if (!wa && (val.startsWith('08') || val.startsWith('62') || val.includes(';'))) {
          wa = cleanPhone(val);
        } 
        else if (!nama && /[a-zA-Z]{2,}/.test(val) && val !== nomor) {
          nama = val;
        }
      }

      if (nomor && nama) {
        parsedMap.set(nomor, {
          nomorLayanan: nomor,
          namaPelanggan: nama,
          noWa: wa,
          periode: defaultPeriode,
          nominal: 0,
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

  return Array.from(parsedMap.values());
}
