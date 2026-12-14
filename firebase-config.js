// 1) คัดลอกไฟล์นี้เป็น firebase-config.js
// 2) นำค่าจาก Firebase Console > Project settings > General > Your apps > SDK setup and configuration
// Firebase Web API key เป็น public project identifier ไม่ใช่รหัสผ่าน แต่ต้องใช้ Firestore Security Rules ป้องกันข้อมูล
export const firebaseConfig = {
  apiKey: "AIzaSyCDzBxeKus2wz9rXt_GZYrpNOuOkQnqYeU",
  authDomain: "meensaynap-web.firebaseapp.com",
  projectId: "meensaynap-web",
  storageBucket: "meensaynap-web.firebasestorage.app",
  messagingSenderId: "490673600469",
  appId: "1:490673600469:web:91eea1ac9046ebb6596f5c"
};