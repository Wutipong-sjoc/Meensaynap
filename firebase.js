import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const required = ["apiKey", "authDomain", "projectId", "appId"];
const missing = required.filter((key) => !firebaseConfig[key] || String(firebaseConfig[key]).startsWith("YOUR_"));
if (missing.length) throw new Error(`กรุณาตั้งค่า Firebase ใน firebase-config.js: ${missing.join(", ")}`);

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
