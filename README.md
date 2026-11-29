# AirNest

A calm, household-focused air-quality planner that turns live Open-Meteo pollution readings into clear, deterministic daily actions.

**Live demo:** https://air-nest-8yhy.onrender.com

Off campus - 4E5664

## Problem statement

During winter smog episodes, families face rapidly changing particulate pollution (PM2.5 and PM10) but get raw AQI numbers without practical context for children, older adults, cooking ventilation, or commuting. AirNest pairs verified outdoor air-quality readings with transparent, household-specific guidance so families can decide when to move activities indoors, when to ventilate briefly, and how daily choices add up—without fabricated numbers or medical claims.

## Features

- **City search and location** — Switch cities via Open-Meteo Geocoding (`/api/geocode`), device geolocation, or saved `localStorage` location.
- **Health guidance by AQI band** — Deterministic US AQI band advice highlighting sensitive household groups (children, older adults, asthma/heart-lung).
- **Daily plan** — Morning, afternoon, and evening actions tailored to house type, cooking fuel, commute mode, and household vulnerabilities.
- **Smog Budget** — Illustrative `100 µg·h/m³` 1-hour outdoor PM2.5 planning scale showing baseline burden and savings from unique completed actions.
- **Trends** — Past 24-hour and next 48-hour US AQI / PM2.5 SVG chart with a deterministic cleanest 2-hour outdoor window insight.
- **City comparison** — Side-by-side US AQI, PM2.5, and PM10 comparison for up to 3 cities with parallel fetching and per-city retry.
- **Map** — Interactive client-only Leaflet map with OpenStreetMap tiles, AQI-colored markers, and click-anywhere sampling.
- **Voice read-aloud** — Optional browser `SpeechSynthesis` summary of today's plan in English or Hindi.
- **My Impact** — 7-day exposure-avoidance chart and commute CO2 reduction tracker backed by completed actions.
- **Community** — Anonymous neighborhood clean-air challenge aggregates powered by Supabase RPCs (no member details exposed).
- **English and Hindi** — Full bilingual UI toggle (`EN` / `हि`) across navigation, plans, health guidance, status labels, and error states.

## How it works

### Architecture & data flow

1. **Browser-first Open-Meteo fetching (`src/lib/client/aq-direct.ts`)**: Because shared hosting IPs can hit Open-Meteo free-tier rate limits, the browser checks a 15-minute `localStorage` cache per rounded coordinates, deduplicates concurrent in-flight requests, and queries `air-quality-api.open-meteo.com` and `api.open-meteo.com` directly first (`Live (direct)`).
2. **Server fallback & cooldown (`src/lib/services/aq.ts`, `/api/aqi`, `/api/aqi/trends`)**: If the browser request fails, the client falls back to Next.js API routes (`Live (server)`). The server caches readings for 15 minutes in memory, serves `Stale` cache up to 6 hours if upstream fails, never retries HTTP `429` (entering a 10-minute cooldown that serves cached/stale data or `rate_limited` immediately), and retries up to 2 times only on `5xx` or network/timeout errors.
3. **Stale & unavailable states**: If both live browser and server calls fail and no `localStorage` or server reading within 6 hours exists, AirNest shows `Unavailable` with a localized reason (`rate_limited`, `timeout`, `network`, `bad_response`, `invalid_coordinates`) and a **Retry** button—never invented numbers.
4. **Daily plan generation (`/api/plan`)**: Accepts the household profile and validated client AQI (`live`, `live (direct)`, `cached`, or `stale`) so `/api/plan` avoids redundant server Open-Meteo calls when the browser already has valid readings. Plan fetch failures are isolated to the Daily Plan view and never hide valid AQI readings.

### Deterministic engine vs. optional GenAI

- **100% deterministic (`src/lib/aq-bands.ts`, `src/lib/impact/engine.ts`)**: All US AQI health bands, rule-based daily recommendations, exposure avoidance estimates, CO2 commute estimates, cleanest-window calculations, and Smog Budget math are deterministic TypeScript.
- **Optional GenAI wording enrichment (`src/lib/services/ai.ts`)**: Disabled unless **both** `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL` are set on the server. When enabled, Claude can only rewrite `instruction` and `why` text; a strict validator rejects any output containing digits, measurement units, unknown action IDs, malformed JSON, or strings over 280 characters. It cannot change recommendations or impact numbers, and falls back silently to deterministic rules on any error.

## Tech stack

| Layer | Technology |
| :--- | :--- |
| Framework | Next.js 15 (App Router, `output: "standalone"`) |
| UI & Styling | React 19, TypeScript 5.8, Tailwind CSS 4, Lucide React, Motion |
| Maps | Leaflet 1.9 (`ssr: false`) + OpenStreetMap raster tiles |
| Air Quality & Geo | Open-Meteo Air Quality, Weather Forecast, and Geocoding APIs |
| Persistence & Auth | LocalStorage + in-memory demo fallback; optional Supabase Auth & Postgres RLS/RPCs |
| Optional AI Copy | Anthropic Claude Messages API (`src/lib/services/ai.ts`) |
| Hosting | Render Node.js web service (`npm start`) |

## Run locally

### Prerequisites

- Node.js 20+ and `npm`

