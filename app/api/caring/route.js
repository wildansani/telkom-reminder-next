export const dynamic = 'force-dynamic';
import { sql } from '../../../lib/db';
import { NextResponse } from 'next/server';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get('userId');
  const role = String(searchParams.get('role') || '').toLowerCase();
  const targetUserId = searchParams.get('targetUserId');

  try {
    // Mode khusus MENTOR: pantau semua laporan caring anak magang atau filter 1 anak magang
    if (role === 'mentor') {
      const interns = await sql`
        SELECT DISTINCT u.id, u.username, COALESCE(u.name, u.username) AS name
        FROM users u
        WHERE LOWER(COALESCE(u.role, 'am')) <> 'mentor'
        ORDER BY name ASC
      `;

      let data;
      if (targetUserId && targetUserId !== 'all') {
        data = await sql`
          SELECT d.*, COALESCE(u.name, u.username, d.nama_pic) AS user_name
          FROM daily_caring_reports d
          LEFT JOIN users u ON u.id = d.user_id
          WHERE d.user_id = ${Number(targetUserId)}
          ORDER BY d.tgl_report DESC, d.id DESC
          LIMIT 200
        `;
      } else {
        data = await sql`
          SELECT d.*, COALESCE(u.name, u.username, d.nama_pic) AS user_name
          FROM daily_caring_reports d
          LEFT JOIN users u ON u.id = d.user_id
          ORDER BY d.tgl_report DESC, d.id DESC
          LIMIT 300
        `;
      }

      return NextResponse.json({ data, interns }, { status: 200 });
    }

    // Mode normal anak magang / AM
    if (!userId) {
      return NextResponse.json({ message: 'User ID diperlukan' }, { status: 400 });
    }

    const data = await sql`
      SELECT *
      FROM daily_caring_reports
      WHERE user_id = ${Number(userId)}
      ORDER BY tgl_report DESC
      LIMIT 50
    `;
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

    const d = body.data;

    const inserted = await sql`
      INSERT INTO daily_caring_reports (
        user_id, nama_pic, tgl_report, total_konfirmasi, hasil_caring_ulang,
        not_contacted, contacted, reject, tagihan_melonjak, kendala_keuangan,
        sudah_minta_cabut, tidak_merasa_pasang, janji_bayar, tidak_ada_cp,
        sudah_bayar, caring_by_wa
      ) VALUES (
        ${userId}, ${d.nama_pic}, ${d.tgl_report}, ${d.total_konfirmasi}, ${d.hasil_caring_ulang},
        ${d.not_contacted}, ${d.contacted}, ${d.reject}, ${d.tagihan_melonjak}, ${d.kendala_keuangan},
        ${d.sudah_minta_cabut}, ${d.tidak_merasa_pasang}, ${d.janji_bayar}, ${d.tidak_ada_cp},
        ${d.sudah_bayar}, ${d.caring_by_wa}
      ) RETURNING *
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
      await sql`DELETE FROM daily_caring_reports WHERE user_id = ${Number(clearAllUserId)}`;
      return NextResponse.json({ message: 'Dikosongkan' }, { status: 200 });
    }
    await sql`DELETE FROM daily_caring_reports WHERE id = ${Number(id)}`;
    return NextResponse.json({ message: 'Dihapus' }, { status: 200 });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}
