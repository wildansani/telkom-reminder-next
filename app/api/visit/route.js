export const dynamic = 'force-dynamic';
import { sql } from '../../../lib/db';
import { NextResponse } from 'next/server';

const toInt = (v) => Math.max(0, parseInt(String(v ?? 0).replace(/\D/g, ''), 10) || 0);
const toDate = (v) => {
  const s = String(v ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return new Date().toISOString().slice(0, 10);
};
const toSesi = (v) => (String(v ?? '').trim().toLowerCase() === 'sore' ? 'Sore' : 'Pagi');

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = Number(searchParams.get('userId'));
    if (!userId) {
      return NextResponse.json({ message: 'User ID diperlukan' }, { status: 400 });
    }

    const tanggal = searchParams.get('tanggal');
    const sesi = searchParams.get('sesi');

    let rows;
    if (tanggal && sesi) {
      rows = await sql`
        SELECT id, user_id, periode, posisi_info, tanggal_laporan, sesi, datel, nama_telda,
               pickup, dikunjungi, bertemu, janji_bayar, lunas, sort_order, created_at
        FROM visit_collection
        WHERE user_id = ${userId}
          AND tanggal_laporan = ${toDate(tanggal)}::date
          AND sesi = ${toSesi(sesi)}
        ORDER BY sort_order ASC, id ASC
      `;
    } else {
      rows = await sql`
        SELECT id, user_id, periode, posisi_info, tanggal_laporan, sesi, datel, nama_telda,
               pickup, dikunjungi, bertemu, janji_bayar, lunas, sort_order, created_at
        FROM visit_collection
        WHERE user_id = ${userId}
        ORDER BY tanggal_laporan DESC, CASE WHEN sesi = 'Sore' THEN 2 ELSE 1 END DESC, sort_order ASC, id ASC
      `;
    }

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
    const tanggalLaporan = toDate(body?.tanggalLaporan);
    const sesi = toSesi(body?.sesi);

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

      // Ganti hanya snapshot pada (user_id, tanggal_laporan, sesi) yang sama
      await sql`
        DELETE FROM visit_collection
        WHERE user_id = ${userId}
          AND tanggal_laporan = ${tanggalLaporan}::date
          AND sesi = ${sesi}
      `;

      await sql`
        INSERT INTO visit_collection
          (user_id, periode, posisi_info, tanggal_laporan, sesi, datel, nama_telda,
           pickup, dikunjungi, bertemu, janji_bayar, lunas, sort_order)
        SELECT
          ${userId}::int,
          ${periode}::text,
          ${posisiInfo}::text,
          ${tanggalLaporan}::date,
          ${sesi}::text,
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

      return NextResponse.json(
        {
          message: `Snapshot ${tanggalLaporan} (${sesi}) tersimpan`,
          count: cleanItems.length,
          tanggalLaporan,
          sesi,
        },
        { status: 201 }
      );
    }

    return NextResponse.json({ message: 'Payload items wajib berupa array' }, { status: 400 });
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

    const tanggal = searchParams.get('tanggal');
    const sesi = searchParams.get('sesi');

    if (tanggal && sesi) {
      await sql`
        DELETE FROM visit_collection
        WHERE user_id = ${clearAllUserId}
          AND tanggal_laporan = ${toDate(tanggal)}::date
          AND sesi = ${toSesi(sesi)}
      `;
      return NextResponse.json({ message: `Snapshot ${tanggal} (${sesi}) dihapus` }, { status: 200 });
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
