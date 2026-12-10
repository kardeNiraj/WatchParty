# Session Progress & Regression Tracker

> Living tracker for additions, fixes, and regression prevention in the WatchParty codebase.
> Update this file after every implemented feature, bug fix, or regression resolution.

---

## 1. Codebase Context Snapshot

- **Stack**: React 18 + TypeScript + Mantine 8 + Vite (`src/`) | Node.js + Express 5 + Socket.IO 4 + TypeScript (`server/`)
- **Optional Infrastructure**: MongoDB (`MONGODB_URI`, room persistence, linked accounts, active users, VBrowser pools), Redis (metrics, session/clientId anti-spoof, time series), Firebase (auth), Docker / Hetzner / DigitalOcean / Scaleway (`server/vm/`, `server/vmWorker.ts` for Neko VBrowsers), Discord bot (`server/discordBot.ts`)
- **Deployment Split**:
  - Frontend: Netlify static SPA (`netlify.toml`, `npm run buildReact` -> `build/`, `VITE_SERVER_HOST` pointing to backend API)
  - Backend: Persistent Node.js server (`server/server.ts`, `Dockerfile`, `CORS_ORIGIN` configurable)
- **Entry Points**:
  - Client routing & top-level auth/metadata state: [`src/index.tsx`](src/index.tsx)
  - Room client & media/WebRTC orchestration: [`src/components/App/App.tsx`](src/components/App/App.tsx)
  - Server HTTP API, Socket.IO setup, shard loading, HLS relay, VBrowser WS proxy: [`server/server.ts`](server/server.ts)
  - Room state, Socket.IO room namespace handlers, sync, chat, playlist, VBrowser lifecycle: [`server/room.ts`](server/room.ts)
- **Media & Streaming Modes**:
  - Direct HTTP video / `.mpd` (DASH) / `.m3u8` (HLS) / Magnet (WebTorrent) via `HTML` player (`src/components/App/HTML.ts`)
  - YouTube via `YouTube` player (`src/components/App/YouTube.ts`)
  - Screen share & File share via WebRTC (`src/utils/webrtcPeer.ts`), P2P range sharing (`src/utils/p2pRangeShare.ts`), client-side WebCodecs/mediabunny transcoding (`src/utils/clientTranscode.ts`), and HLS relay (`src/utils/hlsPublisher.ts`, `server/utils/hlsRelay.ts`)
  - Cloud Virtual Browser (Neko) via `src/components/VBrowser/VBrowser.tsx` and `server/utils/vbrowserGateway.ts`
- **Build & Typecheck Scripts** (`package.json`):
  - `npm run dev` — watch & run `server/server.ts`
  - `npm run ui` — run Vite dev server
  - `npm run typecheck` — `tsc --project src/tsconfig.json --noEmit`
  - `npm run typecheckServer` — `tsc --project server/tsconfig.json`
  - `npm run build` — `vite build && npm run typecheck && npm run typecheckServer`

---

## 2. Implemented Additions & Features

