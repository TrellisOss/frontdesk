# Trellis — Front Desk

SvelteKit app for clinic staff to create records requests in under a minute and
watch them move through the request lifecycle.

Talks to the Go backend over `/v1/requests` (server-side only; the API key never
reaches the browser). Config in `.env`: `TRELLIS_API_URL`, `TRELLIS_API_KEY`.

The clinic's own identity (name, address, fax, timezone) is **not** configured
here — it lives in the backend on the `partners` row and is edited at
`/settings`. The API key is what selects the clinic, so one deploy can serve any
clinic without a rebuild.

## Run

Needs Node ≥ 20.12 (the toolchain uses `node:util` `styleText`). Use Node 22:

```bash
nvm use            # reads .nvmrc (22)
pnpm install
pnpm dev           # http://localhost:5175
```

The Go backend must be running (`cd ../trellis && make up && make run`).

## Layout

- `/` — new-request form (left) + live queue with the lifecycle **track** (right)
- `/requests/[id]` — one request: labeled track + timestamped event timeline
- `src/lib/track.js` — maps backend states onto the 5-node track + badge tone
- `src/lib/server/trellis.js` — server-only backend client
