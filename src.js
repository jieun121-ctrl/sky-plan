import "./src.css";
import { initializeApp } from "firebase/app";
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged
} from "firebase/auth";
import {
  getFirestore, collection, doc, getDoc, getDocs, setDoc, addDoc, updateDoc,
  query, where, orderBy, onSnapshot, serverTimestamp
} from "firebase/firestore";
import { getMessaging, getToken, onMessage, isSupported } from "firebase/messaging";

const firebaseConfig = {
  apiKey: "AIzaSyBRK193K0lEK9svpeUTHjRCrrqmNE6Q1EY",
  authDomain: "sky-plan-b9e59.firebaseapp.com",
  projectId: "sky-plan-b9e59",
  storageBucket: "sky-plan-b9e59.firebasestorage.app",
  messagingSenderId: "754207006814",
  appId: "1:754207006814:web:c9a40f97a9158d008894cf",
  measurementId: "G-TCKKJXP11N"
};
const vapidKey = "YOUR_WEB_PUSH_CERTIFICATE_KEY_PAIR";
const configured = !Object.values(firebaseConfig).some(v => String(v).startsWith("YOUR_"));
const $ = s => document.querySelector(s);
const app = document.querySelector("#app");

let auth, db, user=null, profile=null, selectedDate=iso(new Date()), month=new Date();
let events=[], tasks=[], unsubscribeEvents=null, unsubscribeTasks=null, activePage="home";
const demoEvents = [
  ["2026-12-15","응급처치","4교시 · 교실","school"],
  ["2026-12-15","정서지원 프로그램","5~6교시 · 기술실","school"],
  ["2026-12-16","진로인성캠프","1~4교시 · 교실","school"],
  ["2026-12-18","미래 직업인 역량 강화 프로그램","1~4교시 · 교실","school"],
  ["2026-12-21","질문으로 여는 AI 활용 문제해결","5~7교시","school"],
  ["2026-12-23","동아리","5~6교시 · 동아리 교실","activity"],
  ["2026-12-24","동아리발표회","1~4교시 · 조회 후 동아리실","activity"],
  ["2026-12-24","축제","5~6교시 · 체육관","school"],
  ["2026-12-25","메리 크리스마스","공휴일","holiday"],
  ["2026-12-28","대학생 멘토링","5~7교시","school"],
  ["2026-12-29","뮤지컬 관람","5~6교시 · 체육관","activity"],
  ["2026-12-29","진로독서 마감","제출 마감","deadline"],
  ["2027-01-01","새해","공휴일","holiday"],
  ["2027-01-05","방학식","시간 미기재","school"]
].map(([date,title,detail,type])=>({date,title,detail,type,scope:"class"}));

