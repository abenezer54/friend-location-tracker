// Import the necessary functions from the Firebase SDKs
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAuth, signInAnonymously, signInWithCustomToken } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

// --- FIREBASE CONFIGURATION ---
// IMPORTANT: Replace with your project's Firebase configuration object.
// You can get this from the Firebase console.
const firebaseConfig = {
    apiKey: "AIzaSyCTRPFzAXXGlDlPi4bDOJlVD2wM0FWAZh0",
    authDomain: "firend-tracker.firebaseapp.com",
    projectId: "firend-tracker",
    storageBucket: "firend-tracker.firebasestorage.app",
    messagingSenderId: "541488487451",
    appId: "1:541488487451:web:7264793e916d971a5b6cbe",
    measurementId: "G-8STFQ0RWCX"
  };

// --- INITIALIZE FIREBASE SERVICES ---
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

// --- EXPORT SERVICES TO BE USED IN OTHER MODULES ---
export { db, auth, signInAnonymously, signInWithCustomToken };
