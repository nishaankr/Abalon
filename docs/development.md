# Developing Abalon

See [api.md](api.md) for the backend API. Code, packages and `dist/avalon-host` keep the original internal name.

## Run it
```bash
npm i -g pnpm@9    # once (Node 25 no longer ships corepack)
pnpm install
pnpm dev           # server :5170 + Vite UI :5173 (the phone uses the LAN URL printed)
pnpm verify        # lint + typecheck + all tests (incl. 10k-game simulations)
pnpm test:coverage # engine coverage gate (≥ 90%)
```

## Host a game night / share with others
```bash
pnpm host          # builds dist/avalon-host/ and starts it
```
`dist/avalon-host/` is self-contained (one `server.mjs` + `public/`). Zip it and share it: recipients need only Node.js 20+, then double-click `start.command` (macOS) or `start.bat` (Windows). See the README.txt inside.

The secret phone must be on the same wifi or hotspot as the laptop.

## Layout
- `packages/engine`: pure rules engine (no I/O, injected RNG)
- `packages/protocol`: socket event names, zod schemas, DTOs, typed event maps
- `apps/server`: Node + Socket.io LAN server, snapshots, QR
- `apps/web`: React app (both versions)

## GitHub Pages
Every push to `main` publishes the one-phone version (`.github/workflows/pages.yml`).

## Render
`render.yaml` runs the full game (laptop + phone) on Render. The server uses `RENDER_EXTERNAL_URL` for the pairing QR. On the free plan, games in progress are lost when the service restarts, sleeps or redeploys.
