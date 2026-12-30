# 🌱 Bhumi Mitra — Phased Project Plan & Roadmap

> **Bhumi Mitra – Smart Technology for Better Farming**  
> All-in-One Smart Farming Assistance Platform for Maharashtra Farmers  
> *(Based on codebase audit of `Smart-Krishi-Prototype.zip`)*

---

## 1. Current Codebase Audit (What Exists Today)

Right now, `d:\krushi mitra\` contains a single archive: **`Smart-Krishi-Prototype.zip`**. Inside it is a clean, lightweight vanilla **HTML / CSS / JavaScript (ES Modules)** frontend with a minimal **Express.js** static server scaffold.

### Existing File Structure
```text
smart-krishi/
├── backend/
│   ├── routes/health.js     # Minimal /api/health endpoint (all integrations: false)
│   └── server.js            # Express static server serving frontend/
├── frontend/
│   ├── css/style.css        # Full prototype styling (~45 KB)
│   ├── js/
│   │   ├── app.js           # Bootstrapping, auth modal, profile, header, search, language
│   │   ├── cropHealth.js    # Image drop/preview, 10 MB check, simulated result
│   │   ├── data.js          # Fictional demo data (forecast, markets, buyers, crops, soil)
│   │   ├── language.js      # EN / HI / MR translation dictionaries (~48 KB)
│   │   ├── market.js        # Searchable/filterable table, buyer cards, local enquiry modal
│   │   ├── navigation.js    # Hash routing (#dashboard, #weather, #crop, #market, #soil, #profile)
│   │   ├── soil.js          # Soil type, pH/N/P/K form, optional photo preview, sample recs
│   │   └── weather.js       # Forecast rendering, location dropdown, geolocation trigger
│   └── index.html           # Single-page app shell (6 views)
├── package.json             # Node ESM, Express ^4.21.2
└── README.md
```

### What Already Works
- Responsive SPA shell with desktop sidebar, mobile slide-out drawer, and 6 views (`Dashboard`, `Weather`, `Crop Health`, `Market Prices`, `Soil Analysis`, `Farmer Profile`).
- English, Marathi, and Hindi UI language switching (`localStorage`-persisted).
- Demo weather overview & 7-day forecast, manual Maharashtra district selector (Nashik, Pune, Nagpur, Kolhapur), and browser geolocation permission prompt.
- Crop photo upload (click + drag-and-drop), preview, file type & size validation, and simulated analysis report.
- Market prices table with crop search, category filter, mandi filter, buyer directory cards, and local enquiry modal.
- Soil report input form (soil type, pH 0–14 validation, optional N/P/K, optional photo preview) and sample crop suggestions.
- Local farmer profile editing, notification popover, global search shortcuts (`Ctrl/Cmd + K`), and demo auth modal.

### Key Gaps Found in Codebase
| Area | Issue / Gap |
|---|---|
| **Repo Setup** | Code is still inside `Smart-Krishi-Prototype.zip` — not extracted or tracked in Git. Capacitor/Android (`capacitor.config.*`, `android/`) files are not in this folder yet. |
| **Branding** | Code still says **"Smart Krishi"** (`smartKrishi.*` keys, `© 2024 Smart Krishi`, title & sidebar brand) instead of **Bhumi Mitra**. |
| **Dynamic Weather** | Changing district (Nashik → Pune/Nagpur/Kolhapur) updates only the city label; temp (`28°`), humidity (`62%`), rain (`10%`), and 7-day forecast remain static. |
| **Localization Gaps** | Status badges (`WAITING`, `READY`, `SIMULATED`, `SAMPLE`, `UPDATED`, `DEMO LISTING`), `cropDemoResults`, buyer details, and dynamic JS strings remain English-only. |
| **Devanagari Typography** | Only `DM Sans` and `Manrope` are loaded; no Devanagari font (e.g., `Noto Sans Devanagari`) is configured for crisp Marathi/Hindi display. |
| **Market Search & Chart** | Market search only matches English `row.crop` (not Marathi/Hindi names). Price trend SVG chart is hardcoded for Onion and does not update per crop. |
| **Soil Logic** | Recommendations only switch on soil type; entered pH / N / P / K values do not yet adjust crop suitability or show nutrient status tags (Low / Optimal / High). |
| **Mobile & Capacitor UX** | Needs bottom navigation bar on mobile, safe-area inset handling, hardware back-button support, and native-friendly touch targets for the Android APK. |
| **Date & Profile** | Dashboard date is hardcoded (`MONDAY, 12 AUGUST 2024`). Profile doesn't yet persist farm size, primary crops, notification preference, or registration fields. |

---

## 2. Project Phases & Roadmap

### Phase 0: Workspace & Foundation Cleanup *(Week 1)*
**Goal:** Get a clean, version-controlled **Bhumi Mitra** codebase ready for team collaboration and Capacitor sync.

- [x] Extract `Smart-Krishi-Prototype.zip` into the working repository folder and initialize Git with a `.gitignore` (`node_modules/`, `android/app/build/`, `.env`).
- [x] Rebrand **"Smart Krishi"** → **"Bhumi Mitra"** across:
  - `package.json`, `README.md`, `backend/routes/health.js`, `backend/server.js`
  - `frontend/index.html` (title, meta description, brand mark, footer copyright `© 2026 Bhumi Mitra`)
  - `frontend/js/app.js` & `language.js` (`bhumiMitra.*` localStorage keys, help card text)
- [x] Add `Noto Sans Devanagari` Google Font fallback in `index.html` & `style.css` so Marathi and Hindi render cleanly on desktop and Android.
- [ ] Bring existing **Capacitor configuration** (`capacitor.config.json`) and `android/` project setup into version control (or document the sync script `npx cap sync android`).
- [ ] Agree on team branching workflow (`main`, `dev`, `feature/<module-name>`) and assign module owners.

**Exit Criteria:** Any team member can clone the repo, run `npm install && npm run dev`, see **Bhumi Mitra** running cleanly in the browser, and build the Android APK via Capacitor.

---

### Phase 1: Frontend Development & UI/UX Polish *(Weeks 2–5 — Current Focus)*
**Goal:** Complete all 7 core features with polished, responsive, mobile-first UI/UX and rich interactive demo data — working seamlessly on both web and Android.

#### 1A. Core Navigation, Design System & Mobile-First UX
- [x] Add a fixed **mobile bottom navigation bar** (Dashboard, Weather, Crop, Market, Soil) for thumb-friendly Android app usage; keep sidebar for tablet/desktop.
- [x] Add CSS **safe-area insets** (`env(safe-area-inset-top)`, `env(safe-area-inset-bottom)`) for notched Android screens.
- [x] Add **dynamic current date** in the Dashboard greeting (formatted in EN / MR / HI).
- [ ] Standardize design tokens (spacing, card radius, typography scale, high-contrast colors for outdoor sunlight readability).
- [ ] Support **Keyboard / Screen Reader accessibility** (focus traps in modals, proper `aria-expanded` / `aria-label`, Escape to close).

#### 1B. Full Localization (Marathi, Hindi, English)
- [x] Move all remaining hardcoded English strings into `language.js`:
  - Status badges (`WAITING`, `READY`, `SIMULATED`, `UPDATED`, `SAMPLE`, `DEMO LISTING`).
  - `cropDemoResults` (disease names, symptoms, care steps) in EN, MR, HI.
  - `demoBuyers` descriptions & location strings.
  - Soil pH missing prompt & nutrient labels.
- [x] Upgrade **Market Search** to match crop names across English, Marathi, and Hindi.
- [x] Ensure language switching updates every visible element immediately (including dynamic cards, charts, open modals, and toast messages).

#### 1C. Feature-by-Feature Frontend Completion
1. **Dashboard (`#dashboard`)**
   - Connect hero weather card, 4 KPI metric cards, 7-day preview, and market watch to the active selected district from `data.js`.
   - Show dynamic farm alert strip linked to district weather conditions (e.g., rain/heat advisory).
   - Add quick-action shortcuts and a "Recent Activity" strip (last soil check / crop scan / buyer enquiry stored in `localStorage`).
