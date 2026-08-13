/**
 * ============================================================
 * server.js — Main backend server for the Phishing Game
 * ============================================================
 *
 * Tech stack:
 *   - Express   : HTTP server & static file serving
 *   - Socket.IO : Real-time WebSocket for click counter broadcasts
 *   - express-session : Admin session management
 *   - helmet    : Basic HTTP security headers
 *   - compression : gzip responses for faster delivery
 *
 * The server handles:
 *   1. Serving the public phishing simulation page
 *   2. Serving the secret admin dashboard page
 *   3. REST endpoints for incrementing & reading click counters
 *   4. Real-time Socket.IO events so the admin dashboard updates instantly
 *   5. Admin login / logout session handling
 *
 * All configuration is loaded from data/config.json — never hardcode
 * secrets here. Change config.json before deploying.
 * ============================================================
 */

"use strict";

const express      = require("express");
const http         = require("http");
const path         = require("path");
const fs           = require("fs");
const { Server }   = require("socket.io");
const session      = require("express-session");
const compression  = require("compression");
const helmet       = require("helmet");

// ── Load configuration ────────────────────────────────────────
const CONFIG_PATH = path.join(__dirname, "data", "config.json");
const config      = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));

// ── Load questions (for the /api/questions endpoint) ─────────
const QUESTIONS_PATH = path.join(__dirname, "data", config.quiz.questionsFile);
const questionsData  = JSON.parse(fs.readFileSync(QUESTIONS_PATH, "utf8"));

// ── In-memory click counter ───────────────────────────────────
// This object holds cumulative click totals across all events.
// It resets when the server restarts. For persistence across restarts,
// you could write/read a counter.json file — see EXTENDING.md section
// in README.md.
const counters = {
  startButtonClicks : 0,  // How many players clicked "Claim My Gift"
  answerSubmits     : 0,  // Total answer submit button clicks (all players, all questions)
  totalClicks       : 0,  // Grand total of all tracked clicks
};

// ── Express app setup ─────────────────────────────────────────
const app    = express();
const server = http.createServer(app);

// Socket.IO — attached to the same HTTP server so we need only one port.
// CORS is set to allow all origins for simplicity on free-tier hosts.
// Tighten this in production if needed.
const io = new Server(server, {
  cors: { origin: "*", methods: ["GET", "POST"] },
  // Tune transports: websocket first, then long-poll fallback for weak networks
  transports: ["websocket", "polling"],
});

// ── Middleware ────────────────────────────────────────────────

// gzip all responses — critical for serving many concurrent mobile clients
app.use(compression());

// helmet sets sensible security headers.
// We disable contentSecurityPolicy here so our inline scripts/styles work
// without complex CSP tuning. Re-enable & configure in production.
app.use(helmet({ contentSecurityPolicy: false }));

// Parse JSON bodies (for /api/click endpoint)
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Session middleware — used ONLY for the admin dashboard authentication
app.use(session({
  secret            : config.admin.sessionSecret,
  resave            : false,
  saveUninitialized : false,
  cookie            : {
    secure  : false, // Set to true if you're behind HTTPS (Render.com handles this)
    maxAge  : 1000 * 60 * 60 * 4, // 4-hour session
    httpOnly: true,
  },
}));

// ── Static files (public/) ────────────────────────────────────
// Serves index.html, assets/, and other front-end files.
app.use(express.static(path.join(__dirname, "public")));

// ── API: Serve config to the frontend ────────────────────────
// The frontend fetches this to build the UI dynamically.
// Sensitive admin fields are stripped before sending.
app.get("/api/config", (req, res) => {
  const safeConfig = {
    site  : config.site,
    popup : config.popup,
    quiz  : config.quiz,
    url   : config.url,
    // admin block intentionally excluded
  };
  res.json(safeConfig);
});

// ── API: Serve quiz questions to the frontend ─────────────────
app.get("/api/questions", (req, res) => {
  // Strip internal _comment fields before sending to client
  const cleanQuestions = questionsData.questions.map(q => ({
    id      : q.id,
    question: q.question,
    choices : q.choices,
  }));
  res.json({ questions: cleanQuestions });
});

