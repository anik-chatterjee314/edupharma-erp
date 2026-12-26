import nodemailer from 'nodemailer';

function isSmtpConfigured() {
  return Boolean(
    process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS
  );
}

function createTransporter() {
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

export async function sendPasswordResetEmail({ to, resetUrl }) {
  const from = process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@edupharmaacademy.in';
  const subject = 'Reset Your Password — EduPharma Academy ERP';

  const text = [
    'Hello,',
    '',
    'We received a request to reset your password for the EduPharma Academy ERP portal.',
    'Click the link below to set a new password (valid for 1 hour):',
    '',
    resetUrl,
    '',
    'If you did not request this, you can safely ignore this email.',
    '',
    '— EduPharma Group Pharmacy Academy',
  ].join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px; color: #111827;">
      <h2 style="margin: 0 0 12px; color: #0e7490;">EduPharma Academy ERP</h2>
      <p style="font-size: 14px; line-height: 1.6; margin: 0 0 16px;">
        We received a request to reset your password. Click the button below to create a new password. This link expires in <strong>1 hour</strong>.
      </p>
      <p style="margin: 24px 0;">
        <a href="${resetUrl}" style="display: inline-block; background-color: #0891b2; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 600; font-size: 14px;">
          Reset Password
        </a>
      </p>
      <p style="font-size: 12px; color: #6b7280; line-height: 1.5; margin: 16px 0 0;">
        If the button does not work, copy and paste this link into your browser:<br />
        <a href="${resetUrl}" style="color: #0891b2; word-break: break-all;">${resetUrl}</a>
      </p>
      <hr style="border: none; border-top: 1px solid #f3f4f6; margin: 20px 0;" />
      <p style="font-size: 12px; color: #9ca3af; margin: 0;">
        If you did not request a password reset, you can safely ignore this email.
      </p>
    </div>
  `;

  if (!isSmtpConfigured()) {
    console.warn('\n⚠️  SMTP is not configured in server/.env (SMTP_HOST, SMTP_USER, SMTP_PASS).');
    console.warn(`📧  [DEV PREVIEW] Password reset link for ${to}:`);
    console.warn(`    ${resetUrl}\n`);
    return { sent: false, previewOnly: true };
  }

  const transporter = createTransporter();
  await transporter.sendMail({ from, to, subject, text, html });
  return { sent: true, previewOnly: false };
}

export { isSmtpConfigured };
