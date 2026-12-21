self.addEventListener("install",e=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
self.addEventListener("push",event=>{
 let data={title:"SKY:PLAN",body:"새로운 학급 알림이 있어요.",url:"/"};
 try{data={...data,...event.data.json()}}catch{}
 event.waitUntil(self.registration.showNotification(data.title,{body:data.body,icon:"/icon.svg",badge:"/icon.svg",data:{url:data.url},tag:data.tag||"skyplan"}));
});
self.addEventListener("notificationclick",event=>{event.notification.close();event.waitUntil(clients.matchAll({type:"window",includeUncontrolled:true}).then(list=>{for(const c of list){if("focus"in c){c.navigate(event.notification.data?.url||"/");return c.focus()}}return clients.openWindow(event.notification.data?.url||"/")}));});
