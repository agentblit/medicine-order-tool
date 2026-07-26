# Medicine Order Tool

Standalone HTTP connector for Agentblit medicine ordering.

## HTTP contract

| Endpoint | Method |
|----------|--------|
| `/api/1.0/tools/list` | GET |
| `/api/1.0/tools/call` | POST |
| `/api/1.0/orders` | GET |
| `/api/1.0/connector/status` | GET |
| `/api/1.0/connector/disconnect` | POST |
| `/setup` | GET (config UI) |
| `/api/health` | GET |

Agent context header (required on status/call/disconnect/orders):

- `X-Agentblit-Agent-Id`

List orders (query params):

- `email` (optional; filters to one customer)

Status response:

```json
{ "status": "setup_required" | "configured", "configuration_url": "https://.../setup" }
```

Setup URL includes query params: `agentId`, `connectorKey=medicine_order`.

## Tools

| Tool | Permission |
|------|------------|
| `search_medicine` | always_allow |
| `order_medicines` | needs_approval |

## Local development

Uses a remote Postgres `DATABASE_URL` (no local Docker DB required):

```bash
cp .env.example .env
pnpm install
pnpm dev
# app: http://localhost:3081
# db:migrate (generate + apply) runs automatically on pnpm dev
```

Reset the database (drops medicine, auth, and drizzle schemas; keeps `drizzle/` SQL files):

```bash
pnpm db:clean
pnpm dev   # re-applies migrations
```

## Environment

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | Postgres connection |
| `AGENTBLIT_APP_URL` | Post-setup redirect base |
| `PUBLIC_BASE_URL` | App base URL (setup `configuration_url`, Better Auth) |
| `BETTER_AUTH_SECRET` | Better Auth signing secret (required) |

## Build and push

```bash
docker build --platform linux/amd64 -t registry.agentblit.com/medicine-order-tool:latest .
docker push registry.agentblit.com/medicine-order-tool:latest
```
