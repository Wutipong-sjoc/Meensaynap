import {
  createAccount, signIn, resetPassword, logOut, observeAuth, getCurrentUser
} from './auth.js';
import {
  createUserProfile, getUserProfile, subscribeUserProfile,
  subscribeJobs, subscribeStudio, listUsers, setUserActive, setUserRole,
  saveJob, removeJob, setJobEditStatus, saveStudioSettings, importJobsBatch
} from './firestore-service.js';

const $ = (id) => document.getElementById(id);
const DBKEY = 'weddingPhotoJobs_v1';
const STKEY = 'weddingPhotoStudio_v1';
const defaultTerms = [
  'เงินมัดจำถือเป็นการยืนยันการจอง และไม่สามารถเรียกคืนได้ในทุกกรณี',
  'ชำระเงินส่วนที่เหลือทั้งหมดภายในวันงาน ก่อนเริ่มปฏิบัติงาน',
  'กรุณาแจ้งการเลื่อน/ยกเลิกงานล่วงหน้าอย่างน้อย 14 วัน',
  'ไฟล์ภาพที่ตกแต่งแล้วจะส่งมอบภายในกำหนดที่ตกลงกันไว้',
  'ราคานี้รวมเฉพาะรายการในแพ็กเกจที่ระบุเท่านั้น'
].join('\n');
const statusInfo = { inquiry:['สอบถาม / จอง','#8ecae6','#15303a'], deposit:['มัดจำแล้ว','#f4a261','#3a2a15'], paid:['จ่ายครบแล้ว','#52b788','#15301f'] };
const editInfo = { pending:['รอแต่งรูป','#f4a261'], editing:['กำลังแต่งรูป','#8ecae6'], delivered:['ส่งงานแล้ว','#52b788'] };
let currentUser = null, profile = null, jobs = [], studio = { name:'Meensaynap', tagline:'', phone:'', contact:'', terms:defaultTerms };
let view = 'calendar', calendarDate = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let unsubJobs = null, unsubStudio = null, unsubProfile = null, authBusy = false, toastTimer = null;

