import crypto from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import nodemailer, { type Transporter } from 'nodemailer';
import {
  buildAeroCaptainEmail,
  buildAeroCadetEmail,
  buildAdminAlertEmail,
  buildPasswordResetEmail
} from './emailTemplates.js';

const DATABASE_URL = process.env.DATABASE_URL || '';
function getNeonAuthUrl(): string {
  const configured = (process.env.NEON_AUTH_URL || process.env.VITE_NEON_AUTH_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;
  if (!DATABASE_URL) return '';
  try {
    const u = new URL(DATABASE_URL);
    const cleanHost = u.hostname.replace('-pooler.', '.');
    const authHost = cleanHost.replace(/^([^.]+)\./, '$1.neonauth.');
    const dbName = u.pathname.replace(/^\//, '') || 'neondb';
    return `https://${authHost}/${dbName}/auth`;
  } catch {
    return '';
  }
}
const SMTP_CONNECTION_URI = process.env.SMTP_CONNECTION_URI || '';
const SMTP_FROM_NAME = process.env.SMTP_FROM_NAME || 'AeroSky Support';
const SMTP_FROM_ADDRESS = process.env.SMTP_FROM_ADDRESS || 'support@aerosky.ai';
const ADMIN_NOTIFY_EMAIL = process.env.ADMIN_NOTIFY_EMAIL || SMTP_FROM_ADDRESS;

let mailTransporter: Transporter | null = null;
function getMailTransporter(): Transporter | null {
  if (!SMTP_CONNECTION_URI) return null;
  if (!mailTransporter) {
    mailTransporter = nodemailer.createTransport(SMTP_CONNECTION_URI);
  }
  return mailTransporter;
}

async function sendEmailSafe(opts: { to: string; subject: string; text: string; html: string }) {
  const transporter = getMailTransporter();
  if (!transporter || !opts.to) return;
  try {
    await transporter.sendMail({
      from: `"${SMTP_FROM_NAME}" <${SMTP_FROM_ADDRESS}>`,
      to: opts.to,
      subject: opts.subject,
      text: opts.text,
      html: opts.html,
    });
  } catch (err) {
    console.error('[Email] Failed to send notification:', err);
  }
}

function generateOneTimePassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(8);
  let out = 'AS-';
  for (let i = 0; i < 8; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

const MEMBER_COOKIE_NAME = 'aerosky_member_session';
const ADMIN_COOKIE_NAME = 'aerosky_admin_session';

function parseCookies(req: any): Record<string, string> {
  const header = req.headers?.cookie || req.headers?.Cookie || '';
  if (typeof header !== 'string' || !header) return {};
  const cookies: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

function extractToken(req: any, cookieName: string): string {
  const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookies = parseCookies(req);
  return cookies[cookieName] || '';
}

function appendSetCookie(res: any, cookieStr: string) {
  const existing = typeof res.getHeader === 'function' ? res.getHeader('Set-Cookie') : undefined;
  if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, cookieStr]);
  } else if (typeof existing === 'string' && existing) {
    res.setHeader('Set-Cookie', [existing, cookieStr]);
  } else {
    res.setHeader('Set-Cookie', cookieStr);
  }
}

const NEON_AUTH_ORIGIN = process.env.APP_URL || 'https://aerosky.ai';

function hashOtp(emailLower: string, otp: string): string {
  return crypto.createHash('sha256').update(`${emailLower}:${otp}`).digest('hex');
}

function isSecureRequest(req: any): boolean {
  if (process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production') {
    return true;
  }
  const proto = req.headers?.['x-forwarded-proto'];
  if (typeof proto === 'string') return proto.includes('https');
  const host = req.headers?.host || '';
  return !host.startsWith('localhost') && !host.startsWith('127.0.0.1');
}

function setSessionCookie(req: any, res: any, cookieName: string, token: string, maxAgeSeconds = 60 * 60 * 24 * 7) {
  const parts = [
    `${cookieName}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isSecureRequest(req)) {
    parts.push('Secure');
  }
  appendSetCookie(res, parts.join('; '));
}

function clearSessionCookie(req: any, res: any, cookieName: string) {
  const parts = [
    `${cookieName}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isSecureRequest(req)) {
    parts.push('Secure');
  }
  appendSetCookie(res, parts.join('; '));
}

function hashBetterAuthPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const key = crypto
    .scryptSync(password.normalize('NFKC'), salt, 64, {
      N: 16384,
      r: 16,
      p: 1,
      maxmem: 128 * 16384 * 16 * 2,
    })
    .toString('hex');
  return `${salt}:${key}`;
}

async function ensureMemberSecurityTable() {
  await sqlClient`
    CREATE TABLE IF NOT EXISTS prelaunch.member_security (
      email VARCHAR(255) PRIMARY KEY,
      must_change_password BOOLEAN NOT NULL DEFAULT TRUE,
      reset_otp VARCHAR(64),
      reset_otp_expires TIMESTAMPTZ,
      reset_otp_attempts INTEGER NOT NULL DEFAULT 0,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `;
  await sqlClient`
    ALTER TABLE prelaunch.member_security
      ADD COLUMN IF NOT EXISTS reset_otp_attempts INTEGER NOT NULL DEFAULT 0;
  `;
  await sqlClient`
    ALTER TABLE prelaunch.member_security
      ALTER COLUMN reset_otp TYPE VARCHAR(64);
  `.catch(() => {});
}

