export const dynamic = 'force-dynamic';
import { sql } from '../../../lib/db';
import { NextResponse } from 'next/server';

const toNum = (val) => Number(String(val ?? '').replace(/\D/g, '')) || 0;

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = Number(searchParams.get('userId'));
    if (!userId) {
      return NextResponse.json({ message: 'User ID wajib ada' }, { status: 400 });
    }

    const rows = await sql`
      SELECT id, user_id, nomor_layanan, nama_pelanggan, no_wa, periode, nominal, status_chat, created_at
      FROM indibiz_billing
      WHERE user_id = ${userId}
      ORDER BY id DESC
      LIMIT 10000
    `;

    return NextResponse.json({ data: rows }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || 'Gagal mengambil data Indibiz' },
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

    // Bulk import (array items)
    if (Array.isArray(body?.items)) {
      const uniqueMap = new Map();
      for (const item of body.items) {
        const nomor = String(item?.nomorLayanan ?? '').replace(/\D/g, '').trim();
        const nama = String(item?.namaPelanggan ?? '').trim().toUpperCase();
        if (!nomor || !nama) continue;

        uniqueMap.set(nomor, {
          nomor_layanan: nomor,
          nama_pelanggan: nama,
          no_wa: String(item?.noWa ?? '').trim(),
          periode: String(item?.periode ?? '').trim(),
          nominal: toNum(item?.nominal),
        });
      }

      const items = [...uniqueMap.values()];
      if (items.length === 0) {
        return NextResponse.json({ message: 'Tidak ada baris valid untuk diimpor', count: 0 }, { status: 400 });
      }

      await sql`
        INSERT INTO indibiz_billing (user_id, nomor_layanan, nama_pelanggan, no_wa, periode, nominal)
        SELECT
          ${userId}::int,
          t.nomor_layanan,
          t.nama_pelanggan,
          t.no_wa,
          t.periode,
          t.nominal
        FROM unnest(
          ${items.map((x) => x.nomor_layanan)}::text[],
          ${items.map((x) => x.nama_pelanggan)}::text[],
          ${items.map((x) => x.no_wa)}::text[],
          ${items.map((x) => x.periode)}::text[],
          ${items.map((x) => x.nominal)}::numeric[]
        ) AS t(nomor_layanan, nama_pelanggan, no_wa, periode, nominal)
        ON CONFLICT (user_id, nomor_layanan) DO UPDATE SET
          nama_pelanggan = EXCLUDED.nama_pelanggan,
          no_wa = CASE WHEN EXCLUDED.no_wa <> '' THEN EXCLUDED.no_wa ELSE indibiz_billing.no_wa END,
          periode = CASE WHEN EXCLUDED.periode <> '' THEN EXCLUDED.periode ELSE indibiz_billing.periode END,
          nominal = CASE WHEN EXCLUDED.nominal > 0 THEN EXCLUDED.nominal ELSE indibiz_billing.nominal END
      `;

      return NextResponse.json({ message: 'Sukses', count: items.length }, { status: 201 });
    }

    // Input satuan (form manual)
    const nomor = String(body?.nomorLayanan ?? '').replace(/\D/g, '').trim();
    const nama = String(body?.namaPelanggan ?? '').trim().toUpperCase();
    if (!nomor || !nama) {
      return NextResponse.json({ message: 'Nomor layanan dan nama pelanggan wajib diisi' }, { status: 400 });
    }

    const [created] = await sql`
      INSERT INTO indibiz_billing (user_id, nomor_layanan, nama_pelanggan, no_wa, periode, nominal)
      VALUES (
        ${userId},
        ${nomor},
        ${nama},
        ${String(body?.noWa ?? '').trim()},
        ${String(body?.periode ?? '').trim()},
        ${toNum(body?.nominal)}
      )
      ON CONFLICT (user_id, nomor_layanan) DO UPDATE SET
        nama_pelanggan = EXCLUDED.nama_pelanggan,
        no_wa = EXCLUDED.no_wa,
        periode = EXCLUDED.periode,
        nominal = EXCLUDED.nominal
      RETURNING *
    `;

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || 'Gagal menyimpan data Indibiz' },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  try {
    const body = await request.json();
    const id = Number(body?.id);
    if (!id) {
      return NextResponse.json({ message: 'ID data wajib ada' }, { status: 400 });
    }

    const [updated] = await sql`
      UPDATE indibiz_billing
      SET
        nomor_layanan = COALESCE(${body?.nomorLayanan ? String(body.nomorLayanan).replace(/\D/g, '').trim() : null}, nomor_layanan),
        nama_pelanggan = COALESCE(${body?.namaPelanggan ? String(body.namaPelanggan).trim().toUpperCase() : null}, nama_pelanggan),
        no_wa = COALESCE(${body?.noWa !== undefined ? String(body.noWa).trim() : null}, no_wa),
        periode = COALESCE(${body?.periode ? String(body.periode).trim() : null}, periode),
        nominal = COALESCE(${body?.nominal !== undefined ? toNum(body.nominal) : null}, nominal),
        status_chat = COALESCE(${body?.statusChat ? String(body.statusChat).trim() : null}, status_chat)
      WHERE id = ${id}
      RETURNING *
    `;

    return NextResponse.json({ data: updated }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || 'Gagal memperbarui data Indibiz' },
      { status: 500 }
    );
  }
}

export async function DELETE(request) {
  try {
    const { searchParams } = new URL(request.url);
    const clearAllUserId = Number(searchParams.get('clearAllUserId'));
    if (clearAllUserId) {
      await sql`DELETE FROM indibiz_billing WHERE user_id = ${clearAllUserId}`;
      return NextResponse.json({ message: 'Semua data dikosongkan' }, { status: 200 });
    }

    const id = Number(searchParams.get('id'));
    if (!id) {
      return NextResponse.json({ message: 'ID wajib ada' }, { status: 400 });
    }

    await sql`DELETE FROM indibiz_billing WHERE id = ${id}`;
    return NextResponse.json({ message: 'Data dihapus' }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || 'Gagal menghapus data Indibiz' },
      { status: 500 }
    );
  }
}
