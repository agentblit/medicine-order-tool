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
| `AGENTBLIT_APP_URL` | Agentblit console URL: OIDC issuer for sign-in and post-setup redirect base |
| `PUBLIC_BASE_URL` | App base URL (setup `configuration_url`, Better Auth) |
| `BETTER_AUTH_SECRET` | Better Auth signing secret (required, 32+ random bytes: `openssl rand -base64 32`) |
| `AGENTBLIT_CLIENT_ID` | OAuth client id for "Login with Agentblit" (`medicine-order-tool`) |
| `AGENTBLIT_CLIENT_SECRET` | OAuth client secret, printed once by `pnpm oauth:seed` in the console repo |

Sign-in is "Login with Agentblit" only; there is no email/password sign-up.

## Production deploy

Runs in every region (India, US, Singapore) at `https://medicine-order-tool.<region>.agentblit.com`
(app + Postgres), from `infra/regions/base/connectors/medicine-order-tool.yaml`. Secrets go in
`infra/regions/<region>/connectors/medicine-order-tool-secret.yaml` (copy
`infra/regions/base/connectors/medicine-order-tool-secret.example.yaml`); "Login with Agentblit" uses
that region's console, which has its own OAuth client for `medicine-order-tool`.

Every region runs the `latest` image. Build once, push it, then restart each region:

```bash
cd medicine-order-tool
image=registry.agentblit.com/medicine-order-tool
tag=$(git rev-parse --short HEAD)
docker build --platform linux/amd64 --provenance=false -t $image:latest -t $image:$tag .
docker push $image:$tag && docker push $image:latest
for r in in us sg; do
  kubectl --kubeconfig ~/.kube/agentblit-$r.yaml -n internal rollout restart deployment/medicine-order-tool
  kubectl --kubeconfig ~/.kube/agentblit-$r.yaml -n internal rollout status deployment/medicine-order-tool
done
```

The commit tag is the same image, kept for rollback: tag an older one as `latest`, push it and
restart. No change in `infra` is needed.

Health: `https://medicine-order-tool.in.agentblit.com/api/health` (likewise `.us.` and `.sg.`).
