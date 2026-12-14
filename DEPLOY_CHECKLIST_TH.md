# Checklist ก่อนเปิดใช้จริง

- [ ] ตรวจ `firebase-config.js` ว่าเป็นค่าของ Firebase Project ที่ต้องการ
- [ ] เปิด Email/Password ใน Firebase Authentication
- [ ] ตรวจ Authorized domain ของ GitHub Pages
- [ ] Publish `firestore.rules` จากชุดไฟล์นี้
- [ ] ตรวจ `users/{ADMIN_UID}` ว่า role=`admin`, active=`true`
- [ ] เปิดเว็บผ่าน HTTP(S) ไม่เปิดด้วย `file://`
- [ ] ทดสอบ Login ADMIN
- [ ] Register อีเมลทดสอบและตรวจว่า role=`user`, active=`false`
- [ ] ตรวจว่าบัญชีที่ยังไม่อนุมัติเข้าถึงข้อมูลไม่ได้
- [ ] อนุมัติบัญชีทดสอบจากแท็บจัดการผู้ใช้
- [ ] ตรวจว่า USER ไม่เห็นแท็บตั้งค่าร้านและจัดการผู้ใช้
- [ ] ทดสอบ USER ว่า Firestore Rules ปฏิเสธการแก้ไข settings และจัดการ users
- [ ] Backup ข้อมูลเดิม แล้ว Import เข้าระบบใหม่
- [ ] ทดสอบเพิ่ม/แก้ไข/ลบงาน, ปฏิทิน, ใบจอง, Backup/Import
- [ ] ทดสอบ Realtime Sync ด้วย Browser/อุปกรณ์อีกเครื่อง
- [ ] ทดสอบระงับบัญชี USER แล้วตรวจว่าหน้าเว็บกลับไปสถานะรออนุมัติ