async function provisionMemberAuth(name: string, email: string): Promise<string | undefined> {
  const authUrl = getNeonAuthUrl();
  if (!authUrl) return undefined;
  const emailLower = email.trim().toLowerCase();

  try {
    const existing = await sqlClient`
      SELECT id FROM neon_auth."user" WHERE LOWER(email) = ${emailLower} LIMIT 1;
    `;
    if (existing.length > 0) {
      return undefined;
    }

    const oneTimePassword = generateOneTimePassword();
    const res = await fetch(`${authUrl}/sign-up/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: NEON_AUTH_ORIGIN },
      body: JSON.stringify({ name: name.trim(), email: emailLower, password: oneTimePassword }),
    });
    if (!res.ok) {
      return undefined;
    }

    await sqlClient`
      UPDATE neon_auth."user"
      SET "emailVerified" = true
      WHERE LOWER(email) = ${emailLower};
    `;
    await ensureMemberSecurityTable();
    await sqlClient`
      INSERT INTO prelaunch.member_security (email, must_change_password, updated_at)
      VALUES (${emailLower}, TRUE, NOW())
      ON CONFLICT (email) DO UPDATE SET must_change_password = TRUE, updated_at = NOW();
    `;
    return oneTimePassword;
  } catch (err) {
    console.error('[Auth] Failed to provision member auth:', err);
    return undefined;
  }
}

let sqlClient: any = null;
if (DATABASE_URL) {
  try {
    sqlClient = neon(DATABASE_URL);
    console.log('[Database] Initialized Neon connection...');
  } catch (e) {
    console.error('[Database] Failed to initialize Neon connection:', e);
  }
}

const ALLOWED_ORIGINS = new Set([
  'https://aerosky.ai',
  'https://www.aerosky.ai',
  ...(process.env.VERCEL_ENV !== 'production'
    ? ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:3100', 'http://127.0.0.1:3100', 'http://localhost:5173']
    : []),
]);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Best-effort in-memory sliding-window rate limiter per serverless instance
const rateLimitStore = new Map<string, number[]>();

function getClientIp(req: any): string {
  const fwd = req.headers?.['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function isServerRateLimited(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const timestamps = (rateLimitStore.get(key) || []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxRequests) {
    rateLimitStore.set(key, timestamps);
    return true;
  }
  timestamps.push(now);
  rateLimitStore.set(key, timestamps);
  return false;
}

function cleanText(val: unknown, maxLen = 120): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function isValidEmail(val: unknown): val is string {
  return typeof val === 'string' && val.trim().length <= 254 && EMAIL_RE.test(val.trim());
}

function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .replace(/\s+/g, '-')           // Replace spaces with -
    .replace(/[^\w\-]+/g, '')       // Remove all non-word chars
    .replace(/\-\-+/g, '-')         // Replace multiple - with single -
    .replace(/^-+/, '')             // Trim - from start
    .replace(/-+$/, '');            // Trim - from end
}

async function generateUniqueSlug(name: string, isCaptain: boolean): Promise<string> {
  const baseSlug = slugify(name) || 'member';
  let slug = baseSlug;
  let counter = 1;
  let exists = true;
  
  while (exists) {
    try {
      const result = isCaptain
        ? await sqlClient`SELECT id FROM prelaunch.aerocaptain_applications WHERE slug = ${slug} LIMIT 1;`
        : await sqlClient`SELECT id FROM prelaunch.newsletter_subscribers WHERE slug = ${slug} LIMIT 1;`;
      exists = result.length > 0;
    } catch (err) {
      exists = false;
    }
    
    if (exists) {
      slug = `${baseSlug}-${counter}`;
      counter++;
    }
  }
  return slug;
}

async function addNewsletterSubscription(sub: any): Promise<boolean> {
  try {
    await sqlClient`
      INSERT INTO prelaunch.newsletter_subscribers (email, source_page, referral_code)
      VALUES (${sub.email}, ${sub.source_page}, ${sub.referral_code});
    `;
    return true;
  } catch (err: any) {
    if (err.code === '23505') {
      console.log('[Database] Subscriber email already registered in Neon DB.');
    } else {
      console.error('[Database] Error adding subscriber:', err);
    }
    return false;
  }
}

async function incrementReferrerCount(referrerCode: string, applicantEmail?: string): Promise<void> {
  if (!referrerCode) return;
  const code = referrerCode.trim();
  const codeUpper = code.toUpperCase();
  const emailLower = applicantEmail ? applicantEmail.trim().toLowerCase() : '';

  const subUpdate = await sqlClient`
    UPDATE prelaunch.newsletter_subscribers
    SET referral_count = COALESCE(referral_count, 0) + 1
    WHERE (slug = ${code} OR UPPER(cadet_number) = ${codeUpper})
      AND LOWER(email) <> ${emailLower}
    RETURNING id;
  `;

  if (subUpdate.length === 0) {
    await sqlClient`
      UPDATE prelaunch.aerocaptain_applications
      SET referral_count = COALESCE(referral_count, 0) + 1
      WHERE (slug = ${code} OR UPPER(founding_number) = ${codeUpper})
        AND LOWER(email) <> ${emailLower};
    `;
  }
}

async function getMemberBySlugOrId(identifier: string, includeDetails = false): Promise<any | null> {
  const idUpper = identifier.trim().toUpperCase();
  const slug = identifier.trim().toLowerCase();

  // 1. Search newsletter subscribers
  const subResult = await sqlClient`
    SELECT name, email, cadet_number, referral_count, timestamp, slug
    FROM prelaunch.newsletter_subscribers
    WHERE slug = ${slug} OR UPPER(cadet_number) = ${idUpper} LIMIT 1;
  `;

  if (subResult.length > 0) {
    const match = subResult[0];
    return {
      name: match.name || 'Founding AeroCadet',
      role: 'cadet',
      serial: match.cadet_number,
      referralCount: includeDetails ? match.referral_count || 0 : 0,
      joinedDate: match.timestamp ? new Date(match.timestamp).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) : 'June 2026',
      status: 'Verified founding member',
      slug: match.slug,
      ...(includeDetails ? { _emailMatch: match.email } : {}),
    };
  }

  // 2. Search captains
  const appResult = await sqlClient`
    SELECT name, email, founding_number, referral_count, application_date, status, slug
    FROM prelaunch.aerocaptain_applications
    WHERE slug = ${slug} OR UPPER(founding_number) = ${idUpper} LIMIT 1;
  `;

  if (appResult.length > 0) {
    const match = appResult[0];
    return {
      name: match.name || 'Founding AeroCaptain',
      role: 'captain',
      serial: match.founding_number,
      referralCount: includeDetails ? match.referral_count || 0 : 0,
      joinedDate: match.application_date ? new Date(match.application_date).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) : 'June 2026',
      status: match.status === 'Approved' ? 'Verified founding member' : 'Application under review',
      slug: match.slug,
      ...(includeDetails ? { _emailMatch: match.email } : {}),
    };
  }
  return null;
}

async function verifyMemberEmail(identifier: string, email: string): Promise<{ verified: boolean; member?: any }> {
  const record = await getMemberBySlugOrId(identifier, true);
  if (!record || !record._emailMatch) {
    return { verified: false };
  }
  const matches = record._emailMatch.trim().toLowerCase() === email.trim().toLowerCase();
  if (!matches) {
    return { verified: false };
  }
  const { _emailMatch, ...safeMember } = record;
  return { verified: true, member: safeMember };
}

async function addAeroCadet(cadet: any): Promise<{ code: string; slug: string }> {
  const invited_by = cadet.invited_by || '';
  const slug = await generateUniqueSlug(cadet.name, false);

  const existing = await sqlClient`
    SELECT cadet_number, slug FROM prelaunch.newsletter_subscribers
    WHERE LOWER(email) = ${cadet.email.toLowerCase()} LIMIT 1;
  `;

  if (existing.length > 0) {
    if (existing[0].cadet_number) {
      let existingSlug = existing[0].slug;
      if (!existingSlug) {
        existingSlug = slug;
        await sqlClient`
          UPDATE prelaunch.newsletter_subscribers
          SET slug = ${existingSlug}
          WHERE LOWER(email) = ${cadet.email.toLowerCase()};
        `;
      }
      return { code: existing[0].cadet_number, slug: existingSlug };
    }
    
    const maxResult = await sqlClient`
      SELECT cadet_number FROM prelaunch.newsletter_subscribers
      WHERE cadet_number IS NOT NULL AND cadet_number LIKE 'CAD%'
      ORDER BY id DESC LIMIT 1;
    `;
    let nextNum = 1;
    if (maxResult.length > 0) {
      const lastCode = maxResult[0].cadet_number;
      const numericPart = parseInt(lastCode.replace('CAD', ''), 10);
      if (!isNaN(numericPart)) {
        nextNum = numericPart + 1;
      }
    }
    const cadet_number = `CAD${String(nextNum).padStart(3, '0')}`;

    await sqlClient`
      UPDATE prelaunch.newsletter_subscribers
      SET name = ${cadet.name}, cadet_number = ${cadet_number}, invited_by = ${invited_by}, referral_count = 0, slug = ${slug}
      WHERE LOWER(email) = ${cadet.email.toLowerCase()};
    `;

    if (invited_by) {
      await incrementReferrerCount(invited_by, cadet.email);
    }
    const oneTimePassword = await provisionMemberAuth(cadet.name, cadet.email);
    const cadetMsg = buildAeroCadetEmail({
      name: cadet.name,
      email: cadet.email,
      cadetNumber: cadet_number,
      slug,
      oneTimePassword,
    });
    await sendEmailSafe({ to: cadet.email, ...cadetMsg });
    return { code: cadet_number, slug };
  }

  const maxResult = await sqlClient`
    SELECT cadet_number FROM prelaunch.newsletter_subscribers
    WHERE cadet_number IS NOT NULL AND cadet_number LIKE 'CAD%'
    ORDER BY id DESC LIMIT 1;
  `;
  let nextNum = 1;
  if (maxResult.length > 0) {
    const lastCode = maxResult[0].cadet_number;
    const numericPart = parseInt(lastCode.replace('CAD', ''), 10);
    if (!isNaN(numericPart)) {
      nextNum = numericPart + 1;
    }
  }
  const cadet_number = `CAD${String(nextNum).padStart(3, '0')}`;

  await sqlClient`
    INSERT INTO prelaunch.newsletter_subscribers (name, email, cadet_number, invited_by, referral_count, source_page, slug)
    VALUES (${cadet.name}, ${cadet.email}, ${cadet_number}, ${invited_by}, 0, ${cadet.source_page}, ${slug});
  `;

  if (invited_by) {
    await incrementReferrerCount(invited_by, cadet.email);
  }
  const oneTimePassword = await provisionMemberAuth(cadet.name, cadet.email);
  const cadetMsg = buildAeroCadetEmail({
    name: cadet.name,
    email: cadet.email,
    cadetNumber: cadet_number,
    slug,
    oneTimePassword,
  });
  await sendEmailSafe({ to: cadet.email, ...cadetMsg });
  return { code: cadet_number, slug };
}

async function submitAeroCaptainApplication(app: any): Promise<{ code: string; slug: string; duplicate?: boolean }> {
  const existing = await sqlClient`
    SELECT founding_number, slug FROM prelaunch.aerocaptain_applications
    WHERE LOWER(email) = ${app.email.toLowerCase()} LIMIT 1;
  `;
  if (existing.length > 0 && existing[0].founding_number) {
    return { code: existing[0].founding_number, slug: existing[0].slug || '', duplicate: true };
  }

  const invited_by = app.referral_code || '';
  const slug = await generateUniqueSlug(app.name, true);

  const maxResult = await sqlClient`
    SELECT founding_number FROM prelaunch.aerocaptain_applications 
    ORDER BY id DESC LIMIT 1;
  `;
  
  let nextNum = 1;
  if (maxResult.length > 0) {
    const lastCode = maxResult[0].founding_number;
    const numericPart = parseInt(lastCode.replace('AC', ''), 10);
    if (!isNaN(numericPart)) {
      nextNum = numericPart + 1;
    }
  } else {
    const countResult = await sqlClient`SELECT COUNT(*)::int as count FROM prelaunch.aerocaptain_applications;`;
    nextNum = (countResult[0]?.count || 0) + 1;
  }
  
  const founding_number = `AC${String(nextNum).padStart(3, '0')}`;

  await sqlClient`
    INSERT INTO prelaunch.aerocaptain_applications (
      founding_number, name, email, phone, city, state, country, pin_code, approx_area,
      antenna_placement, internet_type, rooftop_available, existing_hardware,
      existing_feeder, receiver_software, installation_status, motivation, consent_updates,
      referral_code, invited_by, referral_count, status, slug
    ) VALUES (
      ${founding_number}, ${app.name}, ${app.email}, ${app.phone || null}, ${app.city}, ${app.state}, ${app.country},
      ${app.pin_code || null}, ${app.approx_area || null}, ${app.antenna_placement || null},
      ${app.internet_type}, ${app.rooftop_available}, ${app.existing_hardware},
      ${app.existing_feeder || null}, ${app.receiver_software || null}, ${app.installation_status || null},
      ${app.motivation || null}, ${Boolean(app.consent_updates)},
      ${app.referral_code}, ${invited_by}, 0, 'Pending', ${slug}
    );
  `;
  
  if (invited_by) {
    await incrementReferrerCount(invited_by, app.email);
  }

  const oneTimePassword = await provisionMemberAuth(app.name, app.email);

  const captainMsg = buildAeroCaptainEmail({
    name: app.name,
    email: app.email,
    foundingNumber: founding_number,
    city: app.city,
    state: app.state,
    slug,
    antennaPlacement: app.antenna_placement,
    internetType: app.internet_type,
    oneTimePassword,
    status: 'Submitted',
  });
  const adminMsg = buildAdminAlertEmail({
    foundingNumber: founding_number,
    name: app.name,
    email: app.email,
    phone: app.phone,
    city: app.city,
    state: app.state,
    pinCode: app.pin_code,
    approxArea: app.approx_area,
    antennaPlacement: app.antenna_placement,
    internetType: app.internet_type,
    existingHardware: app.existing_hardware || [],
    existingFeeder: app.existing_feeder,
    receiverSoftware: app.receiver_software,
    installationStatus: app.installation_status,
    motivation: app.motivation,
  });

  await Promise.all([
    sendEmailSafe({ to: app.email, ...captainMsg }),
    sendEmailSafe({ to: ADMIN_NOTIFY_EMAIL, ...adminMsg }),
  ]);

  return { code: founding_number, slug, duplicate: false };
}

async function getLaunchMetrics() {
  const baseCommunityMembers = 0;
  const baseNewsletterSubscribers = 0;

  const countResult = await sqlClient`
    SELECT
      COUNT(*)::int as total,
      COUNT(*) FILTER (WHERE status = 'Approved')::int as approved,
      COUNT(*) FILTER (WHERE status = 'Rejected')::int as rejected,
      COUNT(*) FILTER (WHERE COALESCE(status, 'Pending') = 'Pending')::int as pending
    FROM prelaunch.aerocaptain_applications;
  `;
  const foundingCaptains = countResult[0]?.total || 0;
  const approvedCaptains = countResult[0]?.approved || 0;
  const rejectedCaptains = countResult[0]?.rejected || 0;
  const pendingCaptains = countResult[0]?.pending || 0;

  const citiesResult = await sqlClient`SELECT COUNT(DISTINCT LOWER(TRIM(city)))::int as count FROM prelaunch.aerocaptain_applications WHERE status <> 'Rejected';`;
  const citiesRegistered = citiesResult[0]?.count || 0;

  const statesResult = await sqlClient`SELECT COUNT(DISTINCT LOWER(TRIM(state)))::int as count FROM prelaunch.aerocaptain_applications WHERE status <> 'Rejected';`;
  const statesRepresented = statesResult[0]?.count || 0;

  const subsCount = await sqlClient`SELECT COUNT(*)::int as count FROM prelaunch.newsletter_subscribers;`;
  const newsletterSubscribers = baseNewsletterSubscribers + (subsCount[0]?.count || 0);

  const eventRegsResult = await sqlClient`SELECT COUNT(*)::int as count FROM prelaunch.event_registrations;`;
  const communityMembers = baseCommunityMembers + (eventRegsResult[0]?.count || 0);

  return {
    foundingCaptains,
    approvedCaptains,
    rejectedCaptains,
    pendingCaptains,
    citiesRegistered,
    statesRepresented,
    newsletterSubscribers,
    communityMembers
  };
}

async function getAeroCaptainsDirectory() {
  const apps = await sqlClient`
    SELECT founding_number, state, status, application_date FROM prelaunch.aerocaptain_applications
    ORDER BY id ASC;
  `;
  return apps.map((a: any) => ({
    num: `#${a.founding_number.replace('AC', '')}`,
    state: a.state,
    status: a.status === 'Approved' ? 'Approved' : 'Pending',
    date: a.application_date ? new Date(a.application_date).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : ''
  }));
}

