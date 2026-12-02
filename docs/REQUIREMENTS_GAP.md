# AquaFlow — Requirements check (Califnco Round 1)

Deadline: **02 Dec 2026, 11:59 PM IST** · Budget: ₹0 (free tiers only)
Status as of 02 Dec 2026.

Legend: ✅ done · 🟡 partly done / needs your action · ❌ not started

## Customer app

| Requirement | Status | Notes |
|---|---|---|
| 50+ products | ✅ | 50 SKUs seeded in Firestore (`products`), 5 categories |
| Product images match names | 🟡 | Wrong stock photos removed (app shows a branded placeholder instead). Images will be AI-generated with Cloudflare Workers AI, then hosted on Firebase Hosting. **Needs your Cloudflare account ID and API token.** |
| Cart | ✅ | Saved per user on the device; quantity limited to stock and to 50 per line |
| Checkout | ✅ | 3 steps (Address → Payment → Review). Order is created server-side by `createOrder`, which re-checks prices and stock. The 404 from before is fixed: all 6 functions are deployed to asia-south1. |
| Razorpay (test mode) | 🟡 | Razorpay checkout runs in a WebView, so it works in Expo Go. Key ID is set. **The key secret still needs setting, then a redeploy.** |
| Order history and tracking | ✅ | Live list, order details with a status timeline, "Buy again" |
| Service booking | ✅ | Type, date chips, time slot, product picker, and a "My requests" list with live status |
| Profile | ✅ | Order stats, saved address, dealer status, dark mode, sign out |
| Push notifications | 🟡 | `notifyOrderStatus` sends FCM when an order's status changes. Expo Go on Android can't receive remote push, so this needs an EAS dev build (`eas build -p android --profile development`). |
| Maps / address (OSM, free) | ✅ | "Use my current location" uses expo-location and Nominatim reverse geocoding, then shows an OSM map tile with a pin |

## Dealer

| Requirement | Status | Notes |
|---|---|---|
| Separate dealer login and registration | ✅ | Customer/Dealer toggle on the auth screen. Dealer sign-up creates a `dealerApplications` doc with status `pending`. |
| Wholesale prices | ✅ | Shown when `role=dealer` and `dealerStatus=approved`. Retail price is struck through and the discount % is shown. |
| Bulk orders | ✅ | Quantity steps in packs of 5 (up to 50 per line) |
| Dealer order history | ✅ | Same live order list; prices stored per line |

## Admin panel (Next.js)

| Requirement | Status | Notes |
|---|---|---|
| Manage orders and status | ✅ (code) | Status changes trigger the push function |
| Approve or reject dealers | ✅ (code) | |
| Service desk | ✅ (code) | |
| **Live on Vercel** | ❌ | Not deployed yet. Needs `NEXT_PUBLIC_FIREBASE_*` env vars on Vercel, and an admin user (`role: "admin"` in `users/{uid}`). |

## Integrations and automation

| Requirement | Pts | Status | Notes |
|---|---|---|---|
| Email (EmailJS) + SMS (TextBee) | 3 | ❌ | Plan: add a Firestore trigger on order create/status change that calls the EmailJS REST API and the TextBee API, with keys stored in Secret Manager |
| AI automation: daily Instagram post (n8n) | — | ✅ | **Working end to end. Test post published 02 Dec 2026, 19:37 IST** (n8n execution #928, success). Flow: n8n (self-hosted on the Oracle VM) → `getDailyProduct` (Firebase, asia-south1, bearer token) → Groq `openai/gpt-oss-120b` caption + 8 hashtags → product's own image (`<your-firebase-project>.web.app/products/<SKU>.jpg`) → Make.com webhook → Instagram for Business (Facebook Page "Aquaflow" linked to the Instagram account). The 9 AM IST schedule is built but **left off**: the test account is a personal one, so switch it on after moving to a dedicated AquaFlow account. Details: `automation/README.md`, `docs/INSTAGRAM_AUTOMATION_HANDOFF.md`. |
| Bonus: WhatsApp Status (WAHA) | bonus | ❌ | |
| Bonus: polish | bonus | ✅ | Press animations, image lightbox with double-tap zoom, dark mode, skeleton-free live data. Not done: referral system. |
| Screen recording (mobile → admin → Firestore sync) | mandatory | ❌ | Record once the admin panel is on Vercel |

## Not yet verified on a real device

- The new UI has passed the typecheck and an Android bundle export, but it hasn't been checked on your phone yet.
- The full COD order flow, end to end, after the redesign.
