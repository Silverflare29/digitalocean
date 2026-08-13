# Phishing Awareness Game 💗
> A mobile-only phishing simulation built for developer security training.  
> Players experience a realistic fake-ad popup and quiz — learning to identify phishing tactics firsthand.

---

## Table of Contents
1. [Project Overview](#project-overview)
2. [Project Structure](#project-structure)
3. [Quick Start (Local)](#quick-start-local)
4. [Configuration Files](#configuration-files)
5. [Customizing the Questions](#customizing-the-questions)
6. [Customizing the Person Image](#customizing-the-person-image)
7. [Admin Dashboard](#admin-dashboard)
8. [Deployment — Render.com (Free, Cloud)](#deployment--rendercom-free-cloud)
9. [Alternative — Local Machine + ngrok Tunnel](#alternative--local-machine--ngrok-tunnel)
10. [Custom Subdomain (Suspicious-Looking URL)](#custom-subdomain-suspicious-looking-url)
11. [Capacity & Concurrency](#capacity--concurrency)
12. [Security Notes](#security-notes)
13. [Extending the Project](#extending-the-project)

---

## Project Overview

| Feature | Details |
|---|---|
| **Game type** | Mobile-only phishing simulation |
| **Popup** | Fake malicious ad covers the page on load |
| **Close button** | Tiny invisible ✕ in the top-right corner |
| **Behind the popup** | Mystery person image (you set who it is) |
| **Quiz** | Questions from a JSON file — any number, any choices |
| **All answers "correct"** | Players always get "You got it right!" — suspicious! |
| **URL randomization** | Suspicious random URI appended on every answer submit |
| **Click counter** | Real-time counter for every key button click |
| **Admin dashboard** | Live WebSocket counter view, protected by secret URL + login |
| **Theme** | Pink, hearts, minimal, sleek, bright |
| **Backend** | Node.js + Express + Socket.IO |

---

## Project Structure

```
phishing-game/
├── server.js              ← Main Node.js backend (Express + Socket.IO)
├── package.json           ← Dependencies
├── .gitignore
│
├── data/
│   ├── config.json        ← ⭐ Master configuration file (edit this!)
│   └── questions.json     ← ⭐ Quiz questions (edit this!)
│
├── public/                ← Static files served to players
│   ├── index.html         ← Main phishing simulation page
│   └── assets/
│       └── person.jpg     ← ⭐ Mystery person image (replace this!)
│
└── admin/
    └── dashboard.html     ← Admin real-time dashboard (NOT publicly accessible)
```

---

## Quick Start (Local)

### Prerequisites
- [Node.js](https://nodejs.org/) v18 or higher

### Steps

```bash
# 1. Enter the project directory
cd phishing-game

# 2. Install dependencies
npm install

# 3. Start the server
npm start
```

The server runs on **http://localhost:3000**

- **Player page:** http://localhost:3000  
- **Admin dashboard:** http://localhost:3000`<your-secret-path>` (see `data/config.json`)

> **Tip:** Use `npm run dev` during development — it uses `nodemon` for auto-restart on file changes.

---

## Configuration Files

### `data/config.json` — Master Config

Every aspect of the game is controlled here. Open the file — every key has a `_comment` field explaining what it does.

Key sections:

| Section | What it controls |
|---|---|
| `site` | Site name, tagline, person image path, captions |
| `popup` | Popup headline, subtitle, close button size |
| `quiz` | Name prompt, start/submit button labels, feedback text, final message |
| `url` | Random URI length and charset |
| `admin` | **Secret dashboard path**, login credentials, session secret |

> ⚠️ **Before deploying**, change these three fields in `admin`:
> - `dashboardPath` — make it unique and hard to guess
> - `loginPassword` — use a strong password
> - `sessionSecret` — use a long random string (e.g. run `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`)

---

## Customizing the Questions

Edit `data/questions.json`. Each question looks like:

```json
{
  "id": 1,
  "question": "Your question text here?",
  "choices": [
    "Option A",
    "Option B",
    "Option C"
  ]
}
```

- **Add as many questions as you want** — the quiz adapts automatically.
- **Any number of choices per question** — 2, 3, 4, 5... all work.
- **All answers are always "correct"** — that's the phishing joke.
- The server must be restarted after editing this file (or use `npm run dev`).

---

## Customizing the Person Image

1. Place your image file inside `public/assets/` (e.g. `public/assets/person.jpg`).
2. Update `data/config.json` → `site.personImage` to match (e.g. `/assets/myimage.png`).
3. Restart the server.

The image is revealed only after the player closes the popup — it's the "puzzle answer" (who is this person?).

---

## Admin Dashboard

### Access
The admin dashboard is at a **secret URL** — set in `data/config.json` → `admin.dashboardPath`.

Default (change this!): `/xK9mQ2pL7nR4wT8v`

So the full URL would be: `https://your-domain.onrender.com/xK9mQ2pL7nR4wT8v`

### Login
- Username: set in `config.json → admin.loginUsername`
- Password: set in `config.json → admin.loginPassword`

### What you'll see
| Counter | What it measures |
|---|---|
| **Total Clicks** | Grand total of all tracked button clicks |
| **Got Phished (Start Clicks)** | How many players clicked "Claim My Gift" (these are your victims 😄) |
| **Answer Submits** | Total quiz answer submissions across all players |

All values update **in real-time** via WebSocket — no page refresh needed.

The **Live Event Feed** shows a timestamped log of every event as it happens.

---

## Deployment — Render.com (Free, Cloud)

[Render.com](https://render.com) is the recommended free host. It supports Node.js natively, gives you a `*.onrender.com` subdomain (which you can make suspicious-looking), handles HTTPS automatically, and the free tier can handle your traffic.

### Step-by-step

**1. Push to GitHub**
```bash
git init
git add .
git commit -m "Initial phishing game"
# Create a new repo on github.com, then:
git remote add origin https://github.com/YOUR_USERNAME/phishing-game.git
git push -u origin main
```

**2. Create a Render Web Service**
1. Go to [render.com](https://render.com) and sign up (free)
2. Click **New → Web Service**
3. Connect your GitHub repo
4. Configure the service:

| Field | Value |
|---|---|
| **Name** | Something suspicious (this becomes your subdomain!) |
| **Environment** | `Node` |
| **Build Command** | `npm install` |
| **Start Command** | `npm start` |
| **Instance Type** | `Free` |

5. Click **Create Web Service**

**3. Your URL**
Render gives you: `https://<service-name>.onrender.com`

Make the **service name** suspicious! Examples:
- `secure-rewards-portal`
- `claim-your-prize-now`
- `heartbeat-verify`
- `account-verification-2024`

Your URL becomes: `https://claim-your-prize-now.onrender.com` 💀

**4. Set Environment Variables (optional but recommended)**

Instead of hardcoding secrets in `config.json`, you can override them via Render's environment variables:
- Go to your service → **Environment** tab
- Render will expose them as `process.env.PORT` (already handled)

> **Free tier note:** Render free services "sleep" after 15 minutes of inactivity. The first request after sleep takes ~30 seconds to wake up. For a live training session, open the URL yourself first to wake it up, then distribute the link.

**5. Upgrade path (if needed)**
If 500 concurrent users overwhelm the free tier, upgrade to Render's **Starter plan ($7/month)** — no sleep, more resources.

---

## Alternative — Local Machine + ngrok Tunnel

Run the server on your own laptop and expose it to the internet via [ngrok](https://ngrok.com). You have full control — start/stop whenever you want.

### Can your machine handle 500 users?

Yes — Node.js with Socket.IO is extremely efficient. A modern laptop can handle 500+ concurrent WebSocket connections with ease. Socket.IO + Express in Node.js uses async I/O with a single thread — 500 users doing quiz clicks is trivial load.

### Setup

**1. Install ngrok**
Download from [ngrok.com/download](https://ngrok.com/download) and sign up for a free account.

**2. Start your server**
```bash
cd phishing-game
npm start
```

**3. Start ngrok tunnel**
```bash
ngrok http 3000
```

ngrok gives you a URL like: `https://abc123.ngrok-free.app`

**4. Custom suspicious subdomain (ngrok paid)**
On ngrok's free tier, the subdomain is random. On the **Basic plan ($8/month)**, you can set a custom subdomain:
```bash
ngrok http --subdomain=claim-your-free-prize 3000
# → https://claim-your-free-prize.ngrok-free.app
```

**5. Start/stop control**
- Stop ngrok → URL is dead, no one can access the game
- Restart ngrok → new URL (or same if using paid custom subdomain)

### Windows PowerShell commands
```powershell
# Start server
cd phishing-game; npm start

# In a second terminal window:
ngrok http 3000
```

---

## Custom Subdomain (Suspicious-Looking URL)

The goal is a URL that looks like a real phishing link. Options by host:

| Host | Example URL | Cost |
|---|---|---|
| Render.com | `https://secure-account-verify.onrender.com` | Free |
| ngrok (random) | `https://abc1234.ngrok-free.app` | Free |
| ngrok (custom) | `https://claim-your-prize.ngrok-free.app` | $8/mo |
| Your own domain | `https://verify.totally-real-bank.com` | Domain cost |

> 💡 **Best free option:** Render.com with a creepy service name. The `.onrender.com` suffix is slightly suspicious on its own.

---

## Capacity & Concurrency

### How Node.js handles 500 concurrent users

Node.js uses a **non-blocking event loop** — it doesn't create a thread per user. Instead, all 500 users share one process via async callbacks. Socket.IO connections are maintained as lightweight WebSocket upgrades. 500 concurrent users + answer clicks is normal load for this stack.

### Expected load profile

| Scenario | Load |
|---|---|
| 500 users with popup open | 500 idle WebSocket connections (low CPU) |
| 500 users clicking submit simultaneously | 500 POSTs/sec — handled in <1s on Node.js |
| Admin dashboard open | 1 extra Socket.IO connection |

### Render.com free tier limits
- 512 MB RAM
- Shared CPU
- Handles ~300–500 concurrent connections comfortably
- Sleeps after 15min inactivity (wake manually before sessions)

### For guaranteed headroom
- Upgrade to Render Starter ($7/mo) = no sleep + dedicated resources
- Or use your local machine + ngrok (no limits)

---

## Security Notes

1. **Change default credentials** before deployment — see `data/config.json → admin`
2. The admin dashboard is behind a **secret path + login** — never share the admin URL
3. Session cookies are `httpOnly` — cannot be read by JavaScript
4. The `/api/counters` endpoint requires an active admin session
5. The phishing simulation is for **authorized security training only**. Ensure participants consent.
6. Don't use real phishing infrastructure (actual credential harvesting, real malware, etc.) — this is simulation only.

---

## Extending the Project

### Persist counters across server restarts
In `server.js`, after incrementing a counter, write to a `data/counters.json` file:
```js
fs.writeFileSync(path.join(__dirname, "data", "counters.json"), JSON.stringify(counters));
```
And load it on startup:
```js
const savedCounters = JSON.parse(fs.readFileSync(...) || "{}");
Object.assign(counters, savedCounters);
```

### Track per-player data
Add a `players` array to the in-memory store and push player names + timestamps when they click Start.

### Add a debrief screen
After the quiz ends, add a button to show a "You've been phishing-trained!" educational screen explaining the red flags they should have noticed.

### Multiple game sessions / reset counter
Add a `POST /api/reset` endpoint (admin-only) that zeros out the counters and broadcasts the reset.
