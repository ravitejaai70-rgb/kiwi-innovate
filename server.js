require('dotenv').config();

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');

const app = express();
const PORT = Number(process.env.PORT) || 5000;

const ALLOWED_CONFERENCE_PAYMENTS = ['Paid', 'Partial', 'Pending'];
const ALLOWED_PAYMENT_STATUSES = ['Paid', 'Pending', 'Partial'];
const ALLOWED_PAYMENT_METHODS = ['Cash', 'UPI', 'Bank Transfer', 'Online Payment'];

const ADMIN_ACCESS_KEY = process.env.ADMIN_ACCESS_KEY || 'admin123';
const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  crypto
    .createHash('sha256')
    .update(`${process.env.DATABASE_URL || 'authorhub-local'}:${ADMIN_ACCESS_KEY}`)
    .digest('hex');

const LINK_FIELDS = [
  { key: 'acceptance_mail_link', label: 'Acceptance Mail Link' },
  { key: 'certificate_link', label: 'Certificate Link' },
  { key: 'ieee_xplore_online_link', label: 'IEEE Xplore Online Paper Link Address' },
  { key: 'ieee_xplore_pdf_link', label: 'IEEE Xplore Published PDF Link' },
  { key: 'indexed_scopus_link', label: 'Indexed Scopus Link' }
];

const TEXT_FIELDS = [
  { key: 'conference_name', label: 'Conference Name', required: true, maxLength: 255 },
  { key: 'conference_date', label: 'Conference Date', required: false, maxLength: 100 },
  { key: 'title_no_pdf', label: 'Title No (PDF)', required: false, maxLength: 100 },
  { key: 'title_no_conference', label: 'Title No (Conference)', required: false, maxLength: 100 },
  { key: 'title', label: 'Conference Title', required: true, maxLength: 1000 },
  { key: 'author_name', label: 'Author Name', required: false, maxLength: 255 }
];

const SAMPLE_AUTHORS = [
  {
    author_name: 'Dr. S. Kumar',
    email: 's.kumar@authorhub.edu',
    total_amount: 12000,
    transactions: [
      {
        transaction_id: 'TXN-AH-1001',
        payment_amount: 12000,
        payment_method: 'UPI',
        payment_date: '2026-11-18',
        remarks: 'Full conference registration fee'
      }
    ]
  },
  {
    author_name: 'Prof. R. Meenakshi',
    email: 'r.meenakshi@authorhub.edu',
    total_amount: 10000,
    transactions: []
  },
  {
    author_name: 'Dr. A. Rajesh',
    email: 'a.rajesh@authorhub.edu',
    total_amount: 15000,
    transactions: [
      {
        transaction_id: 'TXN-AH-1002A',
        payment_amount: 5000,
        payment_method: 'Bank Transfer',
        payment_date: '2026-11-10',
        remarks: 'First installment'
      },
      {
        transaction_id: 'TXN-AH-1002B',
        payment_amount: 2500,
        payment_method: 'UPI',
        payment_date: '2026-11-22',
        remarks: 'Second installment'
      }
    ]
  },
  {
    author_name: 'Dr. P. Divya',
    email: 'p.divya@authorhub.edu',
    total_amount: 8500,
    transactions: [
      {
        transaction_id: 'TXN-AH-1003',
        payment_amount: 8500,
        payment_method: 'Online Payment',
        payment_date: '2026-11-25',
        remarks: 'Publication & IEEE fee settled'
      }
    ]
  },
  {
    author_name: 'Mr. K. Vivek',
    email: 'k.vivek@authorhub.edu',
    total_amount: 9500,
    transactions: []
  }
];

function shouldUseSsl(connectionString) {
  if (process.env.DB_SSL === 'true') return true;
  if (process.env.DB_SSL === 'false') return false;
  const url = (connectionString || '').toLowerCase();
  return (
    url.includes('neon.tech') ||
    url.includes('sslmode=require') ||
    process.env.NODE_ENV === 'production'
  );
}

const connectionString = process.env.DATABASE_URL;

const poolConfig = connectionString
  ? {
      connectionString,
      ssl: shouldUseSsl(connectionString) ? { rejectUnauthorized: false } : false
    }
  : {
      host: process.env.PGHOST || 'localhost',
      port: Number(process.env.PGPORT) || 5432,
      database: process.env.PGDATABASE || 'conference_dashboard',
      user: process.env.PGUSER || 'postgres',
      password: process.env.PGPASSWORD || '',
      ssl: shouldUseSsl('') ? { rejectUnauthorized: false } : false
    };

const pool = new Pool(poolConfig);

function configureCors() {
  const rawOrigins = (process.env.FRONTEND_URL || '*').trim();
  if (!rawOrigins || rawOrigins === '*') {
    return cors({
      origin: '*',
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'x-admin-token']
    });
  }

  const allowedOrigins = rawOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS policy'));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-admin-token']
  });
}

app.use(configureCors());
app.use(express.json({ limit: '1mb' }));

/* ---------------- Utility & Auth Helpers ---------------- */

function normalizeString(value) {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function normalizePhoneNumber(raw) {
  const cleaned = normalizeString(raw).replace(/[\s\-().]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('+')) {
    const digits = cleaned.slice(1).replace(/\D/g, '');
    return digits.length >= 10 && digits.length <= 15 ? `+${digits}` : '';
  }
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return `+${digits}`;
  return '';
}

function phonesMatch(a, b) {
  const na = normalizePhoneNumber(a);
  const nb = normalizePhoneNumber(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  return na.slice(-10) === nb.slice(-10);
}

function maskPhoneNumber(phone) {
  const clean = normalizePhoneNumber(phone);
  if (!clean) return '';
  return `${'*'.repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}

async function sendResetSms(toPhone, otp) {
  const sid = normalizeString(process.env.TWILIO_ACCOUNT_SID);
  const authToken = normalizeString(process.env.TWILIO_AUTH_TOKEN);
  const fromNumber = normalizeString(process.env.TWILIO_FROM_NUMBER);
  const fast2SmsKey = normalizeString(process.env.FAST2SMS_API_KEY);

  if (sid && authToken && fromNumber) {
    const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`;
    const body = new URLSearchParams({
      To: toPhone,
      From: fromNumber,
      Body: `Kiwi Innovate Admin Password Reset OTP: ${otp}. Valid for 10 minutes.`
    });
    const creds = Buffer.from(`${sid}:${authToken}`).toString('base64');
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${creds}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: body.toString()
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        status: 502,
        error: json.message || `Twilio SMS failed with status ${res.status}.`
      };
    }
    return { ok: true, provider: 'twilio' };
  }

  if (fast2SmsKey) {
    const mobile10 = toPhone.replace(/\D/g, '').slice(-10);
    const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: {
        authorization: fast2SmsKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        route: 'otp',
        variables_values: otp,
        numbers: mobile10
      })
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.return === false) {
      return {
        ok: false,
        status: 502,
        error: json.message?.[0] || json.message || 'Fast2SMS delivery failed.'
      };
    }
    return { ok: true, provider: 'fast2sms' };
  }

  return {
    ok: false,
    status: 503,
    error:
      'SMS gateway is not configured on the server. Add TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER or FAST2SMS_API_KEY in backend/.env to send SMS.'
  };
}

function parsePositiveId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    return null;
  }
  return id;
}

function formatAuthorCode(id) {
  return `AUTH-${String(id).padStart(4, '0')}`;
}

function computePaymentStatus(totalAmount, paidAmount) {
  const total = Number(totalAmount || 0);
  const paid = Number(paidAmount || 0);
  if (total > 0 && paid >= total) return 'Paid';
  if (paid <= 0) return 'Pending';
  return 'Partial';
}

