import { sql } from '@vercel/postgres';

// Menaikkan batas ukuran payload API menjadi 10MB agar upload foto resolusi tinggi dari HP tidak ditolak (Error 413)
export const config = {
  api: {
    bodyParser: {
      sizeLimit: '10mb',
    },
  },
};

const INDO_MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

function getIndoMonthYearWIB() {
  const nowWIB = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
  return `${INDO_MONTHS[nowWIB.getMonth()]} ${nowWIB.getFullYear()}`;
}

export default async function handler(req, res) {
  try {
    // Auto-migrasi kolom dokumen identitas (Foto Wajah, KTP, KK) dan persetujuan peraturan kos secara terpisah agar aman
    try { await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS photo_face TEXT DEFAULT ''`; } catch (e) {}
    try { await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS photo_ktp TEXT DEFAULT ''`; } catch (e) {}
    try { await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS photo_kk TEXT DEFAULT ''`; } catch (e) {}
    try { await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS agreed_rules BOOLEAN DEFAULT false`; } catch (e) {}
    try { await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS agreed_rules_at TIMESTAMP DEFAULT NULL`; } catch (e) {}

    if (req.method === 'GET') {
      const action = req.query.action;

      // Ambil foto dokumen lengkap untuk 1 user spesifik (saat admin/user membuka detail)
      if (action === 'documents' && req.query.userId) {
        const docRes = await sql`
          SELECT id, name, username, photo_face, photo_ktp, photo_kk, agreed_rules, agreed_rules_at
          FROM users
          WHERE id = ${req.query.userId}
        `;
        if (docRes.rows.length === 0) {
          return res.status(404).json({ success: false, message: 'User tidak ditemukan' });
        }
        return res.status(200).json({ success: true, documents: docRes.rows[0] });
      }

      // Urutkan akun baru terdaftar (id terbaru) di paling atas
      const { rows } = await sql`
        SELECT 
          id, role, name, username, room_id, active_until, is_fingerprint_active, fingerprint_id, 
          address, email, phone, created_at, agreed_rules, agreed_rules_at,
          (LENGTH(COALESCE(photo_face, '')) > 10) AS has_face,
          (LENGTH(COALESCE(photo_ktp, '')) > 10) AS has_ktp,
          (LENGTH(COALESCE(photo_kk, '')) > 10) AS has_kk
        FROM users 
        ORDER BY id DESC
      `;
      return res.status(200).json(Array.isArray(rows) ? rows : []);
    }

    if (req.method === 'POST') {
      const action = req.query.action;
      let body = req.body || {};
      if (typeof body === 'string') {
        try { body = JSON.parse(body); } catch (e) {}
      }
      const { userId, roomId } = body;

      // 1. Upload Dokumen Identitas (Mendukung simpan satuan otomatis maupun simpan sekaligus)
      if (action === 'upload-documents') {
        const { photo_face, photo_ktp, photo_kk, field, imageData } = body;
        const targetUid = parseInt(userId, 10);

        if (!targetUid || isNaN(targetUid)) {
          return res.status(400).json({ success: false, message: 'User ID tidak valid' });
        }

        let updatedLabel = [];

        // Mode simpan satuan langsung saat foto dipilih (lebih ringan & anti gagal)
        if (field && imageData !== undefined) {
          if (field === 'photo_face') {
            await sql`UPDATE users SET photo_face = ${imageData} WHERE id = ${targetUid}`;
            updatedLabel.push('Foto Wajah');
          } else if (field === 'photo_ktp') {
            await sql`UPDATE users SET photo_ktp = ${imageData} WHERE id = ${targetUid}`;
            updatedLabel.push('Foto e-KTP');
          } else if (field === 'photo_kk') {
            await sql`UPDATE users SET photo_kk = ${imageData} WHERE id = ${targetUid}`;
            updatedLabel.push('Foto Kartu Keluarga');
          }
        }

        // Mode simpan batch (semua dokumen yang tersedia)
        if (photo_face && typeof photo_face === 'string' && photo_face.startsWith('data:image')) {
          await sql`UPDATE users SET photo_face = ${photo_face} WHERE id = ${targetUid}`;
          if (!updatedLabel.includes('Foto Wajah')) updatedLabel.push('Foto Wajah');
        }
        if (photo_ktp && typeof photo_ktp === 'string' && photo_ktp.startsWith('data:image')) {
          await sql`UPDATE users SET photo_ktp = ${photo_ktp} WHERE id = ${targetUid}`;
          if (!updatedLabel.includes('Foto e-KTP')) updatedLabel.push('Foto e-KTP');
        }
        if (photo_kk && typeof photo_kk === 'string' && photo_kk.startsWith('data:image')) {
          await sql`UPDATE users SET photo_kk = ${photo_kk} WHERE id = ${targetUid}`;
          if (!updatedLabel.includes('Foto Kartu Keluarga')) updatedLabel.push('Foto Kartu Keluarga');
        }

        if (updatedLabel.length === 0) {
          return res.status(400).json({ success: false, message: 'Tidak ada file foto baru yang dipilih untuk disimpan.' });
        }

        // Verifikasi ulang status tersimpan di database Neon
        const verifyRes = await sql`
          SELECT 
            (LENGTH(COALESCE(photo_face, '')) > 10) AS has_face,
            (LENGTH(COALESCE(photo_ktp, '')) > 10) AS has_ktp,
            (LENGTH(COALESCE(photo_kk, '')) > 10) AS has_kk
          FROM users
          WHERE id = ${targetUid}
        `;

        await sql`
          INSERT INTO logs (user_id, action) 
          VALUES (${targetUid}, ${'Berhasil menyimpan dokumen identitas: ' + updatedLabel.join(', ')})
        `;

        return res.status(200).json({ 
          success: true, 
          message: `${updatedLabel.join(', ')} berhasil disimpan permanen!`,
          status: verifyRes.rows[0] || {}
        });
      }

      // 2. Persetujuan Undang-Undang & Peraturan Kos oleh Penghuni
      if (action === 'agree-rules') {
        const targetUid = parseInt(userId, 10);
        if (!targetUid || isNaN(targetUid)) {
          return res.status(400).json({ success: false, message: 'User ID tidak valid' });
        }
        const updateRules = await sql`
          UPDATE users 
          SET agreed_rules = true, agreed_rules_at = NOW() 
          WHERE id = ${targetUid}
          RETURNING id, agreed_rules, agreed_rules_at
        `;
        await sql`INSERT INTO logs (user_id, action) VALUES (${targetUid}, 'Menyetujui Undang-Undang & Peraturan Tata Tertib Kos')`;
        return res.status(200).json({ 
          success: true, 
          message: 'Terima kasih! Anda telah menyetujui Peraturan & Undang-Undang Kos.',
          agreed_rules: true,
          agreed_rules_at: updateRules.rows[0]?.agreed_rules_at || new Date().toISOString()
        });
      }

      // 3. Aksi Admin Membuat Pengguna Baru Secara Manual
      if (action === 'admin-create') {
        const { name, username, password, address, email, phone, room_id } = req.body;
        if (!name || !username) {
          return res.status(400).json({ success: false, message: 'Nama dan username wajib diisi' });
        }

        const existing = await sql`SELECT id FROM users WHERE username = ${username}`;
        if (existing.rows.length > 0) {
          return res.status(400).json({ success: false, message: 'Username sudah digunakan oleh pengguna lain' });
        }

        const pwd = password && password.trim() !== '' ? password : 'user123';
        const targetRoomId = room_id ? parseInt(room_id, 10) : null;

        const insertUser = await sql`
          INSERT INTO users (role, name, username, password, address, email, phone, room_id, is_fingerprint_active)
          VALUES ('resident', ${name}, ${username}, ${pwd}, ${address || ''}, ${email || ''}, ${phone || ''}, ${targetRoomId}, ${targetRoomId ? true : false})
          RETURNING id
        `;

        const newUserId = insertUser.rows[0]?.id;

        if (targetRoomId && newUserId) {
          await sql`UPDATE rooms SET status = 'occupied', resident_id = ${newUserId} WHERE id = ${targetRoomId}`;
          await sql`INSERT INTO logs (user_id, action) VALUES (${newUserId}, ${'Admin mendaftarkan akun dan menetapkan kamar #' + targetRoomId})`;
        } else if (newUserId) {
          await sql`INSERT INTO logs (user_id, action) VALUES (${newUserId}, 'Admin mendaftarkan akun penghuni baru')`;
        }

        return res.status(200).json({ success: true, message: 'Pengguna baru berhasil ditambahkan' });
      }

      // 4. Penghuni Memilih Kamar
      if (action === 'choose-room') {
        const roomRes = await sql`SELECT price, number FROM rooms WHERE id = ${roomId}`;
        if (roomRes.rows.length === 0) {
          return res.status(404).json({ success: false, message: 'Kamar tidak ditemukan' });
        }
        const room = roomRes.rows[0];

        await sql`UPDATE users SET room_id = ${roomId} WHERE id = ${userId}`;
        await sql`UPDATE rooms SET status = 'occupied', resident_id = ${userId} WHERE id = ${roomId}`;

        const refId = `ADIBKOS-${userId}-${Math.floor(Date.now() / 1000)}`;
        const monthLabel = getIndoMonthYearWIB();

        await sql`
          INSERT INTO bills (user_id, nominal, month, due_date, ref_id, payment_method, status)
          VALUES (
            ${userId}, 
            ${room.price}, 
            ${monthLabel}, 
            (NOW() AT TIME ZONE 'Asia/Jakarta')::date, 
            ${refId}, 
            'QRIS', 
            'pending'
          )
        `;

        await sql`INSERT INTO logs (user_id, action) VALUES (${userId}, ${'Memesan Kamar ' + room.number + ' (Menunggu Pembayaran)'})`;
        return res.status(200).json({ success: true, message: 'Kamar berhasil dipilih' });
      }

      // 5. Mulai Rekam Sidik Jari di Alat
      if (action === 'start-enroll') {
        const userRes = await sql`SELECT room_id FROM users WHERE id = ${userId}`;
        const roomIdVal = userRes.rows[0]?.room_id;
        if (!roomIdVal) {
          return res.status(400).json({ success: false, message: 'Pilih kamar terlebih dahulu' });
        }

        await sql`
          UPDATE rooms 
          SET enroll_user_id = ${userId}, enroll_expires_at = NOW() + INTERVAL '2 minutes' 
          WHERE id = ${roomIdVal}
        `;
        return res.status(200).json({ success: true, message: 'Mode rekam sidik jari diaktifkan' });
      }

      // 6. Batalkan Rekam Sidik Jari
      if (action === 'cancel-enroll') {
        await sql`
          UPDATE rooms 
          SET enroll_user_id = NULL, enroll_expires_at = NULL 
          WHERE enroll_user_id = ${userId}
        `;
        return res.status(200).json({ success: true, message: 'Perekaman dibatalkan' });
      }
    }

    if (req.method === 'PUT') {
      const { userId, fingerprint_id, is_fingerprint_active, room_id, name, username, phone, email, address, password } = req.body;

      // Update Profil Pengguna Lengkap oleh Admin
      if (name || username || phone !== undefined || email !== undefined || address !== undefined || room_id !== undefined || password) {
        if (password && password.trim() !== '') {
          await sql`
            UPDATE users 
            SET name = COALESCE(${name}, name),
                username = COALESCE(${username}, username),
                phone = COALESCE(${phone}, phone),
                email = COALESCE(${email}, email),
                address = COALESCE(${address}, address),
                password = ${password},
                room_id = ${room_id !== undefined ? (room_id ? parseInt(room_id, 10) : null) : null}
            WHERE id = ${userId}
          `;
        } else {
          await sql`
            UPDATE users 
            SET name = COALESCE(${name}, name),
                username = COALESCE(${username}, username),
                phone = COALESCE(${phone}, phone),
                email = COALESCE(${email}, email),
                address = COALESCE(${address}, address),
                room_id = ${room_id !== undefined ? (room_id ? parseInt(room_id, 10) : null) : null}
            WHERE id = ${userId}
          `;
        }

        // Sinkronisasi status kamar jika kamar dipindahkan atau dilepas
        if (room_id !== undefined) {
          const targetRoom = room_id ? parseInt(room_id, 10) : null;
          await sql`UPDATE rooms SET status = 'available', resident_id = NULL WHERE resident_id = ${userId} AND id != ${targetRoom || 0}`;
          if (targetRoom) {
            await sql`UPDATE rooms SET status = 'occupied', resident_id = ${userId} WHERE id = ${targetRoom}`;
          }
        }

        return res.status(200).json({ success: true, message: 'Data pengguna berhasil diperbarui' });
      }

      if (fingerprint_id !== undefined && is_fingerprint_active !== undefined) {
        await sql`
          UPDATE users 
          SET fingerprint_id = ${fingerprint_id}, is_fingerprint_active = ${is_fingerprint_active} 
          WHERE id = ${userId}
        `;
        return res.status(200).json({ success: true, message: 'Sidik jari berhasil diperbarui' });
      }

      if (fingerprint_id === null) {
        await sql`UPDATE users SET fingerprint_id = NULL WHERE id = ${userId}`;
        return res.status(200).json({ success: true, message: 'Sidik jari berhasil dihapus' });
      }

      if (room_id !== undefined) {
        await sql`UPDATE users SET room_id = ${room_id} WHERE id = ${userId}`;
        return res.status(200).json({ success: true, message: 'Kamar user berhasil diubah' });
      }
    }

    if (req.method === 'DELETE') {
      const { id } = req.query;
      if (!id) return res.status(400).json({ success: false, message: 'User ID wajib disertakan' });

      await sql`UPDATE rooms SET status = 'available', resident_id = NULL WHERE resident_id = ${id} OR id IN (SELECT room_id FROM users WHERE id = ${id})`;
      await sql`DELETE FROM bills WHERE user_id = ${id}`;
      await sql`DELETE FROM users WHERE id = ${id}`;

      return res.status(200).json({ success: true, message: 'Pengguna berhasil dihapus permanen' });
    }

    return res.status(405).json({ message: 'Method tidak diizinkan' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error?.message || 'Database error' });
  }
}