function toast(message, error=false) {
  const el = $('toast'); el.textContent = message; el.style.borderColor = error ? 'var(--red)' : 'var(--line)';
  el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 3600);
}
function setAuthMessage(message, error=false) { $('authMessage').textContent = message; $('authMessage').style.color = error ? 'var(--red)' : 'var(--orange)'; }
function friendlyError(error) {
  const code = error?.code || '';
  const map = {
    'auth/email-already-in-use':'อีเมลนี้มีบัญชีอยู่แล้ว', 'auth/invalid-email':'รูปแบบอีเมลไม่ถูกต้อง',
    'auth/weak-password':'รหัสผ่านต้องมีอย่างน้อย 6 ตัว', 'auth/invalid-credential':'อีเมลหรือรหัสผ่านไม่ถูกต้อง',
    'auth/user-not-found':'ไม่พบบัญชีนี้', 'auth/wrong-password':'รหัสผ่านไม่ถูกต้อง',
    'auth/too-many-requests':'พยายามหลายครั้งเกินไป กรุณารอสักครู่',
    'permission-denied':'Firestore ปฏิเสธการเข้าถึง กรุณาตรวจสอบ Rules และสถานะบัญชี',
    'unavailable':'เชื่อมต่อ Firebase ไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ต'
  };
  return map[code] || error?.message || 'เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ';
}
function money(value) { return '฿' + (Number(value) || 0).toLocaleString('th-TH'); }
function dateText(value) { if (!value) return '-'; const [y,m,d] = value.split('-'); return `${d}/${m}/${y}`; }
function esc(value) { return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function received(job) { if (job.free) return 0; if (job.fullPaid) return Number(job.full) || 0; return job.depositPaid ? Number(job.deposit) || 0 : 0; }
function outstanding(job) { return job.free ? 0 : Math.max(0, (Number(job.full)||0) - received(job)); }
function timeText(job) { if (job.timeStart && job.timeEnd) return `${job.timeStart}–${job.timeEnd}`; return job.legacyTime || (job.hours ? `${job.hours} ชั่วโมง` : ''); }
function stopDataListeners() { if (unsubJobs) unsubJobs(); if (unsubStudio) unsubStudio(); unsubJobs = unsubStudio = null; }
function stopListeners() { stopDataListeners(); if (unsubProfile) unsubProfile(); unsubProfile = null; }
function showScreen(name) { ['authScreen','pendingScreen','appScreen'].forEach(id => $(id).hidden = id !== name); $('accountBar').hidden = name === 'authScreen'; }

$('loginTab').addEventListener('click', () => switchAuth('login'));
$('registerTab').addEventListener('click', () => switchAuth('register'));
function switchAuth(mode) {
  const login = mode === 'login'; $('loginForm').hidden = !login; $('registerForm').hidden = login;
  $('loginTab').classList.toggle('active', login); $('registerTab').classList.toggle('active', !login); setAuthMessage('');
}
$('loginForm').addEventListener('submit', async (event) => {
  event.preventDefault(); if (authBusy) return; authBusy = true;
  try { await signIn($('loginEmail').value.trim(), $('loginPassword').value); setAuthMessage('กำลังเข้าสู่ระบบ…'); }
  catch (error) { setAuthMessage(friendlyError(error), true); }
  finally { authBusy = false; }
});
$('registerForm').addEventListener('submit', async (event) => {
  event.preventDefault(); if (authBusy) return;
  const name = $('registerName').value.trim(), email = $('registerEmail').value.trim(), password = $('registerPassword').value, confirm = $('registerConfirm').value;
  if (password !== confirm) { setAuthMessage('รหัสผ่านและการยืนยันไม่ตรงกัน', true); return; }
  if (password.length < 6) { setAuthMessage('รหัสผ่านต้องมีอย่างน้อย 6 ตัว', true); return; }
  authBusy = true;
  try {
    const credential = await createAccount(email, password);
    await createUserProfile(credential.user.uid, {
      displayName: name, email: credential.user.email, role: 'user', active: false
    });
    currentUser = credential.user;
    await loadProfile(credential.user);
    toast('สมัครสมาชิกสำเร็จ ส่งคำขออนุมัติแล้ว');
  } catch (error) {
    setAuthMessage(friendlyError(error), true);
    if (getCurrentUser() && !profile) { try { await logOut(); } catch {} }
  } finally { authBusy = false; }
});
$('forgotBtn').addEventListener('click', async () => {
  const email = $('loginEmail').value.trim(); if (!email) { setAuthMessage('กรอกอีเมลในช่องอีเมลก่อนครับ', true); return; }
  try { await resetPassword(email); setAuthMessage('ส่งลิงก์รีเซ็ตรหัสผ่านไปยังอีเมลแล้ว'); }
  catch (error) { setAuthMessage(friendlyError(error), true); }
});
$('logoutBtn').addEventListener('click', () => logOut());
$('pendingLogoutBtn').addEventListener('click', () => logOut());
$('refreshApprovalBtn').addEventListener('click', async () => { if (currentUser) await loadProfile(currentUser, true); });

async function enterPending() { stopDataListeners(); showScreen('pendingScreen'); $('accountLabel').textContent = profile?.email || currentUser?.email || ''; }
async function loadProfile(user, manual=false) {
  try {
    const snap = await getUserProfile(user.uid);
    if (!snap.exists()) {
      if (!authBusy) { toast('ไม่พบโปรไฟล์ผู้ใช้ใน Firestore กรุณาติดต่อ ADMIN', true); await logOut(); }
      return;
    }
    currentUser = user; profile = snap.data(); $('accountLabel').textContent = `${profile.displayName || user.email} · ${profile.role || 'user'}`;
    if (!unsubProfile) {
      unsubProfile = subscribeUserProfile(user.uid, async (freshProfile) => {
        if (!freshProfile || freshProfile.active !== true || !['admin','user'].includes(freshProfile.role)) {
          profile = freshProfile || null;
          stopDataListeners();
          showScreen('pendingScreen');
          $('accountLabel').textContent = user.email || '';
          return;
        }
        const previousRole = profile?.role;
        const wasActive = profile?.active === true;
        profile = freshProfile;
        $('accountLabel').textContent = `${profile.displayName || user.email} · ${profile.role}`;
        const appWasVisible = $('appScreen').hidden === false;
        if ((!wasActive && profile.active === true) || (previousRole !== profile.role && appWasVisible)) {
          await enterApp();
        }
      }, error => toast(friendlyError(error), true));
    }
    if (profile.active !== true) { await enterPending(); if (manual) toast('บัญชียังไม่ได้รับอนุมัติ'); return; }
    await enterApp();
  } catch (error) { toast(friendlyError(error), true); if (manual) console.error(error); }
}
observeAuth(async (user) => {
  stopListeners(); currentUser = user; profile = null;
  if (!user) { showScreen('authScreen'); $('accountLabel').textContent=''; return; }
  $('accountLabel').textContent = user.email || 'กำลังตรวจสอบบัญชี…';
  await loadProfile(user);
});

async function enterApp() {
  showScreen('appScreen'); $('welcomeTitle').textContent = `สวัสดี ${profile.displayName || ''}`;
  $('roleLabel').textContent = profile.role === 'admin' ? 'สิทธิ์: ADMIN' : 'สิทธิ์: USER';
  $('usersTab').hidden = profile.role !== 'admin';
  $('studioTab').hidden = profile.role !== 'admin';
  stopDataListeners(); subscribeData(); switchMainTab('jobs');
}
function subscribeData() {
  unsubJobs = subscribeJobs((items) => {
    jobs = items; render(); $('syncState').textContent = '● เชื่อมต่อ Firestore แล้ว';
  }, error => { $('syncState').textContent = 'ไม่สามารถ Sync ได้'; toast(friendlyError(error), true); });
  unsubStudio = subscribeStudio((data) => {
    if (data) studio = { ...studio, ...data };
    fillStudioForm();
  }, error => toast(friendlyError(error), true));
}
function switchMainTab(tab) {
  if ((tab === 'users' || tab === 'studio') && profile?.role !== 'admin') tab = 'jobs';
  $('jobsPanel').hidden = tab !== 'jobs'; $('studioPanel').hidden = tab !== 'studio'; $('usersPanel').hidden = tab !== 'users';
  $('jobsTab').classList.toggle('active',tab==='jobs'); $('studioTab').classList.toggle('active',tab==='studio'); $('usersTab').classList.toggle('active',tab==='users');
  if (tab === 'users') loadUsers(); if (tab === 'studio') fillStudioForm();
}
$('jobsTab').addEventListener('click',()=>switchMainTab('jobs'));
$('studioTab').addEventListener('click',()=>switchMainTab('studio'));
$('usersTab').addEventListener('click',()=>switchMainTab('users'));
$('reloadUsersBtn').addEventListener('click',loadUsers);

async function loadUsers() {
  if (profile?.role !== 'admin') return;
  try {
    const users = (await listUsers()).sort((a,b)=>(a.email||'').localeCompare(b.email||''));
    $('usersTable').innerHTML = users.map(u => `<tr><td>${esc(u.displayName||'-')}${u.uid===currentUser.uid?' <small>(คุณ)</small>':''}</td><td>${esc(u.email||'-')}</td><td><select data-role="${esc(u.uid)}" ${u.uid===currentUser.uid?'disabled':''}><option value="user" ${u.role==='user'?'selected':''}>user</option><option value="admin" ${u.role==='admin'?'selected':''}>admin</option></select></td><td><span class="status-pill ${u.active?'status-active':'status-pending'}">${u.active?'Active':'รออนุมัติ'}</span></td><td><div class="actions"><button class="btn small ${u.active?'ghost':'primary'}" data-active="${esc(u.uid)}" ${u.uid===currentUser.uid?'disabled':''}>${u.active?'ระงับ':'อนุมัติ'}</button><button class="btn small ghost" data-save-user="${esc(u.uid)}" ${u.uid===currentUser.uid?'disabled':''}>บันทึก Role</button></div></td></tr>`).join('') || '<tr><td colspan="5">ยังไม่มีผู้ใช้</td></tr>';
  } catch (error) { toast(friendlyError(error),true); }
}
$('usersTable').addEventListener('click', async event => {
  const activeButton = event.target.closest('[data-active]'); const saveButton = event.target.closest('[data-save-user]');
  try {
    if (activeButton) {
      const uid = activeButton.dataset.active, row = activeButton.closest('tr');
      const currentlyActive = row.querySelector('.status-pill').classList.contains('status-active');
      await setUserActive(uid, !currentlyActive); toast(!currentlyActive?'อนุมัติบัญชีแล้ว':'ระงับบัญชีแล้ว'); await loadUsers();
    }
    if (saveButton) {
      const uid = saveButton.dataset.saveUser, role = $('usersTable').querySelector(`[data-role="${CSS.escape(uid)}"]`).value;
      await setUserRole(uid, role); toast('บันทึก Role แล้ว'); await loadUsers();
    }
  } catch (error) { toast(friendlyError(error),true); }
});

function render() {
  const q = $('search').value.trim().toLowerCase(), sf = $('statusFilter').value, ef = $('editFilter').value, sort = $('sort').value;
  let items = jobs.filter(j => (!q || `${j.name||''} ${j.location||''} ${j.package||''}`.toLowerCase().includes(q)) && (!ef || j.edit===ef) && (sf==='free' ? j.free : (!sf || j.status===sf)));
  items.sort((a,b)=>sort==='created'?(Number(b.created)||0)-(Number(a.created)||0):(a.date||'').localeCompare(b.date||''));
  $('count').textContent = jobs.length;
  $('expected').textContent = money(jobs.reduce((s,j)=>s+(j.free?0:Number(j.full)||0),0));
  $('received').textContent = money(jobs.reduce((s,j)=>s+received(j),0));
  $('outstanding').textContent = money(jobs.reduce((s,j)=>s+outstanding(j),0));
  $('calendarView').hidden = view !== 'calendar'; $('listView').hidden = view !== 'list';
  $('calendarTab').classList.toggle('active',view==='calendar'); $('listTab').classList.toggle('active',view==='list');
  if (view==='calendar') renderCalendar(items); else renderList(items);
}
['search','statusFilter','editFilter','sort'].forEach(id=>$(id).addEventListener(id==='search'?'input':'change',render));
$('calendarTab').addEventListener('click',()=>{view='calendar';render()}); $('listTab').addEventListener('click',()=>{view='list';render()});
function renderList(items) {
  $('listView').innerHTML = items.length ? items.map(j=>{
    const st=statusInfo[j.status]||statusInfo.inquiry, ed=editInfo[j.edit]||editInfo.pending, late=j.deadline&&j.edit!=='delivered'&&j.deadline<new Date().toISOString().slice(0,10);
    return `<article class="job-card"><div class="section-heading"><div><h3>${esc(j.name)}</h3><div class="meta">📅 <b>${dateText(j.date)}</b> ${esc(timeText(j))}<br>📍 ${esc(j.location||'ยังไม่ระบุสถานที่')}<br>${esc(j.package||'')}</div></div><span class="chip" style="color:${st[1]};background:${st[2]}">${j.free?'ถ่ายฟรี':st[0]}</span></div>
    <div class="pay">${j.free?'<div class="payrow"><span>ค่าถ่ายภาพ</span><b class="done">🎁 ถ่ายฟรี</b></div>':`<div class="payrow"><span>มัดจำ ${money(j.deposit)}</span><b>${j.depositPaid?'รับแล้ว':'ยังไม่รับ'}</b></div><div class="payrow"><span>ราคาเต็ม ${money(j.full)}</span><b>${j.fullPaid?'<span class="done">ชำระครบ</span>':`<span class="remain">ค้าง ${money(outstanding(j))}</span>`}</b></div>`}</div>
    <div class="editbox"><b style="color:${ed[1]}">การแต่งรูป: ${ed[0]}</b>${j.deadline?` · กำหนดส่ง ${dateText(j.deadline)}`:''}${late?' <b style="color:var(--red)">เลยกำหนด!</b>':''}</div>${j.notes?`<div class="meta" style="white-space:pre-wrap;margin-top:9px">📝 ${esc(j.notes)}</div>`:''}
    <div class="card-actions"><button class="btn ghost small" data-edit="${esc(j.id)}">แก้ไข</button><button class="btn ghost small" data-doc="${esc(j.id)}">🧾 ใบจอง</button><button class="btn ghost small" data-cycle="${esc(j.id)}">เลื่อนสถานะแต่งรูป</button><button class="btn danger small" data-delete="${esc(j.id)}">ลบ</button></div></article>`;
  }).join('') : '<div class="empty">ยังไม่มีงานที่ตรงเงื่อนไข</div>';
}
$('listView').addEventListener('click',event=>{
  const b=event.target.closest('button[data-edit],button[data-doc],button[data-cycle],button[data-delete]'); if(!b)return;
  if(b.dataset.edit) openJob(b.dataset.edit); if(b.dataset.doc) openDoc(b.dataset.doc); if(b.dataset.cycle) cycleEdit(b.dataset.cycle); if(b.dataset.delete) deleteJob(b.dataset.delete);
});
function renderCalendar(items) {
  const y=calendarDate.getFullYear(),m=calendarDate.getMonth(),first=new Date(y,m,1),offset=first.getDay(),days=new Date(y,m+1,0).getDate(),prev=new Date(y,m,0).getDate(),today=new Date().toISOString().slice(0,10),map={};
  items.forEach(j=>(map[j.date]??=[]).push(j)); let cells='';
  for(let i=offset-1;i>=0;i--) cells+=`<div class="day out"><div class="daynum">${prev-i}</div></div>`;
  for(let d=1;d<=days;d++){const ds=`${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;cells+=`<div class="day ${ds===today?'today':''}"><div class="daynum">${d}</div>${(map[ds]||[]).map(j=>`<div class="event" title="${esc(j.name)}" data-calendar-job="${esc(j.id)}">${j.free?'🎁 ':''}${esc(j.name)}</div>`).join('')}</div>`;}
  const tail=(7-(offset+days)%7)%7;for(let i=1;i<=tail;i++)cells+=`<div class="day out"><div class="daynum">${i}</div></div>`;
  $('calendarView').innerHTML=`<div class="calendar"><div class="calhead"><button class="btn ghost small" id="prevMonth">‹ เดือนก่อน</button><b>${new Intl.DateTimeFormat('th-TH',{month:'long',year:'numeric'}).format(calendarDate)}</b><button class="btn ghost small" id="nextMonth">เดือนถัดไป ›</button></div><div class="calgrid">${['อา','จ','อ','พ','พฤ','ศ','ส'].map(x=>`<div class="dow">${x}</div>`).join('')}${cells}</div></div>`;
  $('prevMonth').addEventListener('click',()=>{calendarDate.setMonth(calendarDate.getMonth()-1);render()}); $('nextMonth').addEventListener('click',()=>{calendarDate.setMonth(calendarDate.getMonth()+1);render()});
  $('calendarView').querySelectorAll('[data-calendar-job]').forEach(el=>el.addEventListener('click',()=>openJob(el.dataset.calendarJob)));
}

$('addJobBtn').addEventListener('click',()=>openJob());
function openJob(id='') {
  const j=id?jobs.find(x=>x.id===id):null; $('jobDialogTitle').textContent=j?'แก้ไขงาน':'เพิ่มงานใหม่'; $('jobId').value=j?.id||'';
  const fields={jobName:j?.name||'',jobDate:j?.date||'',jobLocation:j?.location||'',jobStart:j?.timeStart||'',jobEnd:j?.timeEnd||'',jobHours:j?.hours||'',jobLegacyTime:j?.legacyTime||j?.time||'',jobPackage:j?.package||'',jobPackageNote:j?.packageNote||'',jobDeposit:j?.deposit??'',jobFull:j?.full??'',jobDeadline:j?.deadline||'',jobNotes:j?.notes||''};
  Object.entries(fields).forEach(([id,value])=>$(id).value=value);
  $('jobFree').checked=!!j?.free; $('jobDepositPaid').checked=!!j?.depositPaid; $('jobFullPaid').checked=!!j?.fullPaid; $('jobEdit').value=j?.edit||'pending'; $('jobDialog').showModal();
}
$('jobStart').addEventListener('change',hoursFromTime); $('jobEnd').addEventListener('change',hoursFromTime);
function hoursFromTime(){const a=$('jobStart').value,b=$('jobEnd').value;if(a&&b){const [h,m]=a.split(':').map(Number),[x,y]=b.split(':').map(Number);let d=x*60+y-(h*60+m);if(d<=0)d+=1440;$('jobHours').value=Math.round(d/30)/2;}}
$('jobForm').addEventListener('submit',async event=>{
  event.preventDefault(); const name=$('jobName').value.trim(),date=$('jobDate').value;if(!name||!date){toast('กรุณากรอกชื่องานและวันงาน',true);return;}
  const id=$('jobId').value||`j${crypto.randomUUID().replaceAll('-','').slice(0,8)}`,old=jobs.find(j=>j.id===id),free=$('jobFree').checked,fullPaid=!free&&$('jobFullPaid').checked,depositPaid=!free&&($('jobDepositPaid').checked||fullPaid);
  const job={...(old||{}),id,created:old?.created||Date.now(),name,date,free,timeStart:$('jobStart').value,timeEnd:$('jobEnd').value,hours:$('jobHours').value,legacyTime:$('jobLegacyTime').value.trim(),location:$('jobLocation').value.trim(),package:$('jobPackage').value,packageNote:$('jobPackageNote').value.trim(),deposit:free?0:(Number($('jobDeposit').value)||0),full:free?0:(Number($('jobFull').value)||0),depositPaid,fullPaid,status:free?'paid':fullPaid?'paid':depositPaid?'deposit':'inquiry',edit:$('jobEdit').value,deadline:$('jobDeadline').value,notes:$('jobNotes').value.trim()};
  try { await saveJob(id, job); $('jobDialog').close(); toast('บันทึกงานแล้ว'); } catch(error){toast(friendlyError(error),true);}
});
async function deleteJob(id){const j=jobs.find(x=>x.id===id);if(j&&confirm(`ลบงาน "${j.name}" หรือไม่?`)){try{await removeJob(id);toast('ลบงานแล้ว');}catch(error){toast(friendlyError(error),true);}}}
async function cycleEdit(id){const j=jobs.find(x=>x.id===id),states=['pending','editing','delivered'];if(!j)return;try{await setJobEditStatus(id, states[(states.indexOf(j.edit)+1)%states.length]);}catch(error){toast(friendlyError(error),true);}}

function fillStudioForm(){ $('studioName').value=studio.name||'';$('tagline').value=studio.tagline||'';$('phone').value=studio.phone||'';$('contact').value=studio.contact||'';$('terms').value=studio.terms||defaultTerms; }
$('studioForm').addEventListener('submit',async event=>{event.preventDefault();const data={name:$('studioName').value.trim(),tagline:$('tagline').value.trim(),phone:$('phone').value.trim(),contact:$('contact').value.trim(),terms:$('terms').value};try{await saveStudioSettings(data);studio=data;toast('บันทึกการตั้งค่าร้านแล้ว');}catch(error){toast(friendlyError(error),true);}});

function openDoc(id){const j=jobs.find(x=>x.id===id);if(!j)return;const terms=(studio.terms||defaultTerms).split('\n').filter(Boolean),paid=received(j),no='BK-'+(j.date||'').replaceAll('-','')+'-'+j.id.slice(-4).toUpperCase();
  $('paper').innerHTML=`<div style="display:flex;justify-content:space-between;border-bottom:3px solid #d4a373;padding-bottom:14px"><div><div class="brand">${esc(studio.name||'Meensaynap')}</div><div>${esc(studio.tagline||'Wedding Photography')}</div></div><div style="text-align:right;font-size:12px">${esc(studio.phone||'')}<br>${esc(studio.contact||'')}</div></div><h2 style="text-align:center;margin:24px 0 4px">ใบยืนยันการจอง</h2><div style="text-align:center;color:#777;font-size:12px">เลขที่ ${no} · วันที่ออก ${new Date().toLocaleDateString('th-TH')}</div><div class="sec">รายละเอียดงาน</div><table><tr><td>ชื่องาน / คู่บ่าวสาว</td><td><b>${esc(j.name)}</b></td></tr><tr><td>วันที่</td><td>${dateText(j.date)}</td></tr><tr><td>เวลา</td><td>${esc(timeText(j))}</td></tr><tr><td>สถานที่</td><td>${esc(j.location||'-')}</td></tr></table><div class="sec">รายการชำระเงิน</div><table><tr><td>${esc(j.package||'ค่าบริการถ่ายภาพ')}</td><td class="amount">${j.free?'ถ่ายฟรี':money(j.full)}</td></tr>${j.free?'':`<tr><td>รับชำระแล้ว</td><td class="amount">${money(paid)}</td></tr><tr><td><b>ยอดคงเหลือ</b></td><td class="amount"><b>${money(outstanding(j))}</b></td></tr>`}</table>${j.packageNote?`<div class="sec">รายละเอียดแพ็กเกจ</div><div>${esc(j.packageNote)}</div>`:''}<div class="sec">เงื่อนไขการจอง</div><ol>${terms.map(t=>`<li>${esc(t)}</li>`).join('')}</ol><div class="sign"><div>ลายเซ็นลูกค้า</div><div>ลายเซ็นช่างภาพ / ผู้รับจอง</div></div><p style="text-align:center;color:#888;font-size:11px;margin-top:25px">เอกสารยืนยันการจอง · ${esc(studio.name||'Meensaynap')}</p>`;
  $('docDialog').showModal();
}
$('printDocBtn').addEventListener('click',()=>window.print());

$('backupBtn').addEventListener('click',()=>{
  const payload={[DBKEY]:jobs,[STKEY]:studio};const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Meensaynap-Firestore-backup.json';a.click();URL.revokeObjectURL(url);
});
$('importBtn').addEventListener('click',()=>$('importFile').click());
$('importFile').addEventListener('change',async event=>{
  const file=event.target.files?.[0];if(!file)return;
  try {
    const data=JSON.parse(await file.text());if(!Array.isArray(data[DBKEY]))throw new Error('รูปแบบไฟล์ไม่ถูกต้อง: ไม่พบรายการงาน');
    if(!confirm(`นำเข้า ${data[DBKEY].length} งาน และเขียนทับงานที่มี ID ตรงกันหรือไม่?`))return;
    const jobsToImport=data[DBKEY];
    await importJobsBatch(jobsToImport);
    if(data[STKEY] && profile.role==='admin') await saveStudioSettings(data[STKEY]);
    toast(`นำเข้าข้อมูล ${jobsToImport.length} งานเรียบร้อย`);
  } catch(error){toast(friendlyError(error),true);} finally{event.target.value='';}
});

document.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>$(button.dataset.close).close()));
for(const dialog of [ $('jobDialog'), $('docDialog') ]) dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