function generateTransactionId(prefix = 'TXN') {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${datePart}-${randomPart}`;
}

function hashAdminPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyAdminPassword(password, storedHash) {
  if (!password || !storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    if (keyBuf.length !== derivedBuf.length) return false;
    return crypto.timingSafeEqual(keyBuf, derivedBuf);
  } catch {
    return false;
  }
}

async function getAppSetting(key, db = pool) {
  const { rows } = await db.query(
    `SELECT setting_value FROM app_settings WHERE setting_key = $1 LIMIT 1;`,
    [key]
  );
  return rows[0]?.setting_value || '';
}

async function setAppSetting(key, value, db = pool) {
  await db.query(
    `INSERT INTO app_settings (setting_key, setting_value, updated_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT (setting_key)
     DO UPDATE SET setting_value = EXCLUDED.setting_value, updated_at = NOW();`,
    [key, value]
  );
}

async function getStoredAdminPasswordHash(db = pool) {
  return getAppSetting('admin_password_hash', db);
}

async function setStoredAdminPasswordHash(passwordHash, db = pool) {
  return setAppSetting('admin_password_hash', passwordHash, db);
}

async function getStoredAdminName(db = pool) {
  return getAppSetting('admin_name', db);
}

async function setStoredAdminName(adminName, db = pool) {
  return setAppSetting('admin_name', adminName, db);
}

async function getStoredAdminPhone(db = pool) {
  return getAppSetting('admin_phone', db);
}

async function setStoredAdminPhone(adminPhone, db = pool) {
  return setAppSetting('admin_phone', adminPhone, db);
}

function createAdminToken(role = 'admin') {
  const issuedAt = Date.now();
  const payload = `${role}:${issuedAt}`;
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('hex');
  return Buffer.from(`${payload}:${sig}`).toString('base64url');
}

function verifyAdminToken(token) {
  if (!token || typeof token !== 'string') return false;
  try {
    const decoded = Buffer.from(token, 'base64url').toString('utf8');
    const parts = decoded.split(':');
    if (parts.length !== 3) return false;
    const [role, issuedAtStr, sig] = parts;
    const issuedAt = Number(issuedAtStr);
    if (!role || !Number.isFinite(issuedAt)) return false;
    // Token valid for 7 days
    if (Date.now() - issuedAt > 7 * 24 * 60 * 60 * 1000) return false;
    const expected = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(`${role}:${issuedAtStr}`)
      .digest('hex');
    const actualBuf = Buffer.from(sig, 'utf8');
    const expectedBuf = Buffer.from(expected, 'utf8');
    if (actualBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(actualBuf, expectedBuf);
  } catch {
    return false;
  }
}

function requireAdminAuth(req, res, next) {
  const headerToken =
    normalizeString(req.headers['x-admin-token']) ||
    normalizeString(req.headers.authorization).replace(/^Bearer\s+/i, '');

  if (!verifyAdminToken(headerToken)) {
    return res.status(401).json({
      error: 'Admin authorization required. Please sign in as an admin to modify payment records.'
    });
  }
  return next();
}

/* ---------------- Database Initialization & Migration ---------------- */

async function migrateLegacyAuthorPayments(client) {
  const colCheck = await client.query(`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'author_payments';
  `);

  if (colCheck.rows.length === 0) return;

  const colNames = new Set(colCheck.rows.map((r) => r.column_name));
  if (colNames.has('author_id') && colNames.has('total_amount')) {
    return;
  }

  // Legacy table from earlier iteration exists; preserve rows into author_payments_legacy
  const legacyCheck = await client.query(`
    SELECT to_regclass('public.author_payments_legacy') AS tbl;
  `);

  if (!legacyCheck.rows[0].tbl) {
    await client.query('ALTER TABLE author_payments RENAME TO author_payments_legacy;');
  } else {
    await client.query('DROP TABLE author_payments;');
  }
}

async function syncAuthorsFromConferences(client) {
  const confRows = await client.query('SELECT author_name FROM conferences ORDER BY id ASC;');
  const authorMap = new Map();

  for (const row of confRows.rows) {
    const raw = normalizeString(row.author_name);
    if (!raw) continue;
    raw
      .split(/\s*(?:,|;|&|\band\b)\s*/i)
      .map((part) => part.trim())
      .filter(Boolean)
      .forEach((name) => {
        const key = name.toLowerCase();
        if (!authorMap.has(key)) {
          authorMap.set(key, name);
        }
      });
  }

  const activeLowerNames = Array.from(authorMap.keys());

  if (activeLowerNames.length === 0) {
    await client.query('DELETE FROM authors;');
  } else {
    await client.query(
      'DELETE FROM authors WHERE LOWER(TRIM(author_name)) <> ALL($1::text[]);',
      [activeLowerNames]
    );
  }

  for (const [lowerKey, displayName] of authorMap.entries()) {
    const existing = await client.query(
      'SELECT id FROM authors WHERE LOWER(TRIM(author_name)) = $1 LIMIT 1;',
      [lowerKey]
    );

    if (existing.rows.length === 0) {
      const inserted = await client.query(
        'INSERT INTO authors (author_name, email) VALUES ($1, $2) RETURNING id;',
        [displayName, '']
      );
      const authorId = inserted.rows[0].id;
      await client.query('UPDATE authors SET author_code = $1 WHERE id = $2;', [
        formatAuthorCode(authorId),
        authorId
      ]);
      await recalculateAuthorPayment(client, authorId, 0);
    }
  }
}

async function recalculateAuthorPayment(client, authorId, overrideTotalAmount = null) {
  const existingPayRes = await client.query(
    `SELECT id, total_amount FROM author_payments WHERE author_id = $1;`,
    [authorId]
  );

  let totalAmount =
    overrideTotalAmount !== null
      ? Number(overrideTotalAmount)
      : existingPayRes.rows.length > 0
        ? Number(existingPayRes.rows[0].total_amount)
        : 0;

  totalAmount = Number(Math.max(0, totalAmount).toFixed(2));

  const sumRes = await client.query(
    `SELECT COALESCE(SUM(payment_amount), 0)::float8 AS paid_sum
     FROM payment_transactions
     WHERE author_id = $1;`,
    [authorId]
  );

  const paidAmount = Number(Number(sumRes.rows[0].paid_sum || 0).toFixed(2));
  const pendingAmount = Number(Math.max(0, totalAmount - paidAmount).toFixed(2));
  const status = computePaymentStatus(totalAmount, paidAmount);

  if (existingPayRes.rows.length === 0) {
    await client.query(
      `INSERT INTO author_payments (author_id, total_amount, paid_amount, pending_amount, payment_status, updated_at)
       VALUES ($1, $2, $3, $4, $5, NOW());`,
      [authorId, totalAmount, paidAmount, pendingAmount, status]
    );
  } else {
    await client.query(
      `UPDATE author_payments
       SET total_amount = $1,
           paid_amount = $2,
           pending_amount = $3,
           payment_status = $4,
           updated_at = NOW()
       WHERE author_id = $5;`,
      [totalAmount, paidAmount, pendingAmount, status, authorId]
    );
  }
}

async function ensureDatabaseTable() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(`
      CREATE TABLE IF NOT EXISTS conferences (
        id SERIAL PRIMARY KEY,
        conference_name VARCHAR(255) NOT NULL,
        conference_date VARCHAR(100) NOT NULL DEFAULT '',
        title_no_pdf VARCHAR(100) NOT NULL DEFAULT '',
        title_no_conference VARCHAR(100) NOT NULL DEFAULT '',
        title TEXT NOT NULL,
        author_name VARCHAR(255) NOT NULL DEFAULT '',
        payment_status VARCHAR(30) NOT NULL DEFAULT 'Pending',
        acceptance_mail_link TEXT NOT NULL DEFAULT '',
        certificate_link TEXT NOT NULL DEFAULT '',
        ieee_xplore_online_link TEXT NOT NULL DEFAULT '',
        ieee_xplore_pdf_link TEXT NOT NULL DEFAULT '',
        indexed_scopus_link TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      ALTER TABLE conferences
        ADD COLUMN IF NOT EXISTS author_name VARCHAR(255) NOT NULL DEFAULT '';
      ALTER TABLE conferences
        ADD COLUMN IF NOT EXISTS payment_status VARCHAR(30) NOT NULL DEFAULT 'Pending';
    `);

    await migrateLegacyAuthorPayments(client);

    await client.query(`
      CREATE TABLE IF NOT EXISTS authors (
        id SERIAL PRIMARY KEY,
        author_code VARCHAR(50) UNIQUE,
        author_name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL DEFAULT '',
        password_hash TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      ALTER TABLE authors
        ADD COLUMN IF NOT EXISTS password_hash TEXT NOT NULL DEFAULT '';
      UPDATE authors
      SET email = ''
      WHERE email LIKE '%@authorhub.edu';

      CREATE TABLE IF NOT EXISTS author_payments (
        id SERIAL PRIMARY KEY,
        author_id INTEGER NOT NULL UNIQUE REFERENCES authors(id) ON DELETE CASCADE,
        total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
        paid_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
        pending_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
        payment_status VARCHAR(20) NOT NULL DEFAULT 'Pending',
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS payment_transactions (
        id SERIAL PRIMARY KEY,
        author_id INTEGER NOT NULL REFERENCES authors(id) ON DELETE CASCADE,
        transaction_id VARCHAR(120) NOT NULL UNIQUE,
        payment_amount NUMERIC(12, 2) NOT NULL,
        payment_method VARCHAR(60) NOT NULL,
        payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
        remarks TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS app_settings (
        setting_key VARCHAR(120) PRIMARY KEY,
        setting_value TEXT NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await syncAuthorsFromConferences(client);

    // Clear any auto-filled default 10000 total_amount on unpaid records so amounts are entered manually
    await client.query(`
      UPDATE author_payments ap
      SET total_amount = 0.00,
          pending_amount = 0.00,
          updated_at = NOW()
      WHERE ap.total_amount = 10000.00
        AND ap.paid_amount = 0.00
        AND NOT EXISTS (
          SELECT 1 FROM payment_transactions pt WHERE pt.author_id = ap.author_id
        );
    `);

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/* ---------------- Conference Validation & Helpers ---------------- */

function validateConferencePayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Request body must be a valid JSON object.' };
  }

  const normalized = {};

  for (const field of TEXT_FIELDS) {
    const value = normalizeString(body[field.key]);
    if (field.required && !value) {
      return { error: `${field.label} is required.` };
    }
    if (value.length > field.maxLength) {
      return {
        error: `${field.label} must not exceed ${field.maxLength} characters.`
      };
    }
    normalized[field.key] = value;
  }

  for (const field of LINK_FIELDS) {
    const value = normalizeString(body[field.key]);
    if (value) {
      if (value.length > 2048) {
        return { error: `${field.label} URL is too long.` };
      }
      if (!isValidHttpUrl(value)) {
        return {
          error: `${field.label} must be a valid URL starting with http:// or https://.`
        };
      }
    }
    normalized[field.key] = value;
  }

  const rawPaymentStatus = normalizeString(body.payment_status);
  const payment_status = rawPaymentStatus || 'Pending';
  if (!ALLOWED_CONFERENCE_PAYMENTS.includes(payment_status)) {
    return {
      error: `Payment Status must be one of: ${ALLOWED_CONFERENCE_PAYMENTS.join(', ')}.`
    };
  }
  normalized.payment_status = payment_status;

  return { data: normalized };
}

async function fetchDashboardStats() {
  const statsQuery = `
    SELECT
      COUNT(*)::int AS total_conferences,
      COUNT(*) FILTER (WHERE NULLIF(TRIM(acceptance_mail_link), '') IS NOT NULL)::int AS acceptance_mail_count,
      COUNT(*) FILTER (
        WHERE NULLIF(TRIM(ieee_xplore_online_link), '') IS NOT NULL
           OR NULLIF(TRIM(ieee_xplore_pdf_link), '') IS NOT NULL
      )::int AS ieee_paper_count,
      COUNT(*) FILTER (WHERE NULLIF(TRIM(indexed_scopus_link), '') IS NOT NULL)::int AS scopus_indexed_count
    FROM conferences;
  `;
  const { rows } = await pool.query(statsQuery);
  return rows[0];
}

function buildFilterQuery(search, filter) {
  const conditions = [];
  const params = [];

  if (search) {
    params.push(`%${search}%`);
    const idx = params.length;
    conditions.push(`(
      conference_name ILIKE $${idx} OR
      conference_date ILIKE $${idx} OR
      title_no_pdf ILIKE $${idx} OR
      title_no_conference ILIKE $${idx} OR
      title ILIKE $${idx} OR
      author_name ILIKE $${idx} OR
      payment_status ILIKE $${idx}
    )`);
  }

  if (filter === 'acceptance') {
    conditions.push(`NULLIF(TRIM(acceptance_mail_link), '') IS NOT NULL`);
  } else if (filter === 'ieee') {
    conditions.push(`(
      NULLIF(TRIM(ieee_xplore_online_link), '') IS NOT NULL OR
      NULLIF(TRIM(ieee_xplore_pdf_link), '') IS NOT NULL
    )`);
  } else if (filter === 'scopus') {
    conditions.push(`NULLIF(TRIM(indexed_scopus_link), '') IS NOT NULL`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  return {
    sql: `
      SELECT
        id,
        conference_name,
        conference_date,
        title_no_pdf,
        title_no_conference,
        title,
        author_name,
        payment_status,
        acceptance_mail_link,
        certificate_link,
        ieee_xplore_online_link,
        ieee_xplore_pdf_link,
        indexed_scopus_link,
        created_at,
        updated_at
      FROM conferences
      ${whereClause}
      ORDER BY created_at DESC, id DESC;
    `,
    params
  };
}

/* ---------------- Payment Validation & Queries ---------------- */

function validateNewAuthorPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Request body must be a valid JSON object.' };
  }
  const author_name = normalizeString(body.author_name);
  const email = normalizeString(body.email);
  const rawTotal =
    body.total_amount === '' || body.total_amount === null || body.total_amount === undefined
      ? 0
      : Number(body.total_amount);

  if (!author_name) return { error: 'Author Name is required.' };
  if (author_name.length > 255) return { error: 'Author Name is too long.' };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'Please provide a valid email address.' };
  }
  if (!Number.isFinite(rawTotal) || rawTotal < 0 || rawTotal > 100000000) {
    return { error: 'Total Amount must be a valid non-negative number.' };
  }

  return {
    data: {
      author_name,
      email,
      total_amount: Number(rawTotal.toFixed(2))
    }
  };
}

function validateRecordPaymentPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Request body must be a valid JSON object.' };
  }

  const author_id = parsePositiveId(body.author_id);
  if (!author_id) {
    return { error: 'Please select a valid author.' };
  }

  const payment_amount = Number(body.payment_amount);
  if (!Number.isFinite(payment_amount) || payment_amount <= 0 || payment_amount > 100000000) {
    return { error: 'Payment Amount must be greater than 0.' };
  }

  const hasTotal =
    body.total_amount !== '' && body.total_amount !== null && body.total_amount !== undefined;
  let total_amount = null;
  if (hasTotal) {
    total_amount = Number(body.total_amount);
    if (!Number.isFinite(total_amount) || total_amount < 0 || total_amount > 100000000) {
      return { error: 'Total Amount must be a valid non-negative number.' };
    }
    total_amount = Number(total_amount.toFixed(2));
  }

  const payment_method = normalizeString(body.payment_method);
  if (!ALLOWED_PAYMENT_METHODS.includes(payment_method)) {
    return {
      error: `Payment Method must be one of: ${ALLOWED_PAYMENT_METHODS.join(', ')}.`
    };
  }

  const rawDate = normalizeString(body.payment_date);
  const payment_date = rawDate || new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(payment_date)) {
    return { error: 'Payment Date must be in YYYY-MM-DD format.' };
  }

  const transaction_id = normalizeString(body.transaction_id) || generateTransactionId();
  if (transaction_id.length > 120) {
    return { error: 'Transaction ID must not exceed 120 characters.' };
  }

  const remarks = normalizeString(body.remarks);
  if (remarks.length > 500) {
    return { error: 'Remarks must not exceed 500 characters.' };
  }

  return {
    data: {
      author_id,
      total_amount,
      payment_amount: Number(payment_amount.toFixed(2)),
      payment_method,
      payment_date,
      transaction_id,
      remarks
    }
  };
}

function validateUpdateAuthorPaymentPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Request body must be a valid JSON object.' };
  }

  const payment_status = normalizeString(body.payment_status);
  if (payment_status && !ALLOWED_PAYMENT_STATUSES.includes(payment_status)) {
    return {
      error: `Payment Status must be one of: ${ALLOWED_PAYMENT_STATUSES.join(', ')}.`
    };
  }

  if (body.status_only === true) {
    if (!ALLOWED_PAYMENT_STATUSES.includes(payment_status)) {
      return {
        error: `Payment Status must be one of: ${ALLOWED_PAYMENT_STATUSES.join(', ')}.`
      };
    }
    return {
      data: {
        status_only: true,
        payment_status
      }
    };
  }

  const total_amount = Number(body.total_amount);
  if (!Number.isFinite(total_amount) || total_amount < 0 || total_amount > 100000000) {
    return { error: 'Total Amount must be a valid non-negative number.' };
  }

  const rawNewAmount =
    body.new_payment_amount === '' ||
    body.new_payment_amount === null ||
    body.new_payment_amount === undefined
      ? 0
      : Number(body.new_payment_amount);

  if (!Number.isFinite(rawNewAmount) || rawNewAmount < 0 || rawNewAmount > 100000000) {
    return { error: 'New Payment Amount must be a valid non-negative number.' };
  }

  const payment_method = normalizeString(body.payment_method) || 'UPI';
  if (rawNewAmount > 0 && !ALLOWED_PAYMENT_METHODS.includes(payment_method)) {
    return {
      error: `Payment Method must be one of: ${ALLOWED_PAYMENT_METHODS.join(', ')}.`
    };
  }

  const rawDate = normalizeString(body.payment_date);
  const payment_date = rawDate || new Date().toISOString().slice(0, 10);
  if (rawNewAmount > 0 && !/^\d{4}-\d{2}-\d{2}$/.test(payment_date)) {
    return { error: 'Payment Date must be in YYYY-MM-DD format.' };
  }

  const transaction_id = normalizeString(body.transaction_id) || generateTransactionId();
  const remarks = normalizeString(body.remarks);
  if (remarks.length > 500) {
    return { error: 'Remarks must not exceed 500 characters.' };
  }

  return {
    data: {
      status_only: false,
      total_amount: Number(total_amount.toFixed(2)),
      new_payment_amount: Number(rawNewAmount.toFixed(2)),
      payment_method,
      payment_date,
      payment_status,
      transaction_id,
      remarks
    }
  };
}

