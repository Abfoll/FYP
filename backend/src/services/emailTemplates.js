// backend/src/services/emailTemplates.js
function inviteTemplate(fullName, resetLink) {
  const subject = 'Welcome to School Bus Tracker — Set your password';
  const html = `
    <html>
      <body style="font-family: Arial, sans-serif; color: #222;">
        <div style="max-width:600px;margin:0 auto;padding:20px;border:1px solid #eee;">
          <h2 style="color:#0b5ed7;">Welcome, ${escapeHtml(fullName)}!</h2>
          <p>An administrator created an account for you on <strong>School Bus Tracker</strong>.</p>
          <p>Please click the button below to set your password and sign in:</p>
          <p style="text-align:center;margin:30px 0;"><a href="${resetLink}" style="background:#0b5ed7;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none;">Set your password</a></p>
          <p>If the button doesn't work, copy and paste this link into your browser:</p>
          <p style="word-break:break-all;">${resetLink}</p>
          <hr/>
          <p style="font-size:12px;color:#666;">If you did not expect this email, you can safely ignore it.</p>
        </div>
      </body>
    </html>
  `;

  return { subject, html };
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

module.exports = { inviteTemplate };
