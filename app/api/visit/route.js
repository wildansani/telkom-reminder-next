export const dynamic = 'force-dynamic';
import { sql } from '../../../lib/db';
import { NextResponse } from 'next/server';

const toInt = (v) => {
  const n = Number(String(v ?? 0).replace(/[^0-9-]/g, ''));
  return Number.isFinite(n) ? Math.max(0, Math.trunc(n)) : 0;
};

const toDate = (v) => {
  const s = String(v ?? '').trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return new Date().toISOString().slice(0, 10);
};

const toSesi = (v) => (String(v ?? '').trim().toLowerCase() === 'sore' ? 'Sore' : 'Pagi');

const toRowKind = (v) => {
  const s = String(v ?? '').trim().toLowerCase();
  if (s === 'datel') return 'datel';
  if (s === 'grand_total') return 'grand_total';
  return 'telda';
};

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const role = String(searchParams.get('role') || '').toLowerCase();
    const targetUserId = searchParams.get('targetUserId');
    const userId = Number(searchParams.get('userId'));

    if (role === 'mentor') {
      const interns = await sql`
        SELECT DISTINCT u.id, u.username, COALESCE(u.name, u.nama_lengkap, u.username) AS name
        FROM users u
        WHERE LOWER(COALESCE(u.role, 'am')) <> 'mentor'
        ORDER BY name ASC
      `;

      const rows =
        targetUserId && targetUserId !== 'all'
          ? await sql`
              SELECT id, user_id, tanggal_visit, sesi, datel, nama_telda,
                     pickup, dikunjungi, bertemu, janji_bayar, lunas,
                     COALESCE(ach_pct, '') AS ach_pct,
                     COALESCE(kode_ar, '') AS kode_ar,
                     COALESCE(row_kind, 'telda') AS row_kind,
                     created_at
              FROM visit_collection
              WHERE user_id = ${Number(targetUserId)}
              ORDER BY tanggal_visit DESC, CASE WHEN sesi = 'Sore' THEN 2 ELSE 1 END DESC, id ASC
            `
          : await sql`
              SELECT id, user_id, tanggal_visit, sesi, datel, nama_telda,
                     pickup, dikunjungi, bertemu, janji_bayar, lunas,
                     COALESCE(ach_pct, '') AS ach_pct,
                     COALESCE(kode_ar, '') AS kode_ar,
                     COALESCE(row_kind, 'telda') AS row_kind,
                     created_at
              FROM visit_collection
              ORDER BY tanggal_visit DESC, CASE WHEN sesi = 'Sore' THEN 2 ELSE 1 END DESC, id ASC
              LIMIT 400
            `;

      return NextResponse.json({ data: rows, interns }, { status: 200 });
    }

    if (!userId) {
      return NextResponse.json({ message: 'User ID diperlukan' }, { status: 400 });
    }

    const rows = await sql`
      SELECT id, user_id, tanggal_visit, sesi, datel, nama_telda,
             pickup, dikunjungi, bertemu, janji_bayar, lunas,
             COALESCE(ach_pct, '') AS ach_pct,
             COALESCE(kode_ar, '') AS kode_ar,
             COALESCE(row_kind, 'telda') AS row_kind,
             created_at
      FROM visit_collection
      WHERE user_id = ${userId}
      ORDER BY tanggal_visit DESC, CASE WHEN sesi = 'Sore' THEN 2 ELSE 1 END DESC, id ASC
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

    const tanggalVisit = toDate(body?.tanggalVisit);
    const sesi = toSesi(body?.sesi);

    if (!Array.isArray(body?.items)) {
      return NextResponse.json({ message: 'Payload items wajib berupa array' }, { status: 400 });
    }

    const cleanItems = body.items
      .map((it) => ({
        datel: String(it?.datel || 'TASIKMALAYA').trim().toUpperCase(),
        nama_telda: String(it?.nama_telda || '').trim(),
        pickup: toInt(it?.pickup),
        dikunjungi: toInt(it?.dikunjungi),
        bertemu: toInt(it?.bertemu),
        janji_bayar: toInt(it?.janji_bayar),
        lunas: toInt(it?.lunas),
        ach_pct: String(it?.ach_pct || '').trim(),
        kode_ar: String(it?.kode_ar || '').trim(),
        row_kind: toRowKind(it?.row_kind),
      }))
      .filter((it) => it.nama_telda.length > 0);

    if (cleanItems.length === 0) {
      return NextResponse.json({ message: 'Tidak ada baris data valid untuk disimpan' }, { status: 400 });
    }

    await sql`
      DELETE FROM visit_collection
      WHERE user_id = ${userId}
        AND tanggal_visit::date = ${tanggalVisit}::date
        AND LOWER(COALESCE(sesi, 'Pagi')) = LOWER(${sesi})
    `;

    await sql`
      INSERT INTO visit_collection
        (user_id, tanggal_visit, sesi, datel, nama_telda, pickup, dikunjungi, bertemu, janji_bayar, lunas, ach_pct, kode_ar, row_kind)
      SELECT
        ${userId}::int,
        ${tanggalVisit}::date,
        ${sesi}::text,
        t.datel,
        t.nama_telda,
        t.pickup,
        t.dikunjungi,
        t.bertemu,
        t.janji_bayar,
        t.lunas,
        t.ach_pct,
        t.kode_ar,
        t.row_kind
      FROM unnest(
        ${cleanItems.map((x) => x.datel)}::text[],
        ${cleanItems.map((x) => x.nama_telda)}::text[],
        ${cleanItems.map((x) => x.pickup)}::int[],
        ${cleanItems.map((x) => x.dikunjungi)}::int[],
        ${cleanItems.map((x) => x.bertemu)}::int[],
        ${cleanItems.map((x) => x.janji_bayar)}::int[],
        ${cleanItems.map((x) => x.lunas)}::int[],
        ${cleanItems.map((x) => x.ach_pct)}::text[],
        ${cleanItems.map((x) => x.kode_ar)}::text[],
        ${cleanItems.map((x) => x.row_kind)}::text[]
      ) AS t(datel, nama_telda, pickup, dikunjungi, bertemu, janji_bayar, lunas, ach_pct, kode_ar, row_kind)
    `;

    return NextResponse.json(
      {
        message: `Data Visit Collection (${tanggalVisit} • ${sesi}) tersimpan`,
        count: cleanItems.length,
      },
      { status: 201 }
    );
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
    const userId = Number(searchParams.get('clearAllUserId') || searchParams.get('userId'));
    if (!userId) {
      return NextResponse.json({ message: 'User ID diperlukan untuk menghapus' }, { status: 400 });
    }

    const tanggalRaw = searchParams.get('tanggal');
    const sesiRaw = searchParams.get('sesi');

    if (tanggalRaw && sesiRaw) {
      const tgl = toDate(tanggalRaw);
      const sesi = toSesi(sesiRaw);

      await sql`
        DELETE FROM visit_collection
        WHERE user_id = ${userId}
          AND tanggal_visit::date = ${tgl}::date
          AND LOWER(COALESCE(sesi, 'Pagi')) = LOWER(${sesi})
      `;

      return NextResponse.json(
        { message: `Sesi ${sesi} tanggal ${tgl} berhasil dihapus` },
        { status: 200 }
      );
    }

    if (tanggalRaw) {
      const tgl = toDate(tanggalRaw);
      await sql`
        DELETE FROM visit_collection
        WHERE user_id = ${userId}
          AND tanggal_visit::date = ${tgl}::date
      `;
      return NextResponse.json(
        { message: `Data tanggal ${tgl} berhasil dihapus` },
        { status: 200 }
      );
    }

    await sql`DELETE FROM visit_collection WHERE user_id = ${userId}`;
    return NextResponse.json(
      { message: 'Semua data Visit Collection berhasil dihapus' },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || 'Gagal menghapus data Visit Collection' },
      { status: 500 }
    );
  }
}
