import { sql } from '@vercel/postgres';

const INDO_MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

function formatIndoMonthYear(dateVal) {
  const d = new Date(dateVal);
  return `${INDO_MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function formatIndoFullDate(dateVal) {
  const d = new Date(dateVal);
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${day} ${INDO_MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export default async function handler(req, res) {
  try {
    try {
      await sql`
        CREATE TABLE IF NOT EXISTS bills (
          id SERIAL PRIMARY KEY,
          user_id INT REFERENCES users(id) ON DELETE CASCADE,
          nominal INT NOT NULL,
          month VARCHAR(50) NOT NULL,
          due_date DATE NOT NULL,
          ref_id VARCHAR(100) NOT NULL UNIQUE,
          status VARCHAR(20) NOT NULL DEFAULT 'pending',
          payment_method VARCHAR(50) DEFAULT 'QRIS',
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `;
      await sql`ALTER TABLE bills ADD COLUMN IF NOT EXISTS payment_method VARCHAR(50) DEFAULT 'QRIS'`;
    } catch (migErr) {
      console.error('Migrasi tabel bills:', migErr);
    }

    if (req.method === 'GET') {
      const { rows } = await sql`
        SELECT id, user_id, nominal, month, due_date, ref_id, status, payment_method, created_at 
        FROM bills 
        ORDER BY id DESC
      `;
      return res.status(200).json(Array.isArray(rows) ? rows : []);
    }

    if (req.method === 'POST') {
      const residents = await sql`
        SELECT u.id, u.name, u.room_id, u.active_until, r.number, r.price 
        FROM users u 
        INNER JOIN rooms r ON (u.room_id = r.id OR u.room_id::text = r.number::text)
        WHERE u.role = 'resident'
      `;

      const nowWIB = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
      const monthLabel = `${INDO_MONTHS[nowWIB.getMonth()]} ${nowWIB.getFullYear()}`;

      for (const resident of residents.rows) {
        const refId = `ADIBKOS-${resident.id}-${Math.floor(Date.now() / 1000)}`;
        const price = resident.price || 500000;

        await sql`
          INSERT INTO bills (user_id, nominal, month, due_date, ref_id, payment_method, status)
          VALUES (
            ${resident.id},
            ${price},
            ${monthLabel},
            COALESCE(${resident.active_until}::date, ((NOW() AT TIME ZONE 'Asia/Jakarta')::date + INTERVAL '1 month')::date),
            ${refId},
            'QRIS',
            'pending'
          )
        `;

        await sql`
          INSERT INTO logs (user_id, action) 
          VALUES (${resident.id}, ${'Tagihan baru dibuat untuk Kamar ' + resident.number})
        `;
      }

      return res.status(200).json({ success: true, message: 'Tagihan bulan ini berhasil dibuat' });
    }

    if (req.method === 'PUT') {
      const { id } = req.query;
      const { action, nominal, user_id, payment_method } = req.body;

      // 1. Aksi Set Lunas Manual oleh Admin + Auto-Schedule Tagihan Bulan Depan (3 Menit)
      if (action === 'set_lunas') {
        const method = payment_method || 'Tunai / Manual';
        const updated = await sql`
          UPDATE bills 
          SET status = 'lunas', payment_method = ${method} 
          WHERE id = ${id}
          RETURNING id, user_id, nominal, due_date, ref_id
        `;

        const paidBill = updated.rows[0];
        const targetUserId = user_id || paidBill?.user_id;

        if (targetUserId) {
          // Jatuh tempo bulan depan tepat 1 bulan dari tanggal pelunasan hari ini (WIB)
          // Contoh: Dilunasi tanggal 20 -> Jatuh tempo tanggal 20 bulan depan
          const nextCycleRes = await sql`
            SELECT ((NOW() AT TIME ZONE 'Asia/Jakarta')::date + INTERVAL '1 month')::date AS next_due_date
          `;
          const nextDueDate = nextCycleRes.rows[0].next_due_date;
          const nextMonthLabel = formatIndoMonthYear(nextDueDate);
          const nextDueDateFormatted = formatIndoFullDate(nextDueDate);

          await sql`
            UPDATE users 
            SET is_fingerprint_active = true,
                active_until = ${nextDueDate}
            WHERE id = ${targetUserId}
          `;
          await sql`INSERT INTO logs (user_id, action) VALUES (${targetUserId}, ${'Tagihan dilunasi manual (' + method + ')'})`;

          // Buat tagihan bulan depan & jadwalkan WhatsApp via Fonnte dalam 3 menit
          try {
            const userQuery = await sql`
              SELECT u.name, u.phone, u.room_id, r.number AS room_number, r.price AS room_price
              FROM users u
              LEFT JOIN rooms r ON (u.room_id = r.id OR u.room_id::text = r.number::text)
              WHERE u.id = ${targetUserId}
            `;
            const tenant = userQuery.rows[0];

            let nextBillData = null;
            if (tenant && tenant.room_id) {
              const existingPending = await sql`
                SELECT id, nominal, month, due_date, ref_id 
                FROM bills 
                WHERE user_id = ${targetUserId} AND status = 'pending' 
                ORDER BY id DESC LIMIT 1
              `;

              if (existingPending.rows.length > 0) {
                const updatedPending = await sql`
                  UPDATE bills
                  SET due_date = ${nextDueDate}, month = ${nextMonthLabel}
                  WHERE id = ${existingPending.rows[0].id}
                  RETURNING id, nominal, month, due_date, ref_id
                `;
                nextBillData = updatedPending.rows[0];
              } else {
                const nextNominal = tenant.room_price || paidBill?.nominal || 500000;
                const nextRefId = `ADIBKOS-${targetUserId}-${Math.floor(Date.now() / 1000) + 1}`;
                const insertNext = await sql`
                  INSERT INTO bills (user_id, nominal, month, due_date, ref_id, payment_method, status)
                  VALUES (${targetUserId}, ${nextNominal}, ${nextMonthLabel}, ${nextDueDate}, ${nextRefId}, 'QRIS', 'pending')
                  RETURNING id, nominal, month, due_date, ref_id
                `;
                nextBillData = insertNext.rows[0];
              }
            }

            const tokenQuery = await sql`SELECT key_value FROM settings WHERE key_name = 'fonnte_token'`;
            const fonnteToken = tokenQuery.rows[0]?.key_value;

            if (fonnteToken && fonnteToken.trim() && tenant && tenant.phone && tenant.phone.trim() && nextBillData) {
              const cleanPhone = tenant.phone.replace(/\D/g, '');
              const scheduleUnix = Math.floor(Date.now() / 1000) + 180; // 3 menit (180 detik)

              const nextBillMsg = 
`📄 *TAGIHAN SEWA BULAN DEPAN - ADIBJAYAKOS*

Halo Kak *${tenant.name}*,
Terima kasih atas pembayaran sewa kamar Anda! Berikut adalah rincian tagihan sewa untuk periode bulan berikutnya yang diterbitkan otomatis oleh sistem:

🏠 *Kamar:* Kamar ${tenant.room_number || '-'}
🗓️ *Periode Sewa:* ${nextBillData.month}
📅 *Jatuh Tempo:* ${nextDueDateFormatted}
💰 *Nominal Tagihan:* Rp ${Number(nextBillData.nominal).toLocaleString('id-ID')}
🧾 *No. Invoice:* ${nextBillData.ref_id}

_Akses pintu kamar Anda saat ini tetap AKTIF hingga ${nextDueDateFormatted}. Pembayaran untuk periode bulan depan dapat dilakukan kapan saja sebelum tanggal jatuh tempo melalui website:_
👉 https://smart-kos-two.vercel.app

Salam hangat,
*ADIB JAYAKOS*`;

              await fetch('https://api.fonnte.com/send', {
                method: 'POST',
                headers: {
                  'Authorization': fonnteToken.trim(),
                  'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                  target: cleanPhone,
                  message: nextBillMsg,
                  countryCode: '62',
                  schedule: scheduleUnix
                })
              });

              await sql`
                INSERT INTO logs (user_id, action) 
                VALUES (${targetUserId}, ${'Tagihan WA bulan depan (' + nextBillData.month + ') dijadwalkan terkirim dalam 3 menit ke ' + tenant.phone})
              `;
            }
          } catch (waErr) {
            console.error('Schedule WA Manual Set Lunas Error:', waErr);
          }
        }

        return res.status(200).json({ success: true, message: 'Tagihan berhasil ditandai Lunas & tagihan bulan depan dijadwalkan' });
      }

      // 2. Aksi Koreksi Metode Pembayaran
      if (payment_method && !nominal) {
        await sql`UPDATE bills SET payment_method = ${payment_method} WHERE id = ${id}`;
        return res.status(200).json({ success: true, message: 'Metode pembayaran diperbarui' });
      }

      // 3. Aksi Edit Nominal Tagihan
      if (nominal) {
        await sql`UPDATE bills SET nominal = ${parseInt(nominal, 10)} WHERE id = ${id}`;
        return res.status(200).json({ success: true, message: 'Nominal tagihan diperbarui' });
      }
    }

    if (req.method === 'DELETE') {
      const { id } = req.query;
      await sql`DELETE FROM bills WHERE id = ${id}`;
      return res.status(200).json({ success: true, message: 'Tagihan berhasil dihapus' });
    }

    return res.status(405).json({ message: 'Method tidak diizinkan' });
  } catch (error) {
    console.error('API Bills Error:', error);
    return res.status(500).json({ success: false, message: error?.message || 'Database error' });
  }
}