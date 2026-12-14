# Meensaynap — Firebase + GitHub Pages

ชุดเว็บไซต์แบบ Static สำหรับจัดการงานถ่ายภาพ ใช้ Firebase Authentication แบบ Email/Password และ Cloud Firestore สำหรับ Sync ข้อมูลข้ามอุปกรณ์

## โครงสร้างไฟล์

- `index.html` — โครงหน้าเว็บ
- `styles.css` — รูปแบบหน้าจอ
- `app.js` — ควบคุม UI, ปฏิทิน, ฟอร์มงาน, ใบจอง, Backup/Import
- `auth.js` — สมัครสมาชิก, Login, Logout, Reset password และตรวจสถานะ Auth
- `firestore-service.js` — ฟังก์ชันอ่าน/เขียน Firestore แยกจาก UI
- `firebase.js` — เริ่มต้น Firebase App, Auth และ Firestore
- `firebase-config.js` — Firebase Web config ของโปรเจกต์นี้
- `firebase-config.example.js` — ตัวอย่าง config สำหรับโปรเจกต์อื่น
- `firestore.rules` — Security Rules สำหรับ user/admin และสถานะ active
- `README_TH.md` — คู่มือ
- `DEPLOY_CHECKLIST_TH.md` — Checklist ก่อน Deploy

## ระดับสิทธิ์

| สิทธิ์ | งานและปฏิทิน | ตั้งค่าร้าน | จัดการผู้ใช้ |
|---|---|---|---|
| ยังไม่อนุมัติ (`active=false`) | เข้าไม่ได้ | เข้าไม่ได้ | เข้าไม่ได้ |
| USER (`active=true`) | อ่าน/เพิ่ม/แก้ไข/ลบข้อมูลร่วมกัน | ไม่มีสิทธิ์ | ไม่มีสิทธิ์ |
| ADMIN (`active=true`) | อ่าน/เพิ่ม/แก้ไข/ลบข้อมูลร่วมกัน | อ่าน/แก้ไข | อนุมัติ/ระงับ/เปลี่ยน Role |

หมายเหตุ: ปัจจุบันทุกบัญชีที่ active ใช้ `jobs` ชุดเดียวกัน เป็นฐานข้อมูลงานของทีม ไม่ได้แยกข้อมูลตามเจ้าของงาน

## 1. ตั้งค่า Firebase

1. เปิด Firebase Console แล้วเลือกโปรเจกต์ `Meensaynap-Web`.
2. ไปที่ Project settings > General > Your apps.
3. หากยังไม่มี Web App ให้ Add app > Web แล้ว Register.
4. เลือก SDK setup แบบ Config และนำค่าไปใส่ใน `firebase-config.js`.
5. ตรวจว่า `firebase-config.js` export ตัวแปรชื่อ `firebaseConfig`.
6. Authentication > Sign-in method > เปิด Email/Password.
7. Authentication > Settings > Authorized domains ต้องมีโดเมน GitHub Pages เช่น `wutipong-sjoc.github.io`.
8. Cloud Firestore ต้องสร้าง Database แล้ว โดย Location ที่เลือกไว้คือ `asia-southeast3 (Bangkok)`.

Firebase Web API key เป็นค่า config ฝั่ง client ไม่ใช่รหัสผ่าน ความปลอดภัยต้องบังคับด้วย Firestore Rules ห้ามใส่ Service Account private key หรือ Admin SDK credentials ในเว็บไซต์

## 2. ตั้งค่า Firestore Rules

1. เปิด Firebase Console > Firestore Database > Rules.
2. เปิดไฟล์ `firestore.rules` ในชุดนี้ แล้วคัดลอกทั้งหมด.
3. วางทับ Rules ใน Console แล้วกด Publish.
4. ตรวจว่าไม่มี Rules เก่าที่เปิดสิทธิ์กว้างกว่าซ้อนอยู่ในไฟล์เดียวกัน.

Rules ชุดนี้กำหนดว่า:
- ผู้สมัครสร้างได้เฉพาะโปรไฟล์ของตัวเอง และต้องเป็น `role: "user"`, `active: false`.
- ผู้ใช้ทั่วไปอ่านโปรไฟล์ตัวเองได้; ADMIN อ่านรายชื่อผู้ใช้ได้.
- ADMIN เปลี่ยนได้เฉพาะ `role` และ `active` ของผู้ใช้อื่น และเปลี่ยนสิทธิ์ตัวเองไม่ได้.
- ผู้ใช้ที่ `active=true` ใช้งานข้อมูลใน `jobs` ร่วมกันได้.
- เฉพาะ ADMIN แก้ไข `settings` และจัดการผู้ใช้ได้.
- Collection อื่นที่ไม่ได้ระบุจะถูกปฏิเสธทั้งหมด.

## 3. ตั้ง ADMIN เริ่มต้น

บัญชีเจ้าของที่ตั้งไว้ในโปรเจกต์นี้ใช้ UID:

