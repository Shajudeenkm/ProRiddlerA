// \server\src\services\emailService.js

const { Resend } = require('resend');
const env        = require('../config/env');
const logger     = require('../utils/logger');

// ─── Only init if key present ─────────────────────────
const resend = env.resend.enabled ? new Resend(env.resend.apiKey) : null;

const FROM = 'Pro Riddler <noreply@proriddler.com>';
// NOTE: In Resend free tier, sender must be a verified domain
// During dev: use onboarding@resend.dev as FROM

// ─── Safe send — logs warning instead of crashing ────
async function sendEmail({ to, subject, html }) {
  if (!resend) {
    logger.warn(`[Email] Resend not configured — skipping email to ${to}`);
    return null;
  }

  try {
    const { data, error } = await resend.emails.send({
      from:    FROM,
      to:      Array.isArray(to) ? to : [to],
      subject,
      html,
    });

    if (error) {
      logger.error(`[Email] Send failed to ${to}:`, error);
      return null;
    }

    logger.info(`[Email] Sent "${subject}" to ${to}`);
    return data;
  } catch (err) {
    logger.error(`[Email] Exception sending to ${to}:`, err.message);
    return null;
  }
}

// ════════════════════════════════════════════════════
//  EMAIL TEMPLATES
// ════════════════════════════════════════════════════

