export const dynamic = 'force-dynamic';
import { sql } from '../../../lib/db';
import { NextResponse } from 'next/server';

async function sendTelegramPin(username, fullName, pinCode) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    throw new Error('Konfigurasi TELEGRAM_BOT_TOKEN atau TELEGRAM_CHAT_ID belum diatur di Environment Variables.');
  }

  const text = [
    'KODE VERIFIKASI LOGIN - EBS PORTAL TELKOM',
    '----------------------------------------',
    `User: ${fullName || username} (${username})`,
    `PIN Akses: ${pinCode}`,
    'Masa Berlaku: 5 menit',
    '',
    'Abaikan pesan ini jika Anda tidak sedang mencoba masuk ke portal.',
  ].join('\n');

  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
    }),
  });

  const data = await res.json();
  if (!res.ok || !data?.ok) {
    throw new Error(data?.description || 'Gagal mengirim PIN ke Telegram');
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const action = String(body?.action || 'login').trim();
    const username = String(body?.username || '').trim();

    if (!username) {
      return NextResponse.json({ message: 'Username wajib diisi' }, { status: 400 });
    }

    // TAHAP 2: Verifikasi PIN dari Telegram
    if (action === 'verify_pin') {
      const pinInput = String(body?.pin || '').trim();
      if (!/^\d{6}$/.test(pinInput)) {
        return NextResponse.json({ message: 'Masukkan 6 digit PIN yang dikirim ke Telegram' }, { status: 400 });
      }

      const rows = await sql`
        SELECT id, username, name, role, login_pin, pin_expires_at
        FROM users
        WHERE LOWER(username) = LOWER(${username})
        LIMIT 1
      `;

      const user = rows[0];
      if (!user || !user.login_pin) {
        return NextResponse.json({ message: 'Sesi PIN tidak ditemukan. Silakan login ulang.' }, { status: 401 });
      }

      if (user.pin_expires_at && new Date(user.pin_expires_at).getTime() < Date.now()) {
        return NextResponse.json({ message: 'PIN sudah kedaluwarsa (lebih dari 5 menit). Kirim ulang PIN.' }, { status: 401 });
      }

      if (String(user.login_pin) !== pinInput) {
        return NextResponse.json({ message: 'PIN salah. Periksa kembali pesan di Telegram Anda.' }, { status: 401 });
      }

      // Hanguskan PIN setelah berhasil dipakai
      await sql`
        UPDATE users
        SET login_pin = NULL, pin_expires_at = NULL
        WHERE id = ${user.id}
      `;

      return NextResponse.json(
        {
          message: 'Verifikasi PIN berhasil',
          user: {
            id: user.id,
            username: user.username,
            name: user.name || user.username,
            role: user.role || 'am',
          },
        },
        { status: 200 }
      );
    }

    // TAHAP 1: Cek Username & Password, lalu kirim PIN acak ke Telegram
    const password = String(body?.password || '');
    if (!password) {
      return NextResponse.json({ message: 'Password wajib diisi' }, { status: 400 });
    }

    const rows = await sql`
      SELECT id, username, password, name, role
      FROM users
      WHERE LOWER(username) = LOWER(${username})
      LIMIT 1
    `;

    const user = rows[0];
    if (!user || String(user.password) !== password) {
      return NextResponse.json({ message: 'Username atau password salah' }, { status: 401 });
    }

    // Generate 6 digit PIN acak (100000 - 999999)
    const pinCode = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

    await sql`
      UPDATE users
      SET login_pin = ${pinCode},
          pin_expires_at = ${expiresAt}::timestamptz
      WHERE id = ${user.id}
    `;

    await sendTelegramPin(user.username, user.name, pinCode);

    return NextResponse.json(
      {
        requirePin: true,
        username: user.username,
        message: 'PIN verifikasi 6 digit telah dikirim ke Telegram Anda.',
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || 'Terjadi kesalahan saat proses autentikasi' },
      { status: 500 }
    );
  }
}