async function fetchPaymentsSummary() {
  const query = `
    SELECT
      COUNT(a.id)::int AS total_authors,
      COUNT(*) FILTER (WHERE COALESCE(ap.payment_status, 'Pending') = 'Paid')::int AS total_paid_authors,
      COUNT(*) FILTER (WHERE COALESCE(ap.payment_status, 'Pending') = 'Pending')::int AS total_pending_authors,
      COUNT(*) FILTER (WHERE COALESCE(ap.payment_status, 'Pending') = 'Partial')::int AS total_partial_authors,
      COALESCE(SUM(COALESCE(ap.total_amount, 0)), 0)::float8 AS total_payment_amount,
      COALESCE(SUM(COALESCE(ap.paid_amount, 0)), 0)::float8 AS total_collected_amount,
      COALESCE(SUM(COALESCE(ap.pending_amount, 0)), 0)::float8 AS remaining_payment_amount
    FROM authors a
    LEFT JOIN author_payments ap ON ap.author_id = a.id;
  `;
  const { rows } = await pool.query(query);
  return rows[0];
}

function buildAuthorPaymentsQuery({ search, status, date, sort }) {
  const conditions = [];
  const params = [];

  if (search) {
    params.push(`%${search}%`);
    const idx = params.length;
    conditions.push(`(
      a.author_name ILIKE $${idx} OR
      COALESCE(a.email, '') ILIKE $${idx} OR
      EXISTS (
        SELECT 1 FROM conferences c_s
        WHERE (
          COALESCE(c_s.title_no_pdf, '') ILIKE $${idx} OR
          COALESCE(c_s.title_no_conference, '') ILIKE $${idx}
        )
        AND EXISTS (
          SELECT 1
          FROM regexp_split_to_table(COALESCE(c_s.author_name, ''), '\\s*(?:,|;|&|\\band\\b)\\s*', 'i') AS sn
          WHERE LOWER(TRIM(sn)) = LOWER(TRIM(a.author_name))
        )
      )
    )`);
  }

  if (ALLOWED_PAYMENT_STATUSES.includes(status)) {
    params.push(status);
    conditions.push(`COALESCE(ap.payment_status, 'Pending') = $${params.length}`);
  }

  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    params.push(date);
    const idx = params.length;
    conditions.push(`EXISTS (
      SELECT 1 FROM payment_transactions pt_f
      WHERE pt_f.author_id = a.id AND pt_f.payment_date = $${idx}::date
    )`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const sortMap = {
    name_asc: 'a.author_name ASC, a.id ASC',
    name_desc: 'a.author_name DESC, a.id DESC',
    total_desc: 'COALESCE(ap.total_amount, 0) DESC, a.id ASC',
    total_asc: 'COALESCE(ap.total_amount, 0) ASC, a.id ASC',
    paid_desc: 'COALESCE(ap.paid_amount, 0) DESC, a.id ASC',
    pending_desc: 'COALESCE(ap.pending_amount, 0) DESC, a.id ASC',
    recent: 'last_payment_date DESC NULLS LAST, a.id ASC'
  };
  const orderBy = sortMap[sort] || 'a.id ASC';

  const sql = `
    SELECT
      a.id AS author_id,
      a.author_name,
      a.email,
      COALESCE((
        SELECT STRING_AGG(DISTINCT NULLIF(TRIM(c.title_no_pdf), ''), ', ')
        FROM conferences c
        WHERE EXISTS (
          SELECT 1
          FROM regexp_split_to_table(COALESCE(c.author_name, ''), '\\s*(?:,|;|&|\\band\\b)\\s*', 'i') AS sn
          WHERE LOWER(TRIM(sn)) = LOWER(TRIM(a.author_name))
        )
      ), '') AS title_no_pdf,
      COALESCE((
        SELECT STRING_AGG(DISTINCT NULLIF(TRIM(c.title_no_conference), ''), ', ')
        FROM conferences c
        WHERE EXISTS (
          SELECT 1
          FROM regexp_split_to_table(COALESCE(c.author_name, ''), '\\s*(?:,|;|&|\\band\\b)\\s*', 'i') AS sn
          WHERE LOWER(TRIM(sn)) = LOWER(TRIM(a.author_name))
        )
      ), '') AS title_no_conference,
      COALESCE(ap.total_amount, 0)::float8 AS total_amount,
      COALESCE(ap.paid_amount, 0)::float8 AS paid_amount,
      COALESCE(ap.pending_amount, 0)::float8 AS pending_amount,
      COALESCE(ap.payment_status, 'Pending') AS payment_status,
      (
        SELECT MAX(pt.payment_date)
        FROM payment_transactions pt
        WHERE pt.author_id = a.id
      ) AS last_payment_date,
      (
        SELECT COUNT(*)::int
        FROM payment_transactions pt
        WHERE pt.author_id = a.id
      ) AS transaction_count,
      COALESCE(ap.updated_at, a.created_at) AS updated_at
    FROM authors a
    LEFT JOIN author_payments ap ON ap.author_id = a.id
    ${whereClause}
    ORDER BY ${orderBy};
  `;

  return { sql, params };
}

async function fetchAuthorPaymentDetail(authorId) {
  const query = `
    SELECT
      a.id AS author_id,
      a.author_name,
      a.email,
      COALESCE((
        SELECT STRING_AGG(DISTINCT NULLIF(TRIM(c.title_no_pdf), ''), ', ')
        FROM conferences c
        WHERE EXISTS (
          SELECT 1
          FROM regexp_split_to_table(COALESCE(c.author_name, ''), '\\s*(?:,|;|&|\\band\\b)\\s*', 'i') AS sn
          WHERE LOWER(TRIM(sn)) = LOWER(TRIM(a.author_name))
        )
      ), '') AS title_no_pdf,
      COALESCE((
        SELECT STRING_AGG(DISTINCT NULLIF(TRIM(c.title_no_conference), ''), ', ')
        FROM conferences c
        WHERE EXISTS (
          SELECT 1
          FROM regexp_split_to_table(COALESCE(c.author_name, ''), '\\s*(?:,|;|&|\\band\\b)\\s*', 'i') AS sn
          WHERE LOWER(TRIM(sn)) = LOWER(TRIM(a.author_name))
        )
      ), '') AS title_no_conference,
      COALESCE(ap.total_amount, 0)::float8 AS total_amount,
      COALESCE(ap.paid_amount, 0)::float8 AS paid_amount,
      COALESCE(ap.pending_amount, 0)::float8 AS pending_amount,
      COALESCE(ap.payment_status, 'Pending') AS payment_status,
      (
        SELECT MAX(pt.payment_date)
        FROM payment_transactions pt
        WHERE pt.author_id = a.id
      ) AS last_payment_date,
      COALESCE(ap.updated_at, a.created_at) AS updated_at
    FROM authors a
    LEFT JOIN author_payments ap ON ap.author_id = a.id
    WHERE a.id = $1;
  `;
  const { rows } = await pool.query(query, [authorId]);
  return rows[0] || null;
}

/* ---------------- Health & Admin Auth Routes ---------------- */

app.get('/api/health', async (_req, res, next) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (error) {
    next(error);
  }
});

