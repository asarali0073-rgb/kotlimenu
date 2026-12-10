# KotliMenu

Cloud-based multi-restaurant digital menu system (Cloud Computing semester project).

| | Quick local test (`npm start`) | Cloud / Docker (`docker compose up`) |
|---|---|---|
| Database | file `data/db.json` | PostgreSQL / Amazon RDS (`DATABASE_URL`) |
| Menu images | local disk `data/uploads/` | Amazon S3 (`S3_BUCKET`) |
| Events to displays | in-process | PostgreSQL LISTEN/NOTIFY |
| Gateway | Next.js rewrites | Nginx container |

**For the AWS + Docker deployment follow `DEPLOYMENT.md`.** The rest of this file is the quick local mode.

- 4 microservices (auth 4001, restaurant 4002, menu 4003, notification 4004) + Next.js web on port 3000
- Next.js also works as the API gateway (`web/next.config.js`), so everything is on one address.

## Quick local run (only Node.js 18 or newer is needed, no Docker)

```bash
cd kotlimenu-ms
npm start
```

The first time it installs the packages by itself. Then open **http://localhost:3000/login**

- Email: `admin@kotlimenu.com`
- Password: `ChangeThisPassword123`

To change them: copy `.env.example` to `.env`, edit it, and delete the `data` folder once.

Production mode (faster): `npm run prod`

## Try it
1. Log in, add a restaurant (gets ID `REST001`).
2. Open `/display/REST001` in another tab or phone browser.
3. Upload a menu image in the admin panel. The display changes without refresh.

## Use PostgreSQL
1. Create a database (example: `kotlimenu`) and a user.
2. Copy `.env.example` to `.env` and un-comment `DATABASE_URL` (and `DB_SSL` for Amazon RDS).
3. `npm start`. The tables are created automatically on first start.

## Reset everything
JSON mode: stop the app and delete the `data` folder. PostgreSQL mode: drop and recreate the database, and delete `data/uploads`.

## Pages
`/login` · `/admin` · `/admin/restaurants` · `/admin/restaurants/new` · `/admin/restaurants/REST001` · `/admin/menus` · `/admin/settings` · `/display/REST001`

## REST API
| Method | Path | Service |
|---|---|---|
| POST | `/api/auth/login`, `/api/auth/logout`, `/api/auth/password` · GET `/api/auth/me` | auth |
| GET, POST | `/api/restaurants` | restaurant |
| GET, PATCH, DELETE | `/api/restaurants/:id` | restaurant |
| PATCH | `/api/restaurants/:id/subscription` | restaurant |
| GET, POST | `/api/restaurants/:id/menu` (multipart field `file`) | menu |
| PATCH | `/api/restaurants/:id/menu/:menuId` (restore) | menu |
| GET | `/api/display/:id`, `/api/media/:menuId` | menu (public) |
| GET | `/api/display/:id/events` (SSE) | notification (public) |
| GET | `/api/notifications/activity` | notification |
| GET | `/api/health`, `/api/health/{auth,restaurants,menus,notifications}` | health |
