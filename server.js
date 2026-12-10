import "dotenv/config";
import bcrypt from "bcryptjs";
import { createHash, randomBytes, timingSafeEqual } from "crypto";
import express from "express";
import rateLimit from "express-rate-limit";
import session from "express-session";
import fs from "fs";
import mysql from "mysql2/promise";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProduction =
  process.env.NODE_ENV === "production" ||
  process.env.npm_lifecycle_event === "start";
const DEFAULT_PORT = 3000;
const DEFAULT_DB_PORT = 3307;
const DB_RETRY_MS = 5000;
const ALLOWED_TIME_SLOTS = new Set([
  "10:00 AM",
  "11:00 AM",
  "12:30 PM",
  "02:00 PM",
  "04:00 PM",
  "05:30 PM",
]);
const MAX_DB_RETRIES = 3;
const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  (isProduction ? null : randomBytes(32).toString("hex"));

if (!SESSION_SECRET) {
  throw new Error("SESSION_SECRET is required in production.");
}
const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const LOGIN_LOCKOUT_MS = 15 * 60 * 1000;

function parsePort(value, fallback) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 65535
    ? parsed
    : fallback;
}

const PORT = parsePort(process.env.PORT, DEFAULT_PORT);
const DB_CONFIG = {
  host: process.env.DB_HOST || "127.0.0.1",
  port: parsePort(process.env.DB_PORT, DEFAULT_DB_PORT),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASS ?? "",
  database: process.env.DB_NAME || "beauty",
};

const IMAGE_URL_MAP = {
  "glow-facial.jpg": "/src/assets/images/treatment_glow_facial_1796873989333.jpg",
  "lift-define.jpg": "/src/assets/images/treatment_lift_define_1796873989433.jpg",
  "reset-ritual.jpg": "/src/assets/images/treatment_reset_ritual_1796873988442.jpg",
  "facial.png": "/src/assets/images/clinic_consultation_portrait_1795286353396.jpg",
  "antiaging.png": "/src/assets/images/hero_model_portrait_1795287223415.jpg",
  "hairspa.png": "/src/assets/images/landing_hero_spa_1795286352806.jpg",
  "bridalmakeup.png": "/src/assets/images/editorial_skin_ritual_1795286353293.jpg",
  "skin-ritual.jpg": "/src/assets/images/editorial_serum_collection_1795286353008.jpg",
  "cleanser.png": "/src/assets/images/editorial_serum_collection_1795286353008.jpg",
  "vitcserum.png": "/src/assets/images/editorial_skin_ritual_1795286353293.jpg",
  "barrier-cream.jpg": "/src/assets/images/product_barrier_cream_1796873990321.jpg",
  "botanical-mist.jpg": "/src/assets/images/product_botanical_mist_1796873991368.jpg",
  "eye-elixir.jpg": "/src/assets/images/product_eye_elixir_1796873991248.jpg",
  "pastel-collection.jpg": "/src/assets/images/treatment_reset_ritual_1796873988442.jpg",
  "clinic-portrait.jpg": "/src/assets/images/clinic_consultation_portrait_1795286353396.jpg",
  "glow-hero.png": "/src/assets/images/glow_hero_banner.png",
};

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function resolveAssetUrl(rawName, fallback) {
  if (!rawName) return fallback;
  const clean = String(rawName).trim();
  if (clean.startsWith("/") || clean.startsWith("http")) return clean;
  return IMAGE_URL_MAP[clean] || fallback;
}

function splitBenefits(rawBenefits) {
  if (!rawBenefits) return [];
  return String(rawBenefits)
    .split("|")
    .map((part) => part.trim())
    .filter(Boolean);
}

function getLocalDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isValidDateString(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function normalizeApiError(error, context) {
  if (error instanceof ApiError) {
    return { status: error.status, message: error.message };
  }
  console.error(`[GlowCare ${context}]`, error);
  return {
    status: 500,
    message: "The request could not be completed. Please try again.",
  };
}

function sendApiError(res, error, context) {
  const normalized = normalizeApiError(error, context);
  return res.status(normalized.status).json({ error: normalized.message });
}

let activePool = null;
let lastPoolFailureAt = 0;

async function closePool(pool) {
  if (!pool) return;
  try {
    await pool.end();
  } catch (error) {
    console.error("[GlowCare MySQL Pool Close]", error.message);
  }
}

async function getMysqlPool() {
  if (activePool) {
    try {
      await activePool.query("SELECT 1");
      return activePool;
    } catch (error) {
      console.error("[GlowCare MySQL Reconnect]", error.code || error.message);
      await closePool(activePool);
      activePool = null;
    }
  }

  if (Date.now() - lastPoolFailureAt < DB_RETRY_MS) {
    return null;
  }

  const portsToTry =
    DB_CONFIG.port === DEFAULT_DB_PORT ? [DEFAULT_DB_PORT, 3306] : [DB_CONFIG.port];

  let lastError = null;
  for (const port of portsToTry) {
    const candidate = mysql.createPool({
      ...DB_CONFIG,
      port,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      connectTimeout: 3000,
      enableKeepAlive: true,
      keepAliveInitialDelay: 10000,
      charset: "utf8mb4",
      timezone: "Z",
    });
    try {
      await candidate.query("SELECT 1");
      activePool = candidate;
      lastPoolFailureAt = 0;
      return activePool;
    } catch (error) {
      lastError = error;
      await closePool(candidate);
    }
  }

  lastPoolFailureAt = Date.now();
  console.error(
    "[GlowCare MySQL Unavailable]",
    lastError?.code || lastError?.message || "Unknown database error",
  );
  return null;
}

async function closeMysqlPool() {
  const pool = activePool;
  activePool = null;
  await closePool(pool);
}

class MysqlSessionStore extends session.Store {
  async get(sid, callback) {
    try {
      const pool = await getMysqlPool();
      if (!pool) {
        callback(null, null);
        return;
      }
      const [rows] = await pool.execute(
        "SELECT data FROM sessions WHERE session_id = ? AND expires > NOW() LIMIT 1",
        [sid],
      );
      if (rows.length === 0) {
        callback(null, null);
        return;
      }
      callback(null, JSON.parse(rows[0].data));
    } catch (error) {
      callback(error);
    }
  }

  async set(sid, sessionData, callback) {
    try {
      const pool = await getMysqlPool();
      if (!pool) {
        callback(new Error("Session database is unavailable."));
        return;
      }
      const expires = sessionData.cookie?.expires
        ? new Date(sessionData.cookie.expires)
        : new Date(Date.now() + SESSION_MAX_AGE_MS);
      await pool.execute(
        `INSERT INTO sessions (session_id, expires, data)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE expires = VALUES(expires), data = VALUES(data)`,
        [sid, expires, JSON.stringify(sessionData)],
      );
      callback(null);
    } catch (error) {
      callback(error);
    }
  }

  async destroy(sid, callback) {
    try {
      const pool = await getMysqlPool();
      if (pool) {
        await pool.execute("DELETE FROM sessions WHERE session_id = ?", [sid]);
      }
      callback(null);
    } catch (error) {
      callback(error);
    }
  }

  async touch(sid, sessionData, callback) {
    try {
      const pool = await getMysqlPool();
      if (!pool) {
        callback(null);
        return;
      }
      const expires = sessionData.cookie?.expires
        ? new Date(sessionData.cookie.expires)
        : new Date(Date.now() + SESSION_MAX_AGE_MS);
      await pool.execute(
        "UPDATE sessions SET expires = ? WHERE session_id = ?",
        [expires, sid],
      );
      callback(null);
    } catch (error) {
      callback(error);
    }
  }

  async pruneExpired() {
    const pool = await getMysqlPool();
    if (pool) {
      await pool.execute("DELETE FROM sessions WHERE expires <= NOW()");
    }
  }
}

async function fetchCatalogSnapshot(pool) {
  const [serviceRows] = await pool.execute(
    `SELECT id, service_name, category, description, benefits, duration_min, price, image_url
     FROM services
     WHERE is_available = 1
     ORDER BY id ASC`,
  );
  const [productRows] = await pool.execute(
    `SELECT id, product_name, category, description, benefits, price, stock, image_url
     FROM products
     ORDER BY id ASC`,
  );
  const [reviewRows] = await pool.execute(
    `SELECT f.id, f.service_id, f.product_id, f.username, f.rating, f.feedback_text,
            f.item_title, f.is_verified, f.is_sample,
            DATE_FORMAT(COALESCE(f.review_date, DATE(f.created_at)), '%Y-%m-%d') AS review_date,
            s.service_name, p.product_name
     FROM service_feedback f
     LEFT JOIN services s ON f.service_id = s.id
     LEFT JOIN products p ON f.product_id = p.id
     ORDER BY f.id DESC`,
  );

  const ratingTotals = new Map();
  for (const review of reviewRows) {
    const serviceId = Number(review.service_id);
    if (!Number.isInteger(serviceId) || serviceId <= 0) continue;
    const entry = ratingTotals.get(serviceId) || { sum: 0, count: 0 };
    entry.sum += Number(review.rating);
    entry.count += 1;
    ratingTotals.set(serviceId, entry);
  }

  return {
    treatments: serviceRows.map((row) => ({
      id: Number(row.id),
      name: row.service_name,
      category: row.category || "",
      durationMin: Number(row.duration_min),
      price: Number(row.price),
      image: resolveAssetUrl(
        row.image_url,
        "/src/assets/images/treatment_glow_facial_1796873989333.jpg",
      ),
      description: row.description || "",
      benefits: splitBenefits(row.benefits),
      rating: ratingTotals.has(Number(row.id))
        ? (
            ratingTotals.get(Number(row.id)).sum /
            ratingTotals.get(Number(row.id)).count
          ).toFixed(1)
        : "0.0",
    })),
    products: productRows.map((row) => ({
      id: Number(row.id),
      name: row.product_name,
      category: row.category || "",
      price: Number(row.price),
      stock: Number(row.stock),
      image: resolveAssetUrl(
        row.image_url,
        "/src/assets/images/product_barrier_cream_1796873990321.jpg",
      ),
      description: row.description || "",
      benefits: splitBenefits(row.benefits),
    })),
    reviews: reviewRows.map((row) => ({
      id: Number(row.id),
      reviewer: row.username,
      rating: Number(row.rating),
      text: row.feedback_text,
      itemTitle:
        row.item_title || row.service_name || row.product_name || "",
      isVerified: Number(row.is_verified) === 1,
      isSample: Number(row.is_sample) === 1,
      reviewDate: row.review_date || "",
    })),
  };
}

async function fetchAccountSnapshot(pool, userId) {
  const [bookingRows] = await pool.execute(
    `SELECT a.id, s.service_name, DATE_FORMAT(a.appointment_date, '%Y-%m-%d') AS appointment_date,
            a.appointment_time, a.status, a.payment_status, s.price, a.notes
     FROM appointments a
     JOIN services s ON a.service_id = s.id
     WHERE a.user_id = ?
     ORDER BY a.id DESC
     LIMIT 30`,
    [userId],
  );
  const [orderRows] = await pool.execute(
    `SELECT o.id, o.total_amount, o.status,
            DATE_FORMAT(o.created_at, '%Y-%m-%d') AS order_date
     FROM orders o
     WHERE o.user_id = ?
     ORDER BY o.id DESC
     LIMIT 20`,
    [userId],
  );
  const [orderItemRows] = await pool.execute(
    `SELECT oi.order_id, oi.item_name, oi.quantity, oi.unit_price
     FROM order_items oi
     JOIN orders o ON o.id = oi.order_id
     WHERE o.user_id = ?
     ORDER BY oi.id ASC`,
    [userId],
  );
  const [logRows] = await pool.execute(
    `SELECT id, DATE_FORMAT(log_date, '%Y-%m-%d') AS log_date,
            treatment_name, notes, recommendations
     FROM skin_logs
     WHERE user_id = ?
     ORDER BY log_date DESC, id DESC
     LIMIT 20`,
    [userId],
  );
  const [userRows] = await pool.execute(
    "SELECT id, name, username, email, role FROM users WHERE id = ? LIMIT 1",
    [userId],
  );

  const itemsByOrder = new Map();
  for (const item of orderItemRows) {
    const list = itemsByOrder.get(item.order_id) || [];
    list.push({
      name: item.item_name,
      qty: Number(item.quantity),
      price: Number(item.unit_price),
    });
    itemsByOrder.set(item.order_id, list);
  }

  return {
    user:
      userRows.length > 0
        ? {
            id: Number(userRows[0].id),
            name: userRows[0].name,
            username: userRows[0].username,
            email: userRows[0].email,
            role: userRows[0].role,
          }
        : null,
    bookings: bookingRows.map((row) => ({
      id: Number(row.id),
      serviceName: row.service_name,
      date: row.appointment_date,
      timeSlot: row.appointment_time,
      status: row.status,
      paymentStatus: row.payment_status,
      price: Number(row.price),
      notes: row.notes || "",
    })),
    orders: orderRows.map((row) => ({
      id: Number(row.id),
      totalAmount: Number(row.total_amount),
      status: row.status,
      date: row.order_date,
      items: itemsByOrder.get(row.id) || [],
    })),
    skinLogs: logRows.map((row) => ({
      id: Number(row.id),
      date: row.log_date,
      title: row.treatment_name || "",
      notes: row.notes,
      rec: row.recommendations || "",
    })),
  };
}

function parsePositiveInteger(value) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function parseRating(value) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 5 ? parsed : null;
}

