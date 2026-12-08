# KotliMenu (simple local edition)

Multi-restaurant digital menu system. **No Docker, no database server, no AWS needed.**

- Data is saved in `data/db.json`
- Menu images are saved in `data/uploads/`
- 4 microservices (auth 4001, restaurant 4002, menu 4003, notification 4004) + Next.js web on port 3000
- Next.js also works as the API gateway (`web/next.config.js`), so everything is on one address.

## Run (only Node.js 18 or newer is needed)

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

## Reset everything
Stop the app and delete the `data` folder.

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
