export async function sendVerificationEmail({ to, name, code }) {
  const resendKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.MAIL_FROM || 'Bhumi Mitra <onboarding@resend.dev>';

  if (resendKey) {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [to],
        subject: 'Bhumi Mitra — Verify your email address',
        html: `
          <div style="font-family:sans-serif;max-width:480px;margin:auto;padding:24px;border:1px solid #e5ece3;border-radius:12px;">
            <h2 style="color:#2e6848;margin-top:0;">🌱 Bhumi Mitra</h2>
            <p>Namaste ${name || 'Farmer'},</p>
            <p>Use this 6-digit verification code to verify your email address and activate your Bhumi Mitra account:</p>
            <div style="font-size:28px;font-weight:700;letter-spacing:6px;padding:14px 18px;background:#edf5eb;color:#204e37;border-radius:10px;text-align:center;margin:18px 0;">
              ${code}
            </div>
            <p style="color:#66756b;font-size:13px;">This code expires in 15 minutes. If you did not request this, you can safely ignore this email.</p>
          </div>
        `,
      }),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new Error(`Email delivery failed (${response.status}): ${text}`);
    }
    return { delivered: true, provider: 'resend' };
  }

  console.log(`[Bhumi Mitra Auth] Verification code for ${to}: ${code} (expires in 15 min)`);
  return { delivered: false, provider: 'dev-console' };
}