// ── API: Increment a click counter ───────────────────────────
/**
 * POST /api/click
 * Body: { "type": "startButton" | "answerSubmit" }
 *
 * Increments the appropriate counter, updates totalClicks,
 * then broadcasts the new counters object to all connected
 * admin Socket.IO clients via the "counters:update" event.
 */
app.post("/api/click", (req, res) => {
  const { type } = req.body;

  // Map the incoming type string to the correct counter key
  const typeMap = {
    startButton  : "startButtonClicks",
    answerSubmit : "answerSubmits",
  };

  const counterKey = typeMap[type];

  if (!counterKey) {
    // Unknown type — ignore but respond 200 so the client isn't blocked
    return res.json({ ok: false, reason: "Unknown click type" });
  }

  // Increment specific counter and grand total
  counters[counterKey]++;
  counters.totalClicks++;

  // Broadcast updated counters to every connected admin dashboard
  io.to("admin-room").emit("counters:update", { ...counters });

  res.json({ ok: true, counters: { ...counters } });
});

// ── API: Get current counter values (for admin dashboard init) ─
app.get("/api/counters", requireAdminSession, (req, res) => {
  res.json({ counters: { ...counters } });
});

// ── Admin dashboard routes ────────────────────────────────────

/**
 * GET /<secret-path>
 * Loads the admin dashboard HTML if the secret URI matches.
 * The secret path is set in config.json > admin.dashboardPath.
 */
app.get(config.admin.dashboardPath, (req, res) => {
  res.sendFile(path.join(__dirname, "admin", "dashboard.html"));
});

/**
 * POST /<secret-path>/login
 * Handles admin login form submission.
 */
app.post(config.admin.dashboardPath + "/login", (req, res) => {
  const { username, password } = req.body;

  if (
    username === config.admin.loginUsername &&
    password === config.admin.loginPassword
  ) {
    // Set session flag
    req.session.isAdmin = true;
    // Redirect back to dashboard (now authenticated)
    res.redirect(config.admin.dashboardPath + "?auth=1");
  } else {
    // Bad credentials — redirect back with error flag
    res.redirect(config.admin.dashboardPath + "?error=1");
  }
});

/**
 * POST /<secret-path>/logout
 * Destroys the admin session.
 */
app.post(config.admin.dashboardPath + "/logout", (req, res) => {
  req.session.destroy(() => {
    res.redirect(config.admin.dashboardPath);
  });
});

// ── Socket.IO connection handler ──────────────────────────────
io.on("connection", (socket) => {
  /**
   * When an admin client connects and authenticates, they send an
   * "admin:join" event with the dashboard path as a token.
   * We use this simple token check before adding them to the admin room.
   */
  socket.on("admin:join", (token) => {
    if (token === config.admin.dashboardPath) {
      socket.join("admin-room");
      // Immediately send current counter values to the newly-joined admin
      socket.emit("counters:update", { ...counters });
    }
  });

  // No special handling needed for player disconnects
});

// ── Helper: admin session guard middleware ────────────────────
/**
 * requireAdminSession
 * Middleware that blocks access to admin-only API routes
 * unless the request has a valid admin session.
 */
function requireAdminSession(req, res, next) {
  if (req.session && req.session.isAdmin) {
    return next();
  }
  res.status(403).json({ error: "Unauthorized" });
}

// ── Start server ──────────────────────────────────────────────
const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log("╔══════════════════════════════════════════╗");
  console.log("║       Phishing Game Server Running       ║");
  console.log(`║  Local:  http://localhost:${PORT}            ║`);
  console.log(`║  Admin:  http://localhost:${PORT}${config.admin.dashboardPath} ║`);
  console.log("╚══════════════════════════════════════════╝");
});

// ── Graceful shutdown ─────────────────────────────────────────
// Ensures Socket.IO connections are cleanly closed on SIGTERM
// (important for Render.com deploy/restart cycles)
process.on("SIGTERM", () => {
  console.log("SIGTERM received — shutting down gracefully.");
  server.close(() => process.exit(0));
});
