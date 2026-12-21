/* Firebase compat worker. Replace with the same Firebase project config as src.js. */
importScripts("https://www.gstatic.com/firebasejs/11.0.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/11.0.0/firebase-messaging-compat.js");
firebase.initializeApp({
 apiKey:"YOUR_FIREBASE_API_KEY",
 authDomain:"YOUR_PROJECT_ID.firebaseapp.com",
 projectId:"YOUR_PROJECT_ID",
 messagingSenderId:"YOUR_MESSAGING_SENDER_ID",
 appId:"YOUR_FIREBASE_APP_ID"
});
const messaging=firebase.messaging();
messaging.onBackgroundMessage(payload=>{
 self.registration.showNotification(payload.notification?.title||"SKY:PLAN",{body:payload.notification?.body||"새 알림이 있어요.",icon:"/icon.svg"});
});
