# ReCircle

AI-based recycling matching platform for Da Nang, Vietnam. Take one photo, get the item classified by AI, and get connected with a nearby collector.
Team 2 (VOLT) project for the JNU-VKU CoLab Net-Zero hackathon.

## About

- Problem: In Da Nang, recyclables move through informal collectors and scrap dealers, but there is no tool linking residents and collectors, and sorting rules are confusing
- Solution: AI classifies the item and estimates its weight from a photo, a nearby collector reserves and picks it up, and the scrap dealer's scale confirms the weight to calculate carbon savings (CO₂e)
- Comparison case: Jeju "Clean House" (reference only)

## User guide (PDF)

[Tiếng Việt](docs/guide/ReCircle-guide-vi.pdf) · [한국어](docs/guide/ReCircle-guide-ko.pdf) · [English](docs/guide/ReCircle-guide-en.pdf)

## Service flow

1. A resident takes a photo of the recyclable
2. AI estimates the item and weight (asks a follow-up if unsure, warns for items that cannot be picked up)
3. The resident posts the item for pickup
4. A collector selects several posts on the map, reserves them, and checks the optimized route
5. After pickup, the collector drops off at the scrap dealer, and the scale reading confirms the weight per item
6. CO₂e = confirmed weight × EPA WARM v16 factor, shown as "estimate" until confirmed

## Team

| Role | Member |
|---|---|
| Backend, UI/UX (Figma) | Easeul |
| AI Modeling | Khoa |
| Frontend | Yejin |
| Data | Nhan |

## Structure

| Area | Status | Location |
|---|---|---|
| Frontend (web app) | Implemented | Repository root |
| Backend (Spring Boot) | Implemented, anonymous accounts | [ReCircle_BE](https://github.com/jnuxvku/ReCircle_BE) |
| AI classification model | Planned | |
| Data (item rule table, factors) | Planned | |

The design follows Easeul's Figma (ReCircle — Mobile UI). Progress and remaining work are tracked in Issues.

## Frontend

Built with Vite, React, TypeScript, and react-router-dom (HashRouter). Mobile width (390px) is the baseline; from 768px up it switches to a top nav, side margins (content up to 1240px) and two-column views. Without a backend it keeps its data in the browser; with `VITE_API_URL` it uses [ReCircle_BE](https://github.com/jnuxvku/ReCircle_BE).

### Run

```bash
npm install
npm run dev      # dev server
npm run build    # type check + build (dist/)
npm run preview  # preview the build
npm test         # unit and flow tests (Vitest)
```

### Screens (numbered as in Figma)

| No. | Screen | Route |
|---|---|---|
| 01 | Role select | `/` |
| 02, 13 | Home feed (desktop adds map) | `/home` |
| 03 | Snap a photo | `/snap` |
| 04 | AI result (editable) | `/result` |
| 05 | AI unsure, follow-up question | `/unsure` |
| 06 | Write post | `/post/new` |
| 07 | Map, find pickups (multi-select) | `/map` |
| 08 | Post detail | `/post/:id` |
| 09 | Reserve pickup | `/reserve/:id` |
| 10 | Optimized route | `/route` |
| 11 | My impact | `/impact` |
| 12 | Admin AI review (password) | `/admin` |
| – | My account: nickname, recovery code | `/account` |
| 14 | Pickups tab (collector) | `/pickups` |
| 15 | Complete pickup | `/pickup/:id/complete` |
| 16 | Picked up (resident view) | `/picked-up/:id` |
| 17 | My shares (resident) | `/pickups` |
| 18 | Not for pickup | `/not-for-pickup` |
| 19 | Sorting guide | `/guide` |
| 20 | Scrap dealer drop-off | `/dropoff` |

`/pickups` shows 14 (collector) or 17 (resident) depending on the role. The role is chosen on the first screen and can be switched at the bottom of the Impact screen.
Demo shortcuts on the snap screen: `1` normal result, `2` AI unsure, `3` not for pickup.
Install on a phone: open the demo link, then use "Add to Home Screen" (iOS Safari) or "Install app" (Android Chrome). The app shell works offline; the map needs a connection.
Maps use OpenStreetMap tiles (Leaflet), so the map needs an internet connection.
To use the real backend, start ReCircle_BE and put `VITE_API_URL=http://localhost:8080` in `.env.local`; see `docs/API.md`.
The app starts empty and every number comes from real use. At the bottom of the Impact screen, "Add sample posts" fills it for a presentation and "Delete all data" empties it. **With a backend, both act on the server's data for everyone.**
On the snap screen, the gallery button lets you pick a real photo to preview on the result screen (the AI result is still a sample).

### i18n (EN / VI / KO)

- `src/i18n/en.ts` is the source of truth; `vi.ts` and `ko.ts` must define the same keys (checked by types)
- The language is stored in `localStorage`; English is the fallback
- To add a string: add the key to `en.ts` → add the same key to `vi.ts` and `ko.ts` → use `t('key')` in the screen
- Vietnamese strings are a draft and need native review

### Source layout

```
src/
  App.tsx            routing
  components.tsx     shared UI (headers, tab bar, language switcher, map)
  store.tsx          app state: loads from the API, runs changes, shows errors
  api/               types.ts (what the app needs), http.ts (ReCircle_BE), local.ts (data in the browser)
  data.ts            types, CO2e factors, sample places
  i18n/              translations
  screens/           screens
```

### Sample values (to be finalized)

- Drop-off points, the scrap dealer, sorting rules, and the AI result without an AI server are samples
- CO₂e factors are placeholders (`FACTOR` in `src/data.ts`); final values will follow the EPA WARM v16 rule table
- App name, login (none in the demo), and collector rewards are undecided