| Date | Feature / Addition | Summary & Key Files | Status |
| :--- | :--- | :--- | :--- |
| 2026-12-10 | Remove Stripe & unlock Plus features | Removed `stripe` dependency, `server/utils/stripe.ts`, `server/syncSubs.ts`, `syncSubs` in `server/ecosystem.config.js`, `/checkoutSub`, `/subSuccess`, `/manageSub`, `/updateEmail`, `SubscribeButton.tsx`, `SubscribeModal.tsx`. Unlocked Plus features across `src/MetadataContext.ts`, `server/room.ts`, `server/server.ts`, `VBrowserModal.tsx`, `FileShareModal.tsx`, `ScreenShareModal.tsx`, `SettingsModal.tsx`, `PermanentRoomModal.tsx`, `ProfileModal.tsx`, `TopBar.tsx`, `Chat.tsx`, `Pages.tsx`. | Done (typechecked + built) |
| 2026-12-10 | Replace PostgreSQL with MongoDB | Replaced `pg` & `@types/pg` with official `mongodb` driver. Created `server/utils/mongo.ts` (`MONGODB_URI` / `MONGODB_DB_NAME`, automatic indexes for `room`, `vbrowser`, `link_account`, `active_user`). Migrated `server/server.ts`, `server/room.ts`, `server/cleanup.ts`, `server/utils/getStats.ts`, `server/vm/base.ts`, `server/vm/binpack.ts`, `server/config.ts`, `src/components/Debug/Debug.tsx`. Removed `server/utils/postgres.ts`. | Done (typechecked) |
| 2026-12-10 | Netlify + custom domain compatibility | Added `netlify.toml` (SPA `/* -> /index.html` redirect, `npm run buildReact`, `build/` publish, Node 24). Added configurable `CORS_ORIGIN` + `trust proxy` + safe missing-`build/` fallback in `server/server.ts`. Added `PUBLIC_HOST` / `SERVER_HOST` config for `server/discordBot.ts`. Updated `.env.example` and `README.md`. | Done (typechecked + built) |
| 2026-12-10 | Offline / Local LAN P2P mode | Added `OFFLINE_MODE` (`server/config.ts`), host-only WebRTC ICE (`iceServers: []`, `offlineMode: true` in `server/utils/iceServers.ts` and `src/utils/utils.ts`), LAN IP + mDNS `_watchparty._tcp` discovery (`server/utils/lan.ts`, `bonjour-service`), `GET /localInfo` + `Room.getLocalSummary()`, in-memory subtitle fallback when Redis is absent (`server/server.ts`), local QR codes + nearby rooms/devices UI (`src/components/LocalNetwork/LocalNetwork.tsx`, `Home.tsx`, `InviteModal.tsx`), and offline-safe error guards in `Announce.tsx`, `App.tsx`, `VideoChat.tsx`, `SubtitleModal.tsx`, `utils.ts`. | Done (typechecked + built) |
| 2026-12-10 | Local HTTPS SAN certs for LAN P2P Screen/Video Chat | Added `dev/gen-lan-cert.sh` (`npm run cert`, uses `mkcert` if installed or `openssl` local CA + SAN cert for `localhost`, `*.local`, `127.0.0.1`, `::1`, and LAN IPs). Generated `certs/key.pem`, `certs/cert.pem`, `certs/ca.crt`, gitignored `/certs`, configured `SSL_KEY_FILE` / `SSL_CRT_FILE` in `.env`, `.env.example`, `README.md`. | Verified via HTTPS on `localhost:8085` & `192.168.0.228:8085` |
| 2026-12-10 | UI polish & mobile responsiveness | Overhauled `src/index.css`, `App.module.css`, `App.tsx`, `Home.module.css`, `Home.tsx`, `TopBar.module.css`, `TopBar.tsx`, `Controls.module.css`, `Controls.tsx`, `LocalNetwork.tsx`, `Chat.tsx`, `Chat.module.css`, and modal tables (`VBrowserModal.tsx`, `FileShareModal.tsx`, `ScreenShareModal.tsx`, `PermanentRoomModal.tsx`) to eliminate mobile horizontal overflow and modernize cards/headers/toolbars. | Done (typechecked + built) |
| 2026-12-10 | Railway single-service Docker deploy setup | Added `.dockerignore` (excludes local `.env`, `certs/`, `node_modules/`, `build/`), `railway.toml` (`/ping` healthcheck, `DOCKERFILE` builder), and hardened `Dockerfile` (`npm ci --include=dev` before `NODE_ENV=production`, `VITE_*` build args, direct `CMD ["node", "server/server.ts"]`). Documented in `README.md`. | Config verified |

---

## 3. Bug Fixes & Hardening Implemented

