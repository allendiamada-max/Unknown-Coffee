// 1) Create a Firebase project at https://console.firebase.google.com/
// 2) Register a Web app and paste its config below.
// 3) Enable Authentication > Email/Password and create a Cloud Firestore database.
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAcIsK_Z8fEm-9mWNIw8ns7M1X5ikxIFYU",
  authDomain: "uknown-coffee.firebaseapp.com",
  projectId: "uknown-coffee",
  storageBucket: "uknown-coffee.firebasestorage.app",
  messagingSenderId: "1035356660315",
  appId: "1:1035356660315:web:2819282791b0f31dc8957e"
};

export const firebaseConfigured =
  !Object.values(firebaseConfig).some(v => String(v).includes("PASTE_YOUR"));

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