function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function isValidEmail(value) {
  const email = normalizeEmail(value);
  return (
    email.length <= 160 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) &&
    !email.includes("..")
  );
}

function isValidPassword(value) {
  const password = String(value || "");
  return (
    password.length >= 8 &&
    password.length <= 128 &&
    /[a-z]/.test(password) &&
    /[A-Z]/.test(password) &&
    /\d/.test(password)
  );
}

function isValidName(value) {
  const name = String(value || "").trim();
  return name.length >= 2 && name.length <= 120;
}

function isValidUsername(value) {
  const username = String(value || "").trim();
  return (
    username.length >= 3 &&
    username.length <= 80 &&
    /^[a-zA-Z0-9._-]+$/.test(username)
  );
}

function getRequestIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  const raw = Array.isArray(forwarded)
    ? forwarded[0]
    : String(forwarded || req.ip || "0.0.0.0").split(",")[0];
  return raw.trim().slice(0, 45);
}

async function checkLoginRateLimit(pool, email, ip) {
  const emailHash = createHash("sha256")
    .update(normalizeEmail(email))
    .digest("hex");
  const [rows] = await pool.execute(
    `SELECT attempts, last_attempt_at, locked_until
     FROM login_attempts
     WHERE ip_address = ? AND email_hash = ?
     LIMIT 1`,
    [ip, emailHash],
  );
  if (rows.length === 0) {
    return { allowed: true, retryAfterMinutes: 0 };
  }

  const row = rows[0];
  const lockedUntil = row.locked_until
    ? new Date(row.locked_until).getTime()
    : 0;
  if (lockedUntil > Date.now()) {
    return {
      allowed: false,
      retryAfterMinutes: Math.max(
        1,
        Math.ceil((lockedUntil - Date.now()) / 60000),
      ),
    };
  }

  const lastAttempt = row.last_attempt_at
    ? new Date(row.last_attempt_at).getTime()
    : 0;
  if (
    Number(row.attempts) >= 5 &&
    Date.now() - lastAttempt < LOGIN_LOCKOUT_MS
  ) {
    return {
      allowed: false,
      retryAfterMinutes: Math.max(
        1,
        Math.ceil((LOGIN_LOCKOUT_MS - (Date.now() - lastAttempt)) / 60000),
      ),
    };
  }

  return { allowed: true, retryAfterMinutes: 0 };
}

async function recordFailedLogin(pool, email, ip) {
  const emailHash = createHash("sha256")
    .update(normalizeEmail(email))
    .digest("hex");
  await pool.execute(
    `INSERT INTO login_attempts
     (ip_address, email_hash, attempts, last_attempt_at, locked_until)
     VALUES (?, ?, 1, NOW(), NULL)
     ON DUPLICATE KEY UPDATE
       attempts = IF(
         last_attempt_at < NOW() - INTERVAL 15 MINUTE,
         1,
         attempts + 1
       ),
       last_attempt_at = NOW(),
       locked_until = IF(
         IF(
           last_attempt_at < NOW() - INTERVAL 15 MINUTE,
           1,
           attempts + 1
         ) >= 5,
         NOW() + INTERVAL 15 MINUTE,
         NULL
       )`,
    [ip, emailHash],
  );
}

async function clearLoginAttempts(pool, email, ip) {
  const emailHash = createHash("sha256")
    .update(normalizeEmail(email))
    .digest("hex");
  await pool.execute(
    "DELETE FROM login_attempts WHERE ip_address = ? AND email_hash = ?",
    [ip, emailHash],
  );
}

function ensureCsrfToken(req) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = randomBytes(32).toString("hex");
  }
  return req.session.csrfToken;
}

function csrfProtection(req, res, next) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    return next();
  }
  const submitted = String(req.get("X-CSRF-Token") || "");
  const expected = String(req.session?.csrfToken || "");
  if (!submitted || !expected) {
    return next(new ApiError(403, "Your security session expired."));
  }
  const submittedBuffer = Buffer.from(submitted);
  const expectedBuffer = Buffer.from(expected);
  if (
    submittedBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(submittedBuffer, expectedBuffer)
  ) {
    return next(new ApiError(403, "Your security session expired."));
  }
  return next();
}

function regenerateSession(req) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

