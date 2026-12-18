# The Unknown Coffee — Firebase ordering website

A responsive customer ordering website and staff/admin dashboard using Firebase Authentication and Cloud Firestore.

## Included
- Public digital menu, category filters, cart and quantity controls
- Email/password customer registration and sign-in
- Checkout with customer notes
- Customer order history and live order-status updates
- Admin order dashboard with status management
- Admin product management (add, disable/enable, delete)
- Firestore security rules

## 1. Create and configure Firebase
1. Open https://console.firebase.google.com/ and create a project.
2. Add a Web app to the project.
3. Copy the Firebase web configuration.
4. Open `js/firebase.js` and replace every `PASTE_YOUR_...` value.
5. In Firebase Console > Authentication > Sign-in method, enable **Email/Password**.
6. In Firestore Database, create a database.
7. Publish the included `firestore.rules`.

## 2. Create the first administrator
1. Run the site and use **Create an account** to register the account that should be the administrator.
2. In Firebase Console > Authentication > Users, copy that account's UID.
3. In Firestore Data, create a collection named `users` if it does not exist.
4. Add a document whose document ID is exactly that UID.
5. Add this field: `role` (string) = `admin`.
6. Sign out and sign back in. The **Staff** dashboard button should appear.

Do not let users choose their own admin role. The provided rules prevent users from writing their own role document.

## 3. Add the sample menu
Sign in as the administrator, open **Staff > Products**, and add menu items. The sample list in the source is illustrative; the app reads the live menu from Firestore.

## 4. Run locally
Because this uses JavaScript modules, open it through a local web server (not by double-clicking the HTML file). For example, with Python installed:

```bash
python -m http.server 8000
```

Then visit http://localhost:8000.

Alternatively, use Firebase Hosting:

```bash
npm install -g firebase-tools
firebase login
firebase use --add
firebase deploy
```

## Firestore collections
- `products/{productId}` — name, description, price, category, emoji, active
- `users/{uid}` — role: `admin` (only created by an administrator in this setup)
- `orders/{orderId}` — customerUid, customerEmail, items, total, notes, status, createdAt, updatedAt

## Important production note
This is a client-side Firebase starter. Firestore rules protect who can read and change records, but the browser currently submits the item prices and total. For a real business, move checkout into a trusted Cloud Function or other server endpoint that looks up current product prices, validates quantities and availability, and calculates the total on the server. Consider adding App Check, rate limiting/abuse controls, backups, and a proper privacy notice before accepting real customer orders.

Payment is not integrated; this prototype is designed for order submission and payment at the shop.