app.post('/api/admin/login', async (req, res, next) => {
  try {
    const adminNameInput = normalizeString(req.body?.admin_name);
    const hasAdminNameField = Object.prototype.hasOwnProperty.call(req.body || {}, 'admin_name');
    const passcode = normalizeString(req.body?.passcode);
    const [storedHash, storedAdminName] = await Promise.all([
      getStoredAdminPasswordHash(),
      getStoredAdminName()
    ]);

    if (!storedHash || !storedAdminName) {
      return res.status(400).json({
        error: 'Admin Name and Password have not been set yet. Please set them first.',
        passwordConfigured: false
      });
    }

    if (hasAdminNameField) {
      if (!adminNameInput) {
        return res.status(400).json({ error: 'Please enter the Admin Name.' });
      }
      if (adminNameInput.toLowerCase() !== storedAdminName.toLowerCase()) {
        return res.status(401).json({ error: 'Invalid Admin Name or Password.' });
      }
    }

    if (!passcode || !verifyAdminPassword(passcode, storedHash)) {
      return res.status(401).json({
        error: hasAdminNameField ? 'Invalid Admin Name or Password.' : 'Invalid admin password.'
      });
    }

    const token = createAdminToken('admin');
    return res.json({
      authorized: true,
      passwordConfigured: true,
      adminName: storedAdminName,
      token,
      message: 'Admin session authorized.'
    });
  } catch (error) {
    return next(error);
  }
});

app.get('/api/admin/status', async (req, res, next) => {
  try {
    const headerToken =
      normalizeString(req.headers['x-admin-token']) ||
      normalizeString(req.headers.authorization).replace(/^Bearer\s+/i, '');
    const isAuthorized = verifyAdminToken(headerToken);
    const [storedHash, storedAdminName, storedPhone] = await Promise.all([
      getStoredAdminPasswordHash(),
      getStoredAdminName(),
      getStoredAdminPhone()
    ]);
    return res.json({
      authorized: isAuthorized,
      passwordConfigured: Boolean(storedHash && storedAdminName),
      adminName: isAuthorized ? storedAdminName : '',
      phoneConfigured: Boolean(storedPhone),
      maskedPhone: maskPhoneNumber(storedPhone),
      adminPhone: isAuthorized ? storedPhone : ''
    });
  } catch (error) {
    return next(error);
  }
});

