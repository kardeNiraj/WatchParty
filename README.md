# WatchParty

![screenshot](https://github.com/howardchung/watchparty/raw/master/public/screenshot_full.png)

A website for watching videos together.

## Description

- Synchronizes the video being watched with the current room
- Plays, pauses, and seeks are synced to all watchers
- Supports:
  - Screen sharing (full screen, browser tab or application)
  - Launch a shared virtual browser in the cloud (similar to rabb.it)
  - Stream-your-own-file (optionally converted in your browser via WebCodecs, for formats browsers can't play)
  - Video files on the Internet (anything accessible via HTTP)
  - YouTube videos
  - Magnet links (via WebTorrent)
  - .m3u8 streams (HLS)
- Create separate rooms for users on demand
- Text chat
- Video chat

## Quick Start

- Clone this repo via `git clone git@github.com:howardchung/watchparty.git`
- Install npm dependencies for the project via `npm install`
- Start the server via `npm run dev`
  - Defaults to port 8080, customize with `PORT` env var
  - Set `SSL_KEY_FILE` and `SSL_CRT_FILE` for HTTPS.
- Start the React application in a separate shell and port via `npm run ui`
  - Point to server using `VITE_SERVER_HOST` env var if you customized it above
  - Set `SSL_KEY_FILE` and `SSL_CRT_FILE` for HTTPS.
  - HTTPS is required by the browser for some WebRTC features (camera, etc.)
- Duplicate the `.env.example` file
- Rename it to `.env`
- Add config for the features you want as described in the advanced setup

## Advanced Setup (optional)

All of these are optional and the application should work without them. Some functionality may be missing.

### YouTube API (video search)

This project uses the YouTube API for video search, which requires an API key. You can get one from Google [here](https://console.developers.google.com).

Without an API key you won't be able to search for videos via the searchbox.

After creating a **YouTube Data API V3** access, you can create an API key which you can add to your environment variables by copying the `.env.example`, renaming it to `.env` and adding the key to the YOUTUBE_API_KEY variable.

After that restart your server to enable the YouTube API access on your server.

### Firebase Config (user authentication)

This project uses Firebase for authentication. This is used for user login, account management, and handling some features like room locking/permanence.

To set up, create a new Firebase app (or reuse an old one) from [here](https://console.firebase.google.com/). After creating an application, click on the settings cog icon in the left menu next to "Project overview" and click on project settings. From there, scroll down, create a web application and copy the Firebase SDK configuration snippet JSON data.

Next, you have to stringify it: `JSON.stringify(PASTE_CONFIG_HERE)` in your browser console, then add it to `VITE_FIREBASE_CONFIG` in your .env file.

For server verification of accounts you'll also need `FIREBASE_ADMIN_SDK_CONFIG`, which you should do the same steps for.

### Virtual Browser Setup

This project supports creating virtual browsers (using https://github.com/m1k1o/neko) either on a cloud provider or with Docker containers. For development, Docker is easiest.

- Install Docker: `curl -fsSL https://get.docker.com | sh`
- Make sure you have an SSH key pair set up on the server (`id_rsa` in `~/.ssh` directory), if not, use `ssh-keygen`.
- Configure `DOCKER_VM_HOST_SSH_USER` if `root` is not the correct user
- Note: If your web client is not running on the same physical machine as the server, you will also need to configure `DOCKER_VM_HOST` to a publically-resolvable value (i.e. not localhost)
- If you want to run managed instance pools (whether on cloud or with Docker), configure `VM_MANAGER_CONFIG` and run the vmWorker service.

### Room Persistence (MongoDB)

- Configure MongoDB by adding `MONGODB_URI` (and optionally `MONGODB_DB_NAME`) to your `.env` file
- Indexes are created automatically on startup
- This allows permanent rooms, linked accounts, and managed VBrowser pools to persist between server restarts

### Single-Service Deployment on Railway (Recommended)

`Dockerfile` builds both the React frontend (`build/`) and serves it alongside the Node.js + Socket.IO backend on one service (`railway.toml`, `.dockerignore`).

1. Push this repo to GitHub (`.gitignore` and `.dockerignore` keep `.env` and `certs/` out of the image).
2. Create a new Railway project from your GitHub repo — Railway uses `railway.toml` and `Dockerfile` automatically.
3. Add environment variables in Railway (do **not** set `OFFLINE_MODE`, `SSL_KEY_FILE`, or `SSL_CRT_FILE`):
   - `NODE_ENV=production`
   - `MONGODB_URI=<your MongoDB Atlas URI>`
   - `MONGODB_DB_NAME=watchparty`
   - `YOUTUBE_API_KEY=<your YouTube Data API v3 key>`
   - Optional: `REDIS_URL`, `CLOUDFLARE_TURN_KEY_ID`, `CLOUDFLARE_TURN_API_TOKEN`, `VITE_FIREBASE_CONFIG`, `FIREBASE_ADMIN_SDK_CONFIG`
4. Attach your custom domain in Railway Networking settings (HTTPS/WSS is handled automatically).

### Netlify Frontend + Separate Backend Deployment

Netlify hosts the static Vite React frontend (`build/`), while the Node.js + Socket.IO server (`server/server.ts`) must run on a persistent host (VPS, Docker, Railway, Fly.io, etc.) because it holds WebSocket connections and in-memory room state.

1. Deploy the backend (`npm start` or `Dockerfile`) on your API domain (e.g., `https://api.yourdomain.com`) with `MONGODB_URI`, optional `REDIS_URL`, and `CORS_ORIGIN=https://yourdomain.com`.
2. Connect the repo to Netlify (uses `netlify.toml`: runs `npm run buildReact`, publishes `build/`, and handles SPA routes via `/* -> /index.html`).
3. Set `VITE_SERVER_HOST=https://api.yourdomain.com` (and `VITE_OAUTH_REDIRECT_HOSTNAME=https://yourdomain.com` if using Discord OAuth) in Netlify's environment variables, then trigger a redeploy.
4. Point your custom domain DNS to Netlify for the frontend and to your backend host for the API subdomain.

### Offline / Local LAN P2P Mode (No Internet)

You can run WatchParty on a local Wi-Fi or mobile hotspot without internet, MongoDB, or Redis:

1. Set `OFFLINE_MODE=true` in `.env`.
2. Build the UI (`npm run buildReact`) and start the server (`npm start`).
3. The server skips external STUN/TURN, runs a built-in LAN UDP STUN server on port `3478` (`LOCAL_STUN_PORT`), advertises `_watchparty._tcp` via mDNS, caches uploaded `.srt`/`.vtt` subtitles in memory, and lists active local rooms + LAN URLs + QR codes on the home page and Invite modal.
4. Nearby devices open the printed LAN URL (or scan the QR code) to join rooms and share local video files (`File Share` -> `Direct` or `Relay`) or screen shares.
5. For **Screen Share** and **Video Chat** on non-localhost LAN IPs, browsers require HTTPS:
   - Run `npm run cert` to generate `certs/key.pem`, `certs/cert.pem` (with SANs for `localhost`, `<hostname>.local`, and your current LAN IPs), and `certs/ca.crt` (uses `mkcert` if installed, or `openssl` otherwise).
   - Set `SSL_KEY_FILE=certs/key.pem` and `SSL_CRT_FILE=certs/cert.pem` in `.env`, then rebuild/restart (`npm run buildReact && npm start`).
   - Re-run `npm run cert` whenever your host LAN IP changes. On peer devices using the `openssl` CA, either trust `certs/ca.crt` once or accept the HTTPS certificate prompt on first visit (important: Socket.IO `wss://` requires the browser to accept the HTTPS cert for the API host/port).

## Tech

- React
- TypeScript
- Node.js
- Redis
- MongoDB
- Docker