// ─── Shared layout wrapper ────────────────────────────
function layout(content) {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Pro Riddler</title>
</head>
<body style="margin:0;padding:0;background:#f4f6fb;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0"
         style="background:#f4f6fb;padding:32px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0"
             style="background:#ffffff;border-radius:12px;
                    box-shadow:0 4px 16px rgba(0,0,0,0.08);overflow:hidden;
                    max-width:600px;width:100%;">

        <!-- Header -->
        <tr>
          <td style="background:#08135c;padding:24px 32px;">
            <span style="color:#ffffff;font-size:22px;font-weight:700;
                         letter-spacing:-0.5px;">
              Pro <span style="color:#e41a2b;">Riddler</span>
            </span>
          </td>
        </tr>

        <!-- Content -->
        <tr>
          <td style="padding:32px;">
            ${content}
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td style="padding:20px 32px;background:#f4f6fb;
                     border-top:1px solid #dde3ee;">
            <p style="margin:0;font-size:12px;color:#73879c;text-align:center;">
              © ${new Date().getFullYear()} Pro Riddler · Built by Shajudeen
              <br/>
              <a href="${env.cors.clientUrl}"
                 style="color:#e41a2b;text-decoration:none;">
                Visit Pro Riddler
              </a>
            </p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ─── Button helper ────────────────────────────────────
function btn(text, href) {
  return `
<a href="${href}"
   style="display:inline-block;padding:12px 28px;
          background:#e41a2b;color:#ffffff;
          text-decoration:none;border-radius:6px;
          font-weight:700;font-size:15px;margin-top:20px;">
  ${text}
</a>`;
}

// ════════════════════════════════════════════════════
//  1. Welcome email (on signup)
// ════════════════════════════════════════════════════
async function sendWelcomeEmail({ to, name }) {
  return sendEmail({
    to,
    subject: '🎉 Welcome to Pro Riddler!',
    html: layout(`
      <h2 style="color:#08135c;margin:0 0 8px;">
        Welcome, ${name}! 👋
      </h2>
      <p style="color:#555;line-height:1.6;margin:0 0 16px;">
        You're now part of <strong>Pro Riddler</strong> — the programming quiz
        platform for students, teachers and colleges.
      </p>
      <p style="color:#555;line-height:1.6;margin:0 0 8px;">
        Here's what you can do:
      </p>
      <ul style="color:#555;line-height:1.8;padding-left:20px;">
        <li>Take quizzes in Python, JavaScript, Java, HTML, C, C++</li>
        <li>Compete on the leaderboard</li>
        <li>Join a teacher's class with an invite code</li>
        <li>Track your progress from your profile</li>
      </ul>
      ${btn('Start a Quiz →', `${env.cors.clientUrl}/quiz/python`)}
    `),
  });
}

// ════════════════════════════════════════════════════
//  2. Assignment notification
// ════════════════════════════════════════════════════
async function sendAssignmentEmail({ to, studentName, teacherName, assignmentTitle, level, closesAt, link }) {
  const deadline = closesAt
    ? `<p style="color:#555;margin:0 0 16px;">
         ⏰ <strong>Deadline:</strong>
         ${new Date(closesAt).toLocaleString('en-IN', {
           day: '2-digit', month: 'short', year: 'numeric',
           hour: '2-digit', minute: '2-digit',
         })}
       </p>`
    : '';

  return sendEmail({
    to,
    subject: `📋 New Assignment: ${assignmentTitle}`,
    html: layout(`
      <h2 style="color:#08135c;margin:0 0 8px;">
        New Assignment Available
      </h2>
      <p style="color:#555;line-height:1.6;margin:0 0 16px;">
        Hi <strong>${studentName}</strong>,
        your teacher <strong>${teacherName}</strong> has assigned you a new quiz.
      </p>

      <table width="100%" cellpadding="0" cellspacing="0"
             style="background:#f4f6fb;border-radius:8px;
                    padding:16px;margin-bottom:16px;">
        <tr>
          <td>
            <p style="margin:0 0 8px;color:#08135c;font-weight:700;font-size:16px;">
              ${assignmentTitle}
            </p>
            <p style="margin:0;color:#73879c;font-size:14px;">
              Level ${level}
            </p>
          </td>
        </tr>
      </table>

      ${deadline}

      <p style="color:#555;line-height:1.6;margin:0 0 4px;">
        Complete it before the deadline to appear on the leaderboard!
      </p>

      ${btn('Attempt Assignment →', `${env.cors.clientUrl}${link || '/assignments'}`)}
    `),
  });
}

// ════════════════════════════════════════════════════
//  3. Join request approved
// ════════════════════════════════════════════════════
async function sendApprovalEmail({ to, studentName, teacherName }) {
  return sendEmail({
    to,
    subject: `✅ ${teacherName} approved your join request`,
    html: layout(`
      <h2 style="color:#08135c;margin:0 0 8px;">
        You're in! 🎉
      </h2>
      <p style="color:#555;line-height:1.6;margin:0 0 16px;">
        Hi <strong>${studentName}</strong>,
        <strong>${teacherName}</strong> approved your request to join their class.
      </p>
      <p style="color:#555;line-height:1.6;margin:0 0 16px;">
        You will now receive assignments and can see your class results.
      </p>
      ${btn('View My Assignments →', `${env.cors.clientUrl}/assignments`)}
    `),
  });
}

// ════════════════════════════════════════════════════
//  4. Assignment closing soon (1hr warning)
// ════════════════════════════════════════════════════
async function sendClosingSoonEmail({ to, studentName, assignmentTitle, closesAt, link }) {
  return sendEmail({
    to,
    subject: `⏰ Closing soon: ${assignmentTitle}`,
    html: layout(`
      <h2 style="color:#e41a2b;margin:0 0 8px;">
        ⏰ Assignment Closing Soon!
      </h2>
      <p style="color:#555;line-height:1.6;margin:0 0 16px;">
        Hi <strong>${studentName}</strong>,
        the assignment <strong>"${assignmentTitle}"</strong> closes in
        <strong style="color:#e41a2b;">less than 1 hour</strong>.
      </p>
      <p style="color:#555;margin:0 0 16px;">
        Closes at:
        <strong>
          ${new Date(closesAt).toLocaleString('en-IN', {
            hour: '2-digit', minute: '2-digit',
          })}
        </strong>
      </p>
      ${btn('Attempt Now →', `${env.cors.clientUrl}${link || '/assignments'}`)}
    `),
  });
}

// ════════════════════════════════════════════════════
//  5. Admin announcement
// ════════════════════════════════════════════════════
async function sendAnnouncementEmail({ to, title, message, link }) {
  return sendEmail({
    to,
    subject: `📢 ${title}`,
    html: layout(`
      <h2 style="color:#08135c;margin:0 0 8px;">${title}</h2>
      <p style="color:#555;line-height:1.6;margin:0 0 16px;
                white-space:pre-line;">
        ${message}
      </p>
      ${link ? btn('Learn More →', `${env.cors.clientUrl}${link}`) : ''}
    `),
  });
}

// ════════════════════════════════════════════════════
//  6. Monthly leaderboard digest
// ════════════════════════════════════════════════════
async function sendLeaderboardEmail({ to, name, month, year, top3 }) {
  const medals  = ['🥇', '🥈', '🥉'];
  const rows    = top3.map((u, i) =>
    `<tr>
       <td style="padding:8px 12px;font-size:20px;">${medals[i]}</td>
       <td style="padding:8px 12px;color:#08135c;font-weight:600;">
         ${u.name}
       </td>
       <td style="padding:8px 12px;color:#e41a2b;font-weight:700;">
         ${u.bestPct}%
       </td>
     </tr>`
  ).join('');

  const monthName = new Date(year, month - 1).toLocaleString('default', { month: 'long' });

  return sendEmail({
    to,
    subject: `🏆 Top Students — ${monthName} ${year}`,
    html: layout(`
      <h2 style="color:#08135c;margin:0 0 8px;">
        🏆 Monthly Leaderboard — ${monthName}
      </h2>
      <p style="color:#555;line-height:1.6;margin:0 0 20px;">
        Hi <strong>${name}</strong>, here are this month's top performers!
      </p>

      <table width="100%" cellpadding="0" cellspacing="0"
             style="background:#f4f6fb;border-radius:8px;overflow:hidden;
                    margin-bottom:20px;">
        <thead>
          <tr style="background:#08135c;">
            <th style="padding:10px 12px;color:#fff;text-align:left;
                       font-size:12px;width:40px;">
            </th>
            <th style="padding:10px 12px;color:#fff;text-align:left;
                       font-size:12px;">Student</th>
            <th style="padding:10px 12px;color:#fff;text-align:left;
                       font-size:12px;">Score</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>

      <p style="color:#555;margin:0 0 4px;">
        Keep practicing to make the top 3 next month!
      </p>
      ${btn('View Full Leaderboard →', `${env.cors.clientUrl}/leaderboard`)}
    `),
  });
}

// ════════════════════════════════════════════════════
//  7. Password reset email
// ════════════════════════════════════════════════════
async function sendPasswordResetEmail({ to, name, resetUrl }) {
  return sendEmail({
    to,
    subject: '🔐 Password Reset Request',
    html: layout(`
      <h2 style="color:#08135c;margin:0 0 8px;">
        Reset Your Password
      </h2>
      <p style="color:#555;line-height:1.6;margin:0 0 16px;">
        Hi <strong>${name}</strong>,
        we received a request to reset your Pro Riddler password.
      </p>
      <p style="color:#555;line-height:1.6;margin:0 0 16px;">
        Click the button below to choose a new password. This link is valid for <strong>1 hour</strong>.
      </p>
      ${btn('Reset Password →', resetUrl)}
      <p style="color:#777;font-size:12px;margin-top:24px;">
        If you didn't request a password reset, you can safely ignore this email.
      </p>
    `),
  });
}

// ════════════════════════════════════════════════════
//  8. Email verification email
// ════════════════════════════════════════════════════
async function sendVerificationEmail({ to, name, verifyUrl }) {
  return sendEmail({
    to,
    subject: '✉️ Verify Your Email Address',
    html: layout(`
      <h2 style="color:#08135c;margin:0 0 8px;">
        Verify Your Email
      </h2>
      <p style="color:#555;line-height:1.6;margin:0 0 16px;">
        Hi <strong>${name}</strong>,
        please verify your email address to activate all features on Pro Riddler.
      </p>
      ${btn('Verify Email →', verifyUrl)}
    `),
  });
}

module.exports = {
  sendWelcomeEmail,
  sendAssignmentEmail,
  sendApprovalEmail,
  sendClosingSoonEmail,
  sendAnnouncementEmail,
  sendLeaderboardEmail,
  sendPasswordResetEmail,
  sendVerificationEmail,
};