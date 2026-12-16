/* Shared authentication UI. One Supabase client per page, one session across the arena. */
(()=>{
'use strict';
if(window.BXArenaAuth)return;
if(new URLSearchParams(location.search).get('demo')==='1')return;
const $=id=>document.getElementById(id);
const base=new URL('.',location.href),accountURL=new URL('account.html',base).href;
// Вход и регистрация — отдельные страницы, а не всплывающее окно.
const pageURL=next=>new URL(next==='register'?'register.html':'auth.html',base).href;
const authPage=()=>document.body.classList.contains('bx-auth-page');
// Какую форму показывать на странице: из адреса или из data-bx-auth-mode.
const pageMode=()=>{const asked=new URLSearchParams(location.search).get('mode');if(asked==='register'||asked==='login')return asked;return document.body.dataset.bxAuthMode==='register'?'register':'login';};
let client=null,initializing=null,sdkPromise=null,session=null,busy=false,mode='login',trigger=null,resendTimer=null,resendUntil=0,resendEmail='';
const profileIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg>';
function deadline(promise,ms=12000){let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Сервис входа не ответил. Проверь соединение и попробуй ещё раз.')),ms);})]).finally(()=>clearTimeout(timer));}
async function boundedFetch(input,init={}){
 const controller=new AbortController(),abort=()=>controller.abort();
 const timer=setTimeout(abort,12000);
 if(init.signal?.aborted)abort();else init.signal?.addEventListener('abort',abort,{once:true});
 try{return await fetch(input,{...init,signal:controller.signal});}
 finally{clearTimeout(timer);init.signal?.removeEventListener('abort',abort);}
}
function sdk(){
 if(window.supabase)return Promise.resolve();
 if(!sdkPromise)sdkPromise=new Promise((resolve,reject)=>{
  const script=document.createElement('script');let timer;
  function fail(){clearTimeout(timer);script.remove();reject(Error('Не удалось загрузить модуль входа. Проверь соединение и повтори попытку.'));}
  script.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/dist/umd/supabase.js';
  script.onload=()=>{clearTimeout(timer);window.supabase?resolve():fail();};script.onerror=fail;
  timer=setTimeout(fail,12000);document.head.append(script);
 }).catch(error=>{sdkPromise=null;throw error;});
 return sdkPromise;
}
function announce(text){$('bx-auth-message').textContent=text;}
function startResendCooldown(seconds=30){
 resendUntil=Date.now()+seconds*1000;
 const button=$('bx-auth-resend');if(!button)return;
 button.hidden=false;button.disabled=true;
 clearInterval(resendTimer);
 const tick=()=>{
  const left=Math.max(0,Math.ceil((resendUntil-Date.now())/1000));
  button.textContent=left?('Повторить отправку через '+left+' сек.'):'Отправить письмо повторно';
  button.disabled=left>0;
  if(!left){clearInterval(resendTimer);resendTimer=null;}
 };
 tick();resendTimer=setInterval(tick,250);
}
function revealResend(email){
 resendEmail=email||$('bx-auth-email').value.trim();
 if(resendEmail){$('bx-auth-resend').hidden=false;startResendCooldown(30);}
}
function avatarURL(user){
 const meta=user.user_metadata||{};
 const discord=user.identities?.find(identity=>identity.provider==='discord')?.identity_data;
 for(const value of [meta.avatar_url,meta.picture,discord?.avatar_url,discord?.picture]){
  if(typeof value!=='string')continue;
  try{
   const url=new URL(value);
   if(url.protocol==='https:'&&!url.username&&!url.password)return url.href;
  }catch{}
 }
 return '';
}
function renderHeader(button,user){
 if(!button)return;
 button.classList.toggle('is-profile',!!user);
 button.classList.toggle('bx-cta',!user);
 if(!user){
  button.innerHTML=document.body.classList.contains('bx-home')
   ?'<span class="bx-cta__label">РЕГИСТРАЦИЯ</span><span class="bx-cta__chip" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 18 18 6M9 6h9v9"/></svg></span>'
   :'РЕГИСТРАЦИЯ';
  button.removeAttribute('aria-label');
  button.removeAttribute('aria-haspopup');
  if(button.tagName==='A')button.href=pageURL('register');
  button.removeAttribute('title');
  return;
 }
 const meta=user.user_metadata||{};
 const name=meta.bx_profile?.nickname||meta.display_name||meta.full_name||'Игрок';
 button.setAttribute('aria-label','Открыть профиль: '+name);
 button.removeAttribute('aria-haspopup');
 button.title='Личный кабинет';
 const avatar=document.createElement('span');
 avatar.className='bx-profile-avatar';
 avatar.setAttribute('aria-hidden','true');
 avatar.innerHTML=profileIcon;
 const src=avatarURL(user);
 if(src){
  const photo=document.createElement('img');
  photo.alt='';
  photo.referrerPolicy='no-referrer';
  photo.addEventListener('error',()=>photo.remove(),{once:true});
  photo.src=src;
  avatar.append(photo);
 }
 button.replaceChildren(avatar);
}
function publish(next){
 session=next||null;
 renderHeader($('bx-auth-trigger'),session?.user);
 window.dispatchEvent(new CustomEvent('bx:auth',{detail:{session}}));
}
function ready(){
 if(!initializing)initializing=(async()=>{
  await sdk();
  if(!client){
   client=window.supabase.createClient('https://fewfpimbfgxlzghfqkmc.supabase.co','sb_publishable_5Pgf3aTIsP_HwmrO5RakEA_H4DF7Mny',{
    auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true},global:{fetch:boundedFetch}
   });
   client.auth.onAuthStateChange((_event,next)=>publish(next));
  }
  const {data,error}=await deadline(client.auth.getSession());
  if(error)throw error;publish(data.session);return client;
 })().catch(error=>{initializing=null;throw error;});
 return initializing;
}
function setMode(next){
 mode=next;const signup=mode==='register',emailOnly=mode==='email';
 $('bx-auth-title').textContent=signup?'Создать аккаунт':emailOnly?'Вход по ссылке':'С возвращением';
 $('bx-auth-caption').textContent=signup?'Создай игровой профиль и выходи на арену.':emailOnly?'Отправим ссылку для входа на твою почту.':'Войди, чтобы продолжить игру.';
 $('bx-auth-name-label').hidden=!signup;$('bx-auth-name').required=signup;$('bx-auth-name').disabled=!signup;
 $('bx-auth-password-wrap').hidden=emailOnly;$('bx-auth-password').disabled=emailOnly;$('bx-auth-password').required=!emailOnly;
 $('bx-auth-password').minLength=signup?8:1;$('bx-auth-password').autocomplete=signup?'new-password':'current-password';
 $('bx-auth-password').value='';$('bx-auth-password').type='password';$('bx-auth-show').textContent='Показать пароль';$('bx-auth-show').setAttribute('aria-pressed','false');
 $('bx-auth-hint').hidden=!signup;
 const confirmWrap=$('bx-auth-confirm-wrap');
 if(confirmWrap){confirmWrap.hidden=!signup;const confirm=$('bx-auth-confirm');confirm.disabled=!signup;confirm.required=signup;confirm.value='';}
 const consent=$('bx-auth-consent');if(consent)consent.hidden=!signup;
 const content=$('bx-auth-dialog')?.querySelector('.bx-auth-content');
 if(content){content.classList.remove('is-switching');void content.offsetWidth;content.classList.add('is-switching');}
 $('bx-auth-submit').textContent=signup?'Создать профиль':emailOnly?'Получить ссылку':'Войти в аккаунт';
 $('bx-auth-login').setAttribute('aria-pressed',String(mode==='login'));$('bx-auth-register').setAttribute('aria-pressed',String(signup));
 $('bx-auth-help').textContent=emailOnly?'Вернуться к паролю':'Не помню пароль';
 announce('');
 $('bx-auth-resend').hidden=true;
}
function open(next='login'){
 // Вне страницы входа — обычный переход на отдельную страницу.
 if(!authPage()){location.href=pageURL(next);return;}
 trigger=document.activeElement;setMode(next);
 const heading=$('bx-auth-title');
 if(heading&&heading.scrollIntoView&&window.matchMedia&&window.matchMedia('(max-width: 760px)').matches)heading.scrollIntoView({block:'center'});
 (next==='register'?$('bx-auth-name'):$('bx-auth-email')).focus({preventScroll:true});
}
// На странице закрывать нечего: «закрыть» = уйти с формы.
function close(){if(authPage())location.href=redirect();}
function errorText(error){
 if(error.code==='invalid_credentials')return 'Проверь почту и пароль.';
 if(error.code==='email_not_confirmed'){revealResend($('bx-auth-email').value.trim());return 'Подтверди почту по ссылке из письма. Можно запросить новое письмо ниже.';}
 if(error.status===429||/rate.?limit|too many requests/i.test(error.message||''))return 'Сервис временно ограничил отправку. Подожди и попробуй снова.';
 if(error.name==='AbortError')return 'Сервис входа не ответил. Попробуй ещё раз.';
 return error.message||'Не удалось войти. Повтори попытку.';
}
async function action(fn){
 if(busy)return;busy=true;$('bx-auth-fields').disabled=true;$('bx-auth-form').setAttribute('aria-busy','true');
 try{const c=await ready();await fn(c);}catch(error){if(mode==='register'&&(error.status===429||/rate.?limit|too many requests/i.test(error.message||''))){revealResend($('bx-auth-email').value.trim());}announce(errorText(error));}
 finally{busy=false;$('bx-auth-fields').disabled=false;$('bx-auth-form').setAttribute('aria-busy','false');}
}
function rememberPage(){try{sessionStorage.setItem('bx-auth-return',location.pathname);}catch{}}
// Переключение «Вход / Регистрация» меняет и адрес, чтобы страницу можно было
// открыть напрямую и поделиться ссылкой.
function swapPage(next){
 if(!authPage())return;
 const url=new URL(next==='register'?'register.html':'auth.html',location.href);
 if(location.pathname.endsWith(url.pathname.split('/').pop()))return;
 try{history.replaceState(null,'',url.pathname);}catch{history.replaceState(null,'',url.href);}
}
const redirect=()=>new URL('Bender X Arena.dc.html',base).href;
function mount(){
 const authPage=document.body.classList.contains('bx-auth-page');
 if(!authPage){
  const topbar=document.querySelector('.topbar,.arena-page-topbar');
  const button=document.createElement('a');button.id='bx-auth-trigger';button.className='bx-auth-trigger';button.dataset.bxAuth='register';button.href=pageURL('register');
  renderHeader(button,null);
  (topbar||document.body).append(button);
 }
 const dialog=authPage?document.createElement('main'):null;
 if(dialog){dialog.id='bx-auth-dialog';dialog.className='bx-auth-shell';dialog.setAttribute('aria-labelledby','bx-auth-title');dialog.setAttribute('aria-describedby','bx-auth-caption');}
 if(dialog)dialog.innerHTML=`<div class="bx-auth-layout">
 <section class="bx-auth-art" aria-label="Арена BX ARENA">
 <div class="bx-auth-art-top">
  <a class="bx-auth-brand" href="Bender X Arena.dc.html" aria-label="BX ARENA — главная">BENDER <b>X</b> ARENA</a>
  <span class="bx-auth-live"><i></i> СЕЗОН ОТКРЫТ</span>
 </div>
 <div class="bx-auth-scene" aria-hidden="true">
  <div class="bx-auth-scene-grid"></div><div class="bx-auth-scene-light"></div>
  <div class="bx-auth-scene-frame"></div>
  <svg class="bx-auth-illustration" viewBox="0 0 760 640" role="presentation" xmlns="http://www.w3.org/2000/svg">
   <defs>
    <linearGradient id="bxArmor" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#292a2d"/><stop offset=".52" stop-color="#111214"/><stop offset="1" stop-color="#070708"/></linearGradient>
    <linearGradient id="bxEdge" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ff3944"/><stop offset="1" stop-color="#8c0711"/></linearGradient>
    <radialGradient id="bxGlow"><stop stop-color="#e10613" stop-opacity=".34"/><stop offset="1" stop-color="#e10613" stop-opacity="0"/></radialGradient>
   </defs>
   <ellipse cx="380" cy="520" rx="315" ry="92" fill="url(#bxGlow)"/>
   <path d="M70 470V155H690V470" fill="none" stroke="#292a2d" stroke-width="10"/>
   <path d="M92 470V176H668V470" fill="none" stroke="#6f151d" stroke-width="2"/>
   <path d="M92 176H668M92 470H668" stroke="#e10613" stroke-width="3"/>
   <path d="M160 176V470M260 176V470M360 176V470M460 176V470M560 176V470" stroke="#292a2d" stroke-width="2"/>
   <path d="M92 274H668M92 372H668" stroke="#292a2d" stroke-width="2"/>
   <path d="M380 52V150M176 76V150M584 76V150" stroke="#e10613" stroke-width="2"/>
   <path d="M330 52H430V76H330Z" fill="#e10613"/>
   <path d="M350 88H410V98H350Z" fill="#f2efea" opacity=".65"/>
   <path d="M0 500H760" stroke="#e10613" stroke-width="2" opacity=".6"/>
   <path d="M0 530H760M0 565H760M0 600H760" stroke="#292a2d" stroke-width="2"/>
   <g class="bx-auth-fighter">
    <path d="M248 640L265 512Q276 470 313 444L335 416H425L447 444Q484 470 495 512L512 640Z" fill="url(#bxArmor)" stroke="#50151c" stroke-width="4"/>
    <path d="M313 462L350 432L380 458L410 432L447 462L430 514H330Z" fill="#1c1d20" stroke="#3b3c40" stroke-width="2"/>
    <path d="M338 418Q330 380 340 345Q350 308 380 300Q410 308 420 345Q430 380 422 418L405 446H355Z" fill="#090a0b" stroke="#6f1b23" stroke-width="3"/>
    <path d="M344 360Q380 339 416 360" fill="none" stroke="#e10613" stroke-width="4"/>
    <path d="M354 376H371M389 376H406" stroke="#f2efea" stroke-width="4" opacity=".9"/>
    <path d="M340 432L300 465L278 560L306 574L350 490M420 432L460 465L482 560L454 574L410 490" fill="url(#bxArmor)" stroke="#5b171e" stroke-width="4"/>
    <path d="M278 560L272 610L316 622L326 580M482 560L488 610L444 622L434 580" fill="#17181b" stroke="#6e2026" stroke-width="3"/>
    <path d="M350 446L380 466L410 446" fill="none" stroke="url(#bxEdge)" stroke-width="5"/>
    <path d="M335 514H425" stroke="#e10613" stroke-width="3" opacity=".7"/>
   </g>
   <path d="M70 470V176M690 470V176" stroke="#e10613" stroke-width="5" opacity=".45"/>
  </svg>
  <div class="bx-auth-scene-caption"><span>АРЕНА / 01</span><span>ВЫХОД НА БОЙ</span></div>
 </div>
 <div class="bx-auth-art-bottom">
  <strong>ТВОЯ ИГРА.<br><em>ТВОЯ АРЕНА.</em></strong>
  <span>СОБЕРИ ПРОФИЛЬ. ВЫХОДИ НА БОЙ. ПОДНИМАЙСЯ В РЕЙТИНГЕ.</span>
 </div>
</section>
 <div class="bx-auth-content">
 <button type="button" id="bx-auth-close" aria-label="Закрыть окно входа">×</button>
 <form id="bx-auth-form"><fieldset id="bx-auth-fields">
 <div class="bx-auth-modes" role="group" aria-label="Вход или регистрация"><button type="button" id="bx-auth-login" aria-pressed="true">Вход</button><button type="button" id="bx-auth-register" aria-pressed="false">Регистрация</button></div>
 <h2 id="bx-auth-title">Вход в аккаунт</h2><p id="bx-auth-caption">Войди по почте или через Discord.</p>
 <label id="bx-auth-name-label" hidden>Никнейм<input id="bx-auth-name" autocomplete="nickname" minlength="2" maxlength="32" disabled></label>
 <label>Почта<input id="bx-auth-email" type="email" autocomplete="username" required maxlength="254" placeholder="you@example.com"></label>
 <div id="bx-auth-password-wrap"><label for="bx-auth-password">Пароль</label><div class="bx-auth-password"><input id="bx-auth-password" type="password" autocomplete="current-password" required maxlength="128"><button type="button" id="bx-auth-show" aria-pressed="false" aria-controls="bx-auth-password">Показать</button></div><p id="bx-auth-hint" hidden>Не менее 8 символов.</p></div>
 <div id="bx-auth-confirm-wrap" hidden><label for="bx-auth-confirm">Повтори пароль</label><input id="bx-auth-confirm" type="password" autocomplete="new-password" maxlength="128" disabled></div>
 <p id="bx-auth-message" role="status" aria-live="polite"></p>
 <button id="bx-auth-resend" type="button" hidden disabled>Отправить письмо повторно</button>
 <p id="bx-auth-consent" class="bx-auth-consent" hidden>Создавая профиль, ты принимаешь <a href="Условия использования.html">условия</a> и <a href="Политика конфиденциальности.html">политику конфиденциальности</a>.</p>
 <button id="bx-auth-submit" type="submit">Войти</button>
 <button id="bx-auth-discord" type="button">Продолжить с Discord</button>
 <button id="bx-auth-help" type="button">Не помню пароль</button>
 </fieldset></form></div></div>`;
 const host=document.getElementById('bx-auth-root');
 if(dialog)(host||document.body).append(dialog);
 if(authPage){
 $('bx-auth-close').onclick=close;
 $('bx-auth-close').hidden=true;
 open(pageMode());
 $('bx-auth-resend').onclick=()=>{
  const email=$('bx-auth-email').value.trim()||resendEmail;
  if(!email){announce('Сначала укажи почту, на которую нужно отправить письмо.');$('bx-auth-email').focus();return;}
  if(Date.now()<resendUntil)return;
  announce('Отправляем письмо повторно…');
  action(async c=>{
   const {error}=await deadline(c.auth.resend({type:'signup',email,options:{emailRedirectTo:redirect()}}));
   if(error)throw error;
   resendEmail=email;startResendCooldown(30);
   announce('Запрос принят. Проверь почту и папку «Спам».');
  });
 };
 $('bx-auth-login').onclick=()=>{setMode('login');swapPage('login');};
 $('bx-auth-register').onclick=()=>{setMode('register');swapPage('register');};
 $('bx-auth-help').onclick=()=>setMode(mode==='email'?'login':'email');
 $('bx-auth-show').onclick=()=>{const show=$('bx-auth-password').type==='password';$('bx-auth-password').type=show?'text':'password';$('bx-auth-show').textContent=show?'Скрыть пароль':'Показать';$('bx-auth-show').setAttribute('aria-pressed',String(show));};
 $('bx-auth-form').onsubmit=event=>{
  event.preventDefault();if(!$('bx-auth-form').reportValidity())return;
  const selected=mode,email=$('bx-auth-email').value.trim(),password=$('bx-auth-password').value,name=$('bx-auth-name').value.trim();
  if(selected==='register'&&name.length<2){announce('Ник должен содержать минимум 2 символа.');return;}
  if(selected==='register'){const confirm=$('bx-auth-confirm');if(confirm&&!confirm.disabled&&confirm.value!==password){announce('Пароли не совпадают.');confirm.focus();return;}}
  announce(selected==='email'?'Отправляем ссылку…':'Подключаемся…');
  action(async c=>{
   let result;
   if(selected==='email'){rememberPage();result=await deadline(c.auth.signInWithOtp({email,options:{emailRedirectTo:redirect(),shouldCreateUser:false}}));}
   else if(selected==='register')result=await deadline(c.auth.signUp({email,password,options:{emailRedirectTo:redirect(),data:{display_name:name,bx_profile:{nickname:name,banner:'crimson',emblem:'BX'}}}}));
   else result=await deadline(c.auth.signInWithPassword({email,password}));
   if(result.error)throw result.error;
   $('bx-auth-password').value='';
   if(result.data?.session){publish(result.data.session);if(authPage())location.href=accountURL;else close();}
   else {if(selected==='register')revealResend(email);announce(selected==='email'?'Если аккаунт с этой почтой существует, мы отправили ссылку для входа.':'Проверь почту и подтверди регистрацию. Если письмо не пришло, можно запросить его повторно после таймера.');}
  });
 };
 $('bx-auth-discord').onclick=()=>{announce('Переходим к Discord…');action(async c=>{rememberPage();const {error}=await deadline(c.auth.signInWithOAuth({provider:'discord',options:{redirectTo:redirect()}}));if(error)throw error;});};
 }
 document.addEventListener('click',event=>{
  const target=event.target.closest('a,button');if(!target)return;
  const isTrigger=target.id==='bx-auth-trigger'||target.hasAttribute('data-auth')||target.hasAttribute('data-bx-auth');
  let accountLink=false;
  if(target.tagName==='A'){try{const u=new URL(target.href);accountLink=u.origin===location.origin&&(u.pathname===new URL(accountURL).pathname||(u.hash==='#register'&&decodeURIComponent(u.pathname).endsWith('Bender X Arena.dc.html')));}catch{}}
  if(!isTrigger&&!accountLink)return;
  event.preventDefault();event.stopImmediatePropagation();
  if(session?.user){location.href=accountURL;}else location.href=pageURL(target.dataset.bxAuth==='register'?'register':'login');
 },true);
 ready().then(()=>{
  if(authPage()&&session?.user){location.replace(accountURL);return;}
  const callbackError=new URLSearchParams(location.hash.slice(1)).get('error_description');
  if(callbackError){open();announce('Вход не завершён. Попробуй ещё раз.');history.replaceState(null,'',location.pathname+location.search);return;}
  try{const path=sessionStorage.getItem('bx-auth-return');if(session&&path){sessionStorage.removeItem('bx-auth-return');const url=new URL(path,location.origin);if(url.origin===location.origin&&url.pathname.startsWith(base.pathname)&&url.pathname!==location.pathname)location.replace(url.href);}}catch{}
 }).catch(error=>window.dispatchEvent(new CustomEvent('bx:auth-error',{detail:{message:errorText(error)}})));
}
window.BXArenaAuth={ready,open,deadline,get session(){return session;},get client(){return client;}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