app.post('/api/admin/password', async (req, res, next) => {
  try {
    const adminName = normalizeString(req.body?.admin_name);
    const rawPhone = normalizeString(req.body?.admin_phone);
    const normalizedPhone = rawPhone ? normalizePhoneNumber(rawPhone) : '';
    const currentPassword = normalizeString(req.body?.current_password);
    const newPassword = normalizeString(req.body?.new_password);
    const confirmPassword = normalizeString(req.body?.confirm_password);

    if (adminName && adminName.length < 2) {
      return res.status(400).json({ error: 'Admin Name must be at least 2 characters.' });
    }
    if (rawPhone && !normalizedPhone) {
      return res.status(400).json({ error: 'Please enter a valid 10 to 15 digit recovery phone number.' });
    }
    if (!newPassword || newPassword.length < 4) {
      return res.status(400).json({ error: 'Admin password must be at least 4 characters.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ error: 'New password and confirm password do not match.' });
    }

    const [storedHash, storedAdminName] = await Promise.all([
      getStoredAdminPasswordHash(),
      getStoredAdminName()
    ]);

    if (storedHash && storedAdminName) {
      if (!currentPassword || !verifyAdminPassword(currentPassword, storedHash)) {
        return res.status(401).json({ error: 'Current admin password is incorrect.' });
      }
      await setStoredAdminPasswordHash(hashAdminPassword(newPassword));
      if (adminName) await setStoredAdminName(adminName);
      if (normalizedPhone) await setStoredAdminPhone(normalizedPhone);
      const [savedName, savedPhone] = await Promise.all([
        getStoredAdminName(),
        getStoredAdminPhone()
      ]);
      return res.json({
        passwordConfigured: true,
        adminName: savedName,
        phoneConfigured: Boolean(savedPhone),
        maskedPhone: maskPhoneNumber(savedPhone),
        message: 'Admin details updated successfully.'
      });
    }

    if (!adminName || adminName.length < 2) {
      return res.status(400).json({ error: 'Please enter an Admin Name (at least 2 characters).' });
    }

    await setStoredAdminPasswordHash(hashAdminPassword(newPassword));
    await setStoredAdminName(adminName);
    if (normalizedPhone) await setStoredAdminPhone(normalizedPhone);
    const [savedName, savedPhone] = await Promise.all([
      getStoredAdminName(),
      getStoredAdminPhone()
    ]);
    const token = createAdminToken('admin');
    return res.status(201).json({
      authorized: true,
      passwordConfigured: true,
      adminName: savedName,
      phoneConfigured: Boolean(savedPhone),
      maskedPhone: maskPhoneNumber(savedPhone),
      token,
      message: 'Admin credentials saved successfully.'
    });
  } catch (error) {
    return next(error);
  }
});

app.post('/api/admin/forgot-password', async (req, res, next) => {
  try {
    const rawPhone = normalizeString(req.body?.phone_number);
    const normalizedInput = normalizePhoneNumber(rawPhone);
    if (!normalizedInput) {
      return res.status(400).json({ error: 'Please enter a valid phone number.' });
    }

    const [storedHash, storedAdminName, storedPhone] = await Promise.all([
      getStoredAdminPasswordHash(),
      getStoredAdminName(),
      getStoredAdminPhone()
    ]);

    if (!storedHash || !storedAdminName) {
      return res.status(400).json({
        error: 'Admin credentials have not been set up yet.'
      });
    }
    if (!storedPhone) {
      return res.status(400).json({
        error: 'No Admin recovery phone number is registered yet. Please sign in and save your phone number in Settings.'
      });
    }
    if (!phonesMatch(normalizedInput, storedPhone)) {
      return res.status(401).json({
        error: 'Entered phone number does not match the registered Admin phone number.'
      });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const otpPayload = JSON.stringify({
      otp_hash: hashAdminPassword(otp),
      expires_at: Date.now() + 10 * 60 * 1000,
      attempts: 0
    });
    await setAppSetting('admin_reset_otp', otpPayload);

    const smsResult = await sendResetSms(storedPhone, otp);
    if (!smsResult.ok) {
      await pool.query(`DELETE FROM app_settings WHERE setting_key = 'admin_reset_otp';`);
      return res.status(smsResult.status || 503).json({ error: smsResult.error });
    }

    return res.json({
      message: `6-digit reset OTP sent via SMS to ${maskPhoneNumber(storedPhone)}.`,
      maskedPhone: maskPhoneNumber(storedPhone),
      expiresInMinutes: 10
    });
  } catch (error) {
    return next(error);
  }
});

app.post('/api/admin/reset-password', async (req, res, next) => {
  try {
    const rawPhone = normalizeString(req.body?.phone_number);
    const normalizedInput = normalizePhoneNumber(rawPhone);
    const otp = normalizeString(req.body?.otp);
    const newPassword = normalizeString(req.body?.new_password);
    const confirmPassword = normalizeString(req.body?.confirm_password);

    if (!normalizedInput) {
      return res.status(400).json({ error: 'Please enter a valid phone number.' });
    }
    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({ error: 'Please enter the 6-digit OTP sent to your phone.' });
    }
    if (!newPassword || newPassword.length < 4) {
      return res.status(400).json({ error: 'New password must be at least 4 characters.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ error: 'New password and confirm password do not match.' });
    }

    const storedPhone = await getStoredAdminPhone();
    if (!storedPhone || !phonesMatch(normalizedInput, storedPhone)) {
      return res.status(401).json({
        error: 'Phone number does not match the registered Admin phone number.'
      });
    }

    const rawOtpRecord = await getAppSetting('admin_reset_otp');
    if (!rawOtpRecord) {
      return res.status(400).json({ error: 'No active OTP found. Please request a new SMS OTP.' });
    }

    let otpRecord;
    try {
      otpRecord = JSON.parse(rawOtpRecord);
    } catch {
      return res.status(400).json({ error: 'Invalid OTP state. Please request a new SMS OTP.' });
    }

    if (!otpRecord || Date.now() > Number(otpRecord.expires_at || 0)) {
      await pool.query(`DELETE FROM app_settings WHERE setting_key = 'admin_reset_otp';`);
      return res.status(400).json({ error: 'OTP has expired. Please request a new SMS OTP.' });
    }

    const attempts = Number(otpRecord.attempts || 0);
    if (attempts >= 5) {
      await pool.query(`DELETE FROM app_settings WHERE setting_key = 'admin_reset_otp';`);
      return res.status(429).json({ error: 'Too many invalid OTP attempts. Please request a new SMS OTP.' });
    }

    if (!verifyAdminPassword(otp, otpRecord.otp_hash)) {
      await setAppSetting(
        'admin_reset_otp',
        JSON.stringify({ ...otpRecord, attempts: attempts + 1 })
      );
      return res.status(401).json({ error: 'Incorrect OTP code.' });
    }

    await setStoredAdminPasswordHash(hashAdminPassword(newPassword));
    await pool.query(`DELETE FROM app_settings WHERE setting_key = 'admin_reset_otp';`);

    return res.json({
      message: 'Admin password reset successfully. You can now log in with your new password.'
    });
  } catch (error) {
    return next(error);
  }
});

/* ---------------- Conference Routes (Existing Module Preserved) ---------------- */

app.get('/api/conferences', async (req, res, next) => {
  try {
    const search = normalizeString(req.query.search);
    const filter = normalizeString(req.query.filter).toLowerCase();
    const { sql, params } = buildFilterQuery(search, filter);

    const [conferencesResult, stats] = await Promise.all([
      pool.query(sql, params),
      fetchDashboardStats()
    ]);

    res.json({
      conferences: conferencesResult.rows,
      stats
    });
  } catch (error) {
    next(error);
  }
});

app.get('/api/conferences/:id', async (req, res, next) => {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Invalid conference ID.' });
    }

    const { rows } = await pool.query('SELECT * FROM conferences WHERE id = $1;', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Conference record not found.' });
    }

    return res.json({ conference: rows[0] });
  } catch (error) {
    return next(error);
  }
});

app.post('/api/conferences', async (req, res, next) => {
  try {
    const { data, error } = validateConferencePayload(req.body);
    if (error) {
      return res.status(400).json({ error });
    }

    const insertQuery = `
      INSERT INTO conferences (
        conference_name,
        conference_date,
        title_no_pdf,
        title_no_conference,
        title,
        author_name,
        payment_status,
        acceptance_mail_link,
        certificate_link,
        ieee_xplore_online_link,
        ieee_xplore_pdf_link,
        indexed_scopus_link
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *;
    `;

    const values = [
      data.conference_name,
      data.conference_date,
      data.title_no_pdf,
      data.title_no_conference,
      data.title,
      data.author_name,
      data.payment_status,
      data.acceptance_mail_link,
      data.certificate_link,
      data.ieee_xplore_online_link,
      data.ieee_xplore_pdf_link,
      data.indexed_scopus_link
    ];

    const { rows } = await pool.query(insertQuery, values);
    const syncClient = await pool.connect();
    try {
      await syncClient.query('BEGIN');
      await syncAuthorsFromConferences(syncClient);
      await syncClient.query('COMMIT');
    } catch (syncErr) {
      await syncClient.query('ROLLBACK');
      throw syncErr;
    } finally {
      syncClient.release();
    }
    const stats = await fetchDashboardStats();

    return res.status(201).json({
      message: 'Conference record created successfully.',
      conference: rows[0],
      stats
    });
  } catch (error) {
    return next(error);
  }
});

app.put('/api/conferences/:id', async (req, res, next) => {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Invalid conference ID.' });
    }

    const { data, error } = validateConferencePayload(req.body);
    if (error) {
      return res.status(400).json({ error });
    }

    const updateQuery = `
      UPDATE conferences
      SET
        conference_name = $1,
        conference_date = $2,
        title_no_pdf = $3,
        title_no_conference = $4,
        title = $5,
        author_name = $6,
        payment_status = $7,
        acceptance_mail_link = $8,
        certificate_link = $9,
        ieee_xplore_online_link = $10,
        ieee_xplore_pdf_link = $11,
        indexed_scopus_link = $12,
        updated_at = NOW()
      WHERE id = $13
      RETURNING *;
    `;

    const values = [
      data.conference_name,
      data.conference_date,
      data.title_no_pdf,
      data.title_no_conference,
      data.title,
      data.author_name,
      data.payment_status,
      data.acceptance_mail_link,
      data.certificate_link,
      data.ieee_xplore_online_link,
      data.ieee_xplore_pdf_link,
      data.indexed_scopus_link,
      id
    ];

    const { rows } = await pool.query(updateQuery, values);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Conference record not found.' });
    }

    const syncClient = await pool.connect();
    try {
      await syncClient.query('BEGIN');
      await syncAuthorsFromConferences(syncClient);
      await syncClient.query('COMMIT');
    } catch (syncErr) {
      await syncClient.query('ROLLBACK');
      throw syncErr;
    } finally {
      syncClient.release();
    }

    const stats = await fetchDashboardStats();
    return res.json({
      message: 'Conference record updated successfully.',
      conference: rows[0],
      stats
    });
  } catch (error) {
    return next(error);
  }
});

app.patch('/api/conferences/:id/payment', async (req, res, next) => {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Invalid conference ID.' });
    }

    const payment_status = normalizeString(req.body?.payment_status);
    if (!ALLOWED_CONFERENCE_PAYMENTS.includes(payment_status)) {
      return res.status(400).json({
        error: `Payment Status must be one of: ${ALLOWED_CONFERENCE_PAYMENTS.join(', ')}.`
      });
    }

    const { rows } = await pool.query(
      `UPDATE conferences
       SET payment_status = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING *;`,
      [payment_status, id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Conference record not found.' });
    }

    return res.json({
      message: `Payment status updated to ${payment_status}.`,
      conference: rows[0]
    });
  } catch (error) {
    return next(error);
  }
});

app.post('/api/conferences/:id/sync-payment', async (req, res, next) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Invalid conference ID.' });
  }

  const client = await pool.connect();
  try {
    const confRes = await client.query(
      'SELECT id, conference_name, author_name FROM conferences WHERE id = $1;',
      [id]
    );
    if (confRes.rows.length === 0) {
      return res.status(404).json({ error: 'Conference record not found.' });
    }

    const rawAuthorText = normalizeString(confRes.rows[0].author_name);
    const parsedNames = [];
    const seen = new Set();

    if (rawAuthorText) {
      rawAuthorText
        .split(/\s*(?:,|;|&|\band\b)\s*/i)
        .map((n) => n.trim())
        .filter(Boolean)
        .forEach((name) => {
          const key = name.toLowerCase();
          if (!seen.has(key)) {
            seen.add(key);
            parsedNames.push(name);
          }
        });
    }

    await client.query('BEGIN');
    const syncedAuthors = [];

    for (const name of parsedNames) {
      const existing = await client.query(
        'SELECT id, author_name FROM authors WHERE LOWER(TRIM(author_name)) = LOWER($1) LIMIT 1;',
        [name]
      );

      if (existing.rows.length > 0) {
        syncedAuthors.push(existing.rows[0]);
      } else {
        const inserted = await client.query(
          'INSERT INTO authors (author_name, email) VALUES ($1, $2) RETURNING id, author_name;',
          [name, '']
        );
        const authorId = inserted.rows[0].id;
        await client.query('UPDATE authors SET author_code = $1 WHERE id = $2;', [
          formatAuthorCode(authorId),
          authorId
        ]);
        await recalculateAuthorPayment(client, authorId, 0);
        syncedAuthors.push(inserted.rows[0]);
      }
    }

    await client.query('COMMIT');
    return res.json({ synced_authors: syncedAuthors });
  } catch (error) {
    await client.query('ROLLBACK');
    return next(error);
  } finally {
    client.release();
  }
});