2. **Weather Analysis (`#weather`)**
   - Add realistic **per-district demo datasets** for Nashik, Pune, Nagpur, Kolhapur (and optionally Chhatrapati Sambhajinagar, Solapur, Satara, Amravati).
   - Update temperature, humidity, rainfall, wind, UV index, spraying window advice, 7-day forecast, and weather alerts dynamically on dropdown change.
   - Show clear GPS status UI when device location is granted/denied (and map nearest demo district for realistic testing).
3. **Crop Health Analysis (`#crop`)**
   - Add a **camera capture option** (`capture="environment"`) alongside gallery upload for Android farmers.
   - Improve preview card (show image size, crop selector, "Retake Photo" button).
   - Render richer simulated diagnostic cards: severity indicator, symptoms checklist, organic & chemical care guidance (clearly marked demo), and preventive tips.
   - Keep a **local scan history** (`localStorage`) so farmers can view previous checks.
4. **Market Prices & Direct Buyers (`#market`)**
   - Add more Maharashtra crops/APMCs (Onion, Grapes, Tomato, Wheat, Cotton, Soybean, Pomegranate, Sugarcane, Tur/Pigeon Pea).
   - Make the **7-day Price Trend chart interactive**: clicking any crop row updates the SVG chart, min/max/modal stats, and trend summary.
   - Add sorting (by price high/low, trend) and buyer filters (by crop / district).
   - Persist submitted **demo buyer enquiries** in `localStorage` and show a "My Enquiries" tab/list with status badge.
