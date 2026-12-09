import { neon } from '@neondatabase/serverless';
import nodemailer, { type Transporter } from 'nodemailer';
import {
  buildAeroCaptainEmail,
  buildAeroCadetEmail,
  buildAdminAlertEmail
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
    const cadetMsg = buildAeroCadetEmail({ name: cadet.name, cadetNumber: cadet_number, slug });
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
  const cadetMsg = buildAeroCadetEmail({ name: cadet.name, cadetNumber: cadet_number, slug });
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

  const captainMsg = buildAeroCaptainEmail({
    name: app.name,
    foundingNumber: founding_number,
    city: app.city,
    state: app.state,
    slug,
    antennaPlacement: app.antenna_placement,
    internetType: app.internet_type,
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

  const countResult = await sqlClient`SELECT COUNT(*)::int as count FROM prelaunch.aerocaptain_applications;`;
  const foundingCaptains = countResult[0]?.count || 0;

  const citiesResult = await sqlClient`SELECT COUNT(DISTINCT LOWER(TRIM(city)))::int as count FROM prelaunch.aerocaptain_applications;`;
  const citiesRegistered = citiesResult[0]?.count || 0;

  const statesResult = await sqlClient`SELECT COUNT(DISTINCT LOWER(TRIM(state)))::int as count FROM prelaunch.aerocaptain_applications;`;
  const statesRepresented = statesResult[0]?.count || 0;

  const subsCount = await sqlClient`SELECT COUNT(*)::int as count FROM prelaunch.newsletter_subscribers;`;
  const newsletterSubscribers = baseNewsletterSubscribers + (subsCount[0]?.count || 0);

  const eventRegsResult = await sqlClient`SELECT COUNT(*)::int as count FROM prelaunch.event_registrations;`;
  const communityMembers = baseCommunityMembers + (eventRegsResult[0]?.count || 0);

  return {
    foundingCaptains,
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

async function verifyNeonAuthAdmin(req: any): Promise<{ ok: true; user: any } | { ok: false; status: number; error: string }> {
  const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
  const token = typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';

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
        const authRes = await fetch(`${authUrl}/sign-in/email`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:3100' },
          body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
        });
        const authData = await authRes.json().catch(() => ({}));
        if (!authRes.ok || !authData.token) {
          return res.status(authRes.status === 429 ? 429 : 401).json({
            error: authData.message || authData.error || 'Invalid email or password.',
          });
        }
        return res.status(200).json({ token: authData.token, user: authData.user });
      }

      case 'admin-signout': {
        if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
        const authUrl = getNeonAuthUrl();
        const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
        if (authUrl && typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
          await fetch(`${authUrl}/sign-out`, {
            method: 'POST',
            headers: { Authorization: authHeader, Origin: 'http://localhost:3100' },
          }).catch(() => {});
        }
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

      default:
        return res.status(400).json({ error: 'Unknown action' });
    }
  } catch (err: any) {
    console.error(`[API] Error executing action ${action}:`, err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}