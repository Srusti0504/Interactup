# InteractUp: The Confidence City

**Turn stage fear into stage presence.**

InteractUp: The Confidence City is an interactive web & WebXR student leadership, public-speaking, wellness, startup-building, and networking community built for Indian students.

## Core Architecture
- **Frontend & Spatial 3D**: XR Blocks (`xb.Script`) + Three.js interactive 3D Confidence City + Vanilla TypeScript + Tailwind CSS v4
- **Backend Proxy & AI**: Express + Vite server (`server.ts`) integrating server-side `@google/genai` routes (`/api/ai/confidence-feedback`, `/api/ai/linkedin-post`, `/api/ai/chat`, `/api/ai/match`)
- **Database & Auth**: Firebase Authentication (Google Sign-In) & Cloud Firestore with hardened rules (`firestore.rules`)

## Getting Started
1. Copy `.env.example` to `.env` and configure `GEMINI_API_KEY` on the server.
2. Install dependencies: `npm install`
3. Run development server on port `3000`: `npm run dev`
4. Build for production: `npm run build`
5. Start production server: `npm start`