function saveSession(req) {
  return new Promise((resolve, reject) => {
    req.session.save((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

async function setAuthenticatedSession(req, user) {
  await regenerateSession(req);
  req.session.userId = Number(user.id);
  req.session.role = user.role;
  ensureCsrfToken(req);
  await saveSession(req);
}

async function requireAuth(req, res, next) {
  try {
    const userId = parsePositiveInteger(req.session?.userId);
    if (!userId) {
      throw new ApiError(401, "Please sign in to continue.");
    }
    const pool = await getMysqlPool();
    if (!pool) {
      throw new ApiError(503, "The local beauty database is unavailable.");
    }
    const [rows] = await pool.execute(
      "SELECT id, name, username, email, role FROM users WHERE id = ? LIMIT 1",
      [userId],
    );
    if (rows.length === 0) {
      await new Promise((resolve) => req.session.destroy(() => resolve()));
      throw new ApiError(401, "Your session is no longer valid.");
    }
    req.authUser = {
      id: Number(rows[0].id),
      name: rows[0].name,
      username: rows[0].username,
      email: rows[0].email,
      role: rows[0].role,
    };
    req.session.role = req.authUser.role;
    return next();
  } catch (error) {
    return next(error);
  }
}

function requireAdmin(req, res, next) {
  if (req.authUser?.role !== "admin") {
    return next(new ApiError(403, "Administrator access is required."));
  }
  return next();
}

function isRetryableDbError(error) {
  return (
    error?.code === "ER_LOCK_DEADLOCK" ||
    error?.code === "ER_LOCK_WAIT_TIMEOUT"
  );
}

function securityHeaders(req, res, next) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("X-Download-Options", "noopen");
  if (isProduction) {
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob:; connect-src 'self'; worker-src blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
    );
  }
  if (req.secure) {
    res.setHeader(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains",
    );
  }
  next();
}

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", process.env.TRUST_PROXY === "true" ? 1 : false);
app.use(securityHeaders);
app.use(express.json({ limit: "1mb" }));

const sessionStore = new MysqlSessionStore();
const sessionPruneInterval = setInterval(() => {
  sessionStore.pruneExpired().catch((error) => {
    console.error("[GlowCare Session Prune]", error.message);
  });
}, 15 * 60 * 1000);
sessionPruneInterval.unref();

app.use(
  session({
    name: "glowcare.sid",
    secret: SESSION_SECRET,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    proxy: process.env.TRUST_PROXY === "true",
    cookie: {
      httpOnly: true,
      secure: isProduction ? "auto" : false,
      sameSite: "strict",
      maxAge: SESSION_MAX_AGE_MS,
      path: "/",
    },
  }),
);

const apiMutationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    error: "Too many requests. Please wait before trying again.",
  },
});

app.use("/api", (req, res, next) => {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") {
    return next();
  }
  return apiMutationLimiter(req, res, next);
});

app.use("/api", csrfProtection);

app.get("/api/health", async (_req, res) => {
  try {
    const pool = await getMysqlPool();
    if (!pool) {
      return res.status(503).json({
        status: "unhealthy",
        database: "unavailable",
      });
    }
    return res.json({ status: "ok", database: "connected" });
  } catch (error) {
    return sendApiError(res, error, "Health");
  }
});

app.get("/api/auth/csrf", (req, res) => {
  return res.json({ csrfToken: ensureCsrfToken(req) });
});

app.post("/api/auth/register", async (req, res) => {
  try {
    const name = String(req.body?.name || "").trim();
    const username = String(req.body?.username || "").trim();
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password || "");
    const confirmPassword = String(req.body?.confirmPassword || "");

    if (!isValidName(name)) {
      throw new ApiError(400, "Please enter a valid full name.");
    }
    if (!isValidUsername(username)) {
      throw new ApiError(
        400,
        "Username must be 3-80 characters using letters, numbers, dots, underscores, or hyphens.",
      );
    }
    if (!isValidEmail(email)) {
      throw new ApiError(400, "Please enter a valid email address.");
    }
    if (!isValidPassword(password)) {
      throw new ApiError(
        400,
        "Password must be 8-128 characters with uppercase, lowercase, and a number.",
      );
    }
    if (password !== confirmPassword) {
      throw new ApiError(400, "Passwords do not match.");
    }

    const pool = await getMysqlPool();
    if (!pool) {
      throw new ApiError(503, "The local beauty database is unavailable.");
    }
    const [existing] = await pool.execute(
      "SELECT id FROM users WHERE email = ? OR username = ? LIMIT 1",
      [email, username],
    );
    if (existing.length > 0) {
      throw new ApiError(409, "An account already uses that email or username.");
    }

    const passwordHash = await bcrypt.hash(password, 12);
    let inserted;
    try {
      [inserted] = await pool.execute(
        `INSERT INTO users (name, username, email, password, role)
         VALUES (?, ?, ?, ?, 'user')`,
        [name, username, email, passwordHash],
      );
    } catch (error) {
      if (error?.code === "ER_DUP_ENTRY") {
        throw new ApiError(
          409,
          "An account already uses that email or username.",
        );
      }
      throw error;
    }

    const user = {
      id: Number(inserted.insertId),
      name,
      username,
      email,
      role: "user",
    };
    await setAuthenticatedSession(req, user);
    return res.status(201).json({
      user,
      csrfToken: ensureCsrfToken(req),
    });
  } catch (error) {
    return sendApiError(res, error, "Registration");
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password || "");
    if (!isValidEmail(email) || !password) {
      throw new ApiError(400, "Please enter a valid email and password.");
    }

    const pool = await getMysqlPool();
    if (!pool) {
      throw new ApiError(503, "The local beauty database is unavailable.");
    }
    const ip = getRequestIp(req);
    const rateLimitResult = await checkLoginRateLimit(pool, email, ip);
    if (!rateLimitResult.allowed) {
      throw new ApiError(
        429,
        `Too many unsuccessful attempts. Please wait ${rateLimitResult.retryAfterMinutes} minute(s).`,
      );
    }

    const [rows] = await pool.execute(
      `SELECT id, name, username, email, password, role
       FROM users
       WHERE email = ?
       LIMIT 1`,
      [email],
    );
    const validPassword =
      rows.length > 0 && (await bcrypt.compare(password, rows[0].password));
    if (!validPassword) {
      await recordFailedLogin(pool, email, ip);
      throw new ApiError(401, "Email or password is incorrect.");
    }

    await clearLoginAttempts(pool, email, ip);
    const user = {
      id: Number(rows[0].id),
      name: rows[0].name,
      username: rows[0].username,
      email: rows[0].email,
      role: rows[0].role,
    };
    await setAuthenticatedSession(req, user);
    return res.json({
      user,
      csrfToken: ensureCsrfToken(req),
    });
  } catch (error) {
    return sendApiError(res, error, "Login");
  }
});

