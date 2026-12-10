# KrishiMitra

KrishiMitra is a static web app for Indian Soil Health Card analysis and crop recommendation. You can upload a Soil Health Card file (PDF, CSV, or JSON) or use a built-in sample card, select your state, district, season, and water availability, and get top crop suggestions along with a 12-parameter soil health check.

Everything runs directly in your browser. No backend server is needed.

## Features

- Reads digital Soil Health Card PDFs, CSVs, and JSON files in the browser
- Lets you edit all 12 soil parameters (pH, EC, OC, N, P, K, S, Zn, Fe, Cu, Mn, B)
- Uses your state, district, sowing season, irrigation, and optional field history
- Runs an offline-trained ONNX model locally in the browser
- Shows soil nutrient status and printable PDF reports

## Run Locally

```bash
npm install
npm run dev
```

Run tests and production build:

```bash
npm test
npm run build
```

## Deploy on Render

Create a Static Site on Render connected to your repository:

- Build Command: `npm run build`
- Publish Directory: `dist`
