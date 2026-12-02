# Razorpay Test Mode backend
The repository includes callable Firebase Functions for creating a Razorpay order and verifying its signature. The mobile app currently places COD demo orders; wire the Razorpay React Native checkout UI to these callables before presenting online payment as available.
## Configure
```bash
cd functions && npm install && npm run build
firebase functions:secrets:set RAZORPAY_KEY_ID
firebase functions:secrets:set RAZORPAY_KEY_SECRET
firebase deploy --only functions
```
Use Razorpay Test Mode credentials only. Never put the key secret in Expo, Next.js public variables, source control, or app config.
## Flow
1. Create the Firestore order using a server-calculated total.
2. Call `createRazorpayOrder({orderId})` from the signed-in user's app.
3. Open Razorpay Checkout with returned key ID, gateway order ID, amount and currency.
4. On success call `verifyRazorpayPayment({orderId,razorpayOrderId,razorpayPaymentId,razorpaySignature})`.
5. Only the verified callable marks the order paid and confirmed.
The client-side checkout UI and native SDK integration remain to be added and tested on a physical Android build.