export const dynamic = 'force-dynamic';
import { sql } from '../../../lib/db';
import { NextResponse } from 'next/server';

async function initTable() {
  await sql`
    CREATE TABLE IF NOT EXISTS indibiz_billing (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      nomor_layanan TEXT NOT NULL,
      nama_pelanggan TEXT NOT NULL,
      no_wa TEXT DEFAULT '',
      periode TEXT DEFAULT '',
      nominal BIGINT DEFAULT 0,
      status_chat TEXT DEFAULT 'BELUM_CHAT',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `;
  await sql`ALTER TABLE indibiz_billing ADD COLUMN IF NOT EXISTS datel_sto TEXT DEFAULT 'Priangan Timur'`;
  await sql`ALTER TABLE indibiz_billing ADD COLUMN IF NOT EXISTS status_caring TEXT DEFAULT 'BELUM_CARING'`;
  await sql`ALTER TABLE indibiz_billing ADD COLUMN IF NOT EXISTS status_visit TEXT DEFAULT 'BELUM_VISIT'`;
  await sql`ALTER TABLE indibiz_billing ADD COLUMN IF NOT EXISTS umur_tunggakan TEXT DEFAULT '1 Bulan'`;
  await sql`ALTER TABLE indibiz_billing ADD COLUMN IF NOT EXISTS pic_petugas TEXT DEFAULT 'Tim Billing'`;
  await sql`ALTER TABLE indibiz_billing ADD COLUMN IF NOT EXISTS alamat TEXT DEFAULT ''`;
  await sql`ALTER TABLE indibiz_billing ADD COLUMN IF NOT EXISTS produk TEXT DEFAULT 'Indibiz / Wireline'`;
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get('userId');
  if (!userId) return NextResponse.json({ message: 'User ID diperlukan' }, { status: 400 });

  try {
    await initTable();
    const data = await sql`SELECT * FROM indibiz_billing WHERE user_id = ${Number(userId)} ORDER BY nama_pelanggan ASC LIMIT 10000`;
    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    await initTable();
    const body = await request.json();
    const userId = Number(body.userId);
    if (!userId) return NextResponse.json({ message: 'User ID tidak valid' }, { status: 400 });

    // Mode Bulk Import
    if (Array.isArray(body.items)) {
      let successCount = 0;
      // Insert satu per satu agar jika ada 1 error, tidak menggagalkan semuanya
      for (const item of body.items) {
        const snd = String(item.nomorLayanan || '').trim();
        const nama = String(item.namaPelanggan || '').toUpperCase().trim();
        if (!snd || !nama) continue;

        try {
          await sql`
            INSERT INTO indibiz_billing (
              user_id, nomor_layanan, nama_pelanggan, no_wa, periode, nominal,
              status_chat, datel_sto, status_caring, status_visit, umur_tunggakan, pic_petugas, alamat, produk
            ) VALUES (
              ${userId}, ${snd}, ${nama}, ${String(item.noWa || '')}, ${String(item.periode || '')}, ${Number(item.nominal) || 0},
              'BELUM_CHAT', ${String(item.datelSto || 'Priangan Timur')}, ${String(item.statusCaring || 'BELUM_CARING')},
              ${String(item.statusVisit || 'BELUM_VISIT')}, ${String(item.umurTunggakan || '1 Bulan')}, ${String(item.picPetugas || 'Tim Billing')},
              ${String(item.alamat || '')}, ${String(item.produk || 'Indibiz')}
            ) ON CONFLICT (user_id, nomor_layanan) DO UPDATE SET
              nama_pelanggan = EXCLUDED.nama_pelanggan, nominal = EXCLUDED.nominal
          `;
          successCount++;
        } catch (err) {
          console.error('Skip baris:', snd, err.message);
        }
      }
      return NextResponse.json({ message: 'Selesai', count: successCount }, { status: 201 });
    }

    // Mode Insert Single (Manual)
    const { nomorLayanan, namaPelanggan, noWa, nominal } = body;
    const inserted = await sql`
      INSERT INTO indibiz_billing (user_id, nomor_layanan, nama_pelanggan, no_wa, periode, nominal)
      VALUES (${userId}, ${String(nomorLayanan).trim()}, ${String(namaPelanggan).toUpperCase().trim()}, ${String(noWa || '').trim()}, 'Bulan Ini', ${Number(nominal) || 0})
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
