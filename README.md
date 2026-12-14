# Gimme

A wishlist app: collect the things you'd love to get, share one link, and friends reserve gifts without you ever seeing who.

- **Owners** sign up, add up to 30 wishes (photo, shop link, approximate price, note) and share their list by a private link. A pasted shop link fills in the photo, name and price.
- **Guests** need no account: they open the link, see the list in the owner's theme and language, and reserve a gift by email, so two people never buy the same thing.
- The owner sees *that* a wish is reserved, never *who* reserved it. Optional email notifications say when a wish is reserved or a reservation is cancelled.
- 9 themes, 3 views (photos, photos with titles, list), drag-and-drop ordering, English / Russian / Ukrainian. Works on phones, tablets and desktops.

## Repository

| Folder | What it is |
|---|---|
| [`gimme-backend`](gimme-backend) | Express 5 + MongoDB API, emails, share-link previews. In production it also serves the built frontend. [README](gimme-backend/README.md) (setup, settings, API reference) |
| [`gimme-frontend`](gimme-frontend) | React 19 + Vite + Tailwind CSS app. [README](gimme-frontend/README.md) |

It runs as **one service**: the API lives under `/api` and every other address gets the app, so the app and API share one address and its cookies.

## Running locally

Requires Node.js 22 and a MongoDB database (local or [MongoDB Atlas](https://www.mongodb.com/atlas)).

```bash
cd gimme-backend
npm install
cp .env.example .env      # fill in MONGODB_URI and JWT_ACCESS_SECRET
npm run dev               # API on http://localhost:3000/api

cd ../gimme-frontend
npm install
npm run dev               # app on http://localhost:5173 (forwards /api to the backend)
```

Without email settings, emails (password reset, reservation links) are printed to the backend console.

To run it the way production does, from the repository root:

```bash
npm run build             # installs and builds both apps
FRONTEND_DIST=../gimme-frontend/dist npm start
```

## Deploying to Render

The app runs on one [Render](https://render.com) web service with a MongoDB Atlas database. Emails go through [Brevo](https://www.brevo.com)'s HTTPS API, because Render's free plan blocks SMTP ports.

### 1. Database (MongoDB Atlas)

1. Create a cluster (the free M0 plan is enough) and a database user with a strong password.
2. **Network Access:** allow Render to connect. The free plan has no fixed address, so add `0.0.0.0/0` (anywhere); the strong password protects the database. On a paid Render plan you can add the service's outbound IPs instead (Render → service → **Connect → Outbound**).
3. Copy the connection string (**Connect → Drivers**) and put the database name before the `?`, e.g. `mongodb+srv://user:password@cluster0.xxxxx.mongodb.net/gimme?retryWrites=true&w=majority`.

Collections, indexes and data migrations are created when the server starts.

### 2. Email (Brevo)

Follow [Sending emails → Brevo](gimme-backend/README.md#sending-emails) in the backend README: verify a sender and create a **Restricted** API key with **Transactional email** access. The free plan sends 300 emails a day.

### 3. Web service

Render → **New → Web Service** → connect the GitHub repository:

| Setting | Value |
|---|---|
| Branch | `main` |
| Root Directory | *(empty: the repository root)* |
| Runtime | Node (the version comes from `engines` in the root `package.json`: Node 22) |
| Build Command | `npm run build` |
| Start Command | `npm start` |
| Instance Type | Free (or a paid instance, which doesn't sleep) |
| Health Check Path | `/api/health` (Advanced) |

**Environment variables** (Environment tab). `https://your-app.onrender.com` stands for the service's address, shown at the top of its page; it is `https://<service name>.onrender.com`.

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `TRUST_PROXY` | `1` |
| `MONGODB_URI` | the Atlas connection string from step 1 |
| `JWT_ACCESS_SECRET` | 64 random characters: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `CLIENT_URL` | `https://your-app.onrender.com` |
| `PUBLIC_URL` | `https://your-app.onrender.com` |
| `FRONTEND_DIST` | `../gimme-frontend/dist` |
| `MAIL_FROM` | the sender address verified in Brevo |
| `MAIL_FROM_NAME` | `Gimme` |
| `BREVO_API_KEY` | the key from step 2 |

Don't set `PORT`: Render sets it. `CLIENT_URL` and `PUBLIC_URL` have no trailing slash.

Then **Create Web Service**. The first build takes a few minutes. In the log, a good start looks like `Mail: sending through the Brevo API…` and `Server running on port …`.

### 4. Check it

1. `https://your-app.onrender.com/api/health` answers `{"status":"ok"}`.
2. Sign up, add a wish, copy the share link.
3. Open the share link in a private window and reserve the wish with another email: the confirm email arrives, its link opens the app.
4. Paste the share link into a messenger: the preview shows "<nickname>’s wishlist" and a picture in your theme.

### Good to know

- **Free plan sleep:** the service sleeps after 15 minutes without visits; the next visit wakes it in about a minute.
- **Rate limits** (login attempts, sign-ups, reservation requests) are counted in the server's memory: a restart or sleep resets them, and they count per instance. That's fine for one instance; several instances would need a shared store such as Redis.
- **Updates:** every push to `main` deploys automatically (Auto-Deploy). Data migrations run on start, before the server takes requests.
- **Backups:** the free Atlas plan has no automatic backups. Before deploying a release, back up the production database: `MONGODB_URI=<production string> npm run db:backup` in `gimme-backend` (see [Databases and backups](gimme-backend/README.md#databases-and-backups)).
- **Own domain:** Render → service → **Settings → Custom Domains**, add the DNS records it shows, then change `CLIENT_URL` and `PUBLIC_URL` to the new address.