5. **Soil Analysis (`#soil`)**
   - Enhance rule-based demo analysis using **soil type + pH + N/P/K values**:
     - Show pH classification (Acidic / Neutral / Alkaline).
     - Show N/P/K status bars (Low / Medium / High) based on standard reference ranges.
     - Rank crop recommendations with practical demo reasons and basic soil-health tips.
   - Save the latest soil report in `localStorage` so it persists across page reloads.
6. **Farmer Profile, Auth & Settings (`#profile`)**
   - Expand demo registration/login flow (name, phone number, district, taluka/village, farm size in acres, primary crops).
   - Persist all profile fields, notification toggle, and language preference in `localStorage`.
   - Include a clear "Reset Demo Data" button in Settings for easy testing.
   - Add an **Install / App Info** section showing app version and Capacitor/Web mode indicator.

#### 1D. Android App & Quality Verification (Phase 1 Wrap-up)
- [x] Add `manifest.json` + basic app icons & splash screen branding for **Bhumi Mitra**.
- [x] Test **Capacitor Android back button** behavior (close modal → close drawer → navigate to Dashboard → exit prompt).
- [ ] Responsive QA across key viewports: `360×800` (small Android), `412×915` (standard Android), `768×1024` (tablet), `1366×768` / `1440×900` (desktop).
- [ ] Test all 3 languages for text overflow, truncation, or broken alignment on mobile buttons/tables.
- [ ] Build & test a **Phase 1 release-candidate testing APK** on at least 2 real Android devices.

**Exit Criteria:** All 7 features work smoothly end-to-end with demo data in EN/MR/HI on desktop, mobile browser, and Android APK with zero console errors.

---

### Phase 2: Backend, Database & Authentication *(Complete — Local SQLite + Express API)*
**Goal:** Replace localStorage demos with a secure, real backend API and database.