| Date | Issue | Fix Summary & Key Files | Verified By |
| :--- | :--- | :--- | :--- |
| 2026-12-10 | Trailing slash in `VITE_SERVER_HOST` breaks URLs & Socket.IO namespaces | Normalized `serverPath` in `src/utils/utils.ts` (and `PUBLIC_HOST`/`SERVER_HOST` in `server/discordBot.ts`) with `.replace(/\/+$/, "")`. | `npm run typecheck`, `npx vite build` |
| 2026-12-10 | Hardcoded `watchparty.me` OAuth redirect & Firebase fallback on custom domains | Updated `src/config.ts` so `VITE_OAUTH_REDIRECT_HOSTNAME` defaults to `window.location.origin` and `VITE_FIREBASE_CONFIG` defaults to `""`. Hid `SignInButton` in `src/components/TopBar/TopBar.tsx` when `VITE_FIREBASE_CONFIG` is unset to prevent uninitialized `firebase.auth()` crash. | `npm run typecheck`, `npx vite build` |
| 2026-12-10 | Backend crash/ENOENT on unknown routes when `build/` is absent (Netlify split deploy) | Guarded `express.static` and `/*splat` `sendFile` in `server/server.ts` with `fs.existsSync(config.BUILD_DIRECTORY)`, returning `404` JSON otherwise. | `npm run typecheckServer` |
| 2026-12-10 | Case-insensitive `vanity` uniqueness & duplicate error handling in MongoDB | Added `vanityLower` partial unique index in `server/utils/mongo.ts`, synchronized `vanityLower` in `server/room.ts` (`setRoomState`, `setRoomOwner`), queried `vanityLower` in `server/server.ts` (`/resolveRoom/:vanity`), and handled `err.code === 11000`. | `npm run typecheckServer` |
| 2026-12-10 | Offline ICE rejection & missing `navigator.mediaDevices` / Redis subtitle failures | Fixed `getIceServers()` (`src/utils/utils.ts`) rejecting `iceServers: []` when `offlineMode: true`; added in-memory subtitle cache fallback in `server/server.ts` (`POST /subtitle`, `GET /subtitle/:hash`); guarded `navigator.mediaDevices` in `App.tsx` and `VideoChat.tsx` and offline fetches in `Announce.tsx` and `utils.ts`. | `npm run typecheck`, `npm run typecheckServer`, `npx vite build` |
| 2026-12-10 | Remote `mongodb+srv://` Atlas URI crashing/hanging in `OFFLINE_MODE` | Updated `server/utils/mongo.ts` to skip `mongodb+srv://` when `OFFLINE_MODE=true`, set `serverSelectionTimeoutMS` (3s offline / 10s online), and return `undefined` gracefully on connect failure instead of throwing in routes. Wrapped `getDisplayMedia` cancel errors in `App.tsx`. | Verified live `PORT=8085` boot + `curl --cacert certs/ca.crt` `/ping`, `/iceServers`, `/localInfo` |
| 2026-12-10 | Mobile horizontal overflow across Room, Home, TopBar, Chat, and Modals | Removed fixed `width: 400` on `rightColumn`, fixed `.mobileStack` `calc(100% - 8px)` + margin overflow, removed inline `flexDirection: row-reverse` overriding mobile Home media queries, added `box-sizing: border-box` + `overflow-x: clip`, wrapped modal tables in `Table.ScrollContainer`, and clamped `Alert` / `Menu.Dropdown` / `replyTooltip` widths. | `npm run typecheck`, `npm run typecheckServer`, `npx vite build` |

---

## 4. Regression Log (Do Not Repeat)

> Strictly record every regression fixed during development: what broke, why it happened, what invariant must hold, and how to verify it before shipping future edits.

