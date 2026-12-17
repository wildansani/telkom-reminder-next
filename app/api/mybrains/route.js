export const dynamic = 'force-dynamic';
import { sql } from '../../../lib/db';
import { NextResponse } from 'next/server';

const toBigIntStr = (v) => {
  const raw = String(v ?? 0).trim();
  if (!raw || raw === '-' || raw.toUpperCase().includes('VALUE')) return '0';
  const cleaned = raw.replace(/[^0-9-]/g, '');
  if (!cleaned || cleaned === '-') return '0';
  try {
    return BigInt(cleaned).toString();
  } catch {
    return '0';
  }
};

const toDate = (v) => {
  const s = String(v ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return new Date().toISOString().slice(0, 10);
};

const toSesi = (v) => (String(v ?? '').trim().toLowerCase() === 'sore' ? 'Sore' : 'Pagi');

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
              SELECT id, user_id, tanggal_laporan, sesi, judul_laporan, item_label,
                     billing, cash_coll, pct_c3mr, pct_ach, saldo, gap, growth, rank_label,
                     is_summary, sort_order, created_at
              FROM mybrains_saldo
              WHERE user_id = ${Number(targetUserId)}
              ORDER BY tanggal_laporan DESC, CASE WHEN sesi = 'Sore' THEN 2 ELSE 1 END DESC, sort_order ASC, id ASC
            `
          : await sql`
              SELECT id, user_id, tanggal_laporan, sesi, judul_laporan, item_label,
                     billing, cash_coll, pct_c3mr, pct_ach, saldo, gap, growth, rank_label,
                     is_summary, sort_order, created_at
              FROM mybrains_saldo
              ORDER BY tanggal_laporan DESC, CASE WHEN sesi = 'Sore' THEN 2 ELSE 1 END DESC, sort_order ASC, id ASC
              LIMIT 400
            `;

      return NextResponse.json({ data: rows, interns }, { status: 200 });
    }

    if (!userId) {
      return NextResponse.json({ message: 'User ID diperlukan' }, { status: 400 });
    }

    const rows = await sql`
      SELECT id, user_id, tanggal_laporan, sesi, judul_laporan, item_label,
             billing, cash_coll, pct_c3mr, pct_ach, saldo, gap, growth, rank_label,
             is_summary, sort_order, created_at
      FROM mybrains_saldo
      WHERE user_id = ${userId}
      ORDER BY tanggal_laporan DESC, CASE WHEN sesi = 'Sore' THEN 2 ELSE 1 END DESC, sort_order ASC, id ASC
    `;

    return NextResponse.json({ data: rows }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || 'Gagal mengambil data Saldo Tagihan MyBrains' },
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

    const tanggalLaporan = toDate(body?.tanggalLaporan);
    const sesi = toSesi(body?.sesi);
    const judulLaporan = String(body?.judulLaporan || 'C3MR TREG 2').trim() || 'C3MR TREG 2';

    if (!Array.isArray(body?.items)) {
      return NextResponse.json({ message: 'Payload items wajib berupa array' }, { status: 400 });
    }

    const cleanItems = body.items
      .map((it, idx) => ({
        item_label: String(it?.item_label || '').trim(),
        billing: toBigIntStr(it?.billing),
        cash_coll: toBigIntStr(it?.cash_coll),
        pct_c3mr: String(it?.pct_c3mr || '0.00%').trim() || '0.00%',
        pct_ach: String(it?.pct_ach || '0.00%').trim() || '0.00%',
        saldo: toBigIntStr(it?.saldo),
        gap: toBigIntStr(it?.gap),
        growth: String(it?.growth || '0.00%').trim() || '0.00%',
        rank_label: String(it?.rank_label || '-').trim() || '-',
        is_summary: Boolean(it?.is_summary),
        sort_order: idx + 1,
      }))
      .filter((it) => it.item_label.length > 0);

    if (cleanItems.length === 0) {
      return NextResponse.json({ message: 'Tidak ada baris data valid' }, { status: 400 });
    }

    await sql`
      DELETE FROM mybrains_saldo
      WHERE user_id = ${userId}
        AND tanggal_laporan = ${tanggalLaporan}::date
        AND sesi = ${sesi}
        AND judul_laporan = ${judulLaporan}
    `;

    await sql`
      INSERT INTO mybrains_saldo
        (user_id, tanggal_laporan, sesi, judul_laporan, item_label,
         billing, cash_coll, pct_c3mr, pct_ach, saldo, gap, growth, rank_label,
         is_summary, sort_order)
      SELECT
        ${userId}::int,
        ${tanggalLaporan}::date,
        ${sesi}::text,
        ${judulLaporan}::text,
        t.item_label,
        t.billing::bigint,
        t.cash_coll::bigint,
        t.pct_c3mr,
        t.pct_ach,
        t.saldo::bigint,
        t.gap::bigint,
        t.growth,
        t.rank_label,
        t.is_summary,
        t.sort_order
      FROM unnest(
        ${cleanItems.map((x) => x.item_label)}::text[],
        ${cleanItems.map((x) => x.billing)}::text[],
        ${cleanItems.map((x) => x.cash_coll)}::text[],
        ${cleanItems.map((x) => x.pct_c3mr)}::text[],
        ${cleanItems.map((x) => x.pct_ach)}::text[],
        ${cleanItems.map((x) => x.saldo)}::text[],
        ${cleanItems.map((x) => x.gap)}::text[],
        ${cleanItems.map((x) => x.growth)}::text[],
        ${cleanItems.map((x) => x.rank_label)}::text[],
        ${cleanItems.map((x) => x.is_summary)}::boolean[],
        ${cleanItems.map((x) => x.sort_order)}::int[]
      ) AS t(item_label, billing, cash_coll, pct_c3mr, pct_ach, saldo, gap, growth, rank_label, is_summary, sort_order)
    `;

    return NextResponse.json(
      {
        message: `Snapshot ${judulLaporan} (${tanggalLaporan} • ${sesi}) tersimpan`,
        count: cleanItems.length,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || 'Gagal menyimpan data Saldo Tagihan MyBrains' },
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
    const judul = searchParams.get('judul');

    if (tanggal && sesi && judul) {
      await sql`
        DELETE FROM mybrains_saldo
        WHERE user_id = ${clearAllUserId}
          AND tanggal_laporan = ${toDate(tanggal)}::date
          AND sesi = ${toSesi(sesi)}
          AND judul_laporan = ${String(judul)}
      `;
      return NextResponse.json({ message: 'Snapshot terpilih dihapus' }, { status: 200 });
    }

    await sql`DELETE FROM mybrains_saldo WHERE user_id = ${clearAllUserId}`;
    return NextResponse.json({ message: 'Semua data Saldo Tagihan MyBrains dikosongkan' }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || 'Gagal menghapus data' },
      { status: 500 }
    );
  }
}
