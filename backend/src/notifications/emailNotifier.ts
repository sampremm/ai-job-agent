const Mailjet = require('node-mailjet');
const nodemailer = require('nodemailer');

const isMailjetConfigured = process.env.MAILJET_API_KEY && 
                             process.env.MAILJET_SECRET_KEY &&
                             !process.env.MAILJET_API_KEY.includes('your-');

const isGmailConfigured = process.env.EMAIL_USER &&
                           process.env.EMAIL_PASS &&
                           !process.env.EMAIL_PASS.includes('your-') &&
                           !process.env.EMAIL_USER.includes('yourname@');

let mailjetClient = null;
let transporter = null;

if (isMailjetConfigured) {
  mailjetClient = Mailjet.apiConnect(
    process.env.MAILJET_API_KEY,
    process.env.MAILJET_SECRET_KEY
  );
  console.log('[EmailNotifier] Mailjet configured as primary email service.');
} else if (isGmailConfigured) {
  transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
    pool: true,
    maxConnections: 2,
    rateDelta: 2000,
    rateLimit: 1,
  });

  transporter.verify().then(() => {
    console.log('[EmailNotifier] Gmail SMTP connection verified.');
  }).catch(err => {
    console.warn(`[EmailNotifier] Gmail SMTP check failed: ${err.message}`);
    transporter = null;
  });
} else {
  console.warn('[EmailNotifier] No valid email credentials configured — notifications disabled.');
}

async function sendMail(mailOptions) {
  if (mailjetClient) {
    try {
      await mailjetClient
        .post('send', { version: 'v3.1' })
        .request({
          Messages: [
            {
              From: {
                Email: process.env.EMAIL_FROM || process.env.EMAIL_USER,
                Name: "Job AI Agent"
              },
              To: [
                {
                  Email: mailOptions.to,
                  Name: "User"
                }
              ],
              Subject: mailOptions.subject,
              HTMLPart: mailOptions.html
            }
          ]
        });
    } catch (err) {
      console.error(`[EmailNotifier:Mailjet] Failed to send: ${err.message}`);
    }
    return;
  }

  if (!transporter) return;
  try {
    await transporter.sendMail(mailOptions);
  } catch (err) {
    console.error(`[EmailNotifier:Gmail] Failed to send "${mailOptions.subject}": ${err.message}`);
  }
}

async function notifyApplied(job, userContext) {
  const recipientEmail = userContext?.email || process.env.EMAIL_TO || process.env.EMAIL_USER;
  if (!recipientEmail) return;

  const appliedText = job.status === 'applied' 
    ? `<p style="color:#22c55e; font-weight:bold;">🤖 The agent successfully auto-applied to this job on your behalf!</p>`
    : `<p style="color:#eab308; font-weight:bold;">⚠️ The agent could not auto-apply. Please click the link to apply manually.</p>`;

  await sendMail({
    to: recipientEmail,
    subject: `✅ Match & Application Status: ${job.title} at ${job.company}`,
    html: `
      <h2>New Job Match Processed by AI</h2>
      ${appliedText}
      <table style="text-align: left; margin-bottom: 20px;">
        <tr><td style="padding-right: 20px;"><b>Role</b></td><td>${job.title}</td></tr>
        <tr><td style="padding-right: 20px;"><b>Company</b></td><td>${job.company}</td></tr>
        <tr><td style="padding-right: 20px;"><b>Platform</b></td><td>${job.source}</td></tr>
        <tr><td style="padding-right: 20px;"><b>Match Score</b></td><td>${((job.relevanceScore || 0) * 100).toFixed(0)}%</td></tr>
      </table>
      
      <div style="background:#f0f9ff; padding:15px; border-left:4px solid #3b82f6; margin-bottom: 20px;">
        <h4 style="margin-top:0; color:#1d4ed8;">AI Pitch</h4>
        <p style="margin-bottom:0; color:#1e40af;">${job.aiPitch || "N/A"}</p>
      </div>

      <a href="${job.link}" style="display:inline-block; background:#3b82f6; color:white; padding:10px 20px; text-decoration:none; border-radius:5px; font-weight:bold;">View Job & Apply</a>
    `,
  });
}

module.exports = { notifyApplied };