- [x] **Database Setup (SQLite local + PostgreSQL/Supabase schema):** Designed schema (`backend/db/schema.sql`) and initialized local SQLite database (`backend/db/database.js`) for `farmers`, `sessions`, `email_verifications`, `soil_reports`, `crop_scans`, and `enquiries`.
- [x] **Authentication:** Real farmer signup/login (`POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/verify-email`, `POST /api/auth/resend-verification`, `POST /api/auth/logout`, `GET /api/auth/me`) with `scrypt` password hashing, 6-digit email OTP verification, duplicate email prevention, bearer session tokens, and live frontend modal integration.
- [x] **API Layer (Express.js):** Expanded `backend/routes/` with REST endpoints:
  - [x] `/api/profile` (GET, PUT)
  - [x] `/api/weather` (proxy with 5-min cache)
  - [x] `/api/market/prices` & `/api/market/buyers` & `/api/market/enquiries` (GET, POST)
  - [x] `/api/soil/reports` (GET, POST)
  - [x] `/api/crop/scans` (GET, POST + image upload storage)
- [x] **Image Upload Storage:** Store uploaded crop leaf photos safely in `backend/uploads/crops/` with MIME type and size validation (ready for cloud bucket swap in Phase 3).
- [x] **Environment & Security:** `.env.example` config, CORS policies for web + Capacitor origins, rate limiting on auth, and input validation.

---

### Phase 3: Real-Time Services, AI & Production Launch *(In Progress — Live Weather & Offline Ready)*
**Goal:** Connect live Maharashtra farming data and validated agricultural intelligence.

- [x] **Live Weather Integration:** Connected free **Open-Meteo** live forecast API (`backend/routes/weather.js` + `frontend/js/weather.js`) using district/GPS coordinates with 10-min caching and offline fallback.
- [x] **AI Crop Health Adapter:** Added optional Gemini Vision API integration (`GEMINI_API_KEY` in `backend/routes/crop.js`) with clean fallback to simulated demo analysis.
- [x] **Live Mandi Prices Adapter:** Added optional Agmarknet / `data.gov.in` live Maharashtra APMC price integration (`DATA_GOV_API_KEY` in `backend/routes/market.js`) with 15-min cache and reference fallback.
- [ ] **Verified Direct Buyers:** Onboarding workflow for FPOs, co-ops, and verified traders with real enquiry notifications (SMS / WhatsApp / in-app).
- [ ] **Agronomist-Reviewed Soil Engine:** Validate pH/N/P/K crop and fertilizer recommendations with regional Maharashtra agricultural experts.
- [ ] **Production Polish & Play Store Release:**
  - [x] Offline-first caching (`frontend/sw.js` Service Worker for low-connectivity rural areas).
  - Push notifications via Capacitor / Firebase Cloud Messaging (FCM).
  - Analytics, crash reporting, signed release APK/AAB, and Google Play Store submission.

---

## 3. Suggested Team Responsibility Split

| Role / Track | Owns |
|---|---|
| **Lead / Architecture & Android** | Phase 0 cleanup, Git workflow, Capacitor/Android APK builds, back-button & safe-area fixes, QA releases |
| **UI/UX & Dashboard** | Design tokens, Devanagari typography, mobile bottom nav, Dashboard, Farmer Profile & Auth UX |
| **Modules — Weather & Soil** | District-wise demo weather data, geolocation mapping, pH/N/P/K soil logic & saved reports |
| **Modules — Crop & Market** | Camera upload & scan history, interactive price chart, buyer filters & enquiry history |
| **Localization & QA** | EN / MR / HI translation completeness in `language.js`, cross-device testing, bug tracking |

---

## 4. Recommended Next 3 Actions (Start Here)

1. **Extract & initialize Git:** Unzip `Smart-Krishi-Prototype.zip` into the project folder, create `.gitignore`, and push the initial baseline commit.
2. **Rebrand & Devanagari font:** Rename **Smart Krishi → Bhumi Mitra** and add `Noto Sans Devanagari` so Marathi/Hindi text looks crisp everywhere.
3. **Start Phase 1A + 1B:** Build the mobile bottom navigation bar and move remaining hardcoded English labels into `language.js` before diving into per-module upgrades.
