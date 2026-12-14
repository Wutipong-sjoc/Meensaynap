import { db } from './firebase.js';
import {
  collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc,
  onSnapshot, serverTimestamp, writeBatch
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';

export async function createUserProfile(uid, profile) {
  return setDoc(doc(db, 'users', uid), { ...profile, createdAt: serverTimestamp() });
}
export function getUserProfile(uid) {
  return getDoc(doc(db, 'users', uid));
}
export function subscribeUserProfile(uid, onData, onError) {
  return onSnapshot(doc(db, 'users', uid), snap => onData(snap.exists() ? snap.data() : null), onError);
}
export function subscribeJobs(onData, onError) {
  return onSnapshot(collection(db, 'jobs'), snap => {
    onData(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  }, onError);
}
export function subscribeStudio(onData, onError) {
  return onSnapshot(doc(db, 'settings', 'studio'), snap => onData(snap.exists() ? snap.data() : null), onError);
}
export async function listUsers() {
  const snap = await getDocs(collection(db, 'users'));
  return snap.docs.map(d => ({ uid: d.id, ...d.data() }));
}
export function setUserActive(uid, active) {
  return updateDoc(doc(db, 'users', uid), { active: Boolean(active) });
}
export function setUserRole(uid, role) {
  if (!['admin', 'user'].includes(role)) throw new Error('Role ไม่ถูกต้อง');
  return updateDoc(doc(db, 'users', uid), { role });
}
export function saveJob(id, job) {
  return setDoc(doc(db, 'jobs', id), job);
}
export function removeJob(id) {
  return deleteDoc(doc(db, 'jobs', id));
}
export function setJobEditStatus(id, edit) {
  return updateDoc(doc(db, 'jobs', id), { edit });
}
export function saveStudioSettings(data) {
  return setDoc(doc(db, 'settings', 'studio'), data);
}
export async function importJobsBatch(jobs) {
  for (let i = 0; i < jobs.length; i += 400) {
    const batch = writeBatch(db);
    jobs.slice(i, i + 400).forEach((job, index) => {
      const id = String(job.id || `import-${i + index}`);
      batch.set(doc(db, 'jobs', id), { ...job, id });
    });
    await batch.commit();
  }
}
