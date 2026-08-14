const SUPPORT_EMAIL = process.env.EDUSPHERE_SUPPORT_EMAIL || 'support@edusphere.local';
const SCHOOL_LOGIN_URL =
  process.env.EDUSPHERE_SCHOOL_DASHBOARD_URL || 'http://localhost:5173/login';
const STUDENT_LOGIN_URL =
  process.env.EDUSPHERE_STUDENT_DASHBOARD_URL || 'http://localhost:5174/login';

const escapeHtml = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');

const safeWebUrl = (value, fallback) => {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : fallback;
  } catch {
    return fallback;
  }
};

const page = ({ title, intro, content, actionLabel, actionUrl }) => {
  const safeActionUrl = safeWebUrl(actionUrl, SCHOOL_LOGIN_URL);
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${escapeHtml(title)}</title>
  </head>
  <body style="margin:0;background:#f8fafc;color:#172033;font-family:Arial,sans-serif">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
      <tr><td align="center" style="padding:32px 16px">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#fff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden">
          <tr><td style="padding:24px 32px;background:#2446a8;color:#fff;font-size:24px;font-weight:700">EduSphere</td></tr>
          <tr><td style="padding:32px">
            <h1 style="margin:0 0 16px;font-size:24px">${escapeHtml(title)}</h1>
            <p style="line-height:1.6">${escapeHtml(intro)}</p>
            ${content}
            <p style="margin:28px 0;text-align:center"><a href="${escapeHtml(safeActionUrl)}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#2446a8;color:#fff;text-decoration:none;font-weight:700">${escapeHtml(actionLabel)}</a></p>
            <p style="line-height:1.6;color:#526079">If you did not expect this message, contact <a href="mailto:${escapeHtml(SUPPORT_EMAIL)}">${escapeHtml(SUPPORT_EMAIL)}</a>.</p>
          </td></tr>
          <tr><td style="padding:20px 32px;background:#f1f5f9;color:#64748b;font-size:12px">Automated EduSphere message. Please do not reply. © ${new Date().getFullYear()} EduSphere.</td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
};

export const createResetPasswordEmailTemplate = (fullName, resetUrl) =>
  page({
    title: 'Reset your EduSphere password',
    intro: `Hello ${fullName}, a password reset was requested for your EduSphere account.`,
    content:
      '<p style="line-height:1.6">Use the secure link below within one hour. If you did not request a reset, no action is required.</p>',
    actionLabel: 'Reset password',
    actionUrl: resetUrl,
  });

export const createRecoveryEmailVerificationTemplate = (fullName, verificationUrl) =>
  page({
    title: 'Verify your recovery email',
    intro: `Hello ${fullName}, confirm that this private email address can be used to recover your EduSphere student account.`,
    content:
      '<p style="line-height:1.6">This link is single-use and expires in one hour. If you did not request it, tell your school office.</p>',
    actionLabel: 'Verify recovery email',
    actionUrl: verificationUrl,
  });

export const createUserWelcomeEmailTemplate = (fullName, email, password) =>
  page({
    title: `Welcome to EduSphere, ${fullName}`,
    intro: 'Your school issued an EduSphere account for you.',
    content: `<div style="margin:24px 0;padding:18px;border:1px solid #bfdbfe;border-radius:8px;background:#eff6ff">
      <p style="margin:0 0 10px"><strong>Email:</strong> ${escapeHtml(email)}</p>
      <p style="margin:0"><strong>Temporary password:</strong> ${escapeHtml(password)}</p>
    </div>
    <p style="line-height:1.6"><strong>Security step:</strong> sign in with this temporary password. EduSphere will require you to replace it before any other protected workflow is available. Do not forward this email or reuse the temporary password.</p>`,
    actionLabel: 'Sign in to EduSphere',
    actionUrl: SCHOOL_LOGIN_URL,
  });

export const createStudentWelcomeEmailTemplate = (fullName, email) =>
  page({
    title: `Welcome to EduSphere, ${fullName}`,
    intro: 'Your school has created your student account.',
    content: `<p style="line-height:1.6">Account email: <strong>${escapeHtml(email)}</strong></p>
      <p style="line-height:1.6">Use the temporary credential delivered by your school and your school login code. Your first sign-in requires a new password.</p>`,
    actionLabel: 'Open student sign in',
    actionUrl: STUDENT_LOGIN_URL,
  });

export const createProfileVerificationEmailTemplate = (fullName, email) =>
  page({
    title: 'Your EduSphere profile is active',
    intro: `Hello ${fullName}, your school has activated the profile associated with ${email}.`,
    content:
      '<p style="line-height:1.6">You can now sign in. If a temporary password is still active, EduSphere will require you to replace it first.</p>',
    actionLabel: 'Open EduSphere',
    actionUrl: STUDENT_LOGIN_URL,
  });

export const createReminderEmailTemplate = (fullName, lastLoginDate) =>
  page({
    title: 'Your EduSphere account is waiting',
    intro: `Hello ${fullName}, your last recorded sign-in was ${lastLoginDate}.`,
    content:
      '<p style="line-height:1.6">Sign in to review the school information and activities currently available to your account.</p>',
    actionLabel: 'Open EduSphere',
    actionUrl: STUDENT_LOGIN_URL,
  });
