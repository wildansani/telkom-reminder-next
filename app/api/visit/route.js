export const dynamic = 'force-dynamic';
import { sql } from '../../../lib/db';
import { NextResponse } from 'next/server';

const toInt = (v) => Math.max(0, parseInt(String(v ?? 0).replace(/\D/g, ''), 10) || 0);

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = Number(searchParams.get('userId'));
    if (!userId) {
      return NextResponse.json({ message: 'User ID diperlukan' }, { status: 400 });
    }

    const rows = await sql`
      SELECT id, user_id, periode, posisi_info, datel, nama_telda,
             pickup, dikunjungi, bertemu, janji_bayar, lunas, sort_order, created_at
      FROM visit_collection
      WHERE user_id = ${userId}
      ORDER BY sort_order ASC, id ASC
    `;

    return NextResponse.json({ data: rows }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || 'Gagal mengambil data Visit Collection' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const userId = Number(body?.userId);
    if (!userId) {
      return NextResponse.json({ message: 'User ID tidak valid' }, { status: 400 });
    }

    const periode = String(body?.periode || 'November 2026').trim();
    const posisiInfo = String(body?.posisiInfo || 'Witel Priangan Timur').trim();

    if (Array.isArray(body?.items)) {
      const cleanItems = body.items
        .map((it, idx) => ({
          datel: String(it?.datel || 'LAINNYA').trim().toUpperCase(),
          nama_telda: String(it?.nama_telda || '').trim(),
          pickup: toInt(it?.pickup),
          dikunjungi: toInt(it?.dikunjungi),
          bertemu: toInt(it?.bertemu),
          janji_bayar: toInt(it?.janji_bayar),
          lunas: toInt(it?.lunas),
          sort_order: idx + 1,
        }))
        .filter((it) => it.nama_telda.length > 0);

      if (cleanItems.length === 0) {
        return NextResponse.json({ message: 'Tidak ada baris data valid' }, { status: 400 });
      }

      await sql`DELETE FROM visit_collection WHERE user_id = ${userId}`;

      await sql`
        INSERT INTO visit_collection
          (user_id, periode, posisi_info, datel, nama_telda, pickup, dikunjungi, bertemu, janji_bayar, lunas, sort_order)
        SELECT
          ${userId}::int,
          ${periode}::text,
          ${posisiInfo}::text,
          t.datel,
          t.nama_telda,
          t.pickup,
          t.dikunjungi,
          t.bertemu,
          t.janji_bayar,
          t.lunas,
          t.sort_order
        FROM unnest(
          ${cleanItems.map((x) => x.datel)}::text[],
          ${cleanItems.map((x) => x.nama_telda)}::text[],
          ${cleanItems.map((x) => x.pickup)}::int[],
          ${cleanItems.map((x) => x.dikunjungi)}::int[],
          ${cleanItems.map((x) => x.bertemu)}::int[],
          ${cleanItems.map((x) => x.janji_bayar)}::int[],
          ${cleanItems.map((x) => x.lunas)}::int[],
          ${cleanItems.map((x) => x.sort_order)}::int[]
        ) AS t(datel, nama_telda, pickup, dikunjungi, bertemu, janji_bayar, lunas, sort_order)
      `;

      return NextResponse.json({ message: 'Data Visit Collection tersimpan', count: cleanItems.length }, { status: 201 });
    }

    const namaTelda = String(body?.nama_telda || '').trim();
    if (!namaTelda) {
      return NextResponse.json({ message: 'Nama TELDA wajib diisi' }, { status: 400 });
    }

    const [created] = await sql`
      INSERT INTO visit_collection
        (user_id, periode, posisi_info, datel, nama_telda, pickup, dikunjungi, bertemu, janji_bayar, lunas, sort_order)
      VALUES (
        ${userId},
        ${periode},
        ${posisiInfo},
        ${String(body?.datel || 'LAINNYA').trim().toUpperCase()},
        ${namaTelda},
        ${toInt(body?.pickup)},
        ${toInt(body?.dikunjungi)},
        ${toInt(body?.bertemu)},
        ${toInt(body?.janji_bayar)},
        ${toInt(body?.lunas)},
        ${toInt(body?.sort_order)}
      )
      RETURNING *
    `;

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || 'Gagal menyimpan data Visit Collection' },
      { status: 500 }
    );
  }
}

export async function DELETE(request) {
  try {
    const { searchParams } = new URL(request.url);
    const clearAllUserId = Number(searchParams.get('clearAllUserId'));
    if (!clearAllUserId) {
      return NextResponse.json({ message: 'clearAllUserId diperlukan' }, { status: 400 });
    }

    await sql`DELETE FROM visit_collection WHERE user_id = ${clearAllUserId}`;
    return NextResponse.json({ message: 'Semua data Visit Collection dikosongkan' }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || 'Gagal mengosongkan data' },
      { status: 500 }
    );
  }
}
