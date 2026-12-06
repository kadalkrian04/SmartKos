import { sql } from '@vercel/postgres';

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '10mb'
    }
  }
};

export default async function handler(req, res) {
  try {
    // Pastikan seluruh kolom tambahan tersedia di tabel users & rooms
    try {
      await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS address TEXT DEFAULT ''`;
      await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(100) DEFAULT ''`;
      await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(50) DEFAULT ''`;
      await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS fingerprint_id VARCHAR(50) DEFAULT NULL`;
      await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS is_fingerprint_active BOOLEAN DEFAULT false`;
      await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS agreed_rules BOOLEAN DEFAULT false`;
      await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS agreed_rules_at TIMESTAMP DEFAULT NULL`;
      await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS photo_face TEXT DEFAULT ''`;
      await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS photo_ktp TEXT DEFAULT ''`;
      await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS photo_kk TEXT DEFAULT ''`;
      await sql`ALTER TABLE rooms ADD COLUMN IF NOT EXISTS enroll_user_id INT DEFAULT NULL`;
      await sql`ALTER TABLE rooms ADD COLUMN IF NOT EXISTS enroll_expires_at TIMESTAMP DEFAULT NULL`;
    } catch (migErr) {
      console.error('Migrasi kolom users:', migErr);
    }

    const action = req.query.action || '';

    // =========================================================================
    // 1. GET: AMBIL DAFTAR USER (TERMASUK PASSWORD) ATAU DOKUMEN USER
    // =========================================================================
    if (req.method === 'GET') {
      if (action === 'documents') {
        const userId = parseInt(req.query.userId, 10);
        if (!userId || isNaN(userId)) {
          return res.status(400).json({ success: false, message: 'ID user tidak valid' });
        }

        const { rows } = await sql`
          SELECT photo_face, photo_ktp, photo_kk 
          FROM users 
          WHERE id = ${userId}
        `;

        if (rows.length === 0) {
          return res.status(404).json({ success: false, message: 'User tidak ditemukan' });
        }

        return res.status(200).json({
          success: true,
          documents: {
            photo_face: rows[0].photo_face || '',
            photo_ktp: rows[0].photo_ktp || '',
            photo_kk: rows[0].photo_kk || ''
          }
        });
      }

      // Daftar lengkap user (kini menyertakan kolom password untuk admin)
      const { rows } = await sql`
        SELECT 
          id, role, name, username, password, room_id, active_until, is_fingerprint_active, fingerprint_id, 
          address, email, phone, created_at, agreed_rules, agreed_rules_at,
          (LENGTH(COALESCE(photo_face, '')) > 10) AS has_face,
          (LENGTH(COALESCE(photo_ktp, '')) > 10) AS has_ktp,
          (LENGTH(COALESCE(photo_kk, '')) > 10) AS has_kk
        FROM users 
        ORDER BY id DESC
      `;
      return res.status(200).json(rows);
    }

    // =========================================================================
    // 2. POST: UPLOAD DOKUMEN, SETUJU ATURAN, PILIH KAMAR, CREATE USER, ENROLL
    // =========================================================================
    if (req.method === 'POST') {
      // A. Upload Dokumen Identitas (Auto-Save per foto maupun simpan sekaligus)
      if (action === 'upload-documents') {
        const { userId, field, imageData, photo_face, photo_ktp, photo_kk } = req.body || {};
        const uid = parseInt(userId, 10);
        if (!uid || isNaN(uid)) {
          return res.status(400).json({ success: false, message: 'ID pengguna tidak valid' });
        }

        if (field && imageData !== undefined) {
          const val = String(imageData || '');
          if (field === 'photo_face') {
            await sql`UPDATE users SET photo_face = ${val} WHERE id = ${uid}`;
          } else if (field === 'photo_ktp') {
            await sql`UPDATE users SET photo_ktp = ${val} WHERE id = ${uid}`;
          } else if (field === 'photo_kk') {
            await sql`UPDATE users SET photo_kk = ${val} WHERE id = ${uid}`;
          } else {
            return res.status(400).json({ success: false, message: 'Jenis dokumen tidak dikenali' });
          }

          return res.status(200).json({ success: true, message: 'Dokumen berhasil disimpan' });
        }

        // Simpan sekaligus jika semua dikirim
        await sql`
          UPDATE users 
          SET 
            photo_face = COALESCE(${photo_face !== undefined ? String(photo_face) : null}, photo_face),
            photo_ktp = COALESCE(${photo_ktp !== undefined ? String(photo_ktp) : null}, photo_ktp),
            photo_kk = COALESCE(${photo_kk !== undefined ? String(photo_kk) : null}, photo_kk)
          WHERE id = ${uid}
        `;

        return res.status(200).json({ success: true, message: 'Seluruh dokumen identitas berhasil disimpan' });
      }

      // B. Persetujuan Undang-Undang & Peraturan Kos oleh Penghuni
      if (action === 'agree-rules') {
        const { userId } = req.body || {};
        const uid = parseInt(userId, 10);
        if (!uid || isNaN(uid)) {
          return res.status(400).json({ success: false, message: 'ID pengguna tidak valid' });
        }

        const updated = await sql`
          UPDATE users
          SET agreed_rules = true, agreed_rules_at = NOW()
          WHERE id = ${uid}
          RETURNING id, agreed_rules, agreed_rules_at
        `;

        if (updated.rows.length === 0) {
          return res.status(404).json({ success: false, message: 'Akun pengguna tidak ditemukan' });
        }

        await sql`
          INSERT INTO logs (user_id, action)
          VALUES (${uid}, 'Penghuni telah membaca dan menyetujui Peraturan & Undang-Undang Kos')
        `;

        return res.status(200).json({
          success: true,
          agreed_rules: true,
          agreed_rules_at: updated.rows[0].agreed_rules_at,
          message: 'Persetujuan Peraturan Kos berhasil disimpan'
        });
      }

      // C. Pilih Kamar oleh Penghuni
      if (action === 'choose-room') {
        const { userId, roomId } = req.body || {};
        const uid = parseInt(userId, 10);
        const rid = parseInt(roomId, 10);

        const roomRes = await sql`SELECT * FROM rooms WHERE id = ${rid}`;
        if (roomRes.rows.length === 0) {
          return res.status(200).json({ success: false, message: 'Kamar tidak ditemukan' });
        }
        const room = roomRes.rows[0];
        if (room.status === 'occupied' && room.resident_id && room.resident_id !== uid) {
          return res.status(200).json({ success: false, message: 'Maaf, kamar ini sudah ditempati' });
        }

        await sql`UPDATE rooms SET status = 'occupied', resident_id = ${uid} WHERE id = ${rid}`;
        await sql`UPDATE users SET room_id = ${rid} WHERE id = ${uid}`;

        // Buat tagihan pertama otomatis
        const refId = `ADIBKOS-${uid}-${Math.floor(Date.now() / 1000)}`;
        const nowWIB = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
        const months = [
          'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
          'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
        ];
        const monthLabel = `${months[nowWIB.getMonth()]} ${nowWIB.getFullYear()}`;

        const existingPending = await sql`
          SELECT id FROM bills WHERE user_id = ${uid} AND status = 'pending' LIMIT 1
        `;

        if (existingPending.rows.length === 0) {
          await sql`
            INSERT INTO bills (user_id, nominal, month, due_date, ref_id, payment_method, status)
            VALUES (
              ${uid},
              ${room.price || 500000},
              ${monthLabel},
              ((NOW() AT TIME ZONE 'Asia/Jakarta')::date + INTERVAL '1 month')::date,
              ${refId},
              'QRIS',
              'pending'
            )
          `;
        }

        await sql`
          INSERT INTO logs (user_id, action)
          VALUES (${uid}, ${'Memesan Kamar ' + room.number + ' (Menunggu Pembayaran)'})
        `;

        return res.status(200).json({ success: true, message: 'Kamar berhasil dipilih' });
      }

      // D. Tambah Akun Penghuni Baru oleh Admin
      if (action === 'admin-create') {
        const { name, username, password, phone, email, address, room_id } = req.body || {};
        if (!name || !username) {
          return res.status(200).json({ success: false, message: 'Nama dan username wajib diisi' });
        }

        const existing = await sql`SELECT id FROM users WHERE username = ${username}`;
        if (existing.rows.length > 0) {
          return res.status(200).json({ success: false, message: 'Username sudah digunakan' });
        }

        const finalPwd = password && String(password).trim() !== '' ? String(password).trim() : 'user123';
        const rid = room_id ? parseInt(room_id, 10) : null;

        const inserted = await sql`
          INSERT INTO users (role, name, username, password, phone, email, address, room_id)
          VALUES ('resident', ${name}, ${username}, ${finalPwd}, ${phone || ''}, ${email || ''}, ${address || ''}, ${rid})
          RETURNING id
        `;

        const newUid = inserted.rows[0].id;
        if (rid) {
          await sql`UPDATE rooms SET status = 'occupied', resident_id = ${newUid} WHERE id = ${rid}`;
        }

        return res.status(200).json({ success: true, message: 'Akun penghuni berhasil dibuat' });
      }

      // E. Mulai Mode Rekam Sidik Jari (Remote Enroll)
      if (action === 'start-enroll') {
        const { userId } = req.body || {};
        const uid = parseInt(userId, 10);
        const uRes = await sql`SELECT room_id FROM users WHERE id = ${uid}`;
        if (uRes.rows.length === 0 || !uRes.rows[0].room_id) {
          return res.status(200).json({ success: false, message: 'Anda belum memiliki kamar' });
        }
        const rid = uRes.rows[0].room_id;

        await sql`UPDATE users SET fingerprint_id = NULL WHERE id = ${uid}`;
        await sql`
          UPDATE rooms 
          SET enroll_user_id = ${uid}, enroll_expires_at = NOW() + INTERVAL '2 minutes' 
          WHERE id = ${rid}
        `;

        return res.status(200).json({ success: true, message: 'Mode rekam sidik jari aktif' });
      }

      // F. Batalkan Mode Rekam Sidik Jari
      if (action === 'cancel-enroll') {
        const { userId } = req.body || {};
        const uid = parseInt(userId, 10);
        await sql`
          UPDATE rooms 
          SET enroll_user_id = NULL, enroll_expires_at = NULL 
          WHERE enroll_user_id = ${uid}
        `;
        return res.status(200).json({ success: true, message: 'Perekaman dibatalkan' });
      }
    }

    // =========================================================================
    // 3. PUT: EDIT DATA USER / KONTROL AKSES PINTU & SIDIK JARI
    // =========================================================================
    if (req.method === 'PUT') {
      const {
        userId,
        name,
        username,
        phone,
        email,
        address,
        room_id,
        password,
        fingerprint_id,
        is_fingerprint_active
      } = req.body || {};

      const uid = parseInt(userId, 10);
      if (!uid || isNaN(uid)) {
        return res.status(400).json({ success: false, message: 'ID pengguna tidak valid' });
      }

      // Update khusus status sidik jari / akses pintu
      if (name === undefined && username === undefined && room_id === undefined) {
        if (is_fingerprint_active !== undefined && fingerprint_id !== undefined) {
          await sql`
            UPDATE users 
            SET fingerprint_id = ${fingerprint_id}, is_fingerprint_active = ${Boolean(is_fingerprint_active)} 
            WHERE id = ${uid}
          `;
        } else if (fingerprint_id !== undefined) {
          await sql`UPDATE users SET fingerprint_id = ${fingerprint_id} WHERE id = ${uid}`;
        } else if (is_fingerprint_active !== undefined) {
          await sql`UPDATE users SET is_fingerprint_active = ${Boolean(is_fingerprint_active)} WHERE id = ${uid}`;
        }
        return res.status(200).json({ success: true, message: 'Status akses berhasil diperbarui' });
      }

      // Update profil lengkap user oleh admin
      const oldUserRes = await sql`SELECT room_id FROM users WHERE id = ${uid}`;
      const oldRoomId = oldUserRes.rows[0]?.room_id || null;
      const newRoomId = room_id ? parseInt(room_id, 10) : null;

      if (password && String(password).trim() !== '') {
        await sql`
          UPDATE users 
          SET 
            name = ${name},
            username = ${username},
            phone = ${phone || ''},
            email = ${email || ''},
            address = ${address || ''},
            room_id = ${newRoomId},
            password = ${String(password).trim()}
          WHERE id = ${uid}
        `;
      } else {
        await sql`
          UPDATE users 
          SET 
            name = ${name},
            username = ${username},
            phone = ${phone || ''},
            email = ${email || ''},
            address = ${address || ''},
            room_id = ${newRoomId}
          WHERE id = ${uid}
        `;
      }

      if (oldRoomId && oldRoomId !== newRoomId) {
        await sql`UPDATE rooms SET status = 'available', resident_id = NULL WHERE id = ${oldRoomId}`;
      }
      if (newRoomId) {
        await sql`UPDATE rooms SET status = 'occupied', resident_id = ${uid} WHERE id = ${newRoomId}`;
      }

      return res.status(200).json({ success: true, message: 'Data akun berhasil diperbarui' });
    }

    // =========================================================================
    // 4. DELETE: HAPUS AKUN PENGGUNA & KOSONGKAN KAMARNYA
    // =========================================================================
    if (req.method === 'DELETE') {
      const uid = parseInt(req.query.id, 10);
      if (!uid || isNaN(uid)) {
        return res.status(400).json({ success: false, message: 'ID pengguna tidak valid' });
      }

      await sql`UPDATE rooms SET status = 'available', resident_id = NULL WHERE resident_id = ${uid}`;
      await sql`DELETE FROM users WHERE id = ${uid}`;

      return res.status(200).json({ success: true, message: 'Akun pengguna berhasil dihapus' });
    }

    return res.status(405).json({ message: 'Method tidak diizinkan' });
  } catch (error) {
    console.error('API Users Error:', error);
    return res.status(500).json({ success: false, message: error?.message || 'Database error' });
  }
}