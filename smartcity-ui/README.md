# Smart City UI (Vite + React)

Modern React frontend for the Smart City platform. Built with Vite, React 18, Material UI 6, and Framer Motion for subtle animations. The app consumes the Smart City backend (`http://localhost:3001` by default) for all data and authentication flows.

## Requirements
- Node.js 18+ and npm.
- Smart City backend running locally (or update the API base URL).

## Quick start
```powershell
cd smartcity-ui
npm install
npm run dev
```
Open the URL printed by Vite (usually `http://localhost:5173`). Sign up or log in to unlock all pages.

## Environment configuration
- The frontend reads `VITE_API_BASE` from `.env`. If the backend runs on a different host or port, create `.env` in this folder with:
  ```
  VITE_API_BASE=http://localhost:3001
  ```
- Restart `npm run dev` after changing `.env`.

## Available scripts
| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server with hot module reload. |
| `npm run build` | Create a production build in `dist/`. |
| `npm run preview` | Preview the production build on `http://localhost:4173` (uses `dist/`). |

## Application structure
- `src/App.jsx` - Main router and page implementations (Home, Jobs, Tourism, Student, Business, Mobility map, Admin, Uploads, Auth routes).
- `src/components/Layout.jsx` - Top-level shell (AppBar, Drawer, theme toggle, responsive layout).
- `src/components/ResultCard.jsx` - Reusable card for list/grid results.
- `src/api.js` - Helper for calling backend endpoints with JWT support.
- `src/theme.js` - Custom Material UI theme with palette, typography, and component overrides.

The UI persists JWT tokens in `localStorage`, injects them into API requests, and automatically redirects to `/login` when the session expires.

## Styling and customization
- Material UI styling is centralised in `src/theme.js`. Extend the palette or component overrides there.
- To tweak layout, modify `components/Layout.jsx` (drawer items, avatar menu, etc.).
- Additional icons or illustrations can be imported from `@mui/icons-material` or any other icon set.
- Animations use Framer Motion; wrap new components in `<motion.*>` primitives for consistent transitions.
- The `/transport` mobility view relies on `react-leaflet` + `leaflet` for mapping. The default OpenStreetMap tile layer is bundled; swap the provider inside `Transport()` in `App.jsx` if you need different tiles or attribution.

## Troubleshooting
- **404 API responses**: confirm `VITE_API_BASE` matches the backend URL.
- **CORS errors**: the backend must include the frontend origin; the provided backend already allows all origins.
- **Design tokens ignored**: restart `npm run dev` after editing `src/theme.js` to avoid caching artefacts.
- **JWT rejected**: refresh the token by logging in again; expired tokens are cleared automatically.

For deeper backend interactions and endpoint details, refer to `../backend/README.md`.