app.post("/api/auth/logout", requireAuth, async (req, res) => {
  try {
    await new Promise((resolve, reject) => {
      req.session.destroy((error) => {
        if (error) reject(error);
        else resolve();
      });
    });
    res.clearCookie("glowcare.sid", {
      httpOnly: true,
      sameSite: "strict",
      secure: req.secure,
      path: "/",
    });
    return res.json({ ok: true });
  } catch (error) {
    return sendApiError(res, error, "Logout");
  }
});

app.get("/api/auth/me", requireAuth, (req, res) => {
  return res.json({
    user: req.authUser,
    csrfToken: ensureCsrfToken(req),
  });
});

app.get("/api/bootstrap", async (_req, res) => {
  try {
    const pool = await getMysqlPool();
    if (!pool) {
      throw new ApiError(503, "The local beauty database is unavailable.");
    }
    const data = await fetchCatalogSnapshot(pool);
    return res.json({
      mysqlConnected: true,
      ...data,
      csrfToken: ensureCsrfToken(_req),
    });
  } catch (error) {
    return sendApiError(res, error, "Bootstrap");
  }
});

app.get("/api/account", requireAuth, async (req, res) => {
  try {
    const pool = await getMysqlPool();
    if (!pool) {
      throw new ApiError(503, "The local beauty database is unavailable.");
    }
    const account = await fetchAccountSnapshot(pool, req.authUser.id);
    return res.json({
      ...account,
      csrfToken: ensureCsrfToken(req),
    });
  } catch (error) {
    return sendApiError(res, error, "Account");
  }
});

app.get("/api/skin-logs", requireAuth, async (req, res) => {
  try {
    const pool = await getMysqlPool();
    if (!pool) {
      throw new ApiError(503, "The local beauty database is unavailable.");
    }
    const [rows] = await pool.execute(
      `SELECT id, DATE_FORMAT(log_date, '%Y-%m-%d') AS log_date,
              treatment_name, notes, recommendations,
              image_path, before_image_path,
              DATE_FORMAT(followup_date, '%Y-%m-%d') AS followup_date
       FROM skin_logs
       WHERE user_id = ?
       ORDER BY log_date DESC, id DESC
       LIMIT 50`,
      [req.authUser.id],
    );
    return res.json({
      skinLogs: rows.map((row) => ({
        id: Number(row.id),
        date: row.log_date,
        title: row.treatment_name || "",
        notes: row.notes,
        rec: row.recommendations || "",
        imagePath: row.image_path,
        beforeImagePath: row.before_image_path,
        followupDate: row.followup_date,
      })),
    });
  } catch (error) {
    return sendApiError(res, error, "Skin Logs");
  }
});

