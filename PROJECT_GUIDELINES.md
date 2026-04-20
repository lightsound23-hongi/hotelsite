# PROJECT GUIDELINES: Hotel Management System (JT)

This document contains mandatory guidelines for all future modifications to the system.

## 1. Naming Conventions (MANDATORY)

To maintain brand consistency, the following names must be used exactly as specified. Do NOT translate or modify these names without explicit user request.

- **System Name:** Harmony Management Dashboard
- **Hotel Name:** Harmony Hotel
- **Sub-brand:** JT (Jeonju Tourism) - Use only in headers or technical contexts.

### Store Names:
- `hotel`: Harmony Hotel (Guest Rooms)
- `gukbap`: 1F Gukbap Restaurant
- `lounge6`: 6F Lounge Bar
- `loungeb1`: B1 VIP Lounge

## 2. Technical Constraints

- **Static Export:** The project is configured for static export (`output: 'export'`). 
- **API Routes:** Standard Next.js API routes (`/api/*`) are NOT supported in the static build. The Search API uses a **CORS Proxy** (`corsproxy.io`) for client-side functionality on the Firebase Spark plan.
- **Navigation:** All internal links MUST include a trailing slash (e.g., `/main/`, `/stores/hotel/`) to match the `trailingSlash: true` configuration in `next.config.ts`. This ensures compatibility with Firebase Hosting's static file structure.

## 3. UI/UX Principles

- **Aesthetic:** "Professional Nuclear Data" (Glassmorphism, high contrast, minimalist typography).
- **Language:** The primary interface language is **English**. All labels, alerts, and navigation items must be in English.
- **Charts:** Use `Recharts` with the predefined indigo theme. Always ensure `ResponsiveContainer` is used.

## 4. AI Agent Instructions

- **Do NOT** change the hotel name or system name.
- **Maintain** 100% English localization for all UI elements.
- **Do NOT** remove `trailingSlash: true` or `output: 'export'` without checking with the user.
