import nodemailer from 'nodemailer';

function normalizeIndianPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 10) return { tenDigit: digits, e164: `+91${digits}` };
  if (digits.length === 12 && digits.startsWith('91')) {
    return { tenDigit: digits.slice(2), e164: `+${digits}` };
  }
  if (digits.length >= 10) return { tenDigit: digits.slice(-10), e164: `+${digits}` };
  return null;
}

function buildOtpHtml(name, code) {
  return `
    <div style="font-family:sans-serif;max-width:480px;margin:auto;padding:24px;border:1px solid #e5ece3;border-radius:12px;">
      <h2 style="color:#2e6848;margin-top:0;">🌱 Bhumi Mitra</h2>
      <p>Namaste ${name || 'Farmer'},</p>
      <p>Use this 6-digit verification code to verify your account on Bhumi Mitra:</p>
      <div style="font-size:28px;font-weight:700;letter-spacing:6px;padding:14px 18px;background:#edf5eb;color:#204e37;border-radius:10px;text-align:center;margin:18px 0;">
        ${code}
      </div>
      <p style="color:#66756b;font-size:13px;">This code expires in 15 minutes. If you did not request this, you can safely ignore this message.</p>
    </div>
  `;
}

async function sendViaSmtp({ to, name, code }) {
  const user = process.env.SMTP_USER?.trim();
  const rawPass = process.env.SMTP_PASS?.trim();
  if (!user || !rawPass) return null;

  const pass = rawPass.replace(/\s+/g, '');
  const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT || 465);
  const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465;
  const from = process.env.MAIL_FROM?.trim() || `Bhumi Mitra <${user}>`;

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });

  try {
    await transporter.sendMail({
      from,
      to,
      subject: 'Bhumi Mitra — Your 6-digit verification OTP',
      text: `Namaste ${name || 'Farmer'}, your Bhumi Mitra verification OTP is ${code}. It expires in 15 minutes.`,
      html: buildOtpHtml(name, code),
    });
  } catch (err) {
    if (err?.responseCode === 535 || err?.code === 'EAUTH') {
      throw new Error('Gmail SMTP login failed (535). In .env, set SMTP_PASS to a 16-character Google App Password (requires 2-Step Verification), not your normal Gmail password.');
    }
    throw err;
  }

  return 'smtp';
}

async function sendViaResend({ to, name, code }) {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (!resendKey) return null;
  const fromEmail = process.env.MAIL_FROM?.trim() || 'Bhumi Mitra <onboarding@resend.dev>';

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendKey}`,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      from: fromEmail,
      to: [to],
      subject: 'Bhumi Mitra — Your 6-digit verification OTP',
      html: buildOtpHtml(name, code),
    }),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`Email delivery failed (${response.status}): ${text.slice(0, 160)}`);
  }
  return 'resend';
}

async function sendViaSms({ phone, code }) {
  const parsed = normalizeIndianPhone(phone);
  if (!parsed) return null;

  const fast2smsKey = process.env.FAST2SMS_API_KEY?.trim();
  if (fast2smsKey) {
    const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: {
        authorization: fast2smsKey,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({
        route: 'otp',
        variables_values: code,
        numbers: parsed.tenDigit,
      }),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`SMS delivery failed (${res.status}): ${txt.slice(0, 140)}`);
    }
    return 'fast2sms';
  }

  const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const twilioFrom = process.env.TWILIO_FROM?.trim();
  if (twilioSid && twilioToken && twilioFrom) {
    const auth = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
    const body = new URLSearchParams({
      To: parsed.e164,
      From: twilioFrom,
      Body: `Your Bhumi Mitra verification OTP is ${code}. Valid for 15 minutes.`,
    });
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilioSid)}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      signal: AbortSignal.timeout(10000),
      body: body.toString(),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`Twilio SMS failed (${res.status}): ${txt.slice(0, 140)}`);
    }
    return 'twilio';
  }

  return null;
}

export function isRealOtpConfigured() {
  return Boolean(
    (process.env.SMTP_USER && process.env.SMTP_PASS)
    || process.env.RESEND_API_KEY
    || process.env.FAST2SMS_API_KEY
    || (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM),
  );
}

export async function sendVerificationEmail({ to, phone = '', name = '', code }) {
  const channels = [];

  const emailProvider = (await sendViaSmtp({ to, name, code })) || (await sendViaResend({ to, name, code }));
  if (emailProvider) channels.push(`email:${emailProvider}`);

  if (phone) {
    const smsProvider = await sendViaSms({ phone, code });
    if (smsProvider) channels.push(`sms:${smsProvider}`);
  }

  if (channels.length > 0) {
    return { delivered: true, channels, provider: channels.join(', ') };
  }

  console.log(`[Bhumi Mitra Auth] Verification OTP for ${to}${phone ? ` / ${phone}` : ''}: ${code} (expires in 15 min)`);
  return { delivered: false, channels: [], provider: 'dev-console' };
}