`xrZfFbru5MTwLWRlMbh8yXVn8tm2`

ใน Firestore > Data > `users` > เอกสาร UID ข้างต้น ให้ตรวจ field:
- `displayName`: string
- `email`: อีเมลเดียวกับบัญชี Firebase Authentication
- `role`: `admin`
- `active`: `true`

การตั้ง ADMIN เริ่มต้นทำใน Firebase Console โดยตรงก่อนใช้งานระบบจัดการผู้ใช้ อย่านำ UID นี้ไปใช้กับ Firebase Project อื่น

## 4. Register และอนุมัติ

1. เปิดเว็บไซต์แล้วเลือก “สมัครสมาชิก”.
2. กรอกชื่อ อีเมล รหัสผ่าน และยืนยันรหัสผ่าน (อย่างน้อย 6 ตัว).
3. Firebase Authentication สร้างบัญชี และแอปสร้าง `users/{uid}` ด้วย `role: "user"` และ `active: false`.
4. ผู้สมัครเห็นหน้ารออนุมัติและยังเข้าใช้งานข้อมูลไม่ได้.
5. ADMIN Login แล้วเปิดแท็บ “จัดการผู้ใช้”.
6. กด “อนุมัติ” เพื่อเปลี่ยน `active` เป็น `true`; เปลี่ยน Role เป็น `user` หรือ `admin` ได้.
7. เมื่อ ADMIN อนุมัติ ระบบจะตรวจสถานะบัญชีแบบ realtime และเปิดหน้าหลักให้ผู้ใช้โดยอัตโนมัติ หากยังไม่เปลี่ยนให้กด “ตรวจสอบสถานะ”.

## 5. โครงสร้าง Firestore

- `users/{uid}`: `displayName`, `email`, `role`, `active`, `createdAt`
- `jobs/{jobId}`: ข้อมูลแต่ละงาน เช่น `name`, `date`, `location`, `deposit`, `full`, `depositPaid`, `fullPaid`, `edit`, `deadline`, `notes`
- `settings/studio`: `name`, `tagline`, `phone`, `contact`, `terms`

## 6. ย้ายข้อมูลจากเว็บเดิม

1. เปิดเว็บเดิมที่มี LocalStorage แล้วกด Backup เพื่อดาวน์โหลด JSON.
2. Deploy เว็บเวอร์ชัน Firebase.
3. Login ด้วย ADMIN ที่ active.
4. กด Import แล้วเลือกไฟล์ Backup.
5. ระบบนำเข้างานและการตั้งค่าร้าน (การตั้งค่าร้านนำเข้าเฉพาะ ADMIN).
6. ตรวจจำนวนงาน ยอดเงิน และข้อมูลร้านก่อนใช้งานจริง.

LocalStorage ของ `file://` และ GitHub Pages เป็นคนละ origin จึงอ่านข้ามกันไม่ได้ ต้อง Backup จากเว็บเดิมแล้ว Import ในเว็บใหม่

## 7. Deploy GitHub Pages

1. Upload ไฟล์ทั้งหมดในโฟลเดอร์นี้เข้า repository โดยคงชื่อไฟล์ไว้.
2. ตรวจว่า `firebase-config.js` อยู่ระดับเดียวกับ `index.html`.
3. GitHub repository > Settings > Pages.
4. Build and deployment เลือก Deploy from a branch.
5. เลือก branch `main` และ folder `/ (root)` แล้ว Save.
6. เปิด URL ที่ GitHub Pages สร้างให้.
7. เพิ่ม hostname ของ GitHub Pages ใน Firebase Authentication > Settings > Authorized domains.

## 8. ตรวจสอบก่อนใช้งานจริง

- Login ADMIN และตรวจว่ามีแท็บ “ตั้งค่าร้าน” และ “จัดการผู้ใช้”.
- Register อีเมลทดสอบ ต้องได้ `role=user`, `active=false`.
- บัญชีที่ยังไม่อนุมัติต้องเข้า `jobs` ไม่ได้.
- ADMIN อนุมัติแล้ว บัญชีต้องเข้าได้.
- USER ต้องไม่เห็นแท็บตั้งค่าร้านและจัดการผู้ใช้.
- USER ต้องถูก Firestore ปฏิเสธเมื่อพยายามแก้ `settings` หรืออ่านรายชื่อ `users`.
- ทดสอบเพิ่ม/แก้ไข/ลบงาน, ปฏิทิน, ใบจอง, Backup/Import.
- เปิดอีก Browser/อุปกรณ์เพื่อทดสอบ Realtime Sync.

## เอกสารทางการ

- Firebase Authentication: https://firebase.google.com/docs/auth/web/start
- Firestore Security Rules: https://firebase.google.com/docs/firestore/security/get-started
- Role-based access: https://firebase.google.com/docs/firestore/solutions/role-based-access
- GitHub Pages: https://docs.github.com/pages
