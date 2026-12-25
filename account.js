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

const achievementGroups=[
['ПОСВЯЩЕНИЕ','Призыв Арены|Создай аккаунт BX ARENA.','Избранный|Заверши оформление профиля игрока.','Новое имя в летописи|Сохрани уникальный никнейм.','Лицо бойца|Добавь аватар и описание профиля.','История начинается|Укажи своего основного бойца.','Полное посвящение|Заполни все основные поля профиля.','Связь с внешним миром|Подключи подтверждённый игровой аккаунт.','Наследие бойца|Опубликуй заполненный профиль.','Знак принадлежности|Выбери эмблему BX ARENA.','Возвращение в мир живых|Вернись на арену после перерыва.'],
['ПРИСУТСТВИЕ','Первый вдох|Посети арену после регистрации.','Постоянный гость|Заходи на арену несколько дней подряд.','Непоколебимый|Поддерживай регулярную активность.','Дух воина|Будь активен на арене в течение недели.','Железная дисциплина|Сохраняй серию ежедневных посещений.','Легенда возвращается|Вернись после длительного отсутствия.','Верность клану|Участвуй в жизни сообщества.','Ночной охотник|Посети арену в ночное время.','Ранний вызов|Посети арену ранним утром.','Вечный странник|Набери продолжительную историю активности.'],
['КРОВЬ И СТАЛЬ','Первый вызов|Сыграй первый подтверждённый матч.','Кровь на песке|Одержи первую победу.','Горький урок|Получи первое поражение и продолжи путь.','Боец без страха|Сыграй серию матчей.','Закалённый в битвах|Набери установленное число матчей.','Ветеран арены|Проведи много официальных матчей.','Неудержимый|Одержи серию побед.','Без пощады|Выиграй несколько матчей подряд.','Серия возмездия|Победи соперника после поражения ему.','Последний выживший|Выиграй решающий матч серии.','Сокрушитель|Победи сильного соперника по рейтингу.','Машина войны|Набери крупную серию побед.','Палач легенд|Победи игрока из верхушки рейтинга.','Непобеждённый|Заверши серию матчей без поражений.','Тысяча битв|Достигни большого общего числа матчей.'],
['ТУРНИРНАЯ СЛАВА','Призванный на турнир|Зарегистрируйся на первый турнир.','Вступивший в битву|Сыграй первый матч турнира.','Первая кровь турнира|Одержи первую турнирную победу.','Выживший в отборе|Пройди отборочный этап.','Полуфиналист|Дойди до полуфинала турнира.','На пороге величия|Выйди в финал турнира.','Первый трофей|Выиграй первый турнир.','Чемпион арены|Стань чемпионом турнира.','Защитник короны|Выиграй турнир повторно.','Двукратный чемпион|Завоюй два чемпионских титула.','Властелин турниров|Собери несколько титулов.','Бессмертная легенда|Заверши сезон с чемпионским титулом.'],
['РЕЙТИНГ И МАСТЕРСТВО','Первый шаг к вершине|Получи первый подтверждённый рейтинг.','Претендент|Поднимись в рейтинговой таблице.','Среди избранных|Войди в верхнюю часть рейтинга.','Элитный боец|Достигни высокого рейтингового дивизиона.','Кошмар рейтинга|Победи нескольких рейтинговых соперников подряд.','Вершина мира|Займи первое место рейтинга.','Несокрушимый рейтинг|Удерживай высокую позицию несколько обновлений.','Король сезона|Заверши сезон на первом месте.'],
['СООБЩЕСТВО','Голос арены|Оставь первый одобренный комментарий.','Связанные судьбой|Добавь первого подтверждённого друга.','Союзник|Помоги новичку освоиться на арене.','Уважаемый боец|Получи отметки уважения от игроков.','Голос сообщества|Набери активность в обсуждениях.','Наставник|Помоги нескольким новым игрокам.','Душа BX ARENA|Стань заметным участником сообщества.'],
['ТАЙНЫЕ ДОСТИЖЕНИЯ','Fatality!|Заверши матч специальным игровым условием.','Flawless Victory|Выиграй матч, не проиграв раунд.','Comeback|Выиграй матч после критического отставания.','Против всех|Победи нескольких соперников в одном событии.','Проклятие девяти поражений|Прерви длинную серию поражений победой.','Тайна Древних|Открой скрытое условие события.','Последний из легенд|Победи действующего чемпиона.','Mortal Kombat|Собери набор ключевых боевых достижений.']
];
const achievementIcons=['mask','fist','target','bolt','trophy','crown','shield','medal','skull','laurel','gloves','bracket','flawless','dragon'];
const iconPaths={
mask:'<path d="M4 5 12 2l8 3v6c0 5-3.5 8.5-8 11-4.5-2.5-8-6-8-11z"/><path d="m6 10 4 1 2-2 2 2 4-1M9 15h6"/>',
fist:'<path d="M4 12V8a2 2 0 0 1 4 0V6a2 2 0 0 1 4 0v2a2 2 0 0 1 4 0v2a2 2 0 0 1 4 0v5a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6z"/><path d="M4 12h5"/>',
target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
bolt:'<path d="m13 2-9 12h7l-1 8 10-13h-7z"/>',
trophy:'<path d="M8 3h8v6a4 4 0 0 1-8 0zM8 5H4v3a4 4 0 0 0 4 4m8-7h4v3a4 4 0 0 1-4 4m-4 1v6m-5 2h10"/>',
crown:'<path d="m3 7 5 4 4-7 4 7 5-4-2 13H5z"/><path d="M5 16h14"/>',
shield:'<path d="M12 2 20 5v6c0 5-3.5 8.5-8 11-4.5-2.5-8-6-8-11V5z"/><path d="m8 12 3 3 5-6"/>',
medal:'<circle cx="12" cy="14" r="6"/><path d="m8 8-2-6h5l1 6m4 0 2-6h-5l-1 6m0 4v4m-2-2h4"/>',
skull:'<path d="M12 3a8 8 0 0 0-5 14v3h10v-3a8 8 0 0 0-5-14z"/><circle cx="9" cy="11" r="1.5"/><circle cx="15" cy="11" r="1.5"/><path d="M10 16h4m-2 0v4"/>',
laurel:'<path d="M5 20C2 15 3 7 8 4c1 4 0 7-2 9m13 7c3-5 2-13-3-16-1 4 0 7 2 9M7 17l3-2m7 2-3-2M9 8l2 2m4-2-2 2"/>',
gloves:'<path d="M7 21c-2-2-3-5-3-8V8a2 2 0 0 1 4 0v4-8a2 2 0 0 1 4 0v7-6a2 2 0 0 1 4 0v7-4a2 2 0 0 1 4 0v6c0 4-2 7-5 9z"/>',
bracket:'<path d="M4 3v6h6m4 0h6V3M4 21v-6h6m4 0h6v6M10 6l4 6-4 6m4-6h4"/>',
flawless:'<path d="m12 2 2.5 6 6.5.5-5 4 1.5 7L12 16l-5.5 3.5L8 12.5l-5-4L9.5 8z"/>',
dragon:'<path d="M4 17c5-1 5-7 10-8 2-.5 4 .5 6 2-3 0-4 2-5 4 2 0 3 1 4 3-4-1-6 0-8 3m-3-8-4-2 1 5"/>'
};
function renderAchievements(){
 const root=$('achievement-list');if(!root)return;
 const rows=achievementGroups.map((group,gi)=>'<section class="achievement-group"><h3>'+group[0]+'</h3><div class="achievement-grid">'+group.slice(1).map((entry,i)=>{const [name,condition]=entry.split('|');const icon=achievementIcons[(gi*3+i)%achievementIcons.length];const rarity=i===group.length-2?'epic':i===group.length-1?'legendary':i%4===2?'rare':i%3===1?'uncommon':'common';return '<article class="achievement-card is-locked" aria-label="'+name+'. Пока не получено."><div class="achievement-icon" aria-hidden="true"><svg viewBox="0 0 24 24">'+iconPaths[icon]+'</svg><span>×</span></div><div class="achievement-copy"><div class="achievement-card-top"><strong>'+name+'</strong><i class="rarity-'+rarity+'">'+({common:'ОБЫЧНОЕ',uncommon:'НЕОБЫЧНОЕ',rare:'РЕДКОЕ',epic:'ЭПИЧЕСКОЕ',legendary:'ЛЕГЕНДАРНОЕ'})[rarity]+'</i></div><p>'+condition+'</p></div></article>';}).join('')+'</div></section>').join('');
 root.innerHTML=rows;
}
renderAchievements();

const tabs=[...document.querySelectorAll('[data-account-tab]')];
function selectTab(tab){tabs.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.accountTab===tab)));$('profile-form').hidden=tab!=='profile';$('achievements-panel').hidden=tab!=='achievements';$('connections').hidden=tab!=='connections';$('password-settings').hidden=tab!=='security';$('session-panel').hidden=tab!=='security';if($('demo-settings'))$('demo-settings').hidden=tab!=='settings';}
tabs.forEach(b=>b.addEventListener('click',()=>selectTab(b.dataset.accountTab)));const requestedTab=new URLSearchParams(location.search).get('tab');selectTab(tabs.some(b=>b.dataset.accountTab===requestedTab)?requestedTab:'profile');
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
