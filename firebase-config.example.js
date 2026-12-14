// 1) คัดลอกไฟล์นี้เป็น firebase-config.js
// 2) นำค่าจาก Firebase Console > Project settings > General > Your apps > SDK setup and configuration
// Firebase Web API key เป็น public project identifier ไม่ใช่รหัสผ่าน แต่ต้องใช้ Firestore Security Rules ป้องกันข้อมูล
export const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.firebasestorage.app",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};
