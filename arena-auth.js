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
const pageMode=()=>document.body.dataset.bxAuthMode==='register'?'register':'login';
let client=null,initializing=null,sdkPromise=null,session=null,busy=false,mode='login',trigger=null,resendTimer=null,resendUntil=0,resendEmail='';
// «Запомнить меня»: с галочкой сессия живёт в localStorage и вход переживает
// закрытие браузера; без галочки — в sessionStorage, то есть до закрытия вкладки.
const REMEMBER_KEY='bx-auth-remember';
let rememberSession=true;
try{const stored=localStorage.getItem(REMEMBER_KEY);if(stored==='0'||stored==='1')rememberSession=stored==='1';}catch{}
const authStorage={
 getItem(key){try{return localStorage.getItem(key)??sessionStorage.getItem(key);}catch{return null;}},
 setItem(key,value){
  try{
   const keep=rememberSession?localStorage:sessionStorage;
   const drop=rememberSession?sessionStorage:localStorage;
   keep.setItem(key,value);
   drop.removeItem(key);
  }catch{}
 },
 removeItem(key){try{localStorage.removeItem(key);sessionStorage.removeItem(key);}catch{}}
};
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
 /* «Регистрация» — тот же контурный капс, что у кнопки «На главную», только красный.
    Пилюлю .bx-cta больше не навешиваем: стиль теперь один на всех страницах. */
 button.classList.remove('bx-cta');
 button.classList.toggle('bx-auth-entry',!user);
 if(!user){
  if(button.classList.contains('bx-auth-entry')&&button.querySelector('.bx-auth-entry__label')){if(button.tagName==='A')button.href=pageURL('register');return;}
  button.innerHTML='<span class="bx-auth-entry__label">РЕГИСТРАЦИЯ</span><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" class="bx-auth-entry__arrow"><path d="M9.5 5.5 16 12l-6.5 6.5"/></svg>';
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
    auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storage:authStorage},global:{fetch:boundedFetch}
   });
   client.auth.onAuthStateChange((_event,next)=>publish(next));
  }
  const {data,error}=await deadline(client.auth.getSession());
  if(error)throw error;publish(data.session);return client;
 })().catch(error=>{initializing=null;throw error;});
 return initializing;
}
function normalizePlayerNick(value){
 return value.normalize('NFKC').toLocaleLowerCase('ru')
  .replace(/[0]/g,'o').replace(/[1!|]/g,'i').replace(/[3]/g,'e')
  .replace(/[4@]/g,'a').replace(/[5$]/g,'s').replace(/[7]/g,'t')
  .replace(/[ъь]/g,'').replace(/[^\p{L}\p{N}]/gu,'');
}
const blockedNickTerms=[
 'хуй','хуи','пизд','бля','еба','ебл','ебн','муд','залуп','гандон','гондон','шлюх','проститут',
 'сука','сукa','сучар','чмо','уеб','уёб','долбо','даун','дебил','идиот','мраз',
 'порно','порн','секс','хентай','эротик','минет','аналь',
 'fuck','shit','bitch','cunt','dick','pussy','cock','porn','porno','xxx','sex','nude',
 'nigger','faggot','retard','whore','slut'
];
function validatePlayerNick(){
 const field=$('bx-auth-name');if(!field)return true;
 const nick=field.value.trim();
 let message='';
 if(nick.length<5)message='Слишком короткий никнейм — минимум 5 символов.';
 else if(nick.length>20)message='Никнейм должен быть не длиннее 20 символов.';
 else if(!/^[\p{L}\p{N}_-]+$/u.test(nick))message='Разрешены только буквы, цифры, дефис и нижнее подчёркивание.';
 else{
  const normalized=normalizePlayerNick(nick);
  if(blockedNickTerms.some(term=>normalized.includes(normalizePlayerNick(term))))
   message='Этот ник содержит запрещённое слово. Выбери другое имя.';
 }
 field.setCustomValidity(message);
 field.setAttribute('aria-invalid',String(Boolean(message)));
 const list=$('bx-auth-name-criteria'),item=$('bx-auth-name-criterion');
 if(list&&item){
  list.hidden=!nick;
  item.textContent=message||(nick.length>4?'Никнейм одобрен':'Слишком короткий никнейм');
  item.classList.toggle('is-met',Boolean(nick)&&!message);
  item.classList.toggle('is-invalid',Boolean(nick)&&Boolean(message));
  item.setAttribute('aria-checked',String(Boolean(nick)&&!message));
 }
 return !message;
}
function setMode(next){
 mode=next;const signup=mode==='register',emailOnly=mode==='email';
 $('bx-auth-player-heading').textContent=signup?'Создать аккаунт':'Профиль игрока';
 const switcher=document.querySelector('.bx-auth-switch');
 if(switcher){switcher.querySelector('span').textContent=signup?'Уже есть аккаунт?':'Нет аккаунта?';switcher.querySelector('a').textContent=signup?'Войти':'Создать аккаунт';switcher.querySelector('a').href=pageURL(signup?'login':'register');}
 $('bx-auth-title').textContent=signup?'':emailOnly?'Вход по ссылке':'С возвращением!';
 $('bx-auth-title').hidden=signup;
 $('bx-auth-caption').textContent=signup?'Создай профиль бойца и участвуй в турнирах BX ARENA.':emailOnly?'Отправим ссылку для входа на твою почту.':'Войди, чтобы открыть профиль, турниры и историю матчей.';
 $('bx-auth-name-label').hidden=!signup;$('bx-auth-name').required=signup;$('bx-auth-name').disabled=!signup;
 $('bx-auth-password-wrap').hidden=emailOnly;$('bx-auth-password').disabled=emailOnly;$('bx-auth-password').required=!emailOnly;
 $('bx-auth-password').minLength=signup?6:1;$('bx-auth-password').autocomplete=signup?'new-password':'current-password';
 $('bx-auth-password').value='';$('bx-auth-password').type='password';$('bx-auth-show').innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';$('bx-auth-show').setAttribute('aria-label','Показать пароль');$('bx-auth-show').setAttribute('aria-pressed','false');
 $('bx-auth-hint').hidden=!signup;
 const confirmWrap=$('bx-auth-confirm-wrap');
 if(confirmWrap){confirmWrap.hidden=!signup;const confirm=$('bx-auth-confirm');confirm.disabled=!signup;confirm.required=signup;confirm.value='';}
 const consent=$('bx-auth-consent');if(consent)consent.hidden=!signup;
 const terms=$('bx-auth-terms');if(terms)terms.checked=false;
 const strength=$('bx-auth-strength');if(strength)strength.hidden=!signup;
 const criteria=$('bx-auth-criteria');if(criteria)criteria.hidden=!signup;
 const rememberBox=$('bx-auth-remember');if(rememberBox){const row=rememberBox.closest('.bx-auth-remember-check');if(row)row.hidden=signup||emailOnly;}
 const content=$('bx-auth-dialog')?.querySelector('.bx-auth-content');
 if(content){content.classList.remove('is-switching');void content.offsetWidth;content.classList.add('is-switching');}
 $('bx-auth-submit').textContent=signup?'Создать профиль':emailOnly?'Получить ссылку':'Войти в аккаунт';
 $('bx-auth-login').setAttribute('aria-pressed',String(mode==='login'));$('bx-auth-register').setAttribute('aria-pressed',String(signup));
 // Строка под полями: при регистрации — только «Запомнить меня»,
 // при входе — галочка и «Забыли пароль?», в режиме ссылки — только возврат к паролю.
 $('bx-auth-help').textContent=emailOnly?'Вернуться к паролю':'Забыли пароль?';
 $('bx-auth-help').hidden=signup;
 updatePasswordStrength();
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
 const isAuthPage=document.body.classList.contains('bx-auth-page');
 if(!isAuthPage){
  const topbar=document.querySelector('.topbar,.arena-page-topbar');
  let button=document.getElementById('bx-auth-trigger');
  if(!button){
   button=document.createElement('a');button.id='bx-auth-trigger';button.className='bx-auth-trigger';button.dataset.bxAuth='register';button.href=pageURL('register');
   renderHeader(button,null);
   (topbar||document.body).append(button);
  }else if(!button.classList.contains('bx-auth-entry')){
   renderHeader(button,null);
  }
 }
 const dialog=isAuthPage?document.createElement('main'):null;
 if(dialog){dialog.id='bx-auth-dialog';dialog.className='bx-auth-shell';dialog.setAttribute('aria-labelledby','bx-auth-title');dialog.setAttribute('aria-describedby','bx-auth-caption');}
 /* Клип выбираем сразу при сборке сцены: телефону — вертикальный, десктопу — горизонтальный.
    Без повторного load() на телефоне — он ломает автоплей в iOS. */
 const bxAuthMobile=window.matchMedia('(max-width: 680px)').matches;
 const bxAuthVideo=bxAuthMobile?'uploads/bx-auth-bg-tall.mp4?v=2':'uploads/bx-auth-bg.mp4?v=2';
 const bxAuthPoster=bxAuthMobile?'uploads/bx-auth-bg-tall-poster.jpg?v=2':'uploads/bx-auth-bg-poster.jpg?v=2';
 if(dialog)dialog.innerHTML=`<div class="bx-auth-layout">
<section class="bx-auth-art" aria-label="Арена BX ARENA">
 <div class="bx-auth-scene bx-auth-has-video" aria-hidden="true">
  <div class="bx-auth-scene-drift">
   <img class="bx-auth-scene-photo" src="${bxAuthPoster}" alt="" decoding="sync" fetchpriority="high">
   <video class="bx-auth-scene-video" poster="${bxAuthPoster}" autoplay muted loop playsinline preload="auto" disablepictureinpicture tabindex="-1" aria-hidden="true"><source src="${bxAuthVideo}" type="video/mp4"></video>
  </div>
  <div class="bx-auth-scene-smoke"><i></i><i></i><i></i></div>
  <div class="bx-auth-scene-flash"></div><div class="bx-auth-scene-embers"></div><div class="bx-auth-scene-embers bx-auth-scene-embers--fast"></div>
  <div class="bx-auth-scene-shade"></div><div class="bx-auth-scene-grain"></div><div class="bx-auth-scene-caption" aria-hidden="true"></div>
 </div>
 <div class="bx-auth-art-bottom"><span class="bx-auth-art-kicker">BX / FIGHT NIGHT</span><strong>BENDER <em>X</em> ARENA</strong><div class="bx-auth-art-title">ТВОЙ ВЫХОД<br>НА АРЕНУ</div><span>Создай профиль бойца. Участвуй в турнирах. Оставляй свой след в истории матчей.</span></div>
</section>
 <div class="bx-auth-content">
 <button type="button" id="bx-auth-close" aria-label="Закрыть окно входа">×</button>
 <form id="bx-auth-form" class="bx-auth-card"><fieldset id="bx-auth-fields">
 <div class="bx-auth-card-brand">BENDER <b>X</b> ARENA</div><h1 id="bx-auth-player-heading" class="bx-auth-player-title">Профиль игрока</h1>
 <div class="bx-auth-modes" role="tablist" aria-label="Вход или регистрация"><button type="button" id="bx-auth-login" role="tab" aria-selected="true" aria-pressed="true">Вход</button><button type="button" id="bx-auth-register" role="tab" aria-selected="false" aria-pressed="false">Регистрация</button></div>
 <h2 id="bx-auth-title">С возвращением!</h2><p id="bx-auth-caption">Войди, чтобы продолжить игру.</p>
 <label id="bx-auth-name-label" for="bx-auth-name" hidden>Никнейм игрока<div class="bx-auth-field-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg><input id="bx-auth-name" autocomplete="nickname" minlength="5" maxlength="20" pattern="[\p{L}\p{N}_-]+" placeholder="Никнейм игрока" aria-describedby="bx-auth-name-criteria" disabled></div><ul id="bx-auth-name-criteria" class="bx-auth-criteria bx-auth-name-criteria" hidden aria-live="polite"><li id="bx-auth-name-criterion">Минимум 5 символов</li></ul></label>
 <label for="bx-auth-email">Электронная почта<div class="bx-auth-field-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 7 9-7"/></svg><input id="bx-auth-email" type="email" autocomplete="username" required maxlength="254" placeholder="name@example.com"></div></label>
 <div id="bx-auth-password-wrap"><label for="bx-auth-password">Пароль</label><div class="bx-auth-password"><div class="bx-auth-field-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg><input id="bx-auth-password" type="password" autocomplete="current-password" required maxlength="128" placeholder="Не менее 6 символов"></div><button type="button" id="bx-auth-show" aria-label="Показать пароль" aria-pressed="false" aria-controls="bx-auth-password"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg></button></div>
 <div id="bx-auth-strength" class="bx-auth-strength" hidden aria-live="polite"><div class="bx-auth-strength-bars"><i></i><i></i><i></i><i></i></div><span id="bx-auth-strength-label">Слабый</span></div><ul id="bx-auth-criteria" class="bx-auth-criteria" hidden aria-live="polite"><li id="bx-criterion-length">Не менее 6 символов</li><li id="bx-criterion-uppercase">Заглавная буква</li></ul><p id="bx-auth-hint" hidden>Не менее 6 символов.</p></div>
 <div id="bx-auth-confirm-wrap" hidden><label for="bx-auth-confirm">Повторите пароль</label><div class="bx-auth-field-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg><input id="bx-auth-confirm" type="password" autocomplete="new-password" maxlength="128" placeholder="Ещё раз пароль" disabled></div><ul id="bx-auth-match-criteria" class="bx-auth-criteria bx-auth-match-criteria" hidden aria-live="polite"><li id="bx-criterion-match">Пароли совпадают</li></ul></div>
 <div class="bx-auth-login-options"><label class="bx-auth-terms bx-auth-remember-check" for="bx-auth-remember"><input id="bx-auth-remember" type="checkbox"><span>Запомнить меня</span></label><button id="bx-auth-help" type="button">Забыли пароль?</button></div>
 <p id="bx-auth-message" role="status" aria-live="polite"></p><button id="bx-auth-resend" type="button" hidden disabled>Отправить письмо повторно</button>
 <div id="bx-auth-consent" hidden><label class="bx-auth-terms" for="bx-auth-terms"><input id="bx-auth-terms" type="checkbox"><span>Принимаю <a href="Условия использования.html">правила арены</a> и <a href="Политика конфиденциальности.html">политику конфиденциальности</a></span></label></div>
 <button id="bx-auth-submit" type="submit"><span>Войти в аккаунт</span></button>
 <p class="bx-auth-switch"><span>Нет аккаунта?</span> <a href="register.html">Создать аккаунт</a></p>
 <div class="bx-auth-other"><p><strong>Или войти через</strong></p><div class="bx-auth-provider-list">
  <button id="bx-auth-discord" class="bx-auth-provider bx-auth-provider-discord" type="button" aria-label="Войти через Discord"><span class="bx-provider-index" aria-hidden="true">01</span><img class="bx-auth-discord-icon" src="uploads/discord-auth-icon.png?v=1" alt=""><span class="bx-provider-copy"><strong>Discord</strong><small>Авторизация через Discord</small></span><span class="bx-provider-action">ВОЙТИ <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M10 5l5 5-5 5"/></svg></span></button>
  <button class="bx-auth-provider bx-auth-provider-steam" type="button" disabled><span class="bx-provider-index" aria-hidden="true">02</span><img src="uploads/steam-auth-icon.png?v=1" alt=""><span class="bx-provider-copy"><strong>Steam</strong><small>Игровой профиль и статистика</small></span><span class="bx-provider-action">СКОРО</span></button>
  <button class="bx-auth-provider bx-auth-provider-warner" type="button" disabled><span class="bx-provider-index" aria-hidden="true">03</span><img src="uploads/warner-auth-icon.png?v=1" alt=""><span class="bx-provider-copy"><strong>Warner Bros.</strong><small>Профиль Warner Bros. Games</small></span><span class="bx-provider-action">СКОРО</span></button>
 </div><small>Интеграция Warner Bros. потребуется для участия в турнирах BX ARENA.</small></div>
 </fieldset></form></div></div>`;;
 const host=document.getElementById('bx-auth-root');
 if(dialog)(host||document.body).append(dialog);
 if(isAuthPage){
 $('bx-auth-close').onclick=close;
 $('bx-auth-close').hidden=true;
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
 $('bx-auth-name').addEventListener('input',validatePlayerNick);
 $('bx-auth-name').addEventListener('blur',()=>{if($('bx-auth-name').value)validatePlayerNick();});
 $('bx-auth-login').onclick=()=>{setMode('login');swapPage('login');};
 $('bx-auth-register').onclick=()=>{setMode('register');swapPage('register');};
 const rememberInput=$('bx-auth-remember');
$('bx-auth-help').onclick=()=>setMode(mode==='email'?'login':'email');
 if(rememberInput){rememberInput.checked=rememberSession;rememberInput.onchange=()=>{rememberSession=rememberInput.checked;try{localStorage.setItem(REMEMBER_KEY,rememberSession?'1':'0');}catch{}};}
 const passwordStrength=value=>{
   if(!value)return 0;
   let score=value.length>=6?1:0;
   if(value.length>=10)score++;
   if(value.length>=14)score++;
   if(value.length>=18)score++;
   const classes=[/[a-zа-яё]/.test(value),/[A-ZА-ЯЁ]/.test(value),/\\d/.test(value),/[^\p{L}\p{N}]/u.test(value)].filter(Boolean).length;
   score+=Math.max(0,classes-1);
   if(/(.)\\1{3,}/u.test(value))score-=2;
   if(/(0123|1234|2345|3456|4567|5678|6789|9876|8765|7654|6543|5432|4321|abcd|qwer|йцук|asdf)/iu.test(value))score-=1;
   if(/^(password|пароль|qwerty|123456|12345678|admin|welcome)$/iu.test(value))score=0;
   return Math.max(0,Math.min(7,score));
  };
  const updatePasswordCriteria=()=>{
   const password=$('bx-auth-password').value,confirm=$('bx-auth-confirm')?.value||'';
   const checks=[
    {id:'bx-criterion-length',valid:password.length>=6,active:password.length>0},
    {id:'bx-criterion-uppercase',valid:/[A-ZА-ЯЁ]/.test(password),active:password.length>0},
    {id:'bx-criterion-match',valid:password.length>0&&confirm.length>0&&password===confirm,active:password.length>0&&confirm.length>0}
   ];
   checks.forEach(({id,valid,active})=>{
    const item=$(id);if(!item)return;
    item.classList.toggle('is-met',valid);
    item.classList.toggle('is-invalid',active&&!valid);
    if(id==='bx-criterion-match')item.textContent=valid?'Пароли совпадают':active?'Пароли не совпадают':'Пароли совпадают';
    item.setAttribute('aria-checked',String(valid));
   });
   const list=$('bx-auth-criteria');if(list)list.hidden=mode!=='register';
   const matchList=$('bx-auth-match-criteria');if(matchList)matchList.hidden=mode!=='register';
  };
  const updatePasswordStrength=()=>{
   const value=$('bx-auth-password').value,score=passwordStrength(value);
   const level=!value?0:score<=1?1:score<=2?2:score<=4?3:4;
   const meter=$('bx-auth-strength');
   if(meter){
    meter.hidden=mode!=='register'||!value;
    meter.dataset.level=String(level);
    $('bx-auth-strength-label').textContent=['','Слабый','Средний','Хороший','Надёжный'][level];
    meter.querySelectorAll('i').forEach((bar,index)=>bar.classList.toggle('is-active',index<level));
   }
   updatePasswordCriteria();
  };
  $('bx-auth-password').addEventListener('input',updatePasswordStrength);
  $('bx-auth-confirm').addEventListener('input',updatePasswordCriteria);
  // Инициализируем режим только после объявления функций проверки пароля.
  open(pageMode());
  $('bx-auth-show').addEventListener('click',event=>{event.preventDefault();event.stopPropagation();const field=$('bx-auth-password');const show=field.type==='password';field.type=show?'text':'password';$('bx-auth-show').setAttribute('aria-label',show?'Скрыть пароль':'Показать пароль');$('bx-auth-show').setAttribute('aria-pressed',String(show));$('bx-auth-show').innerHTML=show?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a15 15 0 0 1-3.1 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7a10 10 0 0 0 3.2-.5"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';});
 $('bx-auth-form').onsubmit=event=>{
  event.preventDefault();if(!$('bx-auth-form').reportValidity())return;
  const selected=mode,email=$('bx-auth-email').value.trim(),password=$('bx-auth-password').value,name=$('bx-auth-name').value.trim();
  if(selected==='register'&&!validatePlayerNick()){announce($('bx-auth-name').validationMessage);$('bx-auth-name').focus();return;}
  if(selected==='register'&&!$('bx-auth-terms').checked){announce('Подтверди согласие с правилами арены.');$('bx-auth-terms').focus();return;}
  if(selected==='register'){const confirm=$('bx-auth-confirm');if(confirm&&!confirm.disabled&&confirm.value!==password){announce('Пароли не совпадают.');confirm.focus();return;}}
  announce(selected==='email'?'Отправляем ссылку…':'Подключаемся…');
  action(async c=>{
   let result;
   if(selected==='email'){rememberPage();result=await deadline(c.auth.signInWithOtp({email,options:{emailRedirectTo:redirect(),shouldCreateUser:false}}));}
   else if(selected==='register')result=await deadline(c.auth.signUp({email,password,options:{emailRedirectTo:redirect(),data:{display_name:name,bx_profile:{nickname:name,banner:'crimson',emblem:'BX'}}}}));
   else result=await deadline(c.auth.signInWithPassword({email,password}));
   if(result.error)throw result.error;
   if(selected==='register')window.dispatchEvent(new CustomEvent('bx:registration-success',{detail:{userId:result.data?.user?.id||''}}));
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
