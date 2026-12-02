# Security notes

- Firestore rules prevent customers from writing order documents or changing roles/dealer approval state.
- Order creation runs in a callable Cloud Function. It reads catalogue prices and stock from Firestore, validates quantities and reserves stock in a transaction.
- Razorpay secrets are Firebase Functions secrets, never mobile/admin environment variables.
- Payment verification checks the HMAC signature and fetches the Razorpay payment entity to verify the gateway order, captured status, currency and exact amount before marking an order paid.
- Unpaid checkout cancellation restores reserved stock transactionally.
- Admin access is checked against the Firestore users/{uid} role. Create the first admin by manually setting the role in Firebase Console.
- Push tokens are stored under each user's own users/{uid}/pushTokens subcollection. Order status changes trigger server-side FCM delivery.
- Product catalogue reads are limited to active products for customers; admins can manage product stock and availability.
- Never commit service-account JSON, google-services.json if your organization treats it as sensitive, Razorpay secrets, Meta access tokens, or Cloudinary API secrets.
- Enable Firebase App Check before public launch. Review and test all rules with the Firebase Emulator Suite. Add audit logging, rate limiting and abuse monitoring for production.
- Firebase Functions deployment generally requires the Firebase project to be on the Blaze billing plan, even when usage remains within no-cost quotas. Check current Firebase pricing before enabling billing.