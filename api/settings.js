import { sql } from '@vercel/postgres';

export default async function handler(req, res) {
  try {
    // Pastikan tabel settings tersedia di database Neon
    await sql`
      CREATE TABLE IF NOT EXISTS settings (
        id SERIAL PRIMARY KEY,
        key_name VARCHAR(100) NOT NULL UNIQUE,
        key_value TEXT DEFAULT ''
      )
    `;

    // Ambil seluruh konfigurasi settings (TokoPay, Fonnte, dan Peraturan Kos)
    if (req.method === 'GET') {
      const { rows } = await sql`SELECT key_name, key_value FROM settings`;
      const config = {};
      rows.forEach(r => {
        config[r.key_name] = r.key_value;
      });
      return res.status(200).json(config);
    }

    // Simpan perubahan konfigurasi settings
    if (req.method === 'POST') {
      const { merchant_id, secret_key, fonnte_token, kos_rules } = req.body;

      if (merchant_id !== undefined) {
        const cleanMerchant = String(merchant_id).trim();
        await sql`
          INSERT INTO settings (key_name, key_value) 
          VALUES ('tokopay_merchant_id', ${cleanMerchant})
          ON CONFLICT (key_name) DO UPDATE SET key_value = ${cleanMerchant}
        `;
      }

      if (secret_key !== undefined) {
        const cleanSecret = String(secret_key).trim();
        await sql`
          INSERT INTO settings (key_name, key_value) 
          VALUES ('tokopay_secret_key', ${cleanSecret})
          ON CONFLICT (key_name) DO UPDATE SET key_value = ${cleanSecret}
        `;
      }

      if (fonnte_token !== undefined) {
        const cleanFonnte = String(fonnte_token).trim();
        await sql`
          INSERT INTO settings (key_name, key_value) 
          VALUES ('fonnte_token', ${cleanFonnte})
          ON CONFLICT (key_name) DO UPDATE SET key_value = ${cleanFonnte}
        `;
      }

      if (kos_rules !== undefined) {
        await sql`
          INSERT INTO settings (key_name, key_value) 
          VALUES ('kos_rules', ${String(kos_rules)})
          ON CONFLICT (key_name) DO UPDATE SET key_value = ${String(kos_rules)}
        `;
      }

      return res.status(200).json({ success: true, message: 'Pengaturan berhasil diperbarui' });
    }

    return res.status(405).json({ message: 'Method tidak didukung' });
  } catch (error) {
    console.error('Settings API Error:', error);
    return res.status(500).json({ success: false, message: error?.message || 'Database error' });
  }
}