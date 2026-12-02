# AquaFlow local setup and Firebase configuration

## 1. Prerequisites
- Node.js 20 LTS and npm 10+
- Android Studio + Android SDK (or a physical Android device)
- Firebase project with Email/Password Authentication and Cloud Firestore
- Razorpay account with Test Mode keys
- Vercel account for the Next.js admin panel
- EAS account for an Android development build if using Razorpay and native FCM

## 2. Install dependencies
From the repository root:
```bash
npm install
```

## 3. Firebase project
1. Create a Firebase project.
2. Add a Web App and copy its config into both `apps/mobile/.env` and `apps/admin/.env.local` using the matching `.env.example` files.
3. Enable Authentication > Email/Password.
4. Create the Cloud Firestore database in production mode.
5. Replace `YOUR_FIREBASE_PROJECT_ID` in `.firebaserc` with your actual project ID.
6. Download the Android app's `google-services.json` from Firebase Project Settings and place it at `apps/mobile/google-services.json`. The Expo config detects it automatically; do not commit this file if your organization treats it as a private config artifact.

Deploy Firestore rules and indexes:
```bash
npx firebase-tools deploy --only firestore:rules,firestore:indexes
```

## 4. Seed the 50-product catalogue
Create a Firebase service account with Firestore write access. Keep its JSON outside the repository.
macOS/Linux:
```bash
export GOOGLE_APPLICATION_CREDENTIALS="/absolute/path/service-account.json"
export FIREBASE_PROJECT_ID="your-project-id"
npm run seed:catalog
```
Windows PowerShell:
```powershell
$env:GOOGLE_APPLICATION_CREDENTIALS="C:\path\service-account.json"
$env:FIREBASE_PROJECT_ID="your-project-id"
npm run seed:catalog
```
The script writes the 50 starter product records with merge semantics. Product images in the starter data are representative manufacturer/retailer images for purifier and filter categories; verify compatibility and replace them with images you have rights to use before public commercial launch. Remaining categories support an `imageUrl` field for your own Cloudinary/ImgBB hosted assets.

## 5. Create the first admin account
1. Start the mobile app and register a normal customer account.
2. In Firebase Console > Firestore > `users`, open the document matching that user's UID.
3. Change `role` to `admin` manually.
4. Sign in to the admin dashboard with that account.
Never expose role assignment in the customer app.

## 6. Run locally
Terminal 1:
```bash
npm run mobile
```
Terminal 2:
```bash
npm run admin
```
Admin: http://localhost:3000

## 7. Android development build (required for Razorpay + native FCM)
Razorpay's React Native SDK and native FCM require a native development build; Expo Go cannot load these native modules.
```bash
cd apps/mobile
npx expo prebuild --platform android
npx expo run:android
```
Confirm `google-services.json` is present before prebuild. Enable Firebase Cloud Messaging for the Android app and configure any required Firebase project credentials in EAS.

## 8. Deploy Firebase Functions
```bash
cd functions
npm install
npm run build
cd ..
npx firebase-tools functions:secrets:set RAZORPAY_KEY_ID
npx firebase-tools functions:secrets:set RAZORPAY_KEY_SECRET
npx firebase-tools functions:secrets:set DAILY_PRODUCT_API_TOKEN
npx firebase-tools deploy --only functions
```
Use Razorpay Test Mode credentials only. The app calls server-side functions to price the cart from Firestore, reserve stock, create Razorpay orders and verify the captured payment amount/signature. Never put the Razorpay secret in client environment variables.

## 9. Deploy admin to Vercel
- Import the GitHub repository.
- Set Root Directory to `apps/admin`.
- Framework: Next.js.
- Build command: `npm run build`.
- Add all `NEXT_PUBLIC_FIREBASE_*` variables from `apps/admin/.env.example`.
- Deploy.

## 10. Instagram daily automation
`getDailyProduct` is deployed in asia-south1 and protected by the `DAILY_PRODUCT_API_TOKEN` secret. The n8n workflow (`automation/daily-instagram.workflow.json`) is already imported, inactive, into the self-hosted n8n on the Oracle VM; open it through an SSH tunnel. n8n picks the product, writes the caption with Groq and sends `{imageUrl, caption}` to a Make.com webhook. A Make scenario (Custom webhook → Instagram for Business "Create a Photo Post") publishes it, so no Meta app token is needed. The image is the product's own `imageUrl` (Firebase Hosting, 1024×1024 JPEG). All steps are in `automation/README.md`. Run one test post, then activate the 9 AM Asia/Kolkata schedule.

## Implemented workflows
- Customer email/password registration and login
- 50-product catalogue with customer and approved-dealer pricing
- Cart quantity changes, delivery address and server-calculated order totals
- COD order creation with transactional stock reservation
- Razorpay Test Mode checkout with server-side order creation, signature + captured amount verification
- Cancellation of unpaid Razorpay attempts and stock restoration
- Customer order history and live admin order management
- Dealer application, admin approval/rejection and wholesale pricing after approval
- Service booking and admin service status updates
- Device FCM token registration and push notification on order status changes
- Admin inventory stock/availability management
- Firestore rules, indexes and seed tooling
- n8n workflow for the daily Instagram post (product feed live, imported into n8n on the Oracle VM; publishing through a Make.com scenario)

## Before production
- Replace representative catalogue photos with licensed product-specific assets and verify all specifications/compatibility.
- Configure Cloudinary/ImgBB uploads and populate image URLs for all 50 records.
- Test Razorpay on an Android development build with test credentials.
- Configure Firebase App Check, monitoring, backups, support processes and legal/privacy documents.
- Validate inventory/payment edge cases and run Firestore Emulator tests.
- Renew the Instagram long-lived token before it expires (60 days); see `automation/README.md` §4.
