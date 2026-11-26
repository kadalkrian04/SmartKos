import { sql } from '@vercel/postgres';

// Fungsi pembantu mengirim pesan ke WhatsApp API Gateway (Fonnte)
async function sendFonnteMessage(token, targetPhone, messageText) {
  const cleanPhone = targetPhone.toString().replace(/\D/g, '');
  const response = await fetch('https://api.fonnte.com/send', {
    method: 'POST',
    headers: {
      'Authorization': token.trim(),
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      target: cleanPhone,
      message: messageText,
      countryCode: '62'
    })
  });
  return await response.json();
}

// Jeda waktu aman antar pengiriman agar nomor WhatsApp terhindar dari blokir spam
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export default async function handler(req, res) {
  // Hanya izinkan metode GET sesuai standar Vercel Cron Jobs
  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method tidak diizinkan. Gunakan GET.' });
  }

  try {
    // 1. Ambil Token Fonnte dari tabel settings
    const settingRes = await sql`SELECT key_value FROM settings WHERE key_name = 'fonnte_token'`;
    const fonnteToken = settingRes.rows[0]?.key_value;

    if (!fonnteToken || !fonnteToken.trim()) {
      console.warn('[CRON] Token Fonnte belum dikonfigurasi di Pengaturan.');
      return res.status(200).json({
        success: false,
        message: 'Token Fonnte belum diatur. Cron dilewati.'
      });
    }

    // 2. Dapatkan tanggal hari ini dalam zona Waktu Indonesia Barat (WIB / UTC+7)
    const nowWIB = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
    const todayWIB = new Date(nowWIB.getFullYear(), nowWIB.getMonth(), nowWIB.getDate());

    // Mode Uji Coba Paksa: jika diakses dengan parameter ?force=true, kirim ke semua tagihan pending
    const isForceRun = req.query.force === 'true';

    // 3. Ambil seluruh tagihan yang masih berstatus 'pending'
    const pendingBillsRes = await sql`
      SELECT 
        b.id, 
        b.nominal, 
        b.due_date, 
        b.ref_id, 
        u.id AS user_id, 
        u.name, 
        u.phone, 
        r.number AS room_number
      FROM bills b
      JOIN users u ON b.user_id = u.id
      LEFT JOIN rooms r ON (u.room_id = r.id OR u.room_id::text = r.number::text)
      WHERE b.status = 'pending'
      ORDER BY b.id ASC
    `;

    const pendingBills = pendingBillsRes.rows;

    if (pendingBills.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'Tidak ada tagihan yang berstatus pending (semua penghuni lunas!).'
      });
    }

    let sentCount = 0;
    let failedCount = 0;
    const sendLogs = [];

    for (const bill of pendingBills) {
      if (!bill.phone || !bill.phone.trim()) {
        sendLogs.push(`User ${bill.name} dilewati (tidak ada nomor WhatsApp).`);
        failedCount++;
        continue;
      }

      // Hitung selisih hari antara tanggal jatuh tempo unik penghuni dengan hari ini (WIB)
      const rawDue = bill.due_date ? new Date(bill.due_date) : todayWIB;
      const dueDateOnly = new Date(rawDue.getUTCFullYear(), rawDue.getUTCMonth(), rawDue.getUTCDate());
      const diffDays = Math.round((dueDateOnly.getTime() - todayWIB.getTime()) / (1000 * 60 * 60 * 24));

      // Kirim pengingat otomatis tepat pada H-3, H-1, Hari H (0), atau jika sudah lewat jatuh tempo (< 0)
      const shouldSend = isForceRun || [3, 1, 0].includes(diffDays) || diffDays < 0;
      if (!shouldSend) {
        continue;
      }

      let urgencyHeader = '⏰ *PENGINGAT JATUH TEMPO SEWA - ADIBJAYAKOS*';
      if (diffDays === 3) {
        urgencyHeader = '⏰ *PENGINGAT AWAL (H-3 JATUH TEMPO) - ADIBJAYAKOS*';
      } else if (diffDays === 1) {
        urgencyHeader = '⚠️ *PENGINGAT PENTING (BESOK JATUH TEMPO) - ADIBJAYAKOS*';
      } else if (diffDays === 0) {
        urgencyHeader = '🚨 *PENGINGAT HARI TERAKHIR (JATUH TEMPO HARI INI) - ADIBJAYAKOS*';
      } else if (diffDays < 0) {
        urgencyHeader = '🚨 *PEMBERITAHUAN TAGIHAN JATUH TEMPO - ADIBJAYAKOS*';
      }

      const dueFormatted = dueDateOnly.toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'long',
        year: 'numeric'
      });

      const reminderMessage = 
`${urgencyHeader}

Halo Kak *${bill.name}*,
Semoga hari Anda menyenangkan! Ini adalah pengingat otomatis bahwa masa sewa kamar kos Anda akan/telah jatuh tempo:

🏠 *Kamar:* Kamar ${bill.room_number || '-'}
📅 *Batas Pembayaran:* ${dueFormatted}
💰 *Total Tagihan:* Rp ${Number(bill.nominal).toLocaleString('id-ID')}
📄 *Invoice:* ${bill.ref_id}

Agar sistem smart lock sidik jari di pintu kamar tetap aktif tanpa kendala penguncian otomatis, silakan lakukan pembayaran melalui menu Beranda di website SmartKos:
👉 https://smart-kos-two.vercel.app

_Pesan ini terkirim otomatis oleh sistem. Abaikan jika Kakak sudah menyelesaikan pembayaran. Terima kasih atas kerja samanya!_

Salam hangat,
*ADIB JAYAKOS*`;

      try {
        await sendFonnteMessage(fonnteToken, bill.phone, reminderMessage);
        
        await sql`
          INSERT INTO logs (user_id, action) 
          VALUES (${bill.user_id || 0}, ${'Cron Otomatis: WA Pengingat terkirim ke ' + bill.name + ' (' + bill.phone + ') - JT: ' + dueFormatted})
        `;

        sentCount++;
        sendLogs.push(`Sukses kirim ke ${bill.name} (${bill.phone}) - JT: ${dueFormatted}`);

        await sleep(1500);
      } catch (err) {
        failedCount++;
        sendLogs.push(`Gagal kirim ke ${bill.name}: ${err?.message}`);
      }
    }

    await sql`
      INSERT INTO logs (user_id, action) 
      VALUES (0, ${`Sistem Cron Otomatis Selesai: ${sentCount} terkirim, ${failedCount} gagal.`})
    `;

    return res.status(200).json({
      success: true,
      timestamp: nowWIB.toISOString(),
      summary: {
        totalPending: pendingBills.length,
        sent: sentCount,
        failed: failedCount,
        forceMode: isForceRun
      },
      details: sendLogs
    });

  } catch (error) {
    console.error('[CRON ERROR]:', error);
    try {
      await sql`INSERT INTO logs (user_id, action) VALUES (0, ${'CRON ERROR: ' + error.message})`;
    } catch (e) {}

    return res.status(500).json({
      success: false,
      message: error?.message || 'Terjadi kesalahan pada server saat mengeksekusi Cron.'
    });
  }
}