async function getAirportTargets() {
  const airports = await sqlClient`
    SELECT name, lat, lng, status FROM prelaunch.airport_targets
    ORDER BY name ASC;
  `;
  return airports;
}

async function registerKickoff() {
  await sqlClient`
    INSERT INTO prelaunch.event_registrations DEFAULT VALUES;
  `;
  return { success: true };
}

async function verifyMemberSession(req: any): Promise<{ ok: true; user: any } | { ok: false; status: number; error: string }> {
  const token = extractToken(req, MEMBER_COOKIE_NAME);

  if (!token) {
    return { ok: false, status: 401, error: 'Authentication required' };
  }

  const rows = await sqlClient`
    SELECT u.id, u.name, u.email, u.role, u.banned, s."expiresAt"
    FROM neon_auth.session s
    JOIN neon_auth."user" u ON u.id = s."userId"
    WHERE s.token = ${token}
      AND s."expiresAt" > NOW()
    LIMIT 1;
  `;

  if (rows.length === 0) {
    return { ok: false, status: 401, error: 'Invalid or expired session' };
  }

  const user = rows[0];
  if (user.banned) {
    return { ok: false, status: 403, error: 'Account is suspended' };
  }

  return {
    ok: true,
    user: { id: user.id, name: user.name, email: user.email, role: user.role }
  };
}

