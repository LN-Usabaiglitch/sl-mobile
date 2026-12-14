/* Never cache staff screens, customer records, requests to Firebase, or exports. */
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||req.mode!=='navigate')return;
  const url=new URL(req.url),root=new URL(self.registration.scope);
  if(url.origin!==root.origin||(url.pathname!==root.pathname&&url.pathname!==root.pathname+'index.html'))return;
  event.respondWith(fetch(req,{cache:'no-store'}).catch(()=>new Response(
    '<!doctype html><html lang="lo"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#681626"><title>SL-Mobile</title><body style="margin:0;padding:28px;background:#f9f5f5;color:#4e1b2a;font:16px system-ui"><h1>SL-Mobile</h1><p>ບໍ່ມີອິນເຕີເນັດ · ເຊື່ອມຕໍ່ແລ້ວລອງໃໝ່</p><button onclick="location.reload()" style="padding:10px 14px;color:white;background:#a32237;border:0;border-radius:8px">ລອງໃໝ່</button></body></html>',
    {status:200,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}}
  )));
});
