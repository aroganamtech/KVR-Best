# KVR BEST

```
KVR_Best/
├── web/                One project: public website + admin dashboard
│   ├── index.html          website entry          -> /
│   ├── kvradmin/index.html admin entry            -> /kvradmin
│   ├── src/site/           website source (React, plain CSS)
│   ├── src/admin/          admin source (React, TypeScript, Tailwind)
│   ├── public/             static files (public/kvradmin = admin logos)
│   └── backend/            Express + Prisma + MongoDB API (admin + mobile app)
├── app/                Flutter mobile app
├── Doc/  logo/  prototype/
└── connect-phone-usb.bat   USB link between the phone and the backend (adb reverse)
```

## Run (development)
```
npm run install:all        # once, from KVR_Best
npm run dev:backend        # API   http://localhost:5000/api/health
npm run dev                # web   http://localhost:5174          (website)
                           #       http://localhost:5174/kvradmin (admin)
```
Or from `web/`: `npm install` then `npm run dev`.

## Phone <-> backend connection (USB, Wi-Fi, localhost)
The mobile app picks its connection by itself, in this order: **USB cable -> Wi-Fi LAN -> localhost/emulator**.
It checks `GET /api/health` before using an address, switches automatically if it stops answering (cable unplugged,
Wi-Fi dropped, backend restarted), and shows the current connection on the login screen (**Change** = manual choice).

* **USB (no Wi-Fi needed):** enable *USB debugging* on the phone, plug it in, accept the "Allow USB debugging" prompt,
  then run `connect-phone-usb.bat` (runs `adb reverse tcp:5000 tcp:5000`). The backend also re-applies the forwarding
  by itself every few seconds while it runs, so plugging the cable in later works too. App address: `http://127.0.0.1:5000/api`.
* **Wi-Fi:** phone and PC on the same network. No IP is hardcoded: when the app reaches the backend once (by USB or
  Wi-Fi) it learns the PC's current LAN address from `/api/health` and remembers it. Or type it under **Change > Custom URL**.
* **Backend start-up** lists every address (local, USB, Wi-Fi, other networks) and the USB / Wi-Fi status.

## Admin login: `/kvradmin`
Username + password, checked on the server (bcrypt hash, JWT). The initial admin is created from
`web/backend/.env` when the backend starts (or with `npm run admin:init` in `web/backend`):
```
ADMIN_USERNAME=kvrbestadmin
ADMIN_INITIAL_PASSWORD=<set a value>
```
Change it later in the admin under **Settings > Change Admin Password**. Admin sidebar includes
**Website Edit** (Website Dashboard, Job Openings, Applications), which manages the website's Careers content.

## Environment
| File | Variable | Purpose |
|---|---|---|
| `web/backend/.env` | `DATABASE_URL`, `JWT_SECRET`, `PORT`, `CORS_ORIGIN`, `ADMIN_USERNAME`, `ADMIN_INITIAL_PASSWORD` | backend |
| `web/.env` | `VITE_API_URL` | admin -> backend URL (production builds) |
| `web/.env` | `VITE_FIREBASE_*`, `VITE_*` social/WhatsApp links | website + Website Edit (see `web/.env.example`) |

## Production
```
npm run build              # writes web/dist (website at /, admin at /kvradmin, SEO pages, sitemap)
```
Upload the contents of `web/dist` to the web root (Apache/LiteSpeed). `.htaccess` files make deep links work for both
apps. Host the backend separately and build with `VITE_API_URL` pointing to it.