async function verifyNeonAuthAdmin(req: any): Promise<{ ok: true; user: any } | { ok: false; status: number; error: string }> {
  const token = extractToken(req, ADMIN_COOKIE_NAME);

  if (!token) {
    return { ok: false, status: 401, error: 'Authentication required' };
  }

  const rows = await sqlClient`
    SELECT u.id, u.name, u.email, u.role, u.banned, s."expiresAt"
    FROM neon_auth.session s
    JOIN neon_auth."user" u ON u.id = s."userId"
    WHERE s.token = ${token}
      AND s."expiresAt" > NOW()
    LIMIT 1;
  `;

  if (rows.length === 0) {
    return { ok: false, status: 401, error: 'Invalid or expired Neon Auth session' };
  }

  const user = rows[0];
  if (user.banned) {
    return { ok: false, status: 403, error: 'Account is suspended' };
  }

  const emailLower = (user.email || '').toLowerCase();
  let isAdmin = user.role === 'admin' || emailLower === 'admin@aerolytics.in';

  if (!isAdmin && emailLower) {
    try {
      const roleCheck = await sqlClient`
        SELECT 1
        FROM public.user_roles ur
        JOIN public.users u ON u.id = ur.user_id
        JOIN public.roles r ON r.id = ur.role_id
        WHERE LOWER(u.email) = ${emailLower} AND LOWER(r.name) = 'admin'
        LIMIT 1;
      `;
      isAdmin = roleCheck.length > 0;
    } catch {
      // Ignore if public role tables are unavailable
    }
  }

  if (!isAdmin) {
    return { ok: false, status: 403, error: 'Admin privileges required' };
  }

  return {
    ok: true,
    user: { id: user.id, name: user.name, email: user.email, role: user.role }
  };
}

