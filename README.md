# SakuTravel

An Expo travel expense tracker with local SQLite storage. Record expenses by category and currency, check a trip budget, edit or delete stored transactions, and view a spending summary.

This public demo is intentionally offline. It uses fixed illustrative exchange rates and a local rule-based budget coach instead of Gemini. The original live map integration is disabled. No personal data, original database files, API credentials or copied provider assets are included.

## Run

Use Node.js 22 LTS (22.13+ for storage tests).

```bash
npm ci
npm start
```

Use an Expo SDK 53-compatible Expo Go client or native development build. Android and iOS are the intended runtime targets. Exchange rates are illustrative only, and the app is not intended for production financial use.

## Checks

```bash
npm run typecheck
npm test
npx expo export --platform android
```

The storage tests execute project database methods against temporary in-memory SQLite using a local bridge adapter. They cover creating, editing and deleting expenses, preserving records on initialization, validating inputs, changing home currency and rolling back a failed settings update. They do not replace native UI/device testing.

Secrets are never needed for this demo; .env files and local SQLite files are ignored. A future live provider integration must use a server-side API proxy with its own credentials, never client-side EXPO_PUBLIC_* variables.

## Dependency status

The SDK 53 lock includes compatible patched versions of cross-spawn, shell-quote and tar. npm audit --omit=dev on 23 Dec 2026 reported 0 critical, 25 high, 13 moderate and 2 low advisories in the inherited dependency tree. This demo needs a supported SDK upgrade and fresh security review before production use. Do not expose the development server or store real financial information in the demo.