### REG-001: Self-signed LAN TLS cert rejected as invalid on iOS/macOS Safari (825-day validity & missing CA KeyUsage)
- **Date**: 2026-12-10
- **Symptom**: Mobile Safari showed `"Loading Error. The certificate for this server is invalid. You might be connecting to a server that is pretending to be \"192.168.0.228\""` and laptop showed Not Secure.
- **Root Cause**: `dev/gen-lan-cert.sh` generated the leaf certificate with `-days 825` (exceeding Apple's 398-day maximum for TLS server certificates) and generated `certs/ca.crt` without `keyUsage = critical, digitalSignature, cRLSign, keyCertSign`. Also, any local CA (`openssl` or `mkcert`) shows untrusted until its root CA (`certs/ca.crt` or `mkcert` rootCA) is trusted in the device OS.
- **Fix Applied**: Updated `dev/gen-lan-cert.sh` to enforce `-days 365` (`<= 398` days), `basicConstraints=critical,CA:FALSE`, `keyUsage=critical,digitalSignature,keyEncipherment`, remove wildcard `*.local`, and add proper `v3_ca` extensions (`keyCertSign`, `cRLSign`) on `certs/ca.crt`. Regenerated `certs/`.
- **Prevention Rule / Invariant**: Leaf TLS certificates generated for LAN/Apple devices MUST have validity `<= 398` days (use `365`), explicit SANs for `localhost` + LAN IPs, and a CA with `CA:TRUE` + `keyCertSign`.
- **Verification**: `openssl x509 -in certs/cert.pem -noout -dates -ext subjectAltName` confirms `<= 365` days validity and exact LAN IP SAN.

### REG-002: Blank video on LAN viewer devices for Standard (P2P) File Share and Screen Share
- **Date**: 2026-12-10
- **Symptom**: Host device showed file/screen share properly, while other LAN devices saw only a blank player screen for both file streaming and screen sharing.
- **Root Cause**:
  1. `OFFLINE_MODE` returned `iceServers: []`, forcing browsers without `getUserMedia` permission (viewers) to emit only `.local` mDNS ICE candidates, which frequently fail to resolve on phones/hotspots.
  2. `App.tsx` `setupRTCConnections` had an async race across `await getIceServers()` where concurrent `roster` + `signalSS` calls overwrote `this.consumerConn`, dropping the SDP offer, and dropped early `signalSS` messages arriving before `REC:host` set `roomMedia`.
  3. `App.tsx` `onTrack` reset `leftVideo.src = ""` on every incoming track (audio + video), and `localPlay()` ignored `NotAllowedError` on mobile browsers without showing the Unmute overlay or retrying muted playback.
  4. `WebRTCPeer.ts` did not fall back when `transformLocalAnswer` (`multiopus` SDP rewrite) was rejected by a mobile browser.
- **Fix Applied**:
  - Added built-in RFC 5389 UDP STUN server (`server/utils/localStun.ts`) started in `OFFLINE_MODE` (`LOCAL_STUN_PORT=3478`) and returned via `server/utils/iceServers.ts` so LAN peers resolve real IPv4 addresses without internet.
  - Serialized `setupRTCConnections` with `setupRTCQueue`, buffered early `signalSS` in `pendingSignalsSS` until `consumerConn` initializes, fixed `onTrack` (`removeAttribute("src")`, single `srcObject` assignment), and handled `NotAllowedError` in `localPlay()` (`App.tsx`).
  - Added `setLocalDescription` fallback in `src/utils/webrtcPeer.ts` when `transformLocalAnswer` SDP is rejected.
- **Prevention Rule / Invariant**:
  - Never allow concurrent `setupRTCConnections` runs to overwrite `consumerConn` or drop early `signalSS` offers; keep `setupRTCQueue` + `pendingSignalsSS`.
  - In `OFFLINE_MODE`, provide the local LAN STUN server (`localStun.ts`) rather than empty `iceServers: []` alone so mobile viewers do not stall on `.local` mDNS ICE.
  - Never ignore `NotAllowedError` in `localPlay()`; fall back to muted playback + `isAutoPlayable: false` overlay.
- **Verification**: `npm run typecheck`, `npm run typecheckServer`, `npx vite build`, and live `PORT=8085 LOCAL_STUN_PORT=3479` test confirming `/iceServers` returns `stun:192.168.0.228:3479` and UDP STUN Binding Response `0x0101` (`XOR-MAPPED-ADDRESS`).

### REG-003: Docker/Render `npm ci` failed with `Missing: bufferutil@4.2.0 from lock file`
- **Date**: 2026-12-10
- **Symptom**: Render Docker build failed at step `RUN npm ci --include=dev` with `npm error code EUSAGE` / `Missing: bufferutil@4.2.0 from lock file`.
- **Root Cause**: `bittorrent-tracker@11.2.3` (via `webtorrent`) lists `"bufferutil": "^4.0.8"` in `optionalDependencies`, which was absent from the macOS-generated `package-lock.json`; `npm ci` on Linux (`node:24-alpine`) strictly errors when any `optionalDependencies` entry is missing from `package-lock.json`.
- **Fix Applied**: Updated `Dockerfile` to run `npm install --include=dev --no-audit --no-fund` (honors `package-lock.json` while resolving cross-OS optional dependencies without failing) and ran `npm install --package-lock-only` + `npm ci --include=dev --dry-run`.
- **Prevention Rule / Invariant**: In `Dockerfile` built from macOS-maintained lockfiles, avoid brittle cross-platform `npm ci` failures on optional native packages by using `npm install --include=dev --no-audit --no-fund`, and always keep `package-lock.json` synced after dependency changes.
- **Verification**: Inspected `deploy_logs.log` (lines 43-49), checked `npm ls bufferutil utf-8-validate`, synced `package-lock.json`, and updated `Dockerfile`. Live Render rebuild pending user push.

### Critical Invariants (Prevent Regressions)
- **`room.data` storage format in MongoDB**: `room.ts` `saveRoom()` stores `JSON.parse(this.serialize())` as a native BSON object (not a JSON string), so `server.ts` (`JSON.stringify(persistedRoom.data)`), `/roomData/:roomId`, and `getStats.ts` (`"data.video"`) all work without double-encoding. Never store a raw JSON string in `room.data`.
- **`vanity` / `vanityLower` parity**: Whenever `vanity` is written or cleared on `room`, `vanityLower` must be updated in the same operation (`cleanVanity ? cleanVanity.toLowerCase() : null`).
- **Atomic VM claiming/deallocation**: `VMManager.assignVM` uses `findOneAndUpdate` and `resizeVMGroupDecr` uses `findOneAndDelete` (`{ _id, state: "available" }`) to preserve single-winner concurrency previously provided by `FOR UPDATE SKIP LOCKED`.
- **Import preservation during refactors**: When replacing DB/auth imports in `server/server.ts` or `server/room.ts`, verify `npm run typecheckServer` immediately so adjacent utility imports (`firebase.ts`, `time.ts`, `vm/utils.ts`, `node:path`) are never dropped.
- **Offline `iceServers: []` handling**: `getIceServers()` in `src/utils/utils.ts` must continue accepting empty `iceServers: []` when `data.offlineMode === true`; otherwise WebRTC falls back to public STUN servers and stalls offline LAN connections.

_No post-merge regressions recorded yet._
