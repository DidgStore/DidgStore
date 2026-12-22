// DidgStore storefront only. Leave blank until the store dataset is verified.
const pixelId = '';
const enabled = /^\d{8,22}$/.test(pixelId);
const key = 'didgstore.meta-consent.v1.' + pixelId;
let initialized = false, consent = false, started = false, viewed = false, sentView = false;
export function trackStore(event) {
  if (event === 'ViewContent') viewed = true;
  if (!consent || !started || !['PageView','ViewContent','AddToCart','Contact'].includes(event)) return;
  if (event === 'ViewContent' && sentView) return;
  try {
    window.fbq('trackSingle',pixelId,event);
    if (event === 'ViewContent') sentView = true;
  } catch { /* Analytics must never block an order. */ }
}
function start() {
  if (!enabled || !consent || started) return;
  if (!window.fbq) {
    const q = function(...args) {
      if (q.callMethod) q.callMethod.apply(q,args);
      else q.queue.push(args);
    };
    q.push=q; q.loaded=true; q.version='2.0'; q.queue=[];
    window.fbq=q; window._fbq=q;
    const script=document.createElement('script');
    script.async=true;
    script.src='https://connect.facebook.net/en_US/fbevents.js';
    document.head.append(script);
  }
  window.fbq('consent','grant');
  window.fbq('set','autoConfig',false,pixelId);
  window.fbq('init',pixelId);
  initialized=true;
  started=true;
  trackStore('PageView');
  if (viewed) trackStore('ViewContent');
}
function setup() {
  const english=document.documentElement.lang.startsWith('en');
  const panel=document.createElement('aside');
  panel.dir=english?'ltr':'rtl';
  panel.style.cssText='position:fixed;bottom:14px;inset-inline-start:14px;max-width:calc(100vw - 28px);width:410px;box-sizing:border-box;padding:18px;border:1px solid #60936c;border-radius:16px;background:#10241a;color:white;z-index:10000;font:15px/1.6 system-ui;box-shadow:0 6px 24px #0003';
  panel.textContent=english?'Allow Meta Pixel to share page visits, product views, cart additions and WhatsApp clicks with Meta for ad measurement and optimisation? You can change this below.':'واش ممكن نشاركو مع Meta زيارات الصفحات، مشاهدة المنتجات، الإضافة للسلة والضغط على واتساب لقياس وتحسين الإعلانات باستعمال Meta Pixel وملفات الارتباط؟ تقدر تبدّل اختيارك من أسفل الصفحة.';
  function button(label,action) {
    const b=document.createElement('button');
    b.type='button'; b.textContent=label;
    b.style.cssText='margin:8px 4px;padding:8px 16px;background:#e8f8ed;color:#143824;border:1px solid #60936c;border-radius:12px;cursor:pointer;font:600 14px system-ui';
    b.onclick=action; return b;
  }
  function choose(allow) {
    consent=allow; panel.hidden=true;
    try { localStorage.setItem(key,allow?'yes':'no'); } catch {}
    if (allow && !started) { if(window.fbq && initialized){window.fbq('consent','grant');started=true;} else start(); }
    else if (!allow && started) {
      window.fbq('consent','revoke');
      started=false;
    }
  }
  panel.append(document.createElement('br'),button(english?'Accept':'قبول',()=>choose(true)),button(english?'Decline':'رفض',()=>choose(false)));
  const options=button(english?'Ad privacy':'خصوصية الإعلانات',()=>{panel.hidden=false});
  const footer=document.querySelector('footer') || document.body;
  footer.append(options);
  let choice;
  try {choice=localStorage.getItem(key)} catch {}
  panel.hidden=choice==='yes'||choice==='no';
  document.body.append(panel);
  if(choice==='yes'){consent=true;start()}
}
if(enabled) {
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',setup,{once:true});
  else setup();
}
