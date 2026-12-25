(()=>{
'use strict';
const $=id=>document.getElementById(id);let client,user,busy=false;const demoMode=new URLSearchParams(location.search).get('demo')==='1';const DEMO_KEY='bx-arena-demo-profile-v1';const demoDefaults={nickname:'ShadowFury',bio:'Врываюсь в бой. Остаюсь ради победы.',main:'Scorpion',emblem:'BX',banner:'crimson',steam:'',settings:{tournaments:true,results:true,news:false,publicProfile:true,onlineStatus:true}};let demoData;
const message=t=>{$('status').textContent=t;};
const redirectTo=()=>new URL('Bender X Arena.dc.html',location.href).href;
function rememberReturn(){try{sessionStorage.setItem('bx-auth-return',location.pathname);}catch{}}
function steamURL(value){if(!value.trim())return '';const u=new URL(value);if(u.protocol!=='https:'||u.hostname!=='steamcommunity.com'||u.username||u.password||u.port||!/^\/(id\/[a-zA-Z0-9_-]+|profiles\/[0-9]{17})\/?$/.test(u.pathname))throw Error('Укажи ссылку https://steamcommunity.com/id/имя или /profiles/SteamID.');return u.origin+u.pathname;}
function preview(){const nick=$('nickname').value.trim()||'Игрок';$('preview-name').textContent=nick;$('preview-bio').textContent=$('bio').value||'Твоя история начинается здесь.';$('preview-main').textContent=$('main-fighter').value;$('preview-avatar').textContent=$('emblem').value==='initials'?Array.from(nick).slice(0,2).join('').toUpperCase():$('emblem').value;$('preview').dataset.banner=$('banner').value;document.querySelectorAll('[name="banner-choice"]').forEach(el=>el.checked=el.value===$('banner').value);document.querySelectorAll('[name="emblem-choice"]').forEach(el=>el.checked=el.value===$('emblem').value);}
function render(next){user=next;$('member').hidden=!user;$('login').hidden=!!user;if(!user){$('set-password-form').reset();$('profile-form').reset();$('steam-form').reset();return;}
const m=user.user_metadata||{},p=m.bx_profile||{};
$('nickname').value=p.nickname||m.display_name||m.full_name||'Игрок';$('bio').value=p.bio||'';$('main-fighter').value=p.main||'';
$('emblem').value=['BX','X','initials'].includes(p.emblem)?p.emblem:'BX';$('banner').value=['crimson','ice','graphite'].includes(p.banner)?p.banner:'crimson';
$('user-email').textContent=user.email||'Вход через провайдера';
const discord=(user.identities||[]).some(i=>i.provider==='discord');$('discord-state').textContent=discord?'Подключён через Discord':'Не подключён';$('link-discord').hidden=discord;
let steam='';try{steam=steamURL(m.bx_steam_profile||'');}catch{}
$('steam-url').value=steam;$('steam-open').hidden=!steam;$('steam-remove').hidden=!steam;if(steam)$('steam-open').href=steam;else $('steam-open').removeAttribute('href');preview();}
async function run(fn){if(busy)return;busy=true;const buttons=[...document.querySelectorAll('.account-main button')];buttons.forEach(b=>b.disabled=true);$('profile-fields').disabled=true;try{await window.BXArenaAuth.deadline(fn());}catch(e){message(e.message||'Не удалось выполнить действие. Повтори попытку.');}finally{busy=false;buttons.forEach(b=>b.disabled=false);$('profile-fields').disabled=false;}}
function loadDemo(){try{const saved=JSON.parse(localStorage.getItem(DEMO_KEY)||'null');demoData={...demoDefaults,...(saved||{}),settings:{...demoDefaults.settings,...(saved?.settings||{})}};}catch{demoData={...demoDefaults,settings:{...demoDefaults.settings}};}return demoData;}
function saveDemo(){try{localStorage.setItem(DEMO_KEY,JSON.stringify(demoData));}catch{message('Браузер не разрешил сохранить настройки.');}}
function renderDemo(){user={id:'bx-demo-player',email:'Демо-аккаунт',user_metadata:{display_name:demoData.nickname,bx_profile:{nickname:demoData.nickname,bio:demoData.bio,main:demoData.main,emblem:demoData.emblem,banner:demoData.banner}},identities:[]};$('member').hidden=false;$('login').hidden=true;$('account-demo-notice').hidden=false;$('status').textContent='';$('nickname').value=demoData.nickname;$('bio').value=demoData.bio;$('main-fighter').value=demoData.main;$('emblem').value=demoData.emblem;$('banner').value=demoData.banner;$('steam-url').value=demoData.steam||'';$('user-email').textContent='Демо-аккаунт · без почты и авторизации';$('discord-state').textContent='Недоступно в демо-режиме';$('link-discord').hidden=true;$('logout').hidden=true;$('password-settings').querySelector('form').hidden=true;$('password-settings').querySelector('.account-note').textContent='В демонстрационном профиле вход и смена пароля отключены.';document.querySelectorAll('[data-demo-setting]').forEach(el=>el.checked=!!demoData.settings[el.dataset.demoSetting]);preview();}
function initDemo(){loadDemo();renderDemo();$('retry').hidden=true;selectTab('profile');}
async function init(){
 if(demoMode){initDemo();return;}
 $('retry').hidden=true;message('Подключаем профиль…');
 try{client=await window.BXArenaAuth.ready();const session=window.BXArenaAuth.session;
 if(session){const result=await window.BXArenaAuth.deadline(client.auth.getUser());if(result.error)throw result.error;render(result.data.user);}
 else render(null);message('');
 }catch(e){render(null);message(e.message||'Не удалось подключиться. Попробуй ещё раз.');$('retry').hidden=false;}
}
$('retry').onclick=init;
window.addEventListener('bx:auth',event=>{client=window.BXArenaAuth.client||client;const next=event.detail.session?.user||null;if(next?.id!==user?.id||(!next&&user)){render(next);message('');}});
$('profile-form').addEventListener('input',e=>{if(e.target.name==='banner-choice')$('banner').value=e.target.value;if(e.target.name==='emblem-choice')$('emblem').value=e.target.value;preview();});
$('profile-form').addEventListener('submit',e=>{e.preventDefault();if(!$('profile-form').reportValidity())return;if(demoMode){const nickname=$('nickname').value.trim();if(nickname.length<2){message('Ник должен содержать минимум 2 символа.');return;}demoData={...demoData,nickname,bio:$('bio').value.trim(),main:$('main-fighter').value.trim(),emblem:$('emblem').value,banner:$('banner').value};saveDemo();renderDemo();message('Демо-профиль сохранён в этом браузере.');return;}run(async()=>{if(!user)throw Error('Сначала войди.');const nickname=$('nickname').value.trim();if(nickname.length<2)throw Error('Ник должен содержать минимум 2 символа.');const {data,error}=await client.auth.updateUser({data:{display_name:nickname,bx_profile:{nickname,bio:$('bio').value.trim(),main:$('main-fighter').value.trim(),emblem:$('emblem').value,banner:$('banner').value}}});if(error)throw error;render(data.user);message('Профиль сохранён в аккаунте.');});});
async function saveSteam(value){if(!user)throw Error('Сначала войди.');const url=steamURL(value);const {data,error}=await client.auth.updateUser({data:{bx_steam_profile:url}});if(error)throw error;render(data.user);message(url?'Ссылка Steam сохранена. Владение профилем не подтверждено.':'Ссылка Steam удалена.');}
$('steam-form').onsubmit=e=>{e.preventDefault();if(!$('steam-form').reportValidity())return;if(demoMode){demoData.steam=$('steam-url').value.trim();saveDemo();message('Ссылка сохранена только в демо-профиле.');return;}run(()=>saveSteam($('steam-url').value));};
$('steam-remove').onclick=()=>{if(demoMode){demoData.steam='';saveDemo();$('steam-url').value='';message('Ссылка удалена из демо-профиля.');return;}run(()=>saveSteam(''));};
$('logout').onclick=()=>run(async()=>{const {error}=await client.auth.signOut();if(error)throw error;render(null);message('Ты вышел из аккаунта.');});
$('link-discord').onclick=()=>{if(demoMode){message('Подключение Discord недоступно в демо-режиме.');return;}run(async()=>{if(!user)throw Error('Сначала войди.');rememberReturn();const {error}=await client.auth.linkIdentity({provider:'discord',options:{redirectTo:redirectTo()}});if(error)throw Error('Подключение Discord не завершено: '+error.message);});};
$('set-password-form').onsubmit=e=>{e.preventDefault();if(demoMode){message('Пароль нельзя задать в демонстрационном аккаунте.');return;}if(!$('set-password-form').reportValidity())return;const password=$('new-password').value;
if(password!==$('new-password-confirm').value){message('Пароли не совпадают.');return;}
run(async()=>{if(!user)throw Error('Сначала войди в аккаунт.');const {error}=await client.auth.updateUser({password});if(error)throw error;$('set-password-form').reset();message('Пароль сохранён. Для входа используй почту и новый пароль.');});};

document.querySelectorAll('[data-demo-setting]').forEach(el=>el.addEventListener('change',()=>{if(!demoMode)return;demoData.settings[el.dataset.demoSetting]=el.checked;saveDemo();message('Настройка сохранена в браузере.');}));
$('demo-reset').addEventListener('click',()=>{if(!demoMode)return;try{localStorage.removeItem(DEMO_KEY);}catch{}demoData={...demoDefaults,settings:{...demoDefaults.settings}};renderDemo();message('Демо-профиль сброшен к исходным данным.');});

const tabs=[...document.querySelectorAll('[data-account-tab]')];
function selectTab(tab){tabs.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.accountTab===tab)));$('profile-form').hidden=tab!=='profile';$('connections').hidden=tab!=='connections';$('password-settings').hidden=tab!=='security';$('session-panel').hidden=tab!=='security';if($('demo-settings'))$('demo-settings').hidden=tab!=='settings';}
tabs.forEach(b=>b.addEventListener('click',()=>selectTab(b.dataset.accountTab)));const requestedTab=new URLSearchParams(location.search).get('tab');selectTab(tabs.some(b=>b.dataset.accountTab===requestedTab)?requestedTab:'profile');
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