async function getAdminOverview() {
  const [applications, subscribers, eventRegistrations, metrics] = await Promise.all([
    sqlClient`
      SELECT id, founding_number, name, email, phone, city, state, country, pin_code, approx_area,
             antenna_placement, internet_type, rooftop_available, existing_hardware,
             existing_feeder, receiver_software, installation_status, motivation, consent_updates,
             referral_code, invited_by, referral_count, application_date, status, slug
      FROM prelaunch.aerocaptain_applications
      ORDER BY id DESC;
    `,
    sqlClient`
      SELECT id, name, email, cadet_number, source_page, referral_code,
             invited_by, referral_count, timestamp, slug
      FROM prelaunch.newsletter_subscribers
      ORDER BY id DESC;
    `,
    sqlClient`
      SELECT *
      FROM prelaunch.event_registrations
      ORDER BY 1 DESC
      LIMIT 100;
    `,
    getLaunchMetrics()
  ]);

  return { applications, subscribers, eventRegistrations, metrics };
}

async function updateCaptainStatus(id: number, status: string) {
  const rows = await sqlClient`
    UPDATE prelaunch.aerocaptain_applications
    SET status = ${status}
    WHERE id = ${id}
    RETURNING founding_number, name, email, city, state, slug;
  `;

  if (rows.length > 0 && (status === 'Approved' || status === 'Rejected')) {
    const app = rows[0];
    const statusMsg = buildAeroCaptainEmail({
      name: app.name,
      foundingNumber: app.founding_number,
      city: app.city,
      state: app.state,
      slug: app.slug,
      status,
    });
    await sendEmailSafe({ to: app.email, ...statusMsg });
  }

  return { success: true };
}