app.post("/api/skin-logs", requireAuth, async (req, res) => {
  try {
    const pool = await getMysqlPool();
    if (!pool) {
      throw new ApiError(503, "The local beauty database is unavailable.");
    }
    const logDate = String(req.body?.date || "").trim();
    const title = String(req.body?.title || "").trim().slice(0, 150);
    const notes = String(req.body?.notes || "").trim();
    const recommendations = String(req.body?.recommendations || "")
      .trim()
      .slice(0, 500);
    const followupDate = String(req.body?.followupDate || "").trim();

    if (!isValidDateString(logDate)) {
      throw new ApiError(400, "Please provide a valid skin log date.");
    }
    if (notes.length < 3 || notes.length > 5000) {
      throw new ApiError(400, "Skin log notes must be between 3 and 5000 characters.");
    }
    if (followupDate && !isValidDateString(followupDate)) {
      throw new ApiError(400, "Please provide a valid follow-up date.");
    }

    const [result] = await pool.execute(
      `INSERT INTO skin_logs
       (user_id, log_date, treatment_name, notes, recommendations, followup_date)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        req.authUser.id,
        logDate,
        title || null,
        notes,
        recommendations || null,
        followupDate || null,
      ],
    );
    return res.status(201).json({
      skinLog: {
        id: Number(result.insertId),
        date: logDate,
        title,
        notes,
        rec: recommendations,
      },
    });
  } catch (error) {
    return sendApiError(res, error, "Skin Log Create");
  }
});

app.get("/api/admin/users", requireAuth, requireAdmin, async (_req, res) => {
  try {
    const pool = await getMysqlPool();
    if (!pool) {
      throw new ApiError(503, "The local beauty database is unavailable.");
    }
    const [rows] = await pool.execute(
      `SELECT id, name, username, email, role,
              DATE_FORMAT(created_at, '%Y-%m-%d') AS created_at
       FROM users
       ORDER BY id ASC`,
    );
    return res.json({
      users: rows.map((row) => ({
        id: Number(row.id),
        name: row.name,
        username: row.username,
        email: row.email,
        role: row.role,
        createdAt: row.created_at,
      })),
    });
  } catch (error) {
    return sendApiError(res, error, "Admin Users");
  }
});

app.get(
  "/api/admin/appointments",
  requireAuth,
  requireAdmin,
  async (_req, res) => {
    try {
      const pool = await getMysqlPool();
      if (!pool) {
        throw new ApiError(503, "The local beauty database is unavailable.");
      }
      const [rows] = await pool.execute(
        `SELECT a.id, a.user_id, u.name AS user_name, u.email AS user_email,
                a.service_id, s.service_name,
                DATE_FORMAT(a.appointment_date, '%Y-%m-%d') AS appointment_date,
                a.appointment_time, a.status, a.payment_status, a.notes
         FROM appointments a
         JOIN users u ON u.id = a.user_id
         JOIN services s ON s.id = a.service_id
         ORDER BY a.id DESC
         LIMIT 100`,
      );
      return res.json({ appointments: rows });
    } catch (error) {
      return sendApiError(res, error, "Admin Appointments");
    }
  },
);

app.get("/api/admin/orders", requireAuth, requireAdmin, async (_req, res) => {
  try {
    const pool = await getMysqlPool();
    if (!pool) {
      throw new ApiError(503, "The local beauty database is unavailable.");
    }
    const [rows] = await pool.execute(
      `SELECT o.id, o.user_id, u.name AS user_name, u.email AS user_email,
              o.total_amount, o.status,
              DATE_FORMAT(o.created_at, '%Y-%m-%d') AS created_at
       FROM orders o
       JOIN users u ON u.id = o.user_id
       ORDER BY o.id DESC
       LIMIT 100`,
    );
    return res.json({ orders: rows });
  } catch (error) {
    return sendApiError(res, error, "Admin Orders");
  }
});

app.get("/api/admin/skin-logs", requireAuth, requireAdmin, async (_req, res) => {
  try {
    const pool = await getMysqlPool();
    if (!pool) {
      throw new ApiError(503, "The local beauty database is unavailable.");
    }
    const [rows] = await pool.execute(
      `SELECT l.id, l.user_id, u.name AS user_name, u.email AS user_email,
              DATE_FORMAT(l.log_date, '%Y-%m-%d') AS log_date,
              l.treatment_name, l.notes, l.recommendations,
              DATE_FORMAT(l.followup_date, '%Y-%m-%d') AS followup_date
       FROM skin_logs l
       JOIN users u ON u.id = l.user_id
       ORDER BY l.log_date DESC, l.id DESC
       LIMIT 100`,
    );
    return res.json({ skinLogs: rows });
  } catch (error) {
    return sendApiError(res, error, "Admin Skin Logs");
  }
});

app.patch(
  "/api/admin/appointments/:id/status",
  requireAuth,
  requireAdmin,
  async (req, res) => {
    try {
      const pool = await getMysqlPool();
      if (!pool) {
        throw new ApiError(503, "The local beauty database is unavailable.");
      }
      const id = parsePositiveInteger(req.params.id);
      const status = String(req.body?.status || "").trim();
      if (
        !id ||
        !["Pending", "Confirmed", "Completed", "Cancelled"].includes(status)
      ) {
        throw new ApiError(400, "Invalid appointment status.");
      }
      const [result] = await pool.execute(
        "UPDATE appointments SET status = ? WHERE id = ?",
        [status, id],
      );
      if (result.affectedRows === 0) {
        throw new ApiError(404, "Appointment was not found.");
      }
      return res.json({ id, status });
    } catch (error) {
      return sendApiError(res, error, "Admin Appointment Status");
    }
  },
);

app.patch(
  "/api/admin/orders/:id/status",
  requireAuth,
  requireAdmin,
  async (req, res) => {
    try {
      const pool = await getMysqlPool();
      if (!pool) {
        throw new ApiError(503, "The local beauty database is unavailable.");
      }
      const id = parsePositiveInteger(req.params.id);
      const status = String(req.body?.status || "").trim();
      if (
        !id ||
        !["Paid", "Processing", "Completed", "Refunded"].includes(status)
      ) {
        throw new ApiError(400, "Invalid order status.");
      }
      const [result] = await pool.execute(
        "UPDATE orders SET status = ? WHERE id = ?",
        [status, id],
      );
      if (result.affectedRows === 0) {
        throw new ApiError(404, "Order was not found.");
      }
      return res.json({ id, status });
    } catch (error) {
      return sendApiError(res, error, "Admin Order Status");
    }
  },
);

app.patch(
  "/api/admin/users/:id/role",
  requireAuth,
  requireAdmin,
  async (req, res) => {
    try {
      const pool = await getMysqlPool();
      if (!pool) {
        throw new ApiError(503, "The local beauty database is unavailable.");
      }
      const id = parsePositiveInteger(req.params.id);
      const role = String(req.body?.role || "").trim();
      if (!id || !["user", "admin"].includes(role)) {
        throw new ApiError(400, "Invalid user role.");
      }
      if (id === req.authUser.id && role !== "admin") {
        throw new ApiError(400, "The current administrator cannot remove their own role.");
      }
      const [result] = await pool.execute(
        "UPDATE users SET role = ? WHERE id = ?",
        [role, id],
      );
      if (result.affectedRows === 0) {
        throw new ApiError(404, "User was not found.");
      }
      return res.json({ id, role });
    } catch (error) {
      return sendApiError(res, error, "Admin User Role");
    }
  },
);

app.post("/api/bookings", requireAuth, async (req, res) => {
  for (let attempt = 0; attempt < MAX_DB_RETRIES; attempt += 1) {
    let conn = null;
    try {
      const pool = await getMysqlPool();
      if (!pool) {
        throw new ApiError(503, "The local beauty database is unavailable.");
      }

      const serviceName = String(req.body?.serviceName || "").trim();
      const bookingDate = String(req.body?.date || "").trim();
      const timeSlot = String(req.body?.timeSlot || "").trim();
      const notes = String(req.body?.notes || "").trim().slice(0, 255);

      if (!serviceName || serviceName.length > 150) {
        throw new ApiError(400, "A valid treatment is required.");
      }
      if (
        !isValidDateString(bookingDate) ||
        bookingDate < getLocalDateString()
      ) {
        throw new ApiError(400, "Please choose a valid future date.");
      }
      if (!ALLOWED_TIME_SLOTS.has(timeSlot)) {
        throw new ApiError(400, "Please choose a valid appointment time.");
      }

      conn = await pool.getConnection();
      await conn.beginTransaction();

      const [srvRows] = await conn.execute(
        `SELECT id, service_name, price
         FROM services
         WHERE service_name = ? AND is_available = 1
         LIMIT 1
         LOCK IN SHARE MODE`,
        [serviceName],
      );
      if (srvRows.length === 0) {
        throw new ApiError(404, "Selected treatment was not found.");
      }

      const [takenRows] = await conn.execute(
        `SELECT id
         FROM appointments
         WHERE service_id = ? AND appointment_date = ?
           AND appointment_time = ? AND status <> 'Cancelled'
         LIMIT 1
         FOR UPDATE`,
        [srvRows[0].id, bookingDate, timeSlot],
      );
      if (takenRows.length > 0) {
        throw new ApiError(409, "That timeslot is already booked.");
      }

      const userId = req.authUser.id;
      const [result] = await conn.execute(
        `INSERT INTO appointments
         (user_id, service_id, appointment_date, appointment_time, notes, status, payment_status)
         VALUES (?, ?, ?, ?, ?, 'Pending', 'Unpaid')`,
        [userId, srvRows[0].id, bookingDate, timeSlot, notes],
      );

      await conn.commit();
      return res.status(201).json({
        mysqlConnected: true,
        booking: {
          id: Number(result.insertId),
          serviceName: srvRows[0].service_name,
          date: bookingDate,
          timeSlot,
          status: "Pending",
          paymentStatus: "Unpaid",
          price: Number(srvRows[0].price),
          notes,
        },
      });
    } catch (error) {
      if (conn) {
        try {
          await conn.rollback();
        } catch (rollbackError) {
          console.error("[GlowCare Booking Rollback]", rollbackError.message);
        }
      }
      if (isRetryableDbError(error) && attempt < MAX_DB_RETRIES - 1) {
        continue;
      }
      if (error?.code === "ER_DUP_ENTRY") {
        return sendApiError(
          res,
          new ApiError(409, "That timeslot is already booked."),
          "Booking",
        );
      }
      return sendApiError(res, error, "Booking");
    } finally {
      if (conn) conn.release();
    }
  }
});

app.patch("/api/bookings/:id/status", requireAuth, async (req, res) => {
  try {
    const pool = await getMysqlPool();
    if (!pool) {
      throw new ApiError(503, "The local beauty database is unavailable.");
    }

    const id = parsePositiveInteger(req.params.id);
    const status = String(req.body?.status || "").trim();
    if (!id || status !== "Cancelled") {
      throw new ApiError(400, "Invalid appointment update request.");
    }

    const [updateResult] = await pool.execute(
      `UPDATE appointments
       SET status = ?
       WHERE id = ? AND user_id = ? AND status <> 'Completed'`,
      [status, id, req.authUser.id],
    );
    if (updateResult.affectedRows === 0) {
      const [existing] = await pool.execute(
        "SELECT id FROM appointments WHERE id = ? LIMIT 1",
        [id],
      );
      if (existing.length === 0) {
        throw new ApiError(404, "Appointment was not found.");
      }
    }
    return res.json({ mysqlConnected: true, id, status });
  } catch (error) {
    return sendApiError(res, error, "Booking Status");
  }
});

app.post("/api/checkout", requireAuth, async (req, res) => {
  for (let attempt = 0; attempt < MAX_DB_RETRIES; attempt += 1) {
    let conn = null;
    try {
    const pool = await getMysqlPool();
    if (!pool) {
      throw new ApiError(503, "The local beauty database is unavailable.");
    }

    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    if (rawItems.length === 0 || rawItems.length > 100) {
      throw new ApiError(400, "Your bag contains an invalid number of items.");
    }

    const quantities = new Map();
    for (const raw of rawItems) {
      const productId = parsePositiveInteger(raw?.id);
      const qty = parsePositiveInteger(raw?.qty);
      if (!productId || !qty || qty > 100) {
        throw new ApiError(400, "Invalid cart line item.");
      }
      const nextQty = (quantities.get(productId) || 0) + qty;
      if (nextQty > 100) {
        throw new ApiError(400, "Cart quantity exceeds the allowed limit.");
      }
      quantities.set(productId, nextQty);
    }

    const productIds = [...quantities.keys()].sort((a, b) => a - b);
    const placeholders = productIds.map(() => "?").join(", ");

    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [rows] = await conn.execute(
      `SELECT id, product_name, price, stock
       FROM products
       WHERE id IN (${placeholders})
       ORDER BY id ASC
       FOR UPDATE`,
      productIds,
    );
    if (rows.length !== productIds.length) {
      throw new ApiError(404, "One or more products no longer exist.");
    }

    let totalAmount = 0;
    const verifiedItems = [];
    for (const prod of rows) {
      const productId = Number(prod.id);
      const qty = quantities.get(productId);
      const stock = Number(prod.stock);
      if (stock < qty) {
        throw new ApiError(
          409,
          `Insufficient stock for ${prod.product_name}.`,
        );
      }
      const unitPrice = Number(prod.price);
      totalAmount += unitPrice * qty;
      verifiedItems.push({
        productId,
        name: prod.product_name,
        qty,
        unitPrice,
      });
    }

    const userId = req.authUser.id;
    const roundedTotal = Number(totalAmount.toFixed(2));
    const [orderResult] = await conn.execute(
      "INSERT INTO orders (user_id, total_amount, status) VALUES (?, ?, 'Paid')",
      [userId, roundedTotal],
    );
    const orderId = Number(orderResult.insertId);

    const [orderDateRows] = await conn.execute(
      "SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS order_date FROM orders WHERE id = ? LIMIT 1",
      [orderId],
    );

    for (const item of verifiedItems) {
      await conn.execute(
        `INSERT INTO order_items
         (order_id, item_type, item_id, item_name, quantity, unit_price)
         VALUES (?, 'product', ?, ?, ?, ?)`,
        [
          orderId,
          item.productId,
          item.name,
          item.qty,
          item.unitPrice,
        ],
      );
      const [stockUpdate] = await conn.execute(
        "UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?",
        [item.qty, item.productId, item.qty],
      );
      if (stockUpdate.affectedRows === 0) {
        throw new ApiError(409, `Stock conflict for ${item.name}.`);
      }
    }

    await conn.commit();
    return res.status(201).json({
      mysqlConnected: true,
      order: {
        id: orderId,
        totalAmount: roundedTotal,
        status: "Paid",
        date: orderDateRows[0]?.order_date || "",
        items: verifiedItems.map((item) => ({
          name: item.name,
          qty: item.qty,
          price: item.unitPrice,
        })),
      },
    });
    } catch (error) {
      if (conn) {
        try {
          await conn.rollback();
        } catch (rollbackError) {
          console.error("[GlowCare Checkout Rollback]", rollbackError.message);
        }
      }
      if (isRetryableDbError(error) && attempt < MAX_DB_RETRIES - 1) {
        continue;
      }
      return sendApiError(res, error, "Checkout");
    } finally {
      if (conn) conn.release();
    }
  }
});

app.post("/api/reviews", requireAuth, async (req, res) => {
  try {
    const pool = await getMysqlPool();
    if (!pool) {
      throw new ApiError(503, "The local beauty database is unavailable.");
    }

    const itemTitle = String(req.body?.itemTitle || "").trim();
    const rating = parseRating(req.body?.rating);
    const text = String(req.body?.text || "").trim();

    if (!itemTitle || itemTitle.length > 150) {
      throw new ApiError(400, "Please choose a valid treatment or formulation.");
    }
    if (!rating) {
      throw new ApiError(400, "Please choose a rating from 1 to 5.");
    }
    if (text.length < 8 || text.length > 500) {
      throw new ApiError(
        400,
        "Please write between 8 and 500 characters for your review.",
      );
    }

    const [serviceMatches] = await pool.execute(
      "SELECT id FROM services WHERE service_name = ? LIMIT 1",
      [itemTitle],
    );
    const [productMatches] = await pool.execute(
      "SELECT id FROM products WHERE product_name = ? LIMIT 1",
      [itemTitle],
    );
    const serviceId =
      serviceMatches.length > 0 ? Number(serviceMatches[0].id) : null;
    const productId =
      productMatches.length > 0 ? Number(productMatches[0].id) : null;
    if (!serviceId && !productId) {
      throw new ApiError(404, "Selected treatment or formulation was not found.");
    }

    const userId = req.authUser.id;
    const [userRows] = await pool.execute(
      "SELECT name, username FROM users WHERE id = ? LIMIT 1",
      [userId],
    );
    if (userRows.length === 0) {
      throw new ApiError(500, "The current user could not be loaded.");
    }

    const reviewer = String(
      userRows[0].name || userRows[0].username || "",
    )
      .trim()
      .slice(0, 120);
    if (!reviewer) {
      throw new ApiError(500, "The current user is missing a display name.");
    }

    let isVerified = false;
    if (serviceId) {
      const [verificationRows] = await pool.execute(
        `SELECT EXISTS(
           SELECT 1 FROM appointments
           WHERE user_id = ? AND service_id = ? AND payment_status = 'Paid'
         ) AS is_verified`,
        [userId, serviceId],
      );
      isVerified = Number(verificationRows[0]?.is_verified) === 1;
    } else {
      const [verificationRows] = await pool.execute(
        `SELECT EXISTS(
           SELECT 1
           FROM orders o
           JOIN order_items oi ON oi.order_id = o.id
           WHERE o.user_id = ? AND o.status <> 'Refunded'
             AND oi.item_type = 'product' AND oi.item_id = ?
         ) AS is_verified`,
        [userId, productId],
      );
      isVerified = Number(verificationRows[0]?.is_verified) === 1;
    }

    const [insertResult] = await pool.execute(
      `INSERT INTO service_feedback
       (service_id, product_id, item_title, user_id, username, rating,
        feedback_text, is_verified, is_sample, review_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, CURDATE())`,
      [
        serviceId,
        productId,
        itemTitle,
        userId,
        reviewer,
        rating,
        text,
        isVerified ? 1 : 0,
      ],
    );

    const [reviewDateRows] = await pool.execute(
      "SELECT DATE_FORMAT(review_date, '%Y-%m-%d') AS review_date FROM service_feedback WHERE id = ? LIMIT 1",
      [Number(insertResult.insertId)],
    );

    return res.status(201).json({
      mysqlConnected: true,
      review: {
        id: Number(insertResult.insertId),
        reviewer,
        rating,
        text,
        itemTitle,
        isVerified,
        isSample: false,
        reviewDate: reviewDateRows[0]?.review_date || "",
      },
    });
  } catch (error) {
    return sendApiError(res, error, "Review");
  }
});

app.use("/api", (_req, res) => {
  return res.status(404).json({ error: "API endpoint not found." });
});

app.use((error, req, res, next) => {
  if (error instanceof ApiError) {
    return res.status(error.status).json({ error: error.message });
  }
  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return res.status(400).json({ error: "Invalid JSON request body." });
  }
  if (error?.status === 413) {
    return res.status(413).json({ error: "Request body is too large." });
  }
  if (res.headersSent) {
    return next(error);
  }
  console.error("[GlowCare Request Error]", req.method, req.originalUrl, error);
  return res.status(500).json({ error: "The request could not be completed." });
});

if (!isProduction) {
  const { createServer } = await import("vite");
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
} else {
  const distDir = path.resolve(__dirname, "dist");
  if (fs.existsSync(distDir)) {
    app.use(
      express.static(distDir, {
        index: false,
        maxAge: "1h",
        setHeaders(res, filePath) {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader(
              "Cache-Control",
              "public, max-age=31536000, immutable",
            );
          } else {
            res.setHeader("Cache-Control", "no-cache");
          }
        },
      }),
    );
    app.get("*", (_req, res) => {
      res.setHeader("Cache-Control", "no-cache");
      return res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    app.use((_req, res) => {
      return res.status(503).json({
        error: "The production build is unavailable.",
      });
    });
  }
}

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`GlowCare server running on http://0.0.0.0:${PORT}`);
});

server.on("error", (error) => {
  console.error("[GlowCare Server]", error);
  process.exitCode = 1;
});

let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[GlowCare ${signal}] Shutting down gracefully.`);

  const forceExitTimer = setTimeout(() => {
    process.exit(1);
  }, 10000);
  forceExitTimer.unref();

  server.close(async () => {
    clearInterval(sessionPruneInterval);
    await closeMysqlPool();
    clearTimeout(forceExitTimer);
    process.exit(0);
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("uncaughtException", (error) => {
  console.error("[GlowCare Uncaught Exception]", error);
  shutdown("uncaughtException");
});
process.on("unhandledRejection", (reason) => {
  console.error("[GlowCare Unhandled Rejection]", reason);
  shutdown("unhandledRejection");
});
