import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getDatabase } from "firebase/database";

// Load config from separate file (not committed to git)
// Create a config.js file with your actual Firebase credentials
let firebaseConfig;

try {
    // Try to import local config (should be in .gitignore)
    const { config } = await import("./config.js");
    firebaseConfig = config;
} catch {
    // Fallback: use environment or placeholder
    firebaseConfig = {
        apiKey: "YOUR_API_KEY",
        authDomain: "YOUR_PROJECT.firebaseapp.com",
        databaseURL: "https://YOUR_PROJECT-default-rtdb.firebasedatabase.app",
        projectId: "YOUR_PROJECT_ID",
        storageBucket: "YOUR_PROJECT.firebasestorage.app",
        messagingSenderId: "YOUR_SENDER_ID",
        appId: "YOUR_APP_ID",
        measurementId: "YOUR_MEASUREMENT_ID"
    };
    console.warn("Using placeholder Firebase config. Create assets/js/config.js with your credentials.");
}

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const database = getDatabase(app);

console.log("Firebase initialized with Realtime Database");

export { app, auth, database };

window.auth = auth;
window.database = database;