function iso(d){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;}
function escapeHtml(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function toast(s){const el=$("#toast");if(el){el.textContent=s;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),3500);}}
function page(p){activePage=p;render();}
function render(){
  if(!user){renderLogin();return;}
  if(!profile){renderPending();return;}
  if(profile.status!=="approved"){renderPending();return;}
  app.innerHTML=`
  <header class="hero">
    <div><div class="eyebrow">YOUR SCHOOL LIFE, IN ONE PLACE</div><h1>SKY:PLAN <span>☁️</span></h1><p>${escapeHtml(profile.schoolName||"우리 학교")} · ${escapeHtml(profile.className||"학급 미지정")}</p></div>
    <button class="ghost" id="logout">로그아웃</button>
  </header>
  <nav class="nav">${[["home","⌂ 홈"],["calendar","▦ 달력"],["timetable","▤ 시간표"],["tasks","✎ 수행평가"],["upload","＋ 사진 등록"],["alerts","♧ 알림"]].map(([k,v])=>`<button data-page="${k}" class="${activePage===k?"active":""}">${v}</button>`).join("")}</nav>
  <main id="content"></main><div id="toast" role="status" class="toast"></div>
  `;
  $("#logout").onclick=()=>signOut(auth);
  document.querySelectorAll("[data-page]").forEach(b=>b.onclick=()=>page(b.dataset.page));
  const c=$("#content");
  if(activePage==="home") c.innerHTML=homeView();
  if(activePage==="calendar") c.innerHTML=calendarView();
  if(activePage==="timetable") c.innerHTML=timetableView();
  if(activePage==="tasks") c.innerHTML=tasksView();
  if(activePage==="upload") c.innerHTML=uploadView();
  if(activePage==="alerts") c.innerHTML=alertsView();
  wirePage();
}
function renderLogin(){
 app.innerHTML=`<main class="auth"><div class="auth-card"><div class="cloud">☁️</div><div class="eyebrow">YOUR SCHOOL LIFE, IN ONE PLACE</div><h1>SKY:PLAN</h1><p>학급 일정부터 수행평가 알림까지<br>학교생활을 한곳에서 관리해요.</p>
 ${configured?`<button class="primary" id="login">Google 계정으로 학교 인증 시작</button>`:`<div class="warning">Firebase 설정이 아직 필요해요. README의 설정 단계를 먼저 진행해 주세요.</div>`}
 <small>학교 인증 및 학급 승인 후 이용할 수 있습니다.</small></div></main>`;
 if(configured) $("#login").onclick=async()=>{try{await signInWithPopup(auth,new GoogleAuthProvider());}catch(e){toast(e.message)}};
}
function renderPending(){
 app.innerHTML=`<main class="auth"><div class="auth-card"><div class="cloud">☁️</div><h1>가입 승인 대기 중</h1><p>학교와 학급 정보가 확인되면 서비스를 이용할 수 있어요.<br>담당 선생님 또는 학교 관리자에게 승인을 요청해 주세요.</p><button class="ghost" id="logout">로그아웃</button></div></main>`;
 $("#logout").onclick=()=>signOut(auth);
}
function homeView(){
 const today=iso(new Date()), todayEvents=events.filter(e=>e.date===today);
 const upcoming=tasks.filter(t=>!t.done).sort((a,b)=>a.dueDate.localeCompare(b.dueDate)).slice(0,4);
 return `<section class="welcome"><div><span class="eyebrow">TODAY</span><h2>안녕, ${escapeHtml(profile.displayName||"학생")}! ☀️</h2><p>오늘의 학교생활을 확인해 봐요.</p></div><div class="date-chip">${today}</div></section>
 <div class="stats"><article><small>오늘 일정</small><b>${todayEvents.length}</b></article><article><small>남은 수행평가</small><b>${tasks.filter(t=>!t.done).length}</b></article><article><small>학급 공지</small><b>${events.length}</b></article></div>
 <section class="panel"><div class="section-head"><h3>오늘의 일정</h3><button class="link" data-page="calendar">전체 보기 →</button></div>${todayEvents.length?todayEvents.map(eventCard).join(""):empty("오늘 등록된 일정이 없어요.")}</section>
 <section class="panel"><div class="section-head"><h3>다가오는 수행평가</h3><button class="link" data-page="tasks">관리 →</button></div>${upcoming.length?upcoming.map(taskCard).join(""):empty("등록된 수행평가가 없어요.")}</section>
 <section class="quick"><button data-page="calendar">📅 달력</button><button data-page="timetable">📚 시간표</button><button data-page="tasks">📝 수행평가</button><button data-page="upload">📷 사진 분석</button></section>`;
}
function calendarView(){
 const first=new Date(month.getFullYear(),month.getMonth(),1), offset=first.getDay(), days=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
 let cells=Array(offset).fill("<div></div>");
 for(let d=1;d<=days;d++){const date=iso(new Date(month.getFullYear(),month.getMonth(),d)), es=events.filter(e=>e.date===date);cells.push(`<button class="day ${date===selectedDate?"selected":""}" data-date="${date}">${d}${es.slice(0,2).map(e=>`<i class="${e.type||"school"}">${escapeHtml(e.title)}</i>`).join("")}${es.length>2?`<small>+${es.length-2}</small>`:""}</button>`);}
 const chosen=events.filter(e=>e.date===selectedDate);
 return `<section class="panel"><div class="monthbar"><button id="prevMonth">〈</button><h2>${month.getFullYear()}년 ${month.getMonth()+1}월</h2><button id="nextMonth">〉</button></div><div class="weekdays"><span>일</span><span>월</span><span>화</span><span>수</span><span>목</span><span>금</span><span>토</span></div><div class="calendar">${cells.join("")}</div><div class="legend"><span>🔵 학교</span><span>🟣 활동</span><span>🟠 마감</span></div></section>
 <section class="panel"><div class="section-head"><h3>${selectedDate} 일정</h3><button class="primary small" id="newEvent">＋ 일정 추가</button></div>${chosen.length?chosen.map(eventCard).join(""):empty("선택한 날짜에 일정이 없어요.")}</section>
 <dialog id="eventDialog"><form id="eventForm" class="dialog-form"><h3>학급 일정 추가</h3><label>일정 이름<input name="title" required maxlength="100"></label><label>날짜<input name="date" type="date" value="${selectedDate}" required></label><label>시간 및 장소<input name="detail" placeholder="예: 3교시 · 과학실"></label><label>종류<select name="type"><option value="school">학교 일정</option><option value="exam">시험</option><option value="activity">활동</option><option value="deadline">마감</option></select></label><button class="primary">저장</button><button type="button" class="ghost" id="cancelEvent">취소</button></form></dialog>`;
}
function timetableView(){
 const days=["월","화","수","목","금"], periods=["1교시","2교시","3교시","4교시","5교시","6교시","7교시"];
 return `<section class="panel"><div class="section-head"><h3>우리 반 시간표</h3><span class="tag">학급 공용</span></div><p class="muted">시간표는 학급 관리자 또는 담당 선생님이 등록합니다.</p><div class="table-wrap"><table><thead><tr><th>교시</th>${days.map(d=>`<th>${d}</th>`).join("")}</tr></thead><tbody>${periods.map(p=>`<tr><th>${p}</th>${days.map(d=>`<td>—</td>`).join("")}</tr>`).join("")}</tbody></table></div></section>`;
}
function tasksView(){
 return `<section class="panel"><div class="section-head"><h3>학급 수행평가</h3><button class="primary small" id="newTask">＋ 과제 추가</button></div>${tasks.length?tasks.sort((a,b)=>a.dueDate.localeCompare(b.dueDate)).map(taskCard).join(""):empty("수행평가가 아직 없어요.")}</section>
 <dialog id="taskDialog"><form id="taskForm" class="dialog-form"><h3>수행평가 추가</h3><label>과제명<input name="title" required maxlength="100"></label><label>과목<input name="subject" required></label><label>제출 기한<input name="dueDate" type="date" required></label><label>안내<textarea name="description"></textarea></label><button class="primary">저장</button><button type="button" class="ghost" id="cancelTask">취소</button></form></dialog>`;
}
function uploadView(){
 return `<section class="panel"><h3>사진으로 일정 등록 📷</h3><p class="muted">시간표, 학사일정표 또는 수행평가 안내문을 올리면 글자를 인식해 일정 후보를 만들어 줍니다.</p><label class="upload-box">📸<b>사진 선택하기</b><small>JPG · PNG · WEBP (최대 8MB)</small><input type="file" id="photo" accept="image/*"></label><div id="ocrResult"></div></section>`;
}
function alertsView(){
 return `<section class="panel"><h3>알림 설정 🔔</h3><p class="muted">브라우저 알림 권한을 허용하면 이 기기로 푸시 알림을 받을 수 있어요.</p><button class="primary" id="enablePush">이 기기에서 푸시 알림 켜기</button><p class="muted tiny">알림은 기기 및 브라우저 설정에 따라 표시 방식이 달라질 수 있습니다.</p><hr><h3>최근 알림</h3><div id="inbox">${empty("새 알림이 없습니다.")}</div></section>`;
}
function eventCard(e){return `<article class="event-card"><span class="dot ${e.type||"school"}"></span><div><b>${escapeHtml(e.title)}</b><small>${escapeHtml(e.detail||"시간·장소 미정")}</small></div><time>${escapeHtml(e.date)}</time></article>`;}
function taskCard(t){return `<article class="event-card"><span class="dot deadline"></span><div><b>${escapeHtml(t.title)}</b><small>${escapeHtml(t.subject||"과목 미정")} · ${t.done?"완료":"진행 중"}</small></div><time>${escapeHtml(t.dueDate)}</time></article>`;}
function empty(s){return `<p class="empty">${s}</p>`;}
function wirePage(){
 document.querySelectorAll("[data-page]").forEach(b=>b.onclick=()=>page(b.dataset.page));
 if($("#prevMonth"))$("#prevMonth").onclick=()=>{month=new Date(month.getFullYear(),month.getMonth()-1,1);render()};
 if($("#nextMonth"))$("#nextMonth").onclick=()=>{month=new Date(month.getFullYear(),month.getMonth()+1,1);render()};
 document.querySelectorAll("[data-date]").forEach(b=>b.onclick=()=>{selectedDate=b.dataset.date;render()});
 if($("#newEvent"))$("#newEvent").onclick=()=>$("#eventDialog").showModal();
 if($("#cancelEvent"))$("#cancelEvent").onclick=()=>$("#eventDialog").close();
 if($("#eventForm"))$("#eventForm").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);await addDoc(collection(db,"classes",profile.classId,"events"),{title:f.get("title"),date:f.get("date"),detail:f.get("detail"),type:f.get("type"),createdBy:user.uid,createdAt:serverTimestamp(),scope:"class"});$("#eventDialog").close();toast("학급 일정이 등록됐어요.");};
 if($("#newTask"))$("#newTask").onclick=()=>$("#taskDialog").showModal();
 if($("#cancelTask"))$("#cancelTask").onclick=()=>$("#taskDialog").close();
 if($("#taskForm"))$("#taskForm").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);await addDoc(collection(db,"classes",profile.classId,"tasks"),{title:f.get("title"),subject:f.get("subject"),dueDate:f.get("dueDate"),description:f.get("description"),done:false,createdBy:user.uid,createdAt:serverTimestamp()});$("#taskDialog").close();toast("수행평가가 등록됐어요.");};
 if($("#photo"))$("#photo").onchange=handlePhoto;
 if($("#enablePush"))$("#enablePush").onclick=enablePush;
}
async function handlePhoto(e){
 const file=e.target.files[0];if(!file)return;if(file.size>8*1024*1024){toast("8MB 이하 사진을 선택해 주세요.");return;}
 const box=$("#ocrResult");box.innerHTML=`<p class="muted">사진을 분석하고 있어요…</p>`;
 try{
  const base64=await new Promise((resolve,reject)=>{const rd=new FileReader();rd.onload=()=>resolve(rd.result.split(",")[1]);rd.onerror=reject;rd.readAsDataURL(file)});
  const res=await fetch("/api/parseSchedule",{method:"POST",headers:{"Content-Type":"application/json","Authorization":`Bearer ${await user.getIdToken()}`},body:JSON.stringify({imageBase64:base64,mimeType:file.type})});
  if(!res.ok)throw new Error((await res.json()).error||"분석 실패");
  const data=await res.json();box.innerHTML=`<h4>분석 결과 확인</h4>${data.items.map((x,i)=>`<label class="review-item"><input type="checkbox" checked data-ocr="${i}"><span><b>${escapeHtml(x.title)}</b><small>${escapeHtml(x.date)} · ${escapeHtml(x.detail||"")}</small></span></label>`).join("")}<button class="primary" id="saveOcr">선택한 일정 학급 달력에 등록</button>`;
  $("#saveOcr").onclick=async()=>{const chosen=[...box.querySelectorAll("[data-ocr]:checked")].map(n=>data.items[+n.dataset.ocr]);for(const x of chosen)await addDoc(collection(db,"classes",profile.classId,"events"),{...x,type:x.type||"school",createdBy:user.uid,createdAt:serverTimestamp(),source:"photo"});toast(`${chosen.length}개 일정을 등록했어요.`);page("calendar");};
 }catch(err){box.innerHTML=`<div class="warning">${escapeHtml(err.message)}<br>Cloud Function 배포 및 Vision API 설정을 확인해 주세요.</div>`;}
}
async function enablePush(){
 try{
  if(!("serviceWorker"in navigator)||!("Notification"in window))throw new Error("이 브라우저는 웹 푸시를 지원하지 않아요.");
  const permission=await Notification.requestPermission();if(permission!=="granted")throw new Error("알림 권한이 허용되지 않았어요.");
  const messaging=getMessaging(firebaseApp);
  const registration=await navigator.serviceWorker.register("/firebase-messaging-sw.js");
  const token=await getToken(messaging,{vapidKey,serviceWorkerRegistration:registration});
  await setDoc(doc(db,"users",user.uid,"devices",token),{token,updatedAt:serverTimestamp(),platform:navigator.userAgent});
  toast("이 기기의 푸시 알림을 켰어요.");
 }catch(e){toast(e.message);}
}
async function loadData(){
 if(unsubscribeEvents)unsubscribeEvents();if(unsubscribeTasks)unsubscribeTasks();
 unsubscribeEvents=onSnapshot(query(collection(db,"classes",profile.classId,"events"),orderBy("date")),s=>{events=s.docs.map(d=>({id:d.id,...d.data()}));render();});
 unsubscribeTasks=onSnapshot(query(collection(db,"classes",profile.classId,"tasks"),orderBy("dueDate")),s=>{tasks=s.docs.map(d=>({id:d.id,...d.data()}));render();});
}
async function start(){
 firebaseApp=initializeApp(firebaseConfig);auth=getAuth(firebaseApp);db=getFirestore(firebaseApp);
 onAuthStateChanged(auth,async u=>{
  user=u;if(!u){profile=null;render();return;}
  const ref=doc(db,"users",u.uid),snap=await getDoc(ref);
  if(!snap.exists()){profile={status:"pending",displayName:u.displayName||u.email};await setDoc(ref,{email:u.email,displayName:u.displayName||"",status:"pending",createdAt:serverTimestamp()});}
  else profile=snap.data();
  render();if(profile.status==="approved"&&profile.classId)loadData();
 });
 if("serviceWorker"in navigator)navigator.serviceWorker.register("/sw.js").catch(()=>{});
}
if(configured)start();else renderLogin();