app.delete('/api/conferences/:id', async (req, res, next) => {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Invalid conference ID.' });
    }

    const { rows } = await pool.query(
      'DELETE FROM conferences WHERE id = $1 RETURNING id;',
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Conference record not found.' });
    }

    const syncClient = await pool.connect();
    try {
      await syncClient.query('BEGIN');
      await syncAuthorsFromConferences(syncClient);
      await syncClient.query('COMMIT');
    } catch (syncErr) {
      await syncClient.query('ROLLBACK');
      throw syncErr;
    } finally {
      syncClient.release();
    }

    const stats = await fetchDashboardStats();
    return res.json({
      message: 'Conference record deleted successfully.',
      id: rows[0].id,
      stats
    });
  } catch (error) {
    return next(error);
  }
});

/* ---------------- Authors & Payment Management Routes ---------------- */

app.get('/api/authors', async (req, res, next) => {
  try {
    const search = normalizeString(req.query.search);
    const params = [];
    let whereClause = '';

    if (search) {
      params.push(`%${search}%`);
      whereClause = `WHERE a.author_name ILIKE $1 OR COALESCE(a.author_code, '') ILIKE $1 OR COALESCE(a.email, '') ILIKE $1`;
    }

    const { rows } = await pool.query(
      `SELECT
         a.id,
         a.author_name,
         a.email,
         (COALESCE(a.password_hash, '') <> '') AS password_set,
         COALESCE((
           SELECT STRING_AGG(DISTINCT NULLIF(TRIM(c.title_no_pdf), ''), ', ')
           FROM conferences c
           WHERE EXISTS (
             SELECT 1
             FROM regexp_split_to_table(COALESCE(c.author_name, ''), '\\s*(?:,|;|&|\\band\\b)\\s*', 'i') AS sn
             WHERE LOWER(TRIM(sn)) = LOWER(TRIM(a.author_name))
           )
         ), '') AS title_no_pdf,
         COALESCE((
           SELECT STRING_AGG(DISTINCT NULLIF(TRIM(c.title_no_conference), ''), ', ')
           FROM conferences c
           WHERE EXISTS (
             SELECT 1
             FROM regexp_split_to_table(COALESCE(c.author_name, ''), '\\s*(?:,|;|&|\\band\\b)\\s*', 'i') AS sn
             WHERE LOWER(TRIM(sn)) = LOWER(TRIM(a.author_name))
           )
         ), '') AS title_no_conference,
         a.created_at,
         COALESCE(ap.total_amount, 0)::float8 AS total_amount,
         COALESCE(ap.paid_amount, 0)::float8 AS paid_amount,
         COALESCE(ap.pending_amount, 0)::float8 AS pending_amount,
         COALESCE(ap.payment_status, 'Pending') AS payment_status
       FROM authors a
       LEFT JOIN author_payments ap ON ap.author_id = a.id
       ${whereClause}
       ORDER BY a.id ASC;`,
      params
    );

    res.json({ authors: rows });
  } catch (error) {
    next(error);
  }
});

app.put('/api/authors/:authorId/details', async (req, res, next) => {
  try {
    const authorId = parsePositiveId(req.params.authorId);
    if (!authorId) {
      return res.status(400).json({ error: 'Invalid Author ID.' });
    }

    const email = normalizeString(req.body?.email);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid original email ID.' });
    }
    if (email.length > 255) {
      return res.status(400).json({ error: 'Email ID must not exceed 255 characters.' });
    }

    const password = normalizeString(req.body?.password);
    const confirmPassword = normalizeString(req.body?.confirm_password);
    if (password) {
      if (password.length < 4) {
        return res.status(400).json({ error: 'Password must be at least 4 characters.' });
      }
      if (password !== confirmPassword) {
        return res.status(400).json({ error: 'Password and confirm password do not match.' });
      }
    }

    const existingRes = await pool.query(
      'SELECT id, author_name, email, password_hash FROM authors WHERE id = $1 LIMIT 1;',
      [authorId]
    );
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: 'Author not found.' });
    }

    const nextPasswordHash = password
      ? hashAdminPassword(password)
      : existingRes.rows[0].password_hash || '';

    const { rows } = await pool.query(
      `UPDATE authors
       SET email = $1,
           password_hash = $2
       WHERE id = $3
       RETURNING id, author_name, email, (COALESCE(password_hash, '') <> '') AS password_set, created_at;`,
      [email, nextPasswordHash, authorId]
    );

    return res.json({
      message: `Author details saved for ${rows[0].author_name}.`,
      author: rows[0]
    });
  } catch (error) {
    return next(error);
  }
});

app.post('/api/authors', requireAdminAuth, async (req, res, next) => {
  const { data, error } = validateNewAuthorPayload(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const authorRes = await client.query(
      `INSERT INTO authors (author_name, email) VALUES ($1, $2) RETURNING id, author_name, email, created_at;`,
      [data.author_name, data.email]
    );
    const authorId = authorRes.rows[0].id;
    const authorCode = formatAuthorCode(authorId);
    await client.query(`UPDATE authors SET author_code = $1 WHERE id = $2;`, [authorCode, authorId]);

    await recalculateAuthorPayment(client, authorId, data.total_amount);
    await client.query('COMMIT');

    const detail = await fetchAuthorPaymentDetail(authorId);
    const summary = await fetchPaymentsSummary();
    return res.status(201).json({
      message: `Author ${data.author_name} added (${authorCode}).`,
      author: detail,
      summary
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
});

app.get('/api/payments/summary', async (_req, res, next) => {
  try {
    const summary = await fetchPaymentsSummary();
    res.json({ summary });
  } catch (error) {
    next(error);
  }
});

app.get('/api/payments', async (req, res, next) => {
  try {
    const search = normalizeString(req.query.search);
    const status = normalizeString(req.query.status);
    const date = normalizeString(req.query.date);
    const sort = normalizeString(req.query.sort);

    const { sql, params } = buildAuthorPaymentsQuery({ search, status, date, sort });
    const [paymentsRes, summary] = await Promise.all([
      pool.query(sql, params),
      fetchPaymentsSummary()
    ]);

    res.json({
      payments: paymentsRes.rows,
      summary
    });
  } catch (error) {
    next(error);
  }
});

app.get('/api/payments/:authorId/history', async (req, res, next) => {
  try {
    const authorId = parsePositiveId(req.params.authorId);
    if (!authorId) {
      return res.status(400).json({ error: 'Invalid Author ID.' });
    }

    const author = await fetchAuthorPaymentDetail(authorId);
    if (!author) {
      return res.status(404).json({ error: 'Author not found.' });
    }

    const { rows } = await pool.query(
      `SELECT
         pt.id,
         pt.author_id,
         pt.transaction_id,
         pt.payment_amount::float8 AS payment_amount,
         pt.payment_method,
         pt.payment_date,
         pt.remarks,
         pt.created_at
       FROM payment_transactions pt
       WHERE pt.author_id = $1
       ORDER BY pt.payment_date DESC, pt.id DESC;`,
      [authorId]
    );

    const history = rows.map((txn) => ({
      ...txn,
      payment_status: author.payment_status
    }));

    return res.json({ author, history });
  } catch (error) {
    return next(error);
  }
});

app.get('/api/payments/:authorId', async (req, res, next) => {
  try {
    const authorId = parsePositiveId(req.params.authorId);
    if (!authorId) {
      return res.status(400).json({ error: 'Invalid Author ID.' });
    }

    const payment = await fetchAuthorPaymentDetail(authorId);
    if (!payment) {
      return res.status(404).json({ error: 'Author payment record not found.' });
    }

    return res.json({ payment });
  } catch (error) {
    return next(error);
  }
});

app.post('/api/payments', requireAdminAuth, async (req, res, next) => {
  const { data, error } = validateRecordPaymentPayload(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const authorCheck = await client.query(
      `SELECT a.id, a.author_name, COALESCE(ap.total_amount, 0)::float8 AS total_amount
       FROM authors a
       LEFT JOIN author_payments ap ON ap.author_id = a.id
       WHERE a.id = $1 FOR UPDATE OF a;`,
      [data.author_id]
    );
    if (authorCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Selected author not found.' });
    }

    const dupCheck = await client.query(
      `SELECT id FROM payment_transactions WHERE LOWER(transaction_id) = LOWER($1);`,
      [data.transaction_id]
    );
    if (dupCheck.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        error: `Transaction ID "${data.transaction_id}" already exists. Please use a unique Transaction ID.`
      });
    }

    const txnRes = await client.query(
      `INSERT INTO payment_transactions (
        author_id, transaction_id, payment_amount, payment_method, payment_date, remarks
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *;`,
      [
        data.author_id,
        data.transaction_id,
        data.payment_amount,
        data.payment_method,
        data.payment_date,
        data.remarks
      ]
    );

    const effectiveTotal =
      data.total_amount !== null
        ? data.total_amount
        : Number(authorCheck.rows[0].total_amount || 0);

    await recalculateAuthorPayment(client, data.author_id, effectiveTotal);
    await client.query('COMMIT');

    const [payment, summary] = await Promise.all([
      fetchAuthorPaymentDetail(data.author_id),
      fetchPaymentsSummary()
    ]);

    return res.status(201).json({
      message: `Payment of ₹${data.payment_amount.toFixed(2)} recorded for ${authorCheck.rows[0].author_name}.`,
      transaction: txnRes.rows[0],
      payment,
      summary
    });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Duplicate Transaction ID detected.' });
    }
    return next(err);
  } finally {
    client.release();
  }
});

