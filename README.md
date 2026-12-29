# Bhumi Mitra

Bhumi Mitra is a responsive, farmer-friendly agriculture assistance platform for Maharashtra farmers. The frontend uses HTML, CSS, and vanilla JavaScript. A small Express server serves the app and exposes a health endpoint for the future backend.

## Project structure

```text
bhumi-mitra/
├── backend/
│   ├── routes/
│   │   └── health.js
│   └── server.js
├── frontend/
│   ├── css/
│   │   └── style.css
│   ├── js/
│   │   ├── app.js
│   │   ├── cropHealth.js
│   │   ├── data.js
│   │   ├── language.js
│   │   ├── market.js
│   │   ├── navigation.js
│   │   ├── soil.js
│   │   └── weather.js
│   └── index.html
├── package.json
└── README.md
```

## Run locally

1. Install Node.js 18 or newer.
2. Open a terminal in the `bhumi-mitra` folder.
3. Install the only dependency:

   ```bash
   npm install
   ```

4. Start the local server:

   ```bash
   npm run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000) in a browser. Stop the server with `Ctrl+C`.

For a non-watch start, use `npm start`. The Express scaffold also responds at [http://localhost:3000/api/health](http://localhost:3000/api/health).

## Working in this prototype

- Responsive dashboard, desktop sidebar, compact mobile navigation, and page routing for Dashboard, Weather, Crop Health, Market Prices, Soil Analysis, and Farmer Profile.
- English, Hindi, and Marathi UI switching for the main interface.
- Search shortcuts for opening app sections and market crop search.
- Sample weather overview and seven-day forecast, manual sample locations, and browser device-location permission flow. Weather readings remain demo values.
- Crop image selection, drag and drop, preview, file-size checks, and simulated crop health report by selected crop type.
- Searchable and filterable sample mandi prices, an illustrative trend chart, sample buyer cards, and a local-only enquiry form.
- Soil type and lab-report inputs, pH range validation, sample crop suggestions, and optional soil photo preview.
- Demo login and signup flows, local farmer profile editing, notification menu, and local UI preferences.
- Express health endpoint at `/api/health`.

## Integrations still needed

- Supabase project configuration, PostgreSQL schema, policies, and data access.
- Supabase Auth for real signup, login, sessions, and logout.
- Weather provider integration and location-to-weather lookup.
- Crop image upload storage and a validated crop health model or agricultural service.
- Verified market price source and current mandi coverage.
- Buyer directory source, contact verification, and a real enquiry delivery flow.
- Agronomist-reviewed recommendations and regional crop calendars.

All weather, crop analysis, prices, alerts, farmer information, and buyer content are clearly labeled sample/demo content. No API keys or user credentials are used.
