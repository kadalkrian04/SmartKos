import { sql } from '@vercel/postgres';
import axios from 'axios';
import crypto from 'crypto';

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

// Membersihkan kredensial TokoPay dari spasi/enter tersembunyi & mengecek urutan kolom
function sanitizeTokoPayCredentials(rawMerchant, rawSecret) {
  let merchant = String(rawMerchant || '').replace(/\s+/g, '').trim();
  let secret = String(rawSecret || '').replace(/\s+/g, '').trim();

  // Jika admin tidak sengaja menukar kolom Merchant ID (awalan M...) dan Secret Key
  if (!merchant.toUpperCase().startsWith('M') && secret.toUpperCase().startsWith('M')) {
    const temp = merchant;
    merchant = secret;
    secret = temp;
  }

  return { merchant, secret };
}

// Helper universal memanggil API TokoPay (mencoba GET v1/order & fallback POST v1/order dengan MD5 signature)
async function createTokoPayOrder({ merchant, secret, refId, nominal, metode }) {
  const cleanMerchant = encodeURIComponent(merchant);
  const cleanSecret = encodeURIComponent(secret);
  const cleanRef = encodeURIComponent(refId);

  // Percobaan 1: Endpoint GET Standar TokoPay
  const getUrl = `https://api.tokopay.id/v1/order?merchant=${cleanMerchant}&secret=${cleanSecret}&ref_id=${cleanRef}&nominal=${nominal}&metode=${metode}`;

  try {
    const resGet = await axios.get(getUrl, {
      timeout: 12000,
      validateStatus: () => true,
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'SmartKos-System/2.0'
      }
    });

    if (resGet.data && resGet.data.data && (resGet.data.data.qr_link || resGet.data.data.qr_string || resGet.data.data.pay_url)) {
      return { ok: true, payload: resGet.data };
    }

    // Jika error bukan Unauthorized (misal nominal kurang atau channel maintenance), langsung kembalikan pesan aslinya
    const firstMsg = resGet.data?.error_msg || resGet.data?.message || '';
    if (firstMsg && !firstMsg.toLowerCase().includes('unauthorized') && !firstMsg.toLowerCase().includes('signature')) {
      return { ok: false, errorMsg: firstMsg, raw: resGet.data };
    }
  } catch (err) {
    // Lanjut ke percobaan POST signature jika GET timeout/network error
  }

  // Percobaan 2: Endpoint POST Advance TokoPay dengan MD5 Signature (merchant:secret:ref_id)
  try {
    const signature = crypto
      .createHash('md5')
      .update(`${merchant}:${secret}:${refId}`)
      .digest('hex');

    const resPost = await axios.post(
      'https://api.tokopay.id/v1/order',
      {
        merchant_id: merchant,
        kode_channel: metode,
        reff_id: refId,
        amount: Number(nominal),
        customer_name: 'Penghuni SmartKos',
        customer_email: 'penghuni@smartkos.id',
        customer_phone: '081234567890',
        redirect_url: 'https://smart-kos-two.vercel.app',
        signature
      },
      {
        timeout: 12000,
        validateStatus: () => true,
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'User-Agent': 'SmartKos-System/2.0'
        }
      }
    );

    if (resPost.data && resPost.data.data && (resPost.data.data.qr_link || resPost.data.data.qr_string || resPost.data.data.pay_url)) {
      return { ok: true, payload: resPost.data };
    }

    const postMsg = resPost.data?.error_msg || resPost.data?.message || 'Unauthorized';
    return { ok: false, errorMsg: postMsg, raw: resPost.data };
  } catch (errPost) {
    return { ok: false, errorMsg: errPost.message || 'Gagal menghubungi server TokoPay' };
  }
}