app.put('/api/payments/:authorId', requireAdminAuth, async (req, res, next) => {
  const authorId = parsePositiveId(req.params.authorId);
  if (!authorId) {
    return res.status(400).json({ error: 'Invalid Author ID.' });
  }

  const { data, error } = validateUpdateAuthorPaymentPayload(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const authorRes = await client.query(
      `SELECT id, author_name FROM authors WHERE id = $1 FOR UPDATE;`,
      [authorId]
    );
    if (authorRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Author not found.' });
    }

    if (data.status_only) {
      await client.query(
        `INSERT INTO author_payments (author_id, total_amount, paid_amount, pending_amount, payment_status, updated_at)
         VALUES ($1, 0, 0, 0, $2, NOW())
         ON CONFLICT (author_id)
         DO UPDATE SET payment_status = EXCLUDED.payment_status, updated_at = NOW();`,
        [authorId, data.payment_status]
      );
      await client.query('COMMIT');

      const [payment, summary] = await Promise.all([
        fetchAuthorPaymentDetail(authorId),
        fetchPaymentsSummary()
      ]);

      return res.json({
        message: `Payment status updated to ${data.payment_status} for ${authorRes.rows[0].author_name}.`,
        payment,
        summary
      });
    }

    if (data.new_payment_amount > 0) {
      const dupCheck = await client.query(
        `SELECT id FROM payment_transactions WHERE LOWER(transaction_id) = LOWER($1);`,
        [data.transaction_id]
      );
      if (dupCheck.rows.length > 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          error: `Transaction ID "${data.transaction_id}" already exists.`
        });
      }

      await client.query(
        `INSERT INTO payment_transactions (
          author_id, transaction_id, payment_amount, payment_method, payment_date, remarks
        ) VALUES ($1, $2, $3, $4, $5, $6);`,
        [
          authorId,
          data.transaction_id,
          data.new_payment_amount,
          data.payment_method,
          data.payment_date,
          data.remarks
        ]
      );
    }

    await recalculateAuthorPayment(client, authorId, data.total_amount);

    const updatedPaymentRes = await client.query(
      `SELECT paid_amount::float8 AS paid_amount, total_amount::float8 AS total_amount, payment_status
       FROM author_payments WHERE author_id = $1;`,
      [authorId]
    );
    const current = updatedPaymentRes.rows[0];
    if (
      data.payment_status === 'Paid' &&
      (current.total_amount <= 0 || current.paid_amount < current.total_amount)
    ) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: 'To mark status as Paid, manually enter Total Amount and New Payment Amount covering the balance.'
      });
    }

    await client.query('COMMIT');

    const [payment, summary] = await Promise.all([
      fetchAuthorPaymentDetail(authorId),
      fetchPaymentsSummary()
    ]);

    return res.json({
      message: `Payment details updated for ${authorRes.rows[0].author_name}.`,
      payment,
      summary
    });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Duplicate Transaction ID detected.' });
    }
    return next(err);
  } finally {
    client.release();
  }
});

app.delete('/api/payments/transactions/:transactionRecordId', requireAdminAuth, async (req, res, next) => {
  const txnRecordId = parsePositiveId(req.params.transactionRecordId);
  if (!txnRecordId) {
    return res.status(400).json({ error: 'Invalid transaction record ID.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const deleted = await client.query(
      `DELETE FROM payment_transactions WHERE id = $1 RETURNING id, author_id, transaction_id;`,
      [txnRecordId]
    );
    if (deleted.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Payment transaction not found.' });
    }

    const authorId = deleted.rows[0].author_id;
    await recalculateAuthorPayment(client, authorId);
    await client.query('COMMIT');

    const [payment, summary] = await Promise.all([
      fetchAuthorPaymentDetail(authorId),
      fetchPaymentsSummary()
    ]);

    return res.json({
      message: `Transaction ${deleted.rows[0].transaction_id} deleted.`,
      payment,
      summary
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
});

app.delete('/api/payments/:authorId', requireAdminAuth, async (req, res, next) => {
  const authorId = parsePositiveId(req.params.authorId);
  if (!authorId) {
    return res.status(400).json({ error: 'Invalid Author ID.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const authorCheck = await client.query(`SELECT id, author_name FROM authors WHERE id = $1;`, [authorId]);
    if (authorCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Author not found.' });
    }

    // Clear all payment transactions and reset author payment record (or remove payment record)
    await client.query(`DELETE FROM payment_transactions WHERE author_id = $1;`, [authorId]);
    await recalculateAuthorPayment(client, authorId);
    await client.query('COMMIT');

    const [payment, summary] = await Promise.all([
      fetchAuthorPaymentDetail(authorId),
      fetchPaymentsSummary()
    ]);

    return res.json({
      message: `Payment records cleared for ${authorCheck.rows[0].author_name}.`,
      payment,
      summary
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Serve decoupled frontend static bundle
const frontendDir = path.resolve(__dirname, '../frontend');
if (fs.existsSync(path.join(frontendDir, 'index.html'))) {
  app.use(
    express.static(frontendDir, {
      etag: false,
      lastModified: false,
      setHeaders: (res) => {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      }
    })
  );
  app.get('*', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.sendFile(path.join(frontendDir, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  console.error('Server error:', err);
  if (err.message === 'Origin not allowed by CORS policy') {
    return res.status(403).json({ error: err.message });
  }
  return res.status(500).json({
    error: 'Internal server error. Please check server logs and database connectivity.'
  });
});

async function startServer() {
  try {
    await ensureDatabaseTable();
    const server = app.listen(PORT, () => {
      console.log(`AuthorHub Dashboard API listening on port ${PORT}`);
    });

    const shutdown = async () => {
      console.log('Shutting down server...');
      server.close(async () => {
        await pool.end();
        process.exit(0);
      });
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (error) {
    console.error('Failed to initialize database or start server:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = {
  app,
  pool,
  ensureDatabaseTable,
  validateConferencePayload,
  buildFilterQuery,
  computePaymentStatus,
  validateNewAuthorPayload,
  validateRecordPaymentPayload,
  validateUpdateAuthorPaymentPayload,
  hashAdminPassword,
  verifyAdminPassword,
  normalizePhoneNumber,
  phonesMatch,
  createAdminToken,
  verifyAdminToken
};
