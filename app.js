'use strict';
const $ = id => document.getElementById(id);
const paths = {
  calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18',
  plus:'M12 5v14M5 12h14', check:'M4 12l5 5L20 6',
  search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6',
  sort:'M7 20V4L3 8m4-4 4 4m6-4v16l4-4m-4 4-4-4',
  edit:'M4 16 17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1zM15 5l4 4',
  trash:'M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15m-9 4v7m4-7v7',
  moon:'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  keys:'M2 5h20v14H2zM5 9h.2M9 9h.2M13 9h.2M17 9h1M5 12h1m3 0h.2m4 0h.2m4 0h1M8 15h8',
  flag:'M5 22V4q4-3 8 0t7 0v10q-3 3-7 0t-8 0'
};
function icon(key){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  svg.innerHTML='<path fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" d="'+paths[key]+'"/>';
  return svg;
}
document.querySelectorAll('[data-i]').forEach(el=>el.append(icon(el.dataset.i)));
function day(offset=0){
  const d=new Date();
  d.setDate(d.getDate()+offset);
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
function dateLabel(s){
  if(s===day())return 'Сегодня';
  if(s===day(1))return 'Завтра';
  return new Date(s+'T12:00:00').toLocaleDateString('ru',{day:'numeric',month:'short',year:s.slice(0,4)!==day().slice(0,4)?'numeric':undefined});
}
const key='ritm.tasks.v1';
const makeId=()=>crypto.randomUUID?.() || Date.now()+'-'+Math.random();
function sample(title,due,star=false,done=false){
  return {id:makeId(),title,due,star,done,example:true};
}
let tasks=[], mode='all', editing=null, draft={due:'',star:false}, undo=null, timer, blocked=false;
function warn(){
  $('warning').hidden=false;
  $('warning').textContent='Хранилище недоступно или повреждено. Изменения останутся только на этой странице.';
  $('saved').textContent='Без сохранения';
}
function save(){
  if(blocked)return;
  try{
    localStorage.setItem(key,JSON.stringify(tasks));
    $('saved').textContent='Сохранено в этом браузере';
    $('warning').hidden=true;
  }catch{warn()}
}
function load(){
  try{
    const raw=localStorage.getItem(key);
    if(raw===null){
      tasks=[sample('Подготовить макеты к встрече',day(),true),sample('Записаться на тренировку',day(1)),sample('Выбрать книгу на выходные',''),sample('Составить план на неделю',day(),false,true)];
      save();
    }else{
      const data=JSON.parse(raw);
      if(!Array.isArray(data)||data.some(t=>!t||typeof t.id!=='string'||typeof t.title!=='string'||typeof t.done!=='boolean'||typeof t.star!=='boolean'||typeof t.due!=='string'||(t.due&&!/^\d{4}-\d\d-\d\d$/.test(t.due)))||new Set(data.map(t=>t.id)).size!==data.length)throw Error('Invalid data');
      tasks=data;
      $('saved').textContent='Сохранено в этом браузере';
    }
    blocked=false;
    $('warning').hidden=true;
  }catch{blocked=true;warn()}
}
function theme(dark){
  document.documentElement.classList.toggle('dark',dark);
  $('theme').replaceChildren(icon(dark?'sun':'moon'));
  $('theme').setAttribute('aria-pressed',String(dark));
}
try{theme(localStorage.getItem('ritm.theme')==='dark')}catch{theme(false)}
$('theme').onclick=()=>{
  const dark=!document.documentElement.classList.contains('dark');
  theme(dark);
  try{localStorage.setItem('ritm.theme',dark?'dark':'light')}catch{}
};
function toast(text,restore=null){
  clearTimeout(timer);
  undo=restore;
  $('message').textContent=text;
  $('undo').hidden=!undo;
  $('notice').hidden=false;
  timer=setTimeout(()=>{undo=null;$('notice').hidden=true},restore?10000:3000);
}
$('undo').onclick=()=>undo?.();
function removeWhere(matches){
  const previous=tasks.slice();
  const removed=previous.filter(matches);
  tasks=tasks.filter(t=>!matches(t));
  commit();
  toast(removed.length===1?'Задача удалена':'Удалено задач: '+removed.length,()=>{
    // Restore in the original order, preserving unrelated changes and new items.
    for(const t of removed){
      const after=previous.slice(previous.indexOf(t)+1).find(x=>tasks.includes(x));
      tasks.splice(after?tasks.indexOf(after):tasks.length,0,t);
    }
    commit();
    toast('Восстановлено');
  });
}
function commit(){save();render()}
function action(type,label,t,callback){
  const btn=document.createElement('button');
  btn.className=type;
  btn.dataset.i=type;
  btn.title=label;
  btn.setAttribute('aria-label',label+' — '+t.title);
  if(type!=='tick'||t.done)btn.append(icon(type==='tick'?'check':type));
  btn.onclick=callback;
  return btn;
}
function row(t){
  const li=document.createElement('li');
  li.classList.toggle('done',t.done);
  const tick=action('tick',t.done?'Вернуть в работу':'Завершить',t,()=>{
    t.done=!t.done;
    commit();
    const next=[...$('list').children].find(el=>el.dataset.id===t.id);
    (next?.querySelector('.tick')||document.querySelector('#filters [aria-pressed=true]')).focus({preventScroll:true});
  });
  tick.setAttribute('aria-pressed',String(t.done));
  li.dataset.id=t.id;
  const body=document.createElement('div'),title=document.createElement('div'),meta=document.createElement('div');
  body.className='body';title.className='task';meta.className='meta';
  title.textContent=t.title;
  function tag(type,text,cls){
    const s=document.createElement('span');
    s.className=cls;s.append(icon(type),text);meta.append(s);
  }
  if(t.due){
    const late=!t.done&&t.due<day();
    tag('calendar',(late?'Просрочено · ':'')+dateLabel(t.due),late?'late':t.due===day()?'current':'');
  }
  if(t.star)tag('flag','Важно','star');
  body.append(title,meta);
  li.append(tick,body,action('edit','Изменить',t,()=>edit(t)),action('trash','Удалить',t,()=>removeWhere(x=>x===t)));
  return li;
}
function render(){
  const done=tasks.filter(t=>t.done).length,total=tasks.length;
  $('today').textContent=new Date().toLocaleDateString('ru',{weekday:'long',day:'numeric',month:'long'});
  $('stats').textContent=total?'Выполнено '+done+' из '+total+'   ·   '+Math.round(done/total*100)+'%':'Начните с первой задачи';
  $('progress').max=total||1;$('progress').value=done;
  $('clear').hidden=!done;
  $('examples').hidden=!tasks.some(t=>t.example);
  const q=$('search').value.toLowerCase().trim();
  const found=tasks.filter(t=>t.title.toLowerCase().includes(q));
  const visible=found.filter(t=>mode==='all'||t.done===(mode==='done'));
  const finished=found.filter(t=>t.done).length;
  for(const btn of $('filters').children){
    const m=btn.dataset.mode;
    btn.setAttribute('aria-pressed',String(m===mode));
    btn.querySelector('b').textContent={all:found.length,open:found.length-finished,done:finished}[m];
  }
  const sort=$('sort').value;
  if(sort==='old')visible.reverse();
  visible.sort((a,b)=>Number(a.done)-Number(b.done)||(sort==='star'?b.star-a.star:sort==='date'?(a.due||'z').localeCompare(b.due||'z'):0));
  $('list').replaceChildren(...visible.map(row));
  $('empty').hidden=!!visible.length;
  $('empty').querySelector('h2').textContent=q?'Ничего не найдено':!total?'Список пока пуст':mode==='open'?'Все задачи выполнены':'Здесь появятся готовые задачи';
  $('empty').querySelector('button').textContent=q||total?'Показать все':'Добавить задачу';
}
function reset(){
  mode='all';$('search').value='';$('search').hidden=true;
  $('find').setAttribute('aria-pressed','false');
  render();
}
$('empty').querySelector('button').onclick=()=>{reset();$('title').focus()};
$('filters').onclick=e=>{const b=e.target.closest('button');if(b){mode=b.dataset.mode;render()}};
$('sort').onchange=render;
$('search').oninput=render;
$('find').onclick=()=>{
  const s=$('search');
  s.hidden=!s.hidden;
  $('find').setAttribute('aria-pressed',String(!s.hidden));
  if(s.hidden){s.value='';render()}else s.focus();
};
$('clear').onclick=()=>removeWhere(t=>t.done);
$('examples').onclick=()=>removeWhere(t=>t.example);
function schedule(){
  const el=$('schedule');
  el.replaceChildren(icon(draft.star?'flag':'calendar'));
  el.classList.toggle('text',!!(draft.due||draft.star));
  if(draft.due)el.append(dateLabel(draft.due));
  el.title=(draft.due?dateLabel(draft.due):'Без срока')+(draft.star?', важно':'');
}
function edit(t){
  editing=t;
  $('heading').textContent=t?'Изменить задачу':'Параметры задачи';
  $('label').hidden=!t;
  $('name').required=!!t;
  $('name').value=t?.title||'';
  $('due').value=(t||draft).due;
  $('important').checked=(t||draft).star;
  $('editor').showModal();
}
$('schedule').onclick=()=>edit(null);
$('now').onclick=()=>$('due').value=day();
$('next').onclick=()=>$('due').value=day(1);
$('none').onclick=()=>$('due').value='';
$('cancel').onclick=()=>$('editor').close();
$('details').onsubmit=e=>{
  e.preventDefault();
  const settings={due:$('due').value,star:$('important').checked};
  if(editing){
    const title=$('name').value.trim();
    if(!title){$('name').value='';$('name').reportValidity();return}
    Object.assign(editing,settings,{title,example:false});
    commit();
  }else{draft=settings;schedule()}
  $('editor').close();
  if(!editing)$('title').focus();
};
$('add').onsubmit=e=>{
  e.preventDefault();
  const title=$('title').value.trim();
  if(!title){$('title').value='';$('title').reportValidity();return}
  tasks.unshift({id:makeId(),title,...draft,done:false});
  $('title').value='';
  draft={due:'',star:false};
  schedule();save();reset();$('title').focus();
};
$('help').onclick=()=>$('shortcuts').showModal();
document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]'))return;
  if(e.key==='Escape'&&!$('search').hidden){$('find').click();$('find').focus();return}
  if(e.target.matches('input,select')||e.altKey)return;
  if(e.ctrlKey||e.metaKey){
    if(e.code==='KeyZ'&&undo){e.preventDefault();undo()}
    return;
  }
  if(e.code==='KeyN'){e.preventDefault();$('title').focus()}
  if(e.key==='/'){e.preventDefault();if($('search').hidden)$('find').click();$('search').focus()}
});
window.addEventListener('storage',e=>{
  if(e.key===key){
    if($('editor').open)$('editor').close();
    load();render();toast('Список обновлён в другой вкладке');
  }
});
load();render();
let lastDay=day();
setInterval(()=>{if(day()!==lastDay){lastDay=day();render();schedule()}},30000);