export default async function handler(req, res) {
  const action = req.query.action || (
    req.url.includes('callback') ? 'callback' : 
    req.url.includes('qris') ? 'qris' : 'test'
  );

  // =========================================================================
  // 1. CALLBACK / WEBHOOK OTOMATIS DARI TOKOPAY
  // =========================================================================
  if (action === 'callback') {
    try {
      let payload = req.method === 'POST' ? req.body : req.query;
      if (typeof payload === 'string') {
        try { payload = JSON.parse(payload); } catch (e) {}
      }
      const payloadString = JSON.stringify(payload || {});

      // Deteksi channel / e-wallet yang digunakan penghuni
      let rawMethod = 
        payload.issuer || 
        payload.brand || 
        payload.channel || 
        payload.source || 
        payload.payment_method || 
        payload.metode || 
        payload.pay_name || 
        payload.bank || 
        (payload.data && (payload.data.issuer || payload.data.brand || payload.data.channel || payload.data.payment_method || payload.data.source)) || 
        '';

      const methodUpper = (rawMethod + ' ' + payloadString).toUpperCase();

      let detectedMethod = 'QRIS';
      if (methodUpper.includes('DANA')) {
        detectedMethod = 'QRIS DANA';
      } else if (methodUpper.includes('GOPAY') || methodUpper.includes('GO-PAY')) {
        detectedMethod = 'QRIS GoPay';
      } else if (methodUpper.includes('BCA')) {
        detectedMethod = 'QRIS BCA';
      } else if (methodUpper.includes('SHOPEE') || methodUpper.includes('SPAY') || methodUpper.includes('AIRPAY')) {
        detectedMethod = 'QRIS ShopeePay';
      } else if (methodUpper.includes('OVO')) {
        detectedMethod = 'QRIS OVO';
      } else if (methodUpper.includes('LIVIN') || methodUpper.includes('MANDIRI')) {
        detectedMethod = 'QRIS Mandiri';
      } else if (methodUpper.includes('BRIMO') || methodUpper.includes('BRI')) {
        detectedMethod = 'QRIS BRI';
      } else if (methodUpper.includes('BNI')) {
        detectedMethod = 'QRIS BNI';
      } else if (methodUpper.includes('CIMB') || methodUpper.includes('OCTO')) {
        detectedMethod = 'QRIS CIMB Niaga';
      } else if (methodUpper.includes('SEABANK') || methodUpper.includes('SEA BANK')) {
        detectedMethod = 'QRIS SeaBank';
      } else if (methodUpper.includes('LINKAJA') || methodUpper.includes('LINK AJA')) {
        detectedMethod = 'QRIS LinkAja';
      } else if (rawMethod && rawMethod.toString().trim() !== '' && rawMethod.toString().toUpperCase() !== 'QRIS') {
        const clean = rawMethod.toString().trim();
        detectedMethod = clean.toUpperCase().startsWith('QRIS') ? clean : `QRIS ${clean}`;
      }

      const pLower = payloadString.toLowerCase();
      const isSuccess =
        pLower.includes('success') ||
        pLower.includes('sukses') ||
        pLower.includes('paid') ||
        pLower.includes('settlement') ||
        payload.status === '1' ||
        payload.status === 1 ||
        payload.status === 'dibayar';

      const ref_id =
        payload.ref_id ||
        payload.reff_id ||
        payload.trx_id ||
        payload.reference ||
        (payload.data && (payload.data.ref_id || payload.data.reff_id)) ||
        req.query.ref_id ||
        '';

      if (ref_id && isSuccess) {
        const updateBill = await sql`
          UPDATE bills 
          SET status = 'lunas', payment_method = ${detectedMethod} 
          WHERE ref_id = ${ref_id} 
          RETURNING id, user_id, nominal, due_date, month
        `;

        if (updateBill.rows.length > 0) {
          const paidBill = updateBill.rows[0];
          const userId = paidBill.user_id;
          const billNominal = paidBill.nominal;

          // Jatuh tempo mengikuti tanggal saat membayar (+1 bulan dari hari ini WIB)
          const nextCycleRes = await sql`
            SELECT ((NOW() AT TIME ZONE 'Asia/Jakarta')::date + INTERVAL '1 month')::date AS next_due_date
          `;
          const nextDueDate = nextCycleRes.rows[0].next_due_date;
          const nextMonthLabel = formatIndoMonthYear(nextDueDate);
          const nextDueDateFormatted = formatIndoFullDate(nextDueDate);

          // Aktifkan akses kamar & sensor sidik jari hingga jatuh tempo bulan depan
          await sql`
            UPDATE users 
            SET is_fingerprint_active = true, 
                active_until = ${nextDueDate}
            WHERE id = ${userId}
          `;
          await sql`INSERT INTO logs (user_id, action) VALUES (${userId}, ${'Pembayaran Lunas via ' + detectedMethod + ': ' + ref_id})`;

          // Ambil data penghuni & kamar untuk pembuatan tagihan bulan depan
          const userQuery = await sql`
            SELECT u.name, u.phone, u.room_id, r.number AS room_number, r.price AS room_price
            FROM users u
            LEFT JOIN rooms r ON (u.room_id = r.id OR u.room_id::text = r.number::text)
            WHERE u.id = ${userId}
          `;
          const tenant = userQuery.rows[0];

          // Buat otomatis tagihan bulan depan di database
          let nextBillData = null;
          if (tenant && tenant.room_id) {
            const existingPending = await sql`
              SELECT id, nominal, month, due_date, ref_id 
              FROM bills 
              WHERE user_id = ${userId} AND status = 'pending' 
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
              const nextNominal = tenant.room_price || billNominal;
              const nextRefId = `ADIBKOS-${userId}-${Math.floor(Date.now() / 1000) + 1}`;
              const insertNextBill = await sql`
                INSERT INTO bills (user_id, nominal, month, due_date, ref_id, payment_method, status)
                VALUES (${userId}, ${nextNominal}, ${nextMonthLabel}, ${nextDueDate}, ${nextRefId}, 'QRIS', 'pending')
                RETURNING id, nominal, month, due_date, ref_id
              `;
              nextBillData = insertNextBill.rows[0];
              await sql`
                INSERT INTO logs (user_id, action) 
                VALUES (${userId}, ${'Tagihan bulan depan (' + nextMonthLabel + ', JT ' + nextDueDateFormatted + ') otomatis dibuat: ' + nextRefId})
              `;
            }
          }

          // Kirim Notifikasi WhatsApp via Fonnte
          try {
            const tokenQuery = await sql`SELECT key_value FROM settings WHERE key_name = 'fonnte_token'`;
            const fonnteToken = tokenQuery.rows[0]?.key_value;

            if (fonnteToken && fonnteToken.trim() && tenant && tenant.phone && tenant.phone.trim()) {
              const cleanPhone = tenant.phone.replace(/\D/g, '');
              const nowWIB = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
              const nowStr = `${String(nowWIB.getDate()).padStart(2, '0')} ${INDO_MONTHS[nowWIB.getMonth()]} ${nowWIB.getFullYear()}`;

              // 1. Kirim langsung struk pembayaran berhasil
              const receiptMsg = 
`🎉 *PEMBAYARAN SEWA BERHASIL - ADIBJAYAKOS*

Halo Kak *${tenant.name}*,
Terima kasih! Pembayaran sewa kamar Anda telah kami terima dan diverifikasi secara otomatis oleh sistem.

📋 *Rincian Transaksi:*
• Invoice: *${ref_id}*
• Kamar: *Kamar ${tenant.room_number || '-'}*
• Nominal: *Rp ${Number(billNominal).toLocaleString('id-ID')}*
• Metode: *${detectedMethod}*
• Tanggal: *${nowStr}*
• Status: *LUNAS (BERHASIL)*

✅ Akses pintu kamar & sensor sidik jari Anda telah *AKTIF* hingga *${nextDueDateFormatted}*.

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
                  message: receiptMsg,
                  countryCode: '62'
                })
              });

              await sql`INSERT INTO logs (user_id, action) VALUES (${userId}, ${'Struk WA Otomatis Terkirim ke ' + tenant.phone})`;

              // 2. Jadwalkan pengiriman tagihan bulan depan dalam 3 menit (180 detik)
              if (nextBillData) {
                const delaySeconds = 180;
                const scheduleUnix = Math.floor(Date.now() / 1000) + delaySeconds;
                const dueFormatted = formatIndoFullDate(nextBillData.due_date);

                const nextBillMsg = 
`📄 *TAGIHAN SEWA BULAN DEPAN - ADIBJAYAKOS*

Halo Kak *${tenant.name}*,
Berikut adalah rincian tagihan sewa kamar kos Anda untuk periode bulan berikutnya yang diterbitkan secara otomatis oleh sistem:

🏠 *Kamar:* Kamar ${tenant.room_number || '-'}
🗓️ *Periode Sewa:* ${nextBillData.month}
📅 *Jatuh Tempo:* ${dueFormatted}
💰 *Nominal Tagihan:* Rp ${Number(nextBillData.nominal).toLocaleString('id-ID')}
🧾 *No. Invoice:* ${nextBillData.ref_id}

_Akses pintu kamar Anda saat ini tetap AKTIF hingga ${dueFormatted}. Pembayaran untuk periode bulan depan dapat dilakukan kapan saja sebelum tanggal jatuh tempo melalui website:_
👉 https://smart-kos-two.vercel.app

Terima kasih atas kepercayaan Anda tinggal bersama kami!

Salam hangat,
*ADIB JAYAKOS*`;

                const scheduleRes = await fetch('https://api.fonnte.com/send', {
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

                const scheduleData = await scheduleRes.json().catch(() => ({}));
                await sql`
                  INSERT INTO logs (user_id, action) 
                  VALUES (${userId}, ${'Tagihan WA bulan depan (' + nextBillData.month + ') dijadwalkan terkirim dalam 3 menit ke ' + tenant.phone + ' (Status: ' + (scheduleData.status ? 'Terjadwal' : 'Diproses') + ')'})
                `;
              }
            }
          } catch (waErr) {
            console.error('Auto WA Fonnte Error:', waErr);
          }
        }
      }
      return res.status(200).json({ success: true, message: 'Laporan Diterima' });
    } catch (e) {
      try { await sql`INSERT INTO logs (user_id, action) VALUES (0, ${'WEBHOOK ERROR: ' + e.message})`; } catch (err) {}
      return res.status(500).json({ success: false, message: e.message });
    }
  }

  // =========================================================================
  // 2. GENERATE QRIS TOKOPAY (ANTI-UNAUTHORIZED + DUAL METHOD + FALLBACK)
  // =========================================================================
  if (action === 'qris') {
    if (req.method !== 'POST') return res.status(405).send('Method Not Allowed');
    const { refId, nominal } = req.body;
    try {
      const dbSettings = await sql`SELECT key_name, key_value FROM settings`;
      let rawMerchant = '', rawSecret = '';
      dbSettings.rows.forEach(r => {
        if (r.key_name === 'tokopay_merchant_id') rawMerchant = r.key_value || '';
        if (r.key_name === 'tokopay_secret_key') rawSecret = r.key_value || '';
      });

      const { merchant, secret } = sanitizeTokoPayCredentials(rawMerchant, rawSecret);

      if (!merchant || !secret) {
        return res.status(200).json({ 
          success: false, 
          message: 'Merchant ID atau Secret Key TokoPay belum diisi oleh Admin di menu Pengaturan.' 
        });
      }

      const nominalBulat = Math.round(Number(nominal));
      if (isNaN(nominalBulat) || nominalBulat < 1000) {
        return res.status(200).json({ success: false, message: 'Minimal pembayaran QRIS TokoPay adalah Rp 1.000' });
      }

      const parts = (refId || '').split('-');
      const userId = parts.length >= 2 ? parts[1] : '1';
      const freshRefId = `ADIBKOS-${userId}-${Math.floor(Date.now() / 1000)}`;

      await sql`UPDATE bills SET ref_id = ${freshRefId} WHERE ref_id = ${refId}`;

      // Coba QRIS standar terlebih dahulu, lalu fallback ke QRISREALTIME
      let orderRes = await createTokoPayOrder({
        merchant,
        secret,
        refId: freshRefId,
        nominal: nominalBulat,
        metode: 'QRIS'
      });

      if (!orderRes.ok) {
        const fallbackRes = await createTokoPayOrder({
          merchant,
          secret,
          refId: freshRefId,
          nominal: nominalBulat,
          metode: 'QRISREALTIME'
        });
        if (fallbackRes.ok) {
          orderRes = fallbackRes;
        }
      }

      if (orderRes.ok && orderRes.payload?.data) {
        const tpData = orderRes.payload.data;
        const qrImageUrl = tpData.qr_link 
          ? tpData.qr_link 
          : tpData.qr_string
            ? `https://api.qrserver.com/v1/create-qr-code/?size=350x350&data=${encodeURIComponent(tpData.qr_string)}`
            : null;

        return res.status(200).json({ 
          success: true, 
          qr_url: qrImageUrl, 
          pay_url: tpData.pay_url || null,
          new_ref_id: freshRefId 
        });
      } else {
        const errDetail = orderRes.errorMsg || 'Unauthorized';
        const isUnauth = errDetail.toLowerCase().includes('unauthorized') || errDetail.toLowerCase().includes('signature');
        const friendlyMsg = isUnauth
          ? 'TokoPay: Unauthorized — Pastikan IP Whitelist di dashboard TokoPay KOSONG, dan periksa ulang Merchant ID & Secret Key di menu Pengaturan.'
          : `TokoPay: ${errDetail}`;

        await sql`INSERT INTO logs (user_id, action) VALUES (${userId}, ${friendlyMsg})`;
        return res.status(200).json({ success: false, message: friendlyMsg });
      }
    } catch (error) {
      const apiErr = error.response?.data?.error_msg || error.response?.data?.message || error.message;
      return res.status(200).json({ success: false, message: 'Gagal terhubung ke TokoPay: ' + apiErr });
    }
  }

  // =========================================================================
  // 3. TES KONEKSI API TOKOPAY
  // =========================================================================
  if (action === 'test') {
    try {
      const dbSettings = await sql`SELECT key_name, key_value FROM settings`;
      let rawMerchant = '', rawSecret = '';
      dbSettings.rows.forEach(r => {
        if (r.key_name === 'tokopay_merchant_id') rawMerchant = r.key_value || '';
        if (r.key_name === 'tokopay_secret_key') rawSecret = r.key_value || '';
      });

      const { merchant, secret } = sanitizeTokoPayCredentials(rawMerchant, rawSecret);

      if (!merchant || !secret) {
        return res.status(200).json({ success: false, message: 'Merchant ID atau Secret Key TokoPay masih kosong!' });
      }

      const refId = 'ADIBKOS-TEST-' + Math.floor(Date.now() / 1000);

      let testRes = await createTokoPayOrder({
        merchant,
        secret,
        refId,
        nominal: 1000,
        metode: 'QRIS'
      });

      if (!testRes.ok) {
        const fallback = await createTokoPayOrder({
          merchant,
          secret,
          refId,
          nominal: 1000,
          metode: 'QRISREALTIME'
        });
        if (fallback.ok) {
          testRes = fallback;
        }
      }

      if (testRes.ok) {
        return res.status(200).json({ success: true, message: 'Sukses! API TokoPay terhubung dan QRIS berhasil digenerate.' });
      } else {
        const reason = testRes.errorMsg || 'Unauthorized';
        const isUnauth = reason.toLowerCase().includes('unauthorized') || reason.toLowerCase().includes('signature');
        const msg = isUnauth
          ? 'TokoPay: Unauthorized! Buka dashboard TokoPay -> Pengaturan -> KOSONGKAN kolom IP Whitelist, lalu salin ulang Secret Key (tanpa klik Renew) dan simpan di menu Pengaturan SmartKos.'
          : `Koneksi TokoPay Gagal: ${reason}`;
        return res.status(200).json({ success: false, message: msg });
      }
    } catch (error) {
      const apiErr = error.response?.data?.error_msg || error.message;
      return res.status(200).json({ success: false, message: 'Server TokoPay Error: ' + apiErr });
    }
  }

  return res.status(404).json({ message: 'Aksi payment tidak ditemukan' });
}