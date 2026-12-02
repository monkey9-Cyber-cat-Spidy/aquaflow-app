# AquaFlow — Water Purifier Commerce Platform

Cross-platform e-commerce demo for the Califnco Round 1 software developer assignment.

## Monorepo
- `apps/mobile` — Expo React Native Android app
- `apps/admin` — Next.js admin console
- `packages/shared` — shared domain types and 50-product catalogue
- `firebase` — Firestore rules and indexes
- `functions` — trusted order, Razorpay and FCM backend
- `automation` — n8n daily Instagram workflow template

## Implemented
- Customer email/password registration and sign-in
- 50 seeded products across purifiers, dispensers, pumps, filters and spares
- Representative product photography on purifier and filter records
- Approved dealer wholesale pricing and dealer application review
- Cart, quantity controls and delivery address form
- Server-side price calculation, stock checks and transactional inventory reservation
- COD checkout and Razorpay Test Mode native checkout flow
- Server-side Razorpay order creation, signature verification and captured-amount verification
- Unpaid payment cancellation with inventory restoration
- Customer order history and live admin order status updates
- Service request booking and admin service desk
- Admin catalogue stock and active/inactive management
- FCM device token registration and push notifications on order status changes
- Firestore security rules and indexes
- Catalogue seed script and CI workflow
- n8n scheduled daily Instagram posting workflow template

## Quick start
See [docs/SETUP.md](docs/SETUP.md) and [docs/SECURITY.md](docs/SECURITY.md).

```bash
npm install
npm run mobile
npm run admin
```

## Important setup requirements
- Configure Firebase web app environment values in both apps.
- Add Android `google-services.json` locally before generating a native development build.
- Seed the catalogue before placing orders.
- Assign the first admin role manually in Firestore.
- Razorpay + native FCM require an Android development build; Expo Go is not sufficient.
- Configure Razorpay Test Mode secrets in Firebase Functions.
- The Instagram workflow requires your n8n, image provider, Cloudinary and Meta credentials.
- Product images are representative references for purifier/filter product types; replace with licensed, exact product images before a commercial launch.

## Local CI
GitHub Actions runs the admin production build, Functions TypeScript build and mobile TypeScript check on pushes and pull requests. Check the Actions tab for the latest result. A green CI run is required before treating the implementation as build-verified.

## Security
Never commit service-account JSON, Razorpay secrets, Meta tokens or Cloudinary API secrets. Client Firebase configuration is public by design; authorization and pricing are enforced by Firestore rules and trusted server functions.

---
> **Public showcase copy.** Server pricing logic, security rules, invoice generation, dealer screens, seed scripts, deployment config and the importable workflow are withheld; those files are replaced by short descriptions. The full source is private.
