export const dynamic = 'force-dynamic';
import { sql } from '../../../lib/db';
import { NextResponse } from 'next/server';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get('userId');
  if (!userId) return NextResponse.json({ message: 'User ID diperlukan' }, { status: 400 });

  try {
    const data = await sql`SELECT * FROM caring_logs WHERE user_id = ${Number(userId)} ORDER BY tgl_caring DESC`;
    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const userId = Number(body.userId);
    if (!userId) return NextResponse.json({ message: 'User ID tidak valid' }, { status: 400 });

    if (Array.isArray(body.items)) {
      const validRows = body.items.filter(item => item.snd && item.tgl_caring);
      if (validRows.length === 0) return NextResponse.json({ message: 'Tidak ada data valid' }, { status: 200 });

      let successCount = 0;
      
      // GUNAKAN LOOPING (Karena Neon tidak mendukung bulk insert manual seperti sql.query)
      for (const item of validRows) {
        try {
          await sql`
            INSERT INTO caring_logs (user_id, snd, nama_ncli, tgl_caring, status_caring, frekuensi, voc)
            VALUES (
              ${userId}, 
              ${String(item.snd).trim()}, 
              ${String(item.nama_ncli || '').trim()}, 
              ${item.tgl_caring}, 
              ${String(item.status_caring || '').trim()}, 
              ${Number(item.frekuensi) || 1},
              ${String(item.voc || '').trim()}
            )
          `;
          successCount++;
        } catch (err) {
          console.error('Gagal insert satu baris:', err.message);
        }
      }
      
      return NextResponse.json({ message: 'Sukses', count: successCount }, { status: 201 });
    }

    // Single Insert
    const { snd, nama_ncli, tgl_caring, status_caring, frekuensi, voc } = body;
    const inserted = await sql`
      INSERT INTO caring_logs (user_id, snd, nama_ncli, tgl_caring, status_caring, frekuensi, voc)
      VALUES (${userId}, ${snd}, ${nama_ncli}, ${tgl_caring}, ${status_caring}, ${frekuensi}, ${voc})
      RETURNING *
    `;
    return NextResponse.json({ data: inserted[0] }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const clearAllUserId = searchParams.get('clearAllUserId');

    if (clearAllUserId) {
      await sql`DELETE FROM caring_logs WHERE user_id = ${Number(clearAllUserId)}`;
      return NextResponse.json({ message: 'Dikosongkan' }, { status: 200 });
    }
    await sql`DELETE FROM caring_logs WHERE id = ${Number(id)}`;
    return NextResponse.json({ message: 'Dihapus' }, { status: 200 });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}
