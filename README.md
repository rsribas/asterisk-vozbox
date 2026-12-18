# Asterisk VozBox

Full-stack **telemarketing / call-monitoring platform** integrated with **Asterisk CDR**.

Built to operate on real telephony data at scale: paginated CDR queries, monitoring workflows, dashboards, and multi-user access with JWT roles.

## Stack

| Layer | Tech |
| --- | --- |
| Backend | Node.js · TypeScript · Express · Sequelize · MySQL |
| Frontend | Vue 3 · Vite · Tailwind CSS · Pinia · Vue Router |
| Runtime | Docker Compose (API + app MySQL + Nginx SPA) |
| Integration | Read-only Asterisk `cdr` MySQL · AGI / dialplan snippets |

## Highlights

- **Dual-database design** — application DB + remote Asterisk CDR (read-only)
- **CDR search with hard pagination** — `limit` / `offset` and indexed filters for large tables
- **Dashboard KPIs** — call volume, monitoring backlog, reminders
- **Records / monitoring workflow** — assign, complete, audit who finished a review
- **Admin user management** — JWT + role-based access
- **Asterisk integration kit** — AGI scripts and dialplan snippets under `integrations/asterisk/`

## Repository layout

```text
backend/        REST API (auth, CDR, dashboard, records, todos)
frontend/       Vue 3 SPA
integrations/   Asterisk AGI + dialplan examples
docker-compose.yml
.env.example
README.txt      Detailed Portuguese ops guide
```

## Quick start (Docker)

```bash
cp .env.example .env
# Set JWT_SECRET, app MySQL passwords, and CDR_DB_* for the remote Asterisk CDR

docker compose up -d --build
```

| Service | Default URL |
| --- | --- |
| Frontend | http://localhost:8080 |
| Backend API | http://localhost:3000 |
| App MySQL | localhost:3307 |

Local admin seed credentials are documented in `README.txt` (change immediately outside local use).

## Architecture sketch

```text
┌────────────┐     JWT      ┌─────────────────┐
│  Vue SPA   │ ───────────► │  Express API    │
└────────────┘              └────────┬────────┘
                                     │
                    ┌────────────────┼────────────────┐
                    ▼                                 ▼
            ┌──────────────┐                 ┌────────────────┐
            │ App MySQL    │                 │ Asterisk CDR   │
            │ users/todos/ │                 │ (read-only)    │
            │ records      │                 └────────────────┘
            └──────────────┘
```

## Ops notes

- Full setup, migrations, seeds, and Apache/Nginx deploy steps: see [`README.txt`](./README.txt)
- Never commit `.env` files; only `.env.example` variants are tracked
- CDR connection must allow `SELECT` on the CDR table from the API host

## License

Private portfolio / consulting artifact. Contact the author for reuse terms.