export default async function handler(req: any, res: any) {
  const origin = req.headers?.origin;
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (!DATABASE_URL) {
    console.warn('[API] DATABASE_URL not set. Client should fall back to LocalStorage.');
    return res.status(500).json({ error: 'Service temporarily unavailable', useFallback: true });
  }

  if (!sqlClient) {
    return res.status(500).json({ error: 'Service temporarily unavailable', useFallback: true });
  }

  const action = req.method === 'POST' ? req.body?.action : req.query?.action;

  if (!action) {
    return res.status(400).json({ error: 'Missing action parameter' });
  }

  const clientIp = getClientIp(req);

  try {
    switch (action) {
      case 'metrics':
        const metrics = await getLaunchMetrics();
        return res.status(200).json(metrics);

      case 'subscribe': {
        if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
        if (isServerRateLimited(`mut:${clientIp}`, 10, 10 * 60 * 1000)) {
          return res.status(429).json({ error: 'Too many requests. Please try again later.' });
        }
        const raw = req.body?.subscriber;
        if (!raw || !isValidEmail(raw.email)) {
          return res.status(400).json({ error: 'Valid email is required' });
        }
        const subSuccess = await addNewsletterSubscription({
          email: raw.email.trim().toLowerCase(),
          source_page: cleanText(raw.source_page, 100) || '/',
          referral_code: cleanText(raw.referral_code, 50),
        });
        return res.status(200).json({ success: subSuccess });
      }

      case 'cadet': {
        if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
        if (isServerRateLimited(`mut:${clientIp}`, 10, 10 * 60 * 1000)) {
          return res.status(429).json({ error: 'Too many requests. Please try again later.' });
        }
        const raw = req.body?.cadet;
        const name = cleanText(raw?.name, 100);
        if (!raw || !name || !isValidEmail(raw.email)) {
          return res.status(400).json({ error: 'Valid name and email are required' });
        }
        const cadetResult = await addAeroCadet({
          name,
          email: raw.email.trim().toLowerCase(),
          invited_by: cleanText(raw.invited_by, 50),
          source_page: cleanText(raw.source_page, 100) || '/',
        });
        return res.status(200).json(cadetResult);
      }

      case 'captain-submit': {
        if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
        if (isServerRateLimited(`mut:${clientIp}`, 10, 10 * 60 * 1000)) {
          return res.status(429).json({ error: 'Too many requests. Please try again later.' });
        }
        const raw = req.body?.application;
        const name = cleanText(raw?.name, 100);
        const city = cleanText(raw?.city, 80);
        const state = cleanText(raw?.state, 80);
        const country = cleanText(raw?.country, 80) || 'India';
        const internet_type = cleanText(raw?.internet_type, 80);
        if (!raw || !name || !isValidEmail(raw.email) || !city || !state || !internet_type) {
          return res.status(400).json({ error: 'Missing required application fields' });
        }
        const hardware = Array.isArray(raw.existing_hardware)
          ? raw.existing_hardware.slice(0, 10).map((h: unknown) => cleanText(h, 60)).filter(Boolean)
          : [];
        const captainResult = await submitAeroCaptainApplication({
          name,
          email: raw.email.trim().toLowerCase(),
          phone: cleanText(raw.phone, 32),
          city,
          state,
          country,
          pin_code: cleanText(raw.pin_code, 16),
          approx_area: cleanText(raw.approx_area, 120),
          antenna_placement: cleanText(raw.antenna_placement, 40),
          internet_type,
          rooftop_available: Boolean(raw.rooftop_available),
          existing_hardware: hardware,
          existing_feeder: cleanText(raw.existing_feeder, 60),
          receiver_software: cleanText(raw.receiver_software, 60),
          installation_status: cleanText(raw.installation_status, 60),
          motivation: cleanText(raw.motivation, 1000),
          consent_updates: Boolean(raw.consent_updates),
          referral_code: cleanText(raw.referral_code, 50),
        });
        return res.status(200).json(captainResult);
      }

      case 'captain-directory':
        const directory = await getAeroCaptainsDirectory();
        return res.status(200).json(directory);

      case 'airports':
        const airports = await getAirportTargets();
        return res.status(200).json(airports);

      case 'register-kickoff': {
        if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
        if (isServerRateLimited(`mut:${clientIp}`, 10, 10 * 60 * 1000)) {
          return res.status(429).json({ error: 'Too many requests. Please try again later.' });
        }
        const regResult = await registerKickoff();
        return res.status(200).json(regResult);
      }

      case 'member': {
        const identifier = cleanText(req.query?.identifier || req.body?.identifier, 100);
        if (!identifier) {
          return res.status(400).json({ error: 'Missing identifier parameter' });
        }
        const member = await getMemberBySlugOrId(identifier, false);
        return res.status(200).json({ member });
      }

      case 'member-verify': {
        if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
        if (isServerRateLimited(`verify:${clientIp}`, 8, 15 * 60 * 1000)) {
          return res.status(429).json({ verified: false, error: 'Too many verification attempts. Please wait 15 minutes.' });
        }
        const identifier = cleanText(req.body?.identifier, 100);
        const email = req.body?.email;
        if (!identifier || !isValidEmail(email)) {
          return res.status(400).json({ verified: false, error: 'Valid identifier and email are required.' });
        }
        const result = await verifyMemberEmail(identifier, email);
        if (!result.verified) {
          return res.status(401).json({ verified: false, error: 'Incorrect email address for this Founding ID.' });
        }
        return res.status(200).json(result);
      }

      case 'admin-signin': {
        if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
        if (isServerRateLimited(`signin:${clientIp}`, 10, 15 * 60 * 1000)) {
          return res.status(429).json({ error: 'Too many sign-in attempts. Please wait 15 minutes.' });
        }
        const email = req.body?.email;
        const password = typeof req.body?.password === 'string' ? req.body.password : '';
        if (!isValidEmail(email) || !password) {
          return res.status(400).json({ error: 'Valid email and password are required.' });
        }
        const authUrl = getNeonAuthUrl();
        if (!authUrl) {
          return res.status(500).json({ error: 'Authentication service not configured.' });
        }
        const emailLower = email.trim().toLowerCase();
        const authRes = await fetch(`${authUrl}/sign-in/email`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: NEON_AUTH_ORIGIN },
          body: JSON.stringify({ email: emailLower, password }),
        });
        const authData = await authRes.json().catch(() => ({}));
        if (!authRes.ok || !authData.token) {
          return res.status(authRes.status === 429 ? 429 : 401).json({
            error: authData.message || authData.error || 'Invalid email or password.',
          });
        }
        let isAdmin = authData.user?.role === 'admin';
        if (!isAdmin) {
          try {
            const roleCheck = await sqlClient`
              SELECT 1
              FROM public.user_roles ur
              JOIN public.users u ON u.id = ur.user_id
              JOIN public.roles r ON r.id = ur.role_id
              WHERE LOWER(u.email) = ${emailLower} AND LOWER(r.name) = 'admin'
              LIMIT 1;
            `;
            isAdmin = roleCheck.length > 0;
          } catch {
            // Ignore if public role tables are unavailable
          }
        }
        if (!isAdmin) {
          await fetch(`${authUrl}/sign-out`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${authData.token}`, Origin: NEON_AUTH_ORIGIN },
          }).catch(() => {});
          return res.status(403).json({ error: 'Admin privileges required.' });
        }
        setSessionCookie(req, res, ADMIN_COOKIE_NAME, authData.token);
        return res.status(200).json({ authenticated: true, user: authData.user });
      }

      case 'admin-signout': {
        if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
        const authUrl = getNeonAuthUrl();
        const token = extractToken(req, ADMIN_COOKIE_NAME);
        if (authUrl && token) {
          await fetch(`${authUrl}/sign-out`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}`, Origin: NEON_AUTH_ORIGIN },
          }).catch(() => {});
        }
        clearSessionCookie(req, res, ADMIN_COOKIE_NAME);
        return res.status(200).json({ success: true });
      }

      case 'admin-overview': {
        const auth = await verifyNeonAuthAdmin(req);
        if (!auth.ok) {
          const errAuth = auth as { ok: false; status: number; error: string };
          return res.status(errAuth.status).json({ error: errAuth.error });
        }
        const overview = await getAdminOverview();
        return res.status(200).json({ user: auth.user, ...overview });
      }

      case 'admin-update-captain-status': {
        if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
        const auth = await verifyNeonAuthAdmin(req);
        if (!auth.ok) {
          const errAuth = auth as { ok: false; status: number; error: string };
          return res.status(errAuth.status).json({ error: errAuth.error });
        }
        const id = Number(req.body?.id);
        const status = cleanText(req.body?.status, 30);
        if (!Number.isInteger(id) || id <= 0 || !['Pending', 'Approved', 'Rejected'].includes(status)) {
          return res.status(400).json({ error: 'Invalid application id or status' });
        }
        const updated = await updateCaptainStatus(id, status);
        return res.status(200).json(updated);
      }

      case 'member-signin': {
        if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
        if (isServerRateLimited(`msignin:${clientIp}`, 12, 15 * 60 * 1000)) {
          return res.status(429).json({ error: 'Too many sign-in attempts. Please wait 15 minutes.' });
        }
        const email = req.body?.email;
        const password = typeof req.body?.password === 'string' ? req.body.password : '';
        if (!isValidEmail(email) || !password) {
          return res.status(400).json({ error: 'Valid email and password are required.' });
        }
        const authUrl = getNeonAuthUrl();
        if (!authUrl) return res.status(500).json({ error: 'Authentication service not configured.' });

        const emailLower = email.trim().toLowerCase();
        const authRes = await fetch(`${authUrl}/sign-in/email`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: NEON_AUTH_ORIGIN },
          body: JSON.stringify({ email: emailLower, password }),
        });
        const authData = await authRes.json().catch(() => ({}));
        if (!authRes.ok || !authData.token) {
          return res.status(authRes.status === 429 ? 429 : 401).json({
            error: authData.message || authData.error || 'Invalid email or password.',
          });
        }
        await ensureMemberSecurityTable();
        const secRows = await sqlClient`
          SELECT must_change_password FROM prelaunch.member_security
          WHERE LOWER(email) = ${emailLower} LIMIT 1;
        `;
        const mustChangePassword = secRows.length > 0 ? Boolean(secRows[0].must_change_password) : false;
        setSessionCookie(req, res, MEMBER_COOKIE_NAME, authData.token);
        return res.status(200).json({ authenticated: true, user: authData.user, mustChangePassword });
      }

      case 'member-session': {
        const auth = await verifyMemberSession(req);
        if (!auth.ok) {
          return res.status(200).json({ authenticated: false });
        }
        await ensureMemberSecurityTable();
        const emailLower = (auth.user.email || '').trim().toLowerCase();
        const secRows = await sqlClient`
          SELECT must_change_password FROM prelaunch.member_security
          WHERE LOWER(email) = ${emailLower} LIMIT 1;
        `;
        const mustChangePassword = secRows.length > 0 ? Boolean(secRows[0].must_change_password) : false;
        return res.status(200).json({ authenticated: true, user: auth.user, mustChangePassword });
      }

      case 'member-signout': {
        if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
        const authUrl = getNeonAuthUrl();
        const token = extractToken(req, MEMBER_COOKIE_NAME);
        if (authUrl && token) {
          await fetch(`${authUrl}/sign-out`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}`, Origin: NEON_AUTH_ORIGIN },
          }).catch(() => {});
        }
        clearSessionCookie(req, res, MEMBER_COOKIE_NAME);
        return res.status(200).json({ success: true });
      }

      case 'member-change-password': {
        if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
        const auth = await verifyMemberSession(req);
        if (!auth.ok) {
          const errAuth = auth as { ok: false; status: number; error: string };
          return res.status(errAuth.status).json({ error: errAuth.error });
        }
        const currentToken = extractToken(req, MEMBER_COOKIE_NAME);
        const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
        const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
        if (!currentPassword || newPassword.length < 8 || newPassword.length > 128) {
          return res.status(400).json({ error: 'Current password and a new password (8+ characters) are required.' });
        }
        const authUrl = getNeonAuthUrl();
        if (!authUrl) return res.status(500).json({ error: 'Authentication service not configured.' });

        const emailLower = auth.user.email.trim().toLowerCase();
        // Verify current password using sign-in
        const verifyRes = await fetch(`${authUrl}/sign-in/email`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: NEON_AUTH_ORIGIN },
          body: JSON.stringify({ email: emailLower, password: currentPassword }),
        });
        if (!verifyRes.ok) {
          return res.status(401).json({ error: 'Current password is incorrect.' });
        }

        const hashed = hashBetterAuthPassword(newPassword);
        await sqlClient`
          UPDATE neon_auth.account
          SET password = ${hashed}, "updatedAt" = NOW()
          WHERE "userId" = ${auth.user.id} AND "providerId" = 'credential';
        `;
        await sqlClient`
          DELETE FROM neon_auth.session
          WHERE "userId" = ${auth.user.id} AND token <> ${currentToken};
        `;
        await ensureMemberSecurityTable();
        await sqlClient`
          INSERT INTO prelaunch.member_security (email, must_change_password, updated_at)
          VALUES (${emailLower}, FALSE, NOW())
          ON CONFLICT (email) DO UPDATE SET must_change_password = FALSE, updated_at = NOW();
        `;
        return res.status(200).json({ success: true });
      }

      case 'member-forgot-password': {
        if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
        if (isServerRateLimited(`forgot:${clientIp}`, 5, 15 * 60 * 1000)) {
          return res.status(429).json({ error: 'Too many reset requests. Please wait 15 minutes.' });
        }
        const email = req.body?.email;
        if (!isValidEmail(email)) {
          return res.status(400).json({ error: 'Valid email address is required.' });
        }
        const emailLower = email.trim().toLowerCase();

        const [capRows, subRows] = await Promise.all([
          sqlClient`SELECT name FROM prelaunch.aerocaptain_applications WHERE LOWER(email) = ${emailLower} LIMIT 1;`,
          sqlClient`SELECT name FROM prelaunch.newsletter_subscribers WHERE LOWER(email) = ${emailLower} LIMIT 1;`,
        ]);
        const memberName = capRows[0]?.name || subRows[0]?.name || '';

        if (memberName || (await sqlClient`SELECT id FROM neon_auth."user" WHERE LOWER(email) = ${emailLower} LIMIT 1;`).length > 0) {
          // Ensure Neon Auth account exists if member registered prior to auth provisioning
          await provisionMemberAuth(memberName || 'AeroSky Member', emailLower);
          const otp = String(crypto.randomInt(100000, 1000000));
          const otpHash = hashOtp(emailLower, otp);
          await ensureMemberSecurityTable();
          await sqlClient`
            INSERT INTO prelaunch.member_security (email, must_change_password, reset_otp, reset_otp_expires, reset_otp_attempts, updated_at)
            VALUES (${emailLower}, FALSE, ${otpHash}, NOW() + INTERVAL '15 minutes', 0, NOW())
            ON CONFLICT (email) DO UPDATE
            SET reset_otp = ${otpHash}, reset_otp_expires = NOW() + INTERVAL '15 minutes', reset_otp_attempts = 0, updated_at = NOW();
          `;
          const resetMsg = buildPasswordResetEmail({ name: memberName || 'AeroSky Member', otp });
          await sendEmailSafe({ to: emailLower, ...resetMsg });
        }

        return res.status(200).json({ success: true });
      }

      case 'member-reset-password': {
        if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
        if (isServerRateLimited(`reset:${clientIp}`, 8, 15 * 60 * 1000)) {
          return res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes.' });
        }
        const email = req.body?.email;
        const otp = cleanText(req.body?.otp, 16);
        const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
        if (!isValidEmail(email) || !otp || newPassword.length < 8 || newPassword.length > 128) {
          return res.status(400).json({ error: 'Valid email, 6-digit code, and password (8+ characters) are required.' });
        }
        const emailLower = email.trim().toLowerCase();
        await ensureMemberSecurityTable();
        const secRows = await sqlClient`
          SELECT reset_otp, reset_otp_expires, reset_otp_attempts
          FROM prelaunch.member_security
          WHERE LOWER(email) = ${emailLower}
          LIMIT 1;
        `;
        if (
          secRows.length === 0 ||
          !secRows[0].reset_otp ||
          new Date(secRows[0].reset_otp_expires).getTime() < Date.now()
        ) {
          return res.status(400).json({ error: 'Invalid or expired verification code.' });
        }
        const attempts = Number(secRows[0].reset_otp_attempts || 0);
        if (attempts >= 5) {
          await sqlClient`
            UPDATE prelaunch.member_security
            SET reset_otp = NULL, reset_otp_expires = NULL, updated_at = NOW()
            WHERE LOWER(email) = ${emailLower};
          `;
          return res.status(400).json({ error: 'Too many invalid attempts. Please request a new code.' });
        }
        const expectedBuf = Buffer.from(String(secRows[0].reset_otp), 'utf8');
        const actualBuf = Buffer.from(hashOtp(emailLower, otp), 'utf8');
        const otpMatches =
          expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);
        if (!otpMatches) {
          const nextAttempts = attempts + 1;
          await sqlClient`
            UPDATE prelaunch.member_security
            SET reset_otp_attempts = ${nextAttempts},
                reset_otp = CASE WHEN ${nextAttempts} >= 5 THEN NULL ELSE reset_otp END,
                reset_otp_expires = CASE WHEN ${nextAttempts} >= 5 THEN NULL ELSE reset_otp_expires END,
                updated_at = NOW()
            WHERE LOWER(email) = ${emailLower};
          `;
          return res.status(400).json({ error: 'Invalid or expired verification code.' });
        }

        const userRows = await sqlClient`
          SELECT id FROM neon_auth."user" WHERE LOWER(email) = ${emailLower} LIMIT 1;
        `;
        if (userRows.length === 0) {
          return res.status(404).json({ error: 'Account not found.' });
        }

        const hashed = hashBetterAuthPassword(newPassword);
        await sqlClient`
          UPDATE neon_auth.account
          SET password = ${hashed}, "updatedAt" = NOW()
          WHERE "userId" = ${userRows[0].id} AND "providerId" = 'credential';
        `;
        await sqlClient`
          DELETE FROM neon_auth.session
          WHERE "userId" = ${userRows[0].id};
        `;
        await sqlClient`
          UPDATE prelaunch.member_security
          SET must_change_password = FALSE, reset_otp = NULL, reset_otp_expires = NULL, reset_otp_attempts = 0, updated_at = NOW()
          WHERE LOWER(email) = ${emailLower};
        `;
        return res.status(200).json({ success: true });
      }

      case 'member-profile': {
        const auth = await verifyMemberSession(req);
        if (!auth.ok) {
          const errAuth = auth as { ok: false; status: number; error: string };
          return res.status(errAuth.status).json({ error: errAuth.error });
        }
        const emailLower = auth.user.email.trim().toLowerCase();
        await ensureMemberSecurityTable();
        const [capRows, subRows, secRows] = await Promise.all([
          sqlClient`
            SELECT founding_number, name, email, phone, city, state, country, pin_code, approx_area,
                   antenna_placement, internet_type, rooftop_available, existing_hardware,
                   existing_feeder, receiver_software, installation_status, motivation,
                   referral_count, application_date, status, slug
            FROM prelaunch.aerocaptain_applications
            WHERE LOWER(email) = ${emailLower}
            LIMIT 1;
          `,
          sqlClient`
            SELECT name, email, cadet_number, referral_count, timestamp, slug
            FROM prelaunch.newsletter_subscribers
            WHERE LOWER(email) = ${emailLower}
            LIMIT 1;
          `,
          sqlClient`
            SELECT must_change_password FROM prelaunch.member_security
            WHERE LOWER(email) = ${emailLower}
            LIMIT 1;
          `,
        ]);
        const mustChangePassword = secRows.length > 0 ? Boolean(secRows[0].must_change_password) : false;
        if (mustChangePassword) {
          return res.status(403).json({ error: 'Password change required', mustChangePassword: true });
        }
        return res.status(200).json({
          user: auth.user,
          mustChangePassword: false,
          captain: capRows[0] || null,
          cadet: subRows[0] || null,
        });
      }

      case 'member-update-profile': {
        if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
        const auth = await verifyMemberSession(req);
        if (!auth.ok) {
          const errAuth = auth as { ok: false; status: number; error: string };
          return res.status(errAuth.status).json({ error: errAuth.error });
        }
        const emailLower = auth.user.email.trim().toLowerCase();
        await ensureMemberSecurityTable();
        const secCheck = await sqlClient`
          SELECT must_change_password FROM prelaunch.member_security
          WHERE LOWER(email) = ${emailLower} LIMIT 1;
        `;
        if (secCheck.length > 0 && Boolean(secCheck[0].must_change_password)) {
          return res.status(403).json({ error: 'Password change required', mustChangePassword: true });
        }
        const name = cleanText(req.body?.name, 100);
        if (!name) {
          return res.status(400).json({ error: 'Name is required.' });
        }

        await sqlClient`
          UPDATE neon_auth."user"
          SET name = ${name}, "updatedAt" = NOW()
          WHERE id = ${auth.user.id};
        `;

        await sqlClient`
          UPDATE prelaunch.newsletter_subscribers
          SET name = ${name}
          WHERE LOWER(email) = ${emailLower};
        `;

        const capRows = await sqlClient`
          SELECT id FROM prelaunch.aerocaptain_applications WHERE LOWER(email) = ${emailLower} LIMIT 1;
        `;
        if (capRows.length > 0) {
          const phone = cleanText(req.body?.phone, 32);
          const city = cleanText(req.body?.city, 80);
          const state = cleanText(req.body?.state, 80);
          const pinCode = cleanText(req.body?.pin_code, 16);
          const approxArea = cleanText(req.body?.approx_area, 120);
          const placement = cleanText(req.body?.antenna_placement, 40);
          const internet = cleanText(req.body?.internet_type, 80);
          const feeder = cleanText(req.body?.existing_feeder, 60);
          const software = cleanText(req.body?.receiver_software, 60);
          const installStatus = cleanText(req.body?.installation_status, 60);
          const motivation = cleanText(req.body?.motivation, 1000);
          const hardware = Array.isArray(req.body?.existing_hardware)
            ? req.body.existing_hardware.slice(0, 10).map((h: unknown) => cleanText(h, 60)).filter(Boolean)
            : [];

          await sqlClient`
            UPDATE prelaunch.aerocaptain_applications
            SET name = ${name},
                phone = ${phone || null},
                city = COALESCE(NULLIF(${city}, ''), city),
                state = COALESCE(NULLIF(${state}, ''), state),
                pin_code = ${pinCode || null},
                approx_area = ${approxArea || null},
                antenna_placement = COALESCE(NULLIF(${placement}, ''), antenna_placement),
                internet_type = COALESCE(NULLIF(${internet}, ''), internet_type),
                rooftop_available = CASE WHEN ${placement} <> '' THEN ${placement === 'Rooftop'} ELSE rooftop_available END,
                existing_hardware = ${hardware},
                existing_feeder = ${feeder || null},
                receiver_software = ${software || null},
                installation_status = ${installStatus || null},
                motivation = ${motivation || null}
            WHERE LOWER(email) = ${emailLower};
          `;
        }

        return res.status(200).json({ success: true });
      }

      default:
        return res.status(400).json({ error: 'Unknown action' });
    }
  } catch (err: any) {
    console.error(`[API] Error executing action ${action}:`, err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}