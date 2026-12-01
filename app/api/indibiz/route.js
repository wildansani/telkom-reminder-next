export const dynamic = 'force-dynamic';
import { sql } from '../../../lib/db';
import { NextResponse } from 'next/server';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get('userId');
  if (!userId) return NextResponse.json({ message: 'User ID diperlukan' }, { status: 400 });

  try {
    const data = await sql`SELECT * FROM indibiz_billing WHERE user_id = ${Number(userId)} ORDER BY nama_pelanggan ASC LIMIT 5000`;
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
      const validRows = body.items.filter(item => {
        const snd = String(item.nomorLayanan || '').trim();
        const nama = String(item.namaPelanggan || '').trim();
        return snd.length > 5 && nama.length > 2;
      });

      if (validRows.length === 0) return NextResponse.json({ message: 'Tidak ada data valid', count: 0 }, { status: 200 });

      const valuesSql = [];
      const params = [userId];
      let p = 2;
      
      for (const item of validRows) {
        const snd = String(item.nomorLayanan).trim();
        const nama = String(item.namaPelanggan).toUpperCase().trim();
        const wa = String(item.noWa || '').trim();
        const nominal = Math.max(0, Math.round(Number(item.nominal) || 0));
        
        valuesSql.push(`($1, $${p++}, $${p++}, $${p++}, $${p++})`);
        params.push(snd, nama, wa, nominal);
      }

      const finalSql = `
        INSERT INTO indibiz_billing (user_id, nomor_layanan, nama_pelanggan, no_wa, nominal)
        VALUES ${valuesSql.join(', ')}
        ON CONFLICT (user_id, nomor_layanan) DO UPDATE SET
          nama_pelanggan = EXCLUDED.nama_pelanggan,
          no_wa = EXCLUDED.no_wa
      `;

      await sql.query(finalSql, params);
      return NextResponse.json({ message: 'Sukses', count: validRows.length }, { status: 201 });
    }

    const { nomorLayanan, namaPelanggan, noWa, nominal } = body;
    const inserted = await sql`
      INSERT INTO indibiz_billing (user_id, nomor_layanan, nama_pelanggan, no_wa, nominal)
      VALUES (${userId}, ${String(nomorLayanan).trim()}, ${String(namaPelanggan).toUpperCase().trim()}, ${String(noWa || '').trim()}, ${Number(nominal) || 0})
      RETURNING *
    `;
    return NextResponse.json({ data: inserted[0] }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}

// INI FUNGSI YANG SEMPAT HILANG
export async function PUT(request) {
  try {
    const body = await request.json();
    const { id, nomorLayanan, namaPelanggan, noWa, nominal, statusChat } = body;
    
    if (!id) return NextResponse.json({ message: 'ID diperlukan' }, { status: 400 });

    const updated = await sql`
      UPDATE indibiz_billing SET 
        nomor_layanan = ${String(nomorLayanan).trim()},
        nama_pelanggan = ${String(namaPelanggan).toUpperCase().trim()},
        no_wa = ${String(noWa || '').trim()},
        nominal = ${Math.max(0, Math.round(Number(nominal) || 0))},
        status_chat = ${statusChat || 'BELUM_CHAT'}
      WHERE id = ${Number(id)} RETURNING *
    `;
    
    return NextResponse.json({ data: updated[0] }, { status: 200 });
  } catch (error) {
    console.error('PUT error:', error);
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
