export const dynamic = 'force-dynamic';
import { sql } from '../../../lib/db';
import { NextResponse } from 'next/server';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get('userId');
  if (!userId) return NextResponse.json({ message: 'User ID diperlukan' }, { status: 400 });

  try {
    const data = await sql`SELECT * FROM indibiz_billing WHERE user_id = ${Number(userId)} ORDER BY nama_pelanggan ASC LIMIT 10000`;
    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    return NextResponse.json({ message: error.message, error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const userId = Number(body.userId);
    if (!userId) return NextResponse.json({ message: 'User ID tidak valid' }, { status: 400 });

    if (Array.isArray(body.items)) {
      const uniqueRows = new Map();
      // 1. Bersihkan data: Buang yang kosong & hilangkan duplikat
      for (const item of body.items) {
        const snd = String(item.nomorLayanan || '').trim();
        const nama = String(item.namaPelanggan || '').toUpperCase().trim();
        if (!snd || !nama) continue; // Lewati jika kosong
        
        // Hanya simpan 1 data per nomor layanan
        uniqueRows.set(snd, { snd, nama, noWa: String(item.noWa || '') });
      }

      let successCount = 0;
      // 2. Masukkan ke database
      for (const row of uniqueRows.values()) {
        try {
          await sql`
            INSERT INTO indibiz_billing (user_id, nomor_layanan, nama_pelanggan, no_wa)
            VALUES (${userId}, ${row.snd}, ${row.nama}, ${row.noWa})
            ON CONFLICT (user_id, nomor_layanan) DO NOTHING
          `;
          successCount++;
        } catch (err) {
          console.error('Error saving row:', err.message);
        }
      }
      return NextResponse.json({ message: 'Sukses', count: successCount }, { status: 201 });
    }

    // Insert Manual
    const { nomorLayanan, namaPelanggan, noWa, nominal } = body;
    const inserted = await sql`
      INSERT INTO indibiz_billing (user_id, nomor_layanan, nama_pelanggan, no_wa, nominal)
      VALUES (${userId}, ${String(nomorLayanan).trim()}, ${String(namaPelanggan).toUpperCase().trim()}, ${String(noWa || '').trim()}, ${Number(nominal) || 0})
      RETURNING *
    `;
    return NextResponse.json({ data: inserted[0] }, { status: 201 });
  } catch (error) {
    console.error('POST error:', error);
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const clearAllUserId = searchParams.get('clearAllUserId');

    if (clearAllUserId) {
      await sql`DELETE FROM indibiz_billing WHERE user_id = ${Number(clearAllUserId)}`;
      return NextResponse.json({ message: 'Dikosongkan' }, { status: 200 });
    }
    await sql`DELETE FROM indibiz_billing WHERE id = ${Number(id)}`;
    return NextResponse.json({ message: 'Dihapus' }, { status: 200 });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}