### Setup & commands

```bash
npm install
cp .env.example .env.local   # Optional: leave empty to run with Open-Meteo + local/rule-based mode
npm run dev                  # Starts dev server on http://localhost:3000
```

Verify types and run a production build locally:

```bash
npm run typecheck
npm run build
npm start
```

## Environment variables

All variables below are optional for local demo use (Open-Meteo requires no API key).

| Variable | Required | Purpose | Exposure |
| :--- | :--- | :--- | :--- |
| `PORT` | Optional | HTTP port injected automatically by Render (defaults to `3000` locally) | Server runtime |
| `HOSTNAME` | Optional | Bind address (`0.0.0.0`) for the Next standalone server | Server runtime |
| `ANTHROPIC_API_KEY` | Optional | Enables optional Claude copy rewriting in `/api/plan` | **Server-only secret** |
| `ANTHROPIC_MODEL` | Optional | Claude model identifier used when `ANTHROPIC_API_KEY` is set | Server-only |
| `NEXT_PUBLIC_SUPABASE_URL` | Optional | Supabase project URL for cloud profiles, history, and community RPCs | Public (`NEXT_PUBLIC_`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Optional | Supabase anonymous/public key used with Row Level Security | Public (`NEXT_PUBLIC_`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional | Reserved administrative key (not required or read by current app routes) | **Server-only secret** |

## Deploy on Render

`next.config.ts` sets `output: "standalone"`, and `package.json`'s `postbuild` script copies `public/` and `.next/static/` into `.next/standalone/`.

- **Build command:** `npm install && npm run build`
- **Start command:** `npm start` (runs `HOSTNAME=0.0.0.0 node .next/standalone/server.js`)
- **Runtime note:** Render assigns `PORT` automatically. Keeping `HOSTNAME=0.0.0.0` ensures Next's standalone server binds all network interfaces on Render's assigned `PORT`.

## Data sources and attribution

- **Air quality, weather & geocoding:** [Open-Meteo](https://open-meteo.com/) (`air-quality-api.open-meteo.com`, `api.open-meteo.com`, `geocoding-api.open-meteo.com`).
- **Map tiles:** [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (`https://tile.openstreetmap.org`).
- **Disclaimer:** AirNest provides planning indicators and public outdoor estimates only. **It is not medical advice** and does not measure indoor air or personal exposure.

## Known limitations

- **Open-Meteo free-tier rate limits:** Shared server IPs (such as Render) can receive HTTP `429` responses; browser-first fetching mitigates this for end users, while server fallback enters a 10-minute cooldown after a `429`.
- **In-memory fallback store:** Without Supabase, server-side plan and action caches live in process memory (`globalThis.airNestStore`), so they do not persist across server restarts or multiple instances.
- **Community & multi-device sync require Supabase:** Persistent profiles, 7-day cloud action history, and neighborhood community totals require `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and applying `supabase/schema.sql` plus `supabase/community.sql`.
- **Indicative planning assumptions:** Commute savings assume one 5 km trip (`0.192` vs `0.041` kg CO2/km), exposure savings assume 1 outdoor hour avoided with indoor PM2.5 at 50% of outdoor levels, and the Smog Budget compares against an illustrative `100 µg·h/m³` scale.

## Security notes & test checklist

- Server-only secrets (`ANTHROPIC_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) are never prefixed with `NEXT_PUBLIC_` or sent to the browser. User auth tokens stay in React state memory (not `localStorage`) and are verified server-side via Supabase Auth with Postgres Row Level Security (`supabase/schema.sql`) and `security definer` community aggregate RPCs (`supabase/community.sql`).
- Client-supplied impact numbers (`exposureSaved`, `co2SavedKg`, `participantCount`) are explicitly rejected on `/api/action` and `/api/community`.

### Test checklist

1. **Server HTTP 429 & browser-first load:** Open `/` and confirm Today loads `Live (direct)` from `air-quality-api.open-meteo.com` while `/api/plan` uses client AQI without calling server `getAirQuality`. When Open-Meteo returns HTTP `429` to the server, verify immediate `rate_limited` status and 10-minute upstream cooldown.
2. **Browser failure fallback:** Block `air-quality-api.open-meteo.com` in DevTools -> confirm fallback to `/api/aqi` (`Live (server)`). Block both -> confirm localized `rate_limited`/`network` message + `Retry` button with zero invented values. Fail `/api/plan` -> confirm only the Daily Plan error card renders while AQI stays visible.
3. **Stale cache:** Load once to populate `airnest-aq-cache-v1:...` in `localStorage`, block both Open-Meteo and `/api/aqi`, and age the entry past 15 minutes (within 6 hours) -> confirm `Stale` status with cache age.
4. **Hindi UI:** Switch `EN` → `हि` in the header -> confirm status labels (`लाइव (डायरेक्ट)`, `लाइव (सर्वर)`, `पुराना डेटा`, `अनुपलब्ध`), stale age, `rate_limited` notice, `पुनः प्रयास करें`, and Daily Plan error banner render in Hindi.
5. **Invalid coordinates:** Request `/api/aqi?lat=999&lon=77.31` -> confirm HTTP `400` with `reason: "invalid_coordinates"`.
