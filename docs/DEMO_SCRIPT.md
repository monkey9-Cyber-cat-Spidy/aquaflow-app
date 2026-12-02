# Assignment demo recording checklist

Record one continuous screen capture with readable mobile and admin views. Use a test Firebase project and Razorpay Test Mode only.

## Before recording
- Seed the product catalogue.
- Create a customer account and an admin account; set only the admin user's Firestore role to admin manually.
- Sign in to the admin panel in a browser.
- Build/install the Android development app (Razorpay native SDK requires a development build, not Expo Go).
- Keep the Firestore console open in a separate browser tab if possible.

## Suggested recording sequence
1. Show the AquaFlow Android app and sign in as a customer.
2. Browse the product categories and open a product.
3. Add a product to the cart, adjust quantity and show the delivery address form.
4. Place a COD test order (or Razorpay Test Mode payment if test keys are configured).
5. Open the Admin panel and show the same order appearing without refreshing.
6. Open the order and change its status from confirmed to processing, then shipped.
7. Show the order status update in the mobile order history.
8. If Android FCM credentials are configured, show the push notification arriving on the device.
9. Open the Firestore console and show the matching order document and product stock update.
10. Show the dealer applications and service desk in the admin panel.

## Evidence checklist
- One continuous recording; no screenshots in place of the recording.
- Matching order ID visible in the mobile app, admin dashboard and Firestore.
- Do not show API secrets, service account keys, customer personal information or private tokens.
- Use fictitious demo customer details and test payment credentials.
