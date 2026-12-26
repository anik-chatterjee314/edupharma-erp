import nodemailer from 'nodemailer';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function getEmailConfig() {
  let db = null;
  try {
    db = await prisma.academySettings.findFirst({
      select: {
        appUrl: true,
        smtpHost: true,
        smtpPort: true,
        smtpSecure: true,
        smtpUser: true,
        smtpPass: true,
        smtpFrom: true,
      },
    });
  } catch {
    // Fallback to env if DB read fails
  }

  const host = (db?.smtpHost || process.env.SMTP_HOST || '').trim();
  const port = Number(db?.smtpPort || process.env.SMTP_PORT || 587);
  const secure = db?.smtpHost
    ? Boolean(db.smtpSecure || port === 465)
    : (process.env.SMTP_SECURE === 'true' || port === 465);
  const user = (db?.smtpUser || process.env.SMTP_USER || '').trim();
  const pass = (db?.smtpPass || process.env.SMTP_PASS || '').trim();
  const from = (db?.smtpFrom || process.env.SMTP_FROM || user || 'no-reply@edupharmaacademy.in').trim();
  const appUrl = (db?.appUrl || process.env.APP_URL || '').trim();

  return {
    configured: Boolean(host && user && pass),
    host,
    port,
    secure,
    user,
    pass,
    from,
    appUrl,
  };
}

function createTransporter(cfg) {
  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
  });
}

export async function sendPasswordResetEmail({ to, resetUrl }) {
  const cfg = await getEmailConfig();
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

  if (!cfg.configured) {
    console.warn('\n⚠️  SMTP is not configured (Admin → Settings → Email Setup or server/.env).');
    console.warn(`📧  [DEV PREVIEW] Password reset link for ${to}:`);
    console.warn(`    ${resetUrl}\n`);
    return { sent: false, previewOnly: true };
  }

  const transporter = createTransporter(cfg);
  await transporter.sendMail({ from: cfg.from, to, subject, text, html });
  return { sent: true, previewOnly: false };
}

export async function sendTestEmail({ to }) {
  const cfg = await getEmailConfig();
  if (!cfg.configured) {
    throw new Error('Please fill in SMTP Host, Email Address, and App Password, then click Save first.');
  }
  const transporter = createTransporter(cfg);
  await transporter.sendMail({
    from: cfg.from,
    to,
    subject: 'Test Email — EduPharma Academy ERP',
    text: 'Your EduPharma Academy ERP email settings are working! Password reset emails are now active.',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px; color: #111827;">
        <h2 style="margin: 0 0 12px; color: #0e7490;">✅ Email Setup Working!</h2>
        <p style="font-size: 14px; line-height: 1.6; margin: 0;">
          Your EduPharma Academy ERP SMTP settings are connected properly. Password reset links will now be delivered to users' inboxes.
        </p>
      </div>
    `,
  });
  return { sent: true };
}
