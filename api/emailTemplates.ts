function escapeHtml(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function wrapEmailLayout(opts: {
  eyebrow: string;
  title: string;
  bodyHtml: string;
  footerTagline?: string;
}): string {
  const tagline = opts.footerTagline || "India's Skies. Our Network.";
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(opts.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#020617;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#e2e8f0;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#020617;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#0c1222;border:1px solid #1e293b;border-radius:16px;overflow:hidden;">
          <!-- Tricolor Top Bar -->
          <tr>
            <td style="padding:0;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td width="33.33%" height="4" style="background-color:#FF9933;font-size:0;line-height:0;">&nbsp;</td>
                  <td width="33.34%" height="4" style="background-color:#FFFFFF;font-size:0;line-height:0;">&nbsp;</td>
                  <td width="33.33%" height="4" style="background-color:#138808;font-size:0;line-height:0;">&nbsp;</td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Header -->
          <tr>
            <td style="padding:24px 28px 18px 28px;border-bottom:1px solid #1e293b;">
              <img src="https://aerosky.ai/assets/logo.png" alt="AeroSky" height="32" style="display:block;height:32px;width:auto;margin-bottom:14px;" />
              <div style="font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:#FF9933;margin-bottom:8px;">
                ${escapeHtml(opts.eyebrow)}
              </div>
              <h1 style="margin:0;font-size:22px;line-height:1.3;font-weight:700;color:#ffffff;">
                ${escapeHtml(opts.title)}
              </h1>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:24px 28px;font-size:14px;line-height:1.65;color:#cbd5e1;">
              ${opts.bodyHtml}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:18px 28px;background-color:#070b16;border-top:1px solid #1e293b;text-align:center;">
              <div style="font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#FF9933;margin-bottom:6px;">
                ${escapeHtml(tagline)}
              </div>
              <div style="font-size:11px;color:#64748b;line-height:1.5;">
                &copy; 2026 AeroSky - <a href="https://aerolytics.in" style="color:#94a3b8;text-decoration:underline;">AeroLytics Intelligence Pvt Ltd</a>.<br />
                Questions? Contact <a href="mailto:support@aerosky.ai" style="color:#38bdf8;text-decoration:none;">support@aerosky.ai</a>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export interface AeroCaptainEmailInput {
  name: string;
  email?: string;
  foundingNumber: string;
  city: string;
  state: string;
  slug: string;
  antennaPlacement?: string;
  internetType?: string;
  oneTimePassword?: string;
  status?: 'Submitted' | 'Approved' | 'Rejected';
}

export function buildAeroCaptainEmail(input: AeroCaptainEmailInput) {
  const status = input.status || 'Submitted';
  const portalUrl = 'https://aerosky.ai/login';

  if (status === 'Approved') {
    const subject = `Founding AeroCaptain Application Approved — #${input.foundingNumber}`;
    const text = `Hi ${input.name},\n\nCongratulations! Your Founding AeroCaptain application (#${input.foundingNumber}) for ${input.city}, ${input.state} has been approved.\n\nOur engineering team will follow up shortly with ground receiver onboarding instructions.\n\nSign in to the Member Portal: ${portalUrl}\n\nYour Station. Your Signal. India's Sky.\nAeroSky`;
    const html = wrapEmailLayout({
      eyebrow: 'AEROSKY · APPLICATION APPROVED',
      title: `Welcome aboard, Founding AeroCaptain #${input.foundingNumber}`,
      footerTagline: "Your Station. Your Signal. India's Sky.",
      bodyHtml: `
        <p style="margin:0 0 14px 0;">Hi <strong style="color:#ffffff;">${escapeHtml(input.name)}</strong>,</p>
        <p style="margin:0 0 16px 0;">
          Congratulations! Your Founding AeroCaptain application for <strong style="color:#ffffff;">${escapeHtml(input.city)}, ${escapeHtml(input.state)}</strong> has been <strong style="color:#10b981;">approved</strong>.
        </p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0f172a;border:1px solid #1e293b;border-radius:12px;margin:0 0 20px 0;">
          <tr>
            <td style="padding:16px;">
              <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#38bdf8;font-weight:700;margin-bottom:6px;">Assigned Founding ID</div>
              <div style="font-size:20px;font-weight:700;color:#FF9933;font-family:monospace;">#${escapeHtml(input.foundingNumber)}</div>
              <div style="font-size:12px;color:#94a3b8;margin-top:6px;">Our engineering team will follow up shortly with station onboarding instructions.</div>
            </td>
          </tr>
        </table>
        <div style="text-align:center;margin:22px 0 8px 0;">
          <a href="${portalUrl}" style="display:inline-block;padding:12px 24px;background-color:#FF9933;color:#020617;font-weight:700;font-size:13px;text-decoration:none;border-radius:10px;">
            Open Member Portal
          </a>
        </div>
      `,
    });
    return { subject, text, html };
  }

  if (status === 'Rejected') {
    const subject = `Update on Your AeroSky Application (#${input.foundingNumber})`;
    const text = `Hi ${input.name},\n\nThank you for applying to become a Founding AeroCaptain (#${input.foundingNumber}) for ${input.city}, ${input.state}.\n\nAt this time, we are prioritizing other coverage zones, and we appreciate your interest in AeroSky. We will keep you informed as regional expansion opens.\n\nIndia's Skies. Our Network.\nAeroSky`;
    const html = wrapEmailLayout({
      eyebrow: 'AEROSKY · APPLICATION UPDATE',
      title: `Update on Application #${input.foundingNumber}`,
      bodyHtml: `
        <p style="margin:0 0 14px 0;">Hi <strong style="color:#ffffff;">${escapeHtml(input.name)}</strong>,</p>
        <p style="margin:0 0 14px 0;">
          Thank you for applying to become a Founding AeroCaptain (<strong style="color:#ffffff;">#${escapeHtml(input.foundingNumber)}</strong>) for <strong style="color:#ffffff;">${escapeHtml(input.city)}, ${escapeHtml(input.state)}</strong>.
        </p>
        <p style="margin:0 0 14px 0;">
          At this stage, our team is prioritizing other coverage zones. We truly appreciate your willingness to contribute and will keep you informed as regional onboarding expands.
        </p>
      `,
    });
    return { subject, text, html };
  }

  // Default: Submitted
  const subject = `Application Received — Founding AeroCaptain #${input.foundingNumber}`;
  const otpText = input.oneTimePassword
    ? `\n\nMember Portal Login:\nURL: https://aerosky.ai/login\nEmail: ${input.email || ''}\nOne-Time Password: ${input.oneTimePassword}\n(You will be asked to change this password on your first sign-in.)`
    : '';
  const otpHtml = input.oneTimePassword
    ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0f172a;border:1px solid #334155;border-radius:12px;margin:0 0 18px 0;">
        <tr>
          <td style="padding:16px;">
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#FF9933;font-weight:700;margin-bottom:8px;">Member Portal Credentials</div>
            <div style="font-size:12px;color:#cbd5e1;margin-bottom:4px;"><strong>Login URL:</strong> <a href="https://aerosky.ai/login" style="color:#38bdf8;text-decoration:none;">https://aerosky.ai/login</a></div>
            ${input.email ? `<div style="font-size:12px;color:#cbd5e1;margin-bottom:4px;"><strong>Email:</strong> ${escapeHtml(input.email)}</div>` : ''}
            <div style="font-size:13px;color:#ffffff;margin-bottom:6px;"><strong>One-Time Password:</strong> <code style="background:#020617;padding:3px 8px;border-radius:6px;color:#FF9933;font-family:monospace;">${escapeHtml(input.oneTimePassword)}</code></div>
            <div style="font-size:11px;color:#94a3b8;">You will be asked to set a new password on your first sign-in.</div>
          </td>
        </tr>
      </table>`
    : '';

  const text = `Hi ${input.name},\n\nYour Founding AeroCaptain application (#${input.foundingNumber}) for ${input.city}, ${input.state} has been received.\n\nOur team will review your location and setup details based on network coverage priorities and contact you with the next steps.${otpText}\n\nSign in to Member Portal: ${portalUrl}\n\nYour Station. Your Signal. India's Sky.\nAeroSky`;
  const html = wrapEmailLayout({
    eyebrow: 'FOUNDING AEROCAPTAIN PROGRAM',
    title: 'Your Application Has Been Received',
    footerTagline: "Your Station. Your Signal. India's Sky.",
    bodyHtml: `
      <p style="margin:0 0 14px 0;">Hi <strong style="color:#ffffff;">${escapeHtml(input.name)}</strong>,</p>
      <p style="margin:0 0 16px 0;">
        Welcome to the journey of building India's community-powered airspace intelligence network. We have received your Founding AeroCaptain application.
      </p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0f172a;border:1px solid #1e293b;border-radius:12px;margin:0 0 18px 0;">
        <tr>
          <td style="padding:16px;">
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#38bdf8;font-weight:700;margin-bottom:8px;">Application Summary</div>
            <div style="font-size:13px;color:#e2e8f0;margin-bottom:4px;"><strong>Reference ID:</strong> <span style="color:#FF9933;font-family:monospace;">#${escapeHtml(input.foundingNumber)}</span></div>
            <div style="font-size:13px;color:#e2e8f0;margin-bottom:4px;"><strong>Location:</strong> ${escapeHtml(input.city)}, ${escapeHtml(input.state)}</div>
            ${input.antennaPlacement ? `<div style="font-size:13px;color:#e2e8f0;margin-bottom:4px;"><strong>Antenna Placement:</strong> ${escapeHtml(input.antennaPlacement)}</div>` : ''}
            ${input.internetType ? `<div style="font-size:13px;color:#e2e8f0;"><strong>Internet:</strong> ${escapeHtml(input.internetType)}</div>` : ''}
          </td>
        </tr>
      </table>
      ${otpHtml}
      <p style="margin:0 0 18px 0;">
        Our team will review your location and setup details based on network coverage priorities and reach out with the next steps.
      </p>
      <div style="text-align:center;margin:20px 0 6px 0;">
        <a href="${portalUrl}" style="display:inline-block;padding:12px 24px;background-color:#FF9933;color:#020617;font-weight:700;font-size:13px;text-decoration:none;border-radius:10px;">
          Sign In to Member Portal
        </a>
      </div>
    `,
  });

  return { subject, text, html };
}

export interface AeroCadetEmailInput {
  name: string;
  email?: string;
  cadetNumber: string;
  slug: string;
  oneTimePassword?: string;
}

export function buildAeroCadetEmail(input: AeroCadetEmailInput) {
  const portalUrl = 'https://aerosky.ai/login';
  const subject = `Welcome to AeroSky — Founding AeroCadet #${input.cadetNumber}`;
  const otpText = input.oneTimePassword
    ? `\n\nMember Portal Login:\nURL: https://aerosky.ai/login\nEmail: ${input.email || ''}\nOne-Time Password: ${input.oneTimePassword}\n(You will be asked to change this password on your first sign-in.)`
    : '';
  const otpHtml = input.oneTimePassword
    ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0f172a;border:1px solid #334155;border-radius:12px;margin:0 0 18px 0;">
        <tr>
          <td style="padding:16px;">
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#38bdf8;font-weight:700;margin-bottom:8px;">Member Portal Credentials</div>
            <div style="font-size:12px;color:#cbd5e1;margin-bottom:4px;"><strong>Login URL:</strong> <a href="https://aerosky.ai/login" style="color:#38bdf8;text-decoration:none;">https://aerosky.ai/login</a></div>
            ${input.email ? `<div style="font-size:12px;color:#cbd5e1;margin-bottom:4px;"><strong>Email:</strong> ${escapeHtml(input.email)}</div>` : ''}
            <div style="font-size:13px;color:#ffffff;margin-bottom:6px;"><strong>One-Time Password:</strong> <code style="background:#020617;padding:3px 8px;border-radius:6px;color:#38bdf8;font-family:monospace;">${escapeHtml(input.oneTimePassword)}</code></div>
            <div style="font-size:11px;color:#94a3b8;">You will be asked to set a new password on your first sign-in.</div>
          </td>
        </tr>
      </table>`
    : '';

  const text = `Hi ${input.name},\n\nThank you for joining AeroSky as a Founding AeroCadet (#${input.cadetNumber}).\n\nYou will receive platform announcements, beta programme opportunities, India Airspace Reports, and technical briefings ahead of our full platform launch targeted for Q1 2027.${otpText}\n\nSign in to Member Portal: ${portalUrl}\n\nIndia's Skies. Our Network.\nAeroSky`;
  const html = wrapEmailLayout({
    eyebrow: 'FOUNDING AEROCADET · L1 COMMUNITY',
    title: 'Welcome to the AeroSky Community',
    bodyHtml: `
      <p style="margin:0 0 14px 0;">Hi <strong style="color:#ffffff;">${escapeHtml(input.name)}</strong>,</p>
      <p style="margin:0 0 16px 0;">
        Thank you for joining AeroSky as a <strong style="color:#38bdf8;">Founding AeroCadet</strong>. You are now part of the community following and supporting India's airspace intelligence network.
      </p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0f172a;border:1px solid #1e293b;border-radius:12px;margin:0 0 18px 0;">
        <tr>
          <td style="padding:16px;">
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#38bdf8;font-weight:700;margin-bottom:6px;">Your Founding Badge</div>
            <div style="font-size:20px;font-weight:700;color:#38bdf8;font-family:monospace;">#${escapeHtml(input.cadetNumber)}</div>
            <div style="font-size:12px;color:#94a3b8;margin-top:8px;">
              Includes: Early platform announcements &middot; Beta programme opportunities &middot; India Airspace Reports &middot; Technical briefings
            </div>
          </td>
        </tr>
      </table>
      ${otpHtml}
      <div style="text-align:center;margin:20px 0 6px 0;">
        <a href="${portalUrl}" style="display:inline-block;padding:12px 24px;background-color:#38bdf8;color:#020617;font-weight:700;font-size:13px;text-decoration:none;border-radius:10px;">
          Sign In to Member Portal
        </a>
      </div>
    `,
  });

  return { subject, text, html };
}

export function buildPasswordResetEmail(input: { name: string; otp: string }) {
  const subject = 'AeroSky Password Reset Code';
  const text = `Hi ${input.name},\n\nUse this one-time verification code to reset your AeroSky Member Portal password:\n\n${input.otp}\n\nThis code expires in 15 minutes. If you did not request a password reset, you can safely ignore this email.\n\nAeroSky`;
  const html = wrapEmailLayout({
    eyebrow: 'AEROSKY ACCOUNT SECURITY',
    title: 'Password Reset Verification Code',
    bodyHtml: `
      <p style="margin:0 0 14px 0;">Hi <strong style="color:#ffffff;">${escapeHtml(input.name)}</strong>,</p>
      <p style="margin:0 0 16px 0;">
        Use the verification code below to reset your AeroSky Member Portal password. This code expires in <strong style="color:#ffffff;">15 minutes</strong>.
      </p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0f172a;border:1px solid #334155;border-radius:12px;margin:0 0 18px 0;">
        <tr>
          <td align="center" style="padding:18px;">
            <div style="font-size:28px;font-weight:700;letter-spacing:6px;color:#FF9933;font-family:monospace;">
              ${escapeHtml(input.otp)}
            </div>
          </td>
        </tr>
      </table>
      <p style="margin:0;font-size:12px;color:#94a3b8;">
        If you did not request a password reset, you can safely ignore this email.
      </p>
    `,
  });
  return { subject, text, html };
}

export interface AdminAlertEmailInput {
  foundingNumber: string;
  name: string;
  email: string;
  phone?: string;
  city: string;
  state: string;
  pinCode?: string;
  approxArea?: string;
  antennaPlacement?: string;
  internetType: string;
  existingHardware: string[];
  existingFeeder?: string;
  receiverSoftware?: string;
  installationStatus?: string;
  motivation?: string;
}

export function buildAdminAlertEmail(input: AdminAlertEmailInput) {
  const subject = `[AeroSky Admin] New AeroCaptain #${input.foundingNumber} — ${input.city}, ${input.state}`;
  const hardwareText = input.existingHardware.length > 0 ? input.existingHardware.join(', ') : 'No hardware yet';
  const text = `New Founding AeroCaptain Application\n\nID: #${input.foundingNumber}\nName: ${input.name}\nEmail: ${input.email}\nPhone: ${input.phone || '-'}\nLocation: ${input.city}, ${input.state} (PIN: ${input.pinCode || '-'})\nArea: ${input.approxArea || '-'}\nPlacement: ${input.antennaPlacement || '-'}\nInternet: ${input.internetType}\nHardware: ${hardwareText}\nExisting Feeder: ${input.existingFeeder || '-'}\nSoftware: ${input.receiverSoftware || '-'}\nInstall Status: ${input.installationStatus || '-'}\nMotivation: ${input.motivation || '-'}\n\nReview in Admin Console: https://aerosky.ai/admin`;

  const row = (label: string, value: string) => `
    <tr>
      <td style="padding:7px 10px;border-bottom:1px solid #1e293b;color:#94a3b8;font-size:12px;width:36%;">${escapeHtml(label)}</td>
      <td style="padding:7px 10px;border-bottom:1px solid #1e293b;color:#ffffff;font-size:12px;">${escapeHtml(value)}</td>
    </tr>`;

  const html = wrapEmailLayout({
    eyebrow: 'AEROSKY ADMIN ALERT',
    title: `New Application #${input.foundingNumber} (${input.city}, ${input.state})`,
    bodyHtml: `
      <p style="margin:0 0 14px 0;">A new Founding AeroCaptain application has been submitted and is pending review.</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0f172a;border:1px solid #1e293b;border-radius:10px;margin:0 0 18px 0;">
        ${row('Founding ID', `#${input.foundingNumber}`)}
        ${row('Applicant', input.name)}
        ${row('Email', input.email)}
        ${row('Phone', input.phone || '-')}
        ${row('City / State', `${input.city}, ${input.state}`)}
        ${row('PIN Code', input.pinCode || '-')}
        ${row('Approx. Area', input.approxArea || '-')}
        ${row('Antenna Placement', input.antennaPlacement || '-')}
        ${row('Internet Type', input.internetType)}
        ${row('Hardware', hardwareText)}
        ${row('Existing Feeder', input.existingFeeder || '-')}
        ${row('Receiver Software', input.receiverSoftware || '-')}
        ${row('Install Status', input.installationStatus || '-')}
        ${row('Motivation', input.motivation || '-')}
      </table>
      <div style="text-align:center;margin:20px 0 6px 0;">
        <a href="https://aerosky.ai/admin" style="display:inline-block;padding:12px 24px;background-color:#FF9933;color:#020617;font-weight:700;font-size:13px;text-decoration:none;border-radius:10px;">
          Review in Admin Console
        </a>
      </div>
    `,
  });

  return { subject, text, html };
}
