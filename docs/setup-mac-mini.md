# Running Mission Control on the Mac mini

Goal: the Mac mini serves **this repo's app** (OpenClaw backend + v4 workspace
frontend) on the tailnet, replacing the static v4 prototype as the thing Ben
uses day to day. The prototype stays on disk as design reference only.

## 1. Prerequisites (one-time)

- Docker Desktop for Mac, running.
- Git access to `jbp326/simplepro-mission-control`.

## 2. Clone and check out the working branch

```bash
git clone https://github.com/jbp326/simplepro-mission-control.git ~/mission-control
cd ~/mission-control
git checkout claude/gallant-mccarthy-8r12dl
```

## 3. Configure environment

```bash
cp .env.example .env
```

Edit `.env`:

- `AUTH_MODE=local`
- `LOCAL_AUTH_TOKEN=` a random value of 50+ characters — generate with
  `openssl rand -hex 32`. This token is the sign-in credential.
- Leave `NEXT_PUBLIC_API_URL=auto` — the frontend resolves the API to
  `http://<current-host>:8000`, which works both on the mini (`localhost`)
  and from other tailnet devices (MagicDNS hostname).

## 4. Build and start

```bash
docker compose -f compose.yml --env-file .env up -d --build
```

Check: `http://localhost:8000/healthz` returns ok, `http://localhost:3000`
loads the UI. Sign in with the `LOCAL_AUTH_TOKEN` value.

From any tailnet device: `http://cdg.tail60dab2.ts.net:3000` (tailnet
machines can reach the mini's ports directly; `tailscale serve` is only
needed if you want HTTPS on 443 — repoint it from the prototype to
`localhost:3000` whenever you're ready to retire the old URL).

## 5. First-run setup inside the app

1. Go to `/cdg/dashboard` → click **Create board group** (provisions the CDG
   workspace).
2. Admin → Boards → create the CDG boards: Fabrication, Growth, Automation,
   Procurement (these become the dashboard's calendar lanes and stat cards).
3. Repeat for `/sp` and `/pf` when ready.
4. Go to `/cdg/automation` (Structure Estimator) and test the **Site Lookup**
   with a real address — this is the first live test of the USGS/Census
   integration (it could not be network-tested from the build sandbox).

## 6. Updating after new pushes

```bash
cd ~/mission-control
git pull
docker compose -f compose.yml --env-file .env up -d --build
```

## Notes

- The v4 prototype (`cdg-projects-review`) is superseded as a running app.
  Its remaining value is the BOM Generator source (`index.html`) and
  `DESIGN.md` — commit both into `docs/design/` in this repo so the BOM
  math can be ported into the Automation suite.
- Agents (Hermes/OpenClaw) connect via the backend API with the same
  `LOCAL_AUTH_TOKEN`; boards/tasks they create appear on the dashboard
  automatically.
