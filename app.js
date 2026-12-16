'use strict';
const dom = id => document.getElementById(id);
const themeBtn=dom('theme-toggle'), themeKey='digest-demo-theme-v1';
let theme='dark';
try{if(localStorage.getItem(themeKey)==='light')theme='light';}catch{}
function applyTheme(){
 document.documentElement.dataset.theme=theme;
 themeBtn.setAttribute('aria-pressed',String(theme==='light'));
}
applyTheme();
themeBtn.addEventListener('click',()=>{
 theme=theme==='light'?'dark':'light';applyTheme();
 try{localStorage.setItem(themeKey,theme);}catch{}
});
const state={type:'all',musicFormat:'all',group:'default',geo:'all',easyVisa:false,query:'',onlySaved:false,past:false,limit:18,items:[]};
const initial=new URLSearchParams(location.search);
const kinds={music:'Концерт',theatre:'Театр',film:'Кино',exhibition:'Выставка',other:'Событие'};
const allowedType=['all',...Object.keys(kinds)];
const allowedGeo=['all','russia','abroad'];
if(allowedType.includes(initial.get('type'))) state.type=initial.get('type');
const musicFormats=['all','concert','festival','party'];
if(state.type==='music'&&musicFormats.includes(initial.get('format')))state.musicFormat=initial.get('format');
const groupModes=['default','day','month','city','artist'];
if(groupModes.includes(initial.get('group')))state.group=initial.get('group');
const initialGeo=initial.get('geo');
if(allowedGeo.includes(initialGeo)) state.geo=initialGeo;
else if(initialGeo==='easy'||initialGeo==='visa') state.geo='abroad';
state.easyVisa=state.geo==='abroad'&&(initialGeo==='easy'||initial.get('visa')==='easy');
state.query=(initial.get('q')||'').slice(0,120);
state.onlySaved=initial.get('saved')==='1';
state.past=initial.get('past')==='1';
const localBookmarkKey='digest-demo-bookmarks-v1';
function localBookmarks(){
 try{const ids=JSON.parse(localStorage.getItem(localBookmarkKey)||'[]');if(Array.isArray(ids))return new Set(ids.filter(x=>typeof x==='string'));}catch{}
 return new Set();
}
let favorites=localBookmarks();
const canEditBookmarks=()=>true;
function toggleFavorite(id){
 if(favorites.has(id))favorites.delete(id);else favorites.add(id);
 try{localStorage.setItem(localBookmarkKey,JSON.stringify([...favorites]));}catch{}
 render(id);
}
window.addEventListener('storage',e=>{if(e.key===localBookmarkKey){favorites=localBookmarks();render();}});
const normalize=s=>String(s||'').toLocaleLowerCase('ru').replace(/ё/g,'е');
const monthNames='января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' ');
const asDate=x=>{const s=normalize(x.date), month=monthNames.findIndex(m=>s.includes(m)), day=s.match(/\d+/), yr=s.match(/20\d{2}/); return month<0||!day?Infinity:Date.UTC(Number(yr?.[0]||x.year||2027),month,Number(day[0]));};
const localDay=()=>new Date().toLocaleDateString('sv-SE',);
const priceNumber=new Intl.NumberFormat('ru',{maximumFractionDigits:2});
function verifiedTicket(row){
 const p=row?.ticketPrice;
 if(!p||!/^20\d{2}-\d{2}-\d{2}$/.test(p.checkedOn)||!/^https:\/\//.test(p.source||''))return null;
 const age=(Date.parse(localDay())-Date.parse(p.checkedOn))/86400000;
 if(age<0||age>2||!Number.isFinite(age))return null;
 if(p.status==='sold_out')return {...p,label:'Билетов нет'};
 if(!Number.isFinite(p.amount)||p.amount<0||!/^[A-Z]{3}$/.test(p.currency))return null;
 const symbol=({RUB:'₽',EUR:'€',GBP:'£',USD:'$',THB:'฿',PLN:'zł',VND:'₫'})[p.currency]||p.currency;
 return {...p,label:(p.kind==='fixed'?'':'от ')+priceNumber.format(p.amount)+' '+symbol+(p.qualifier?' · '+p.qualifier:'')};
}
function priceEvidence(ticket){
 const a=makeLink(ticket.label,ticket.source);a.className='verified-price-link';a.title='Проверено '+ticket.checkedOn;return a;
}
function readableEventTitle(x){return x.type==='theatre'?x.name.replace(/^«([^»]+)»(?=$|\s)/,'$1'):x.name;}

const simpleDate=x=>{
 const raw=String(x.date||'').trim().toLowerCase(), m=raw.match(/^(\d{1,2})(?:(?:\s*[–—-]\s*|\s+и\s+)(\d{1,2}))?\s+([а-яё]+)(?:\s+(20\d{2}))?$/u);
 if(!m)return null;
 const month=monthNames.indexOf(m[3])+1, year=Number(m[4]||x.year||0),day=Number(m[1]),end=Number(m[2]||m[1]);
 if(!month||year<2000||day<1||end<day||end>new Date(Date.UTC(year,month,0)).getUTCDate())return null;
 const iso=d=>[year,month,d].map(n=>String(n).padStart(2,'0')).join('-');
 return {date:iso(day),until:iso(end)};
};
const scheduleDay=s=>/^20\d{2}-\d{2}-\d{2}$/.test(s?.day);
const byShowing=(a,b)=>(a.day+(a.time||'')).localeCompare(b.day+(b.time||''));
const allTheatreDates=x=>{
 const source=(x.showings||[]).filter(scheduleDay);
 if(source.length)return source.slice().sort(byShowing);
 const date=simpleDate(x);
 return date?[{day:date.date,until:date.until}]:[];
};
const theatreDates=x=>allTheatreDates(x).filter(s=>((s.until||s.day)<localDay())===state.past);
const hasRegistration=x=>typeof x.registrationUntil==='string'&&x.registrationUntil>=localDay()&&(x.links||[]).some(l=>/^записаться$/i.test(l.name));
const hasTheatreDate=x=>x.type!=='theatre'||theatreDates(x).length||!state.past&&hasRegistration(x);
const screenings=x=>(x.screenings||[]).filter(s=>scheduleDay(s)&&s.day>=localDay()&&(state.geo==='all'||(s.market==='Россия')===(state.geo==='russia'))).slice().sort(byShowing);
const releases=x=>(x.releases||[]).filter(s=>scheduleDay(s)&&(state.geo==='all'||(s.market==='Россия')===(state.geo==='russia')));
const cinemaRelease=x=>{const list=releases(x);return list.find(s=>s.market==='Россия')||list[0];};
const showingId=(x,s)=>x.id+':show:'+s.day+(s.time?':'+s.time:'')+(s.id?':'+s.id:'');
const savedShowing=(x,s)=>favorites.has(showingId(x,s))||x.type==='theatre'&&allTheatreDates(x).length===1&&favorites.has(x.id);
const savedEvent=x=>favorites.has(x.id)||(x.type==='theatre'?theatreDates(x):x.type==='film'?screenings(x):[]).some(s=>savedShowing(x,s));
const isPast=x=>x.recSchedule?x.recSchedule.end<localDay():x.type!=='film'&&Boolean(simpleDate(x)?.until<localDay());
const showDay=new Intl.DateTimeFormat('ru',{day:'numeric',month:'short',timeZone:'UTC'});
const fullShowDay=new Intl.DateTimeFormat('ru',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const isoFormat=(day,format=fullShowDay)=>format.format(new Date(day+'T00:00:00Z')).replace(/ г\.$/,'');
const eventDate=x=>{
 if(x.recSchedule)return Date.parse(x.recSchedule.start<localDay()?localDay():x.recSchedule.start);
 if(x.type==='theatre'){
  const list=theatreDates(x);
  const available=list.find(s=>!/мест нет|билеты проданы|распродан/i.test(s.status||''));
  return (available||list[0])?.day ?Date.parse((available||list[0]).day):Infinity;
 }
 if(x.type==='film'){
  const day=(screenings(x)[0]||cinemaRelease(x))?.day;
  if(day)return Date.parse(day);
  if(x.releases?.length)return Infinity;
 }
 return asDate(x);
};
const theaterOrder=x=>x.owned?2:x.watch?0:1;
const geography=x=>state.geo==='all'||(state.geo==='russia'&&x.region==='Россия')||(state.geo==='abroad'&&(state.easyVisa?x.region==='Без визы':!['Россия','Без даты'].includes(x.region)));
function musicFormat(x){
 if(x.festival_name)return 'festival';
 const label=[x.format,x.name,x.desc].filter(Boolean).join(' ');
 if(x.region==='Фестивали'||/festival|фестивал/i.test(label))return 'festival';
 if(/вечеринк|рейв|rave|dj[\s-]*сет/i.test(label))return 'party';
 return x.date||/концерт|сольн/i.test(label)?'concert':'other';
}
const found=x=>(x.type==='theatre'?(hasTheatreDate(x)||state.onlySaved&&!state.past&&savedEvent(x)):(state.onlySaved&&!state.past||isPast(x)===state.past))&&geography(x)&&(state.type==='all'||state.type===x.type)&&(state.type!=='music'||state.musicFormat==='all'||musicFormat(x)===state.musicFormat)&&(!state.onlySaved||savedEvent(x))&&normalize(state.query).trim().split(/\s+/).every(t=>normalize([x.name,x.place,x.venue,x.desc,x.date,x.region].join(' ')).includes(t));
function isKinopoiskPage(url){try{const u=new URL(url);return u.protocol==='https:'&&/^(?:www\.)?kinopoisk\.ru$/i.test(u.hostname)&&/^\/(?:film|series)\/\d+(?:\/|$)/.test(u.pathname);}catch{return false;}}
function makeLink(name,url){const a=document.createElement('a');a.textContent=name;if(typeof url==='string'&&url.startsWith('#'))a.href=url;else{try{const u=new URL(url);if(u.protocol==='https:'&&!u.username&&!u.password){a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';}}catch{}}return a;}
const displayedDate=x=>x.date?(x.year&&!String(x.date).includes(String(x.year))?x.date+' '+x.year:x.date):'Пока без даты';
const artistOf=x=>x.artist||x.name;
function concertLocation(x){
 const place=String(x.place||'').trim(),country=String(x.country||'').replace(/\s*\(виза по прибытии\)\s*$/i,'').trim(),parts=place.split(',').map(s=>s.trim()).filter(Boolean);
 if(x.city)return {city:x.city,country:country||(x.region==='Россия'?'Россия':''),venue:x.venue||''};
 if(country&&normalize(parts.at(-1)).startsWith(normalize(country))){
  if(parts.length>=3)return {city:parts.at(-2),country,venue:x.venue||parts.slice(0,-2).join(', ')};
  return {city:'',country,venue:x.venue||(parts.length>1?parts[0]:'')};
 }
 return {city:x.region==='Фестивали'?'':place,country:country||(x.region==='Россия'?'Россия':x.region==='Фестивали'?place:''),venue:x.venue||''};
}
const concertCity=x=>concertLocation(x).city;
function concertPlace(x){
 const {city,country}=concertLocation(x);
 return [city,country===city?'':country].filter(Boolean).join(', ');
}
function combineConcerts(rows, scope='', keepArtists=false){
 const result=[], groups=new Map();
 for(const item of rows){
  if(item.type!=='music'){result.push({item});continue;}
  const byFestival=!keepArtists&&state.type==='music'&&state.musicFormat==='festival'&&item.festival_name;
  const title=byFestival?item.festival_name:artistOf(item), key=scope+(byFestival?'festival:':'')+normalize(title).trim();
  if(!groups.has(key)){const entry={key,title,dates:[]};groups.set(key,entry);result.push(entry);}
  const dates=groups.get(key).dates;if(!dates.some(x=>x.id===item.id))dates.push(item);
 }
 return result;
}
function node(tag, text='', cls=''){const a=document.createElement(tag);if(cls)a.className=cls;if(text)a.textContent=text;return a;}
const openConcerts=new Set(),openEvents=new Set();
document.addEventListener('click',event=>{
 const activeCard=event.target instanceof Element?event.target.closest('details.artist-card,details.event-card'):null;
 for(const panel of dom('results').querySelectorAll('details.artist-card[open],details.event-card[open]')){
  if(panel===activeCard)continue;
  if(panel.dataset.artistKey)openConcerts.delete(panel.dataset.artistKey);else openEvents.delete(panel.dataset.id);
  panel.open=false;
 }
},true);
function bookmark(button,x){
 const chosen=favorites.has(x.id);
 button.textContent=chosen?'★':'☆';
 button.disabled=!canEditBookmarks();
 button.setAttribute('aria-pressed',String(chosen));
 button.setAttribute('aria-label',(chosen?'Убрать из закладок: ':'В закладки: ')+[x.name,displayedDate(x),concertCity(x)].filter(Boolean).join(', '));
 button.addEventListener('click',()=>toggleFavorite(x.id));
}
function concertVisa(x){
 const visa=[x.visa,x.country,x.place,x.region].filter(Boolean).join(' ');
 if(x.region==='Россия')return '';
 if(/виз[ауы]? по прибытии/i.test(visa))return 'Виза по прибытии';
 if(x.visa==='Нужна виза'||x.visa==='Без визы')return x.visa;
 if(x.region==='Без визы'||x.region==='Нужна виза')return x.region;
 return '';
}
function concertFormat(x){
 const source=[x.format,x.desc].filter(Boolean).join(' ');
 if(/сольн/i.test(source))return 'Сольный';
 if(/festival|фестивал/i.test(source))return 'Фестиваль';
 if(/совместно| с Ringmasters/i.test(source))return 'Совместный';
 return '';
}
function visaBadge(value){
 return node('span',value,'artist-visa '+({'Нужна виза':'visa-required','Без визы':'visa-free','Виза по прибытии':'visa-arrival'})[value]);
}
function concertMeta(x){
 const label=node('span','','artist-meta'), visa=concertVisa(x), format=concertFormat(x);
 if(visa)label.append(visaBadge(visa));
 if(format)label.append(node('span',format));
 return label;
}
const demoArt={url:'illustration.svg',original:'illustration.svg',position:'center',alt:''};
const artistPortraits=new Map([['орбита сигнала',demoArt]]);
const eventArtwork=new Map([['demo-film',demoArt],['demo-theatre',demoArt]]);
function concertCard({key,title,dates}){
 const panel=node('details','','artist-card');panel.dataset.artistKey=key;panel.open=openConcerts.has(key);
 panel.addEventListener('toggle',()=>{if(!panel.isConnected)return;if(panel.open)openConcerts.add(key);else openConcerts.delete(key);});
 const summary=node('summary','','artist-summary'), head=node('div','','artist-head');
 const kind=node('p','','kind');kind.append(node('span'),node('b',dates.every(x=>musicFormat(x)===musicFormat(dates[0]))?({festival:'Фестиваль',party:'Вечеринка',concert:'Концерт',other:'Без даты'})[musicFormat(dates[0])]:'Живая музыка'));
 head.append(kind,node('span','','artist-chevron'));
 const preview=node('div','','artist-preview');
 const savedDates=dates.filter(x=>favorites.has(x.id));
 const chosen=new Set();
 for(const x of [...savedDates,...dates]){if(chosen.size>=3)break;chosen.add(x.id);}
 const shown=dates.filter(x=>chosen.has(x.id));
 for(const x of shown){
  const isSaved=favorites.has(x.id);
  const date=node('div','','artist-shortdate'+(isSaved?' artist-picked':''));
  if(isSaved)date.setAttribute('aria-label','В закладках: '+[x.date,concertPlace(x)].filter(Boolean).join(', '));
  date.append(node('span',x.date||'Пока без даты','artist-when'));
  const where=concertPlace(x);
  const visa=concertVisa(x);
  if(where){const place=node('span',where,'artist-where');place.title=where;date.append(place);}
  if(visa){date.classList.add('artist-shortdate-visa');date.append(visaBadge(visa));}
  preview.append(date);
 }
 const footer=node('div','','artist-footer');
 const hiddenCount=dates.length-shown.length, hiddenSaved=savedDates.filter(x=>!chosen.has(x.id)).length;
 const counts=new Intl.PluralRules('ru');
 const dateWord=n=>({one:'дата',few:'даты',many:'дат'})[counts.select(n)]||'дат';
 const label=hiddenCount?'Ещё '+hiddenCount+' '+dateWord(hiddenCount):'Подробнее';
 footer.append(node('span',label+(hiddenSaved?' · ★ '+hiddenSaved:''),'artist-open-label'));
 const pricedDate=dates.find(x=>verifiedTicket(x)?.status!=='sold_out'&&verifiedTicket(x));
 const available=verifiedTicket(pricedDate);
 const allSold=dates.length&&dates.every(x=>verifiedTicket(x)?.status==='sold_out');
 if(available||allSold){
  const phrase=available?(dates.length>1?pricedDate.date+' · ':'')+available.label:'Билетов нет';
  footer.append(node('span',phrase,'card-ticket-price'));
 }

 if(dates.some(x=>x.fromRec))kind.lastElementChild.textContent+=' · Из рекомендаций';
 const formats=[...new Set(dates.map(concertFormat))];
 if(!available&&!allSold&&formats.length===1&&formats[0])footer.append(node('span',formats[0],'artist-format'));
 const portrait=dates.find(x=>x.cover)?.cover||artistPortraits.get(normalize(title).trim())||dates.map(x=>artistPortraits.get(normalize(x.festival_name||x.name).trim())).find(Boolean);
 if(portrait){
  const image=node('img','','artist-portrait');
  image.alt=portrait.alt;image.decoding='async';image.loading='lazy';image.referrerPolicy='no-referrer';
  image.style.objectPosition=portrait.position;
  image.addEventListener('load',()=>summary.classList.add('has-artist-portrait'),{once:true});
  image.addEventListener('error',()=>{if(image.getAttribute('src')!==portrait.original)image.src=portrait.original;else image.remove();});image.src=portrait.url;
  summary.append(image);
 }
 summary.append(head,node('h2',title,'artist-title'));
 summary.append(preview);
 if(dates.every(x=>musicFormat(x)==='festival')){
  const tracked=new Set(dates.flatMap(x=>x.tracked_artists||[]));
  if(tracked.size){
   const lineup=node('p','','festival-reason');
   lineup.append(node('span','В лайнапе из отслеживаемых: ','festival-reason-label'),node('strong',[...tracked].join(' · ')));
   summary.append(lineup);
  }
 }
 summary.append(footer);panel.append(summary);
 const rows=node('div','','artist-dates');
 for(const x of dates){
  const row=node('article','','artist-date-row'+(favorites.has(x.id)?' artist-picked':''));row.dataset.id=x.id;
  const line=node('div','','artist-date-heading');
  const headings=node('div');headings.append(node('h3',displayedDate(x)),node('p',concertPlace(x),'artist-city'),concertMeta(x));
  const star=node('button','','starbtn');star.type='button'; bookmark(star,x);
  line.append(headings);if(!x.recSchedule)line.append(star);row.append(line);
  const location=[concertLocation(x).venue,x.time].filter(Boolean).join(' · ');
  if(location)row.append(node('p',location,'artist-location'));
  const desc=(x.desc||'').replace(/^(?:Сольный концерт|Сольные концерты|Фестиваль)(?:\s*·\s*|$)/i,'').replace(/^Билеты$/i,'');
  const historical=desc.replace(/(?:^|\s*·\s*)от\s+\d[\d\s., ]*(?:₽|€|\$|£|zł|CHF|PLN|DKK|THB|VND)(?=\s*(?:·|$))/gi,'');
  const detail=[x.name!==title?x.name:null,historical,x.availability].filter(Boolean).join(' · ');
  if(detail)row.append(node('p',detail,'artist-detail'));
  const links=node('div','','artist-links');
  const priced=verifiedTicket(x);if(priced)links.append(priceEvidence(priced));
  if(x.visaSource&&concertVisa(x))links.append(makeLink('Правила въезда',x.visaSource));
  for(const [i,l] of (x.links||[]).entries())links.append(makeLink(i===0&&l.name===x.name?'Афиша и билеты':l.name,l.url));
  if(x.cover?.source)links.append(coverCredit(x.cover));
  if(x.source&&!x.recSchedule)links.append(makeLink('В списке',x.source));
  row.append(links);rows.append(row);
 }
 panel.append(rows);return panel;
}
function saveUrl(){const q=new URLSearchParams();if(state.type!=='all')q.set('type',state.type);if(state.type==='music'&&state.musicFormat!=='all')q.set('format',state.musicFormat);if(state.group!=='default')q.set('group',state.group);if(state.geo!=='all')q.set('geo',state.geo);if(state.geo==='abroad'&&state.easyVisa)q.set('visa','easy');if(state.query.trim())q.set('q',state.query.trim());if(state.onlySaved)q.set('saved','1');if(state.past)q.set('past','1');history.replaceState(null,'',location.pathname+(q.size?'?'+q:'')+location.hash);}
function card(x){
 const box=dom('card').content.firstElementChild.cloneNode(true);box.dataset.type=x.type;box.dataset.id=x.id;box.open=openEvents.has(x.id);
 box.addEventListener('toggle',()=>{if(box.isConnected){if(box.open)openEvents.add(x.id);else openEvents.delete(x.id);}});
 const art=eventArtwork.get(x.id)||x.cover;
 if(art?.url){
  const image=node('img','','event-art');
  image.alt='';image.loading='lazy';image.decoding='async';image.referrerPolicy='no-referrer';
  image.style.objectPosition=art.position;
  let second=false;
  image.addEventListener('load',()=>box.classList.add('has-event-art'),{once:true});
  image.addEventListener('error',()=>{if(art.fallback&&!second){second=true;image.src=art.fallback;}else image.remove();});
  image.src=art.url;box.querySelector('.event-summary').prepend(image);
 }
 const get=s=>box.querySelector(s), mark=get('.starbtn'), chosen=favorites.has(x.id);
 get('.kind b').textContent=kinds[x.type]+(x.fromRec?' · Из рекомендаций':x.watch?' · На отслеживании':x.owned?' · Билет есть':'');
 mark.textContent=chosen?'★':'☆';mark.disabled=!canEditBookmarks();mark.setAttribute('aria-pressed',String(chosen));mark.setAttribute('aria-label',(chosen?'Убрать из закладок: ':'В закладки: ')+x.name);
 mark.addEventListener('click',()=>toggleFavorite(x.id));
 if(x.recSchedule)mark.remove();
 const dateText=get('.date'), where=get('.location'), summary=get('.event-summary');
 const theatre=x.type==='theatre', films=x.type==='film', allDates=theatre?theatreDates(x):films?screenings(x):[];
 const dates=state.onlySaved?allDates.filter(s=>savedShowing(x,s)):allDates;
 const wholeSaved=state.onlySaved&&chosen&&allDates.length&&!dates.length;
 if(dates.length){
  box.classList.add('has-schedule');
  const schedule=node('ul','','card-schedule'+(theatre?' theatre-schedule':' cinema-schedule'));
  schedule.setAttribute('aria-label',theatre?'Даты показов':'Ближайшие сеансы');
  const visibleLimit=theatre?8:3;
  const prioritized=[...dates.filter(s=>savedShowing(x,s)),...dates.filter(s=>!savedShowing(x,s))];
  const seen=new Set(prioritized.slice(0,visibleLimit));
  const previewDates=dates.filter(s=>seen.has(s));
  const more=dates.length-previewDates.length;
  if(more){
   const label=({one:'дата',few:'даты',many:'дат',other:'дат'})[new Intl.PluralRules('ru').select(more)];
   get('.event-open-label').textContent='Ещё '+more+' '+label;
  }
  for(const s of previewDates){
   const saved=savedShowing(x,s), item=node('li','','schedule-date artist-shortdate'+(saved?' artist-picked':''));
   const when=[isoFormat(s.day,showDay),s.time].filter(Boolean).join(' · ');
   const status=theatre&&/мест нет|билеты проданы|распродан/i.test(s.status||'')?'Мест нет':'';
   const first=node('span',((saved?'★ ':'')+when),'artist-when');
   item.append(first);
   if(!theatre&&s.url){
    const link=makeLink(s.venue,s.url);link.classList.add('schedule-venue');
    link.setAttribute('aria-label','Билеты: '+when+' · '+s.venue);
    link.addEventListener('click',e=>e.stopPropagation());item.append(link);
   }else if(status){item.title=s.status;item.append(node('span',status,'schedule-status'));}
   const perDate=verifiedTicket(s);
   if(perDate){const amount=node('span',perDate.label,'schedule-ticket-price');if(!theatre&&s.url)amount.title='Цена за этот сеанс';item.append(amount);}
   schedule.append(item);
  }
  dateText.replaceWith(schedule);
  if(films)where.textContent=[...new Set(dates.map(s=>[s.city,s.label].filter(Boolean).join(' · ')))].join(' / ');
 }else if(x.recSchedule)dateText.textContent=recScheduleLabel(x.recSchedule);
 else if(wholeSaved)dateText.textContent='В закладках целиком';
 else if(theatre)dateText.textContent=hasRegistration(x)?'Открыта запись':'Нет ближайших дат';
 else if(films){const r=cinemaRelease(x);dateText.textContent=r?'Прокат · '+isoFormat(r.day):x.releases?.length?'Дата проката не объявлена':displayedDate(x);if(r)where.textContent=r.market;}
 else dateText.textContent=displayedDate(x);
 const displayName=readableEventTitle(x);
 get('.event-title').textContent=displayName;
 const withPrice=dates.find(s=>verifiedTicket(s)?.status!=='sold_out'&&verifiedTicket(s));
 const current=verifiedTicket(withPrice)||verifiedTicket(x);
 if(current&&!dates.some(s=>verifiedTicket(s))){
  const bottom=get('.event-open-label'),priceRow=node('span','','event-price-footer');
  bottom.replaceWith(priceRow);
  priceRow.append(bottom,node('span',(withPrice&&dates.length>1?isoFormat(withPrice.day,showDay)+' · ':'')+current.label,'card-ticket-price'));
 }
 const name=get('.item-link');name.textContent=displayName;name.href=x.links[0].url;
 if(!where.textContent)where.textContent=[x.place,x.venue].filter(Boolean).join(' · ');
 get('.detail').textContent=x.desc;
 const next=get('.card-links');
 if(theatre||films&&dates.length){
  const calendar=node('div','','theatre-date-details');
  for(const s of dates){
   const id=theatre&&allTheatreDates(x).length===1?x.id:showingId(x,s);
   const row=node('div','','theatre-date-detail'+(favorites.has(id)?' schedule-picked':''));
   const label=[isoFormat(s.day),s.time,films?s.venue:null].filter(Boolean).join(' · ');
   row.dataset.id=id;
   const info=node('div');info.append(node('strong',label));
   if(s.status)info.append(node('p',s.status));
   const ticket=verifiedTicket(s);if(ticket)info.append(priceEvidence(ticket));
   if(s.url&&(!ticket||ticket.source!==s.url))info.append(makeLink(films?'Билеты на сеанс':'Билеты на этот показ',s.url));
   const star=node('button',favorites.has(id)?'★':'☆','starbtn');
   star.type='button';star.disabled=!canEditBookmarks();star.setAttribute('aria-pressed',String(favorites.has(id)));star.setAttribute('aria-label',(favorites.has(id)?'Убрать из закладок: ':'В закладки: ')+x.name+' · '+label);
   star.addEventListener('click',()=>toggleFavorite(id));
   row.append(info);if(!x.recSchedule)row.append(star);calendar.append(row);
  }
  if(dates.length)get('.detail').after(calendar);
  if(theatre&&dates.length===1&&allTheatreDates(x).length===1)mark.remove();
 }
 if(theatre)next.append(makeLink(hasRegistration(x)?'Записаться':'Афиша театра',x.links.at(-1).url));
 else if(films){
  const kp=x.links.find(l=>isKinopoiskPage(l.url));if(kp)next.append(makeLink('Кинопоиск',kp.url));
  const released=new Set((x.releases||[]).map(r=>r.url));
  const previews=new Set((x.screenings||[]).map(r=>r.url));
  for(const r of releases(x))next.append(makeLink('Прокат · '+r.market+' · '+isoFormat(r.day),r.url));
  for(const l of x.links.slice(1))if(!isKinopoiskPage(l.url)&&!released.has(l.url)&&!previews.has(l.url)&&!/^\d+ .*\d{2}:\d{2}/.test(l.name))next.append(makeLink(l.name,l.url));
 }
 else{for(const [i,l] of x.links.entries())next.append(makeLink(i===0&&l.name===x.name?'Афиша и билеты':l.name,l.url));}
 if(x.cover?.source)next.append(coverCredit(x.cover));
 if(!x.recSchedule)next.append(makeLink('В списке',x.source));
 return box;
}

const groupAlphabet=new Intl.Collator('ru',{sensitivity:'base',numeric:true});
const groupDay=new Intl.DateTimeFormat('ru',{dateStyle:'long',timeZone:'UTC'});
const groupMonth=new Intl.DateTimeFormat('ru',{month:'long',year:'numeric',timeZone:'UTC'});
const groupMissing=Symbol('event group missing');
function groupEvents(rows){
 const mode=state.group;
 if(mode==='default'||state.onlySaved)return [{label:'',cards:combineConcerts(rows)}];
 const groups=new Map();
 for(const item of rows){
  const date=eventDate(item), d=Number.isFinite(date)?new Date(date):null;
  let key,label;
  if(mode==='day'||mode==='month'){
   key=d?(mode==='day'?date:Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)):groupMissing;
   label=d?(mode==='day'?groupDay.format(d):groupMonth.format(d)):'Без даты';
   label=label.replace(/^./u,m=>m.toLocaleUpperCase('ru'));
  }else if(mode==='city'){
   const city=item.city||(item.type==='film'?'':concertCity(item));
   label=city&&!/^(россия|за границей|без даты|пока не объявлено|—)$/i.test(city)?city:'Город не указан';
   key=label==='Город не указан'?groupMissing:normalize(label).trim();
  }else{
   const artist=item.type==='music'&&(!item.festival_name||normalize(artistOf(item))!==normalize(item.festival_name))?artistOf(item):'';
   label=artist||'Фестивали и другие события';
   key=artist?normalize(artist).trim():groupMissing;
  }
  if(!groups.has(key))groups.set(key,{key,label,items:[]});
  groups.get(key).items.push(item);
 }
 return [...groups.values()].sort((a,b)=>{
  if(a.key===groupMissing)return 1;
  if(b.key===groupMissing)return -1;
  return typeof a.key==='number'?a.key-b.key:groupAlphabet.compare(a.label,b.label);
 }).map((g,i)=>({label:g.label,cards:combineConcerts(g.items,mode+':'+i+':',mode==='artist'&&g.key!==groupMissing)}));
}
function syncGeography(){
 dom('geography').value=state.geo;
 dom('visa-filter').hidden=state.geo!=='abroad';
 dom('visa-easy').checked=state.easyVisa;
}

function render(focusId){
 dom('music-format-filter').hidden=state.type!=='music';
 dom('music-formats').value=state.musicFormat;
 dom('event-group').value=state.onlySaved?'default':state.group;
 dom('event-group').disabled=state.onlySaved;
 const result=itemsWithLikedRecommendations().filter(found).sort((a,b)=>{
   const ad=eventDate(a),bd=eventDate(b);return ad===bd?theaterOrder(a)-theaterOrder(b):ad-bd;
 });
 document.querySelectorAll('#categories button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.type===state.type)));
 dom('saved').setAttribute('aria-pressed',String(state.onlySaved));dom('saved-count').textContent=favorites.size?'· '+favorites.size:'';
 dom('result-count').textContent='Найдено: '+result.length;
 dom('past').setAttribute('aria-pressed',String(state.past));
 dom('reset').hidden=!(state.query||state.type!=='all'||state.group!=='default'||state.geo!=='all'||state.onlySaved||state.past);
 const groups=groupEvents(result);
 const cards=groups.flatMap(entry=>entry.cards);
 dom('more').hidden=cards.length<=state.limit;
 const grid=dom('results');grid.replaceChildren();
 if(!result.length){const p=document.createElement('p');p.className='empty';p.textContent=state.onlySaved?'Здесь будут события, которые ты отметил звёздочкой и которые подходят под фильтры.':'Ничего не нашлось. Попробуй другое название или сбрось фильтры.';grid.append(p);}
 else {
  const frag=document.createDocumentFragment();let remaining=state.limit;
  for(const group of groups){
   if(remaining<=0)break;
   if(group.label)frag.append(node('h2',group.label,'event-group-title'));
   const batch=group.cards.slice(0,remaining);
   for(const x of batch)frag.append(x.item?card(x.item):concertCard(x));
   remaining-=batch.length;
  }
  grid.append(frag);
 }
 if(focusId){const el=grid.querySelector('[data-id="'+focusId+'"] > .starbtn')||grid.querySelector('[data-id="'+focusId+'"] .event-detail-head .starbtn')||grid.querySelector('[data-id="'+focusId+'"] .starbtn');(el||dom('saved')).focus({preventScroll:true});}
}
function change(){state.limit=18;syncGeography();saveUrl();render();}
dom('query').value=state.query;syncGeography();
dom('query').addEventListener('input',e=>{state.query=e.target.value.slice(0,120);change();});
dom('geography').addEventListener('change',e=>{state.geo=e.target.value;if(state.geo!=='abroad')state.easyVisa=false;change();});
dom('visa-easy').addEventListener('change',e=>{state.easyVisa=state.geo==='abroad'&&e.target.checked;change();});
dom('categories').addEventListener('click',e=>{const b=e.target.closest('button[data-type]');if(!b)return;state.type=b.dataset.type;change();});
dom('music-formats').addEventListener('change',e=>{const f=e.target.value;if(musicFormats.includes(f)){state.musicFormat=f;change();}});
dom('event-group').addEventListener('change',e=>{const g=e.target.value;if(groupModes.includes(g)){state.group=g;change();}});
dom('saved').addEventListener('click',()=>{state.onlySaved=!state.onlySaved;change();});
dom('reset').addEventListener('click',()=>{Object.assign(state,{type:'all',musicFormat:'all',group:'default',geo:'all',easyVisa:false,query:'',onlySaved:false,past:false});dom('query').value='';change();dom('query').focus();});
dom('past').addEventListener('click',()=>{state.past=!state.past;change();});
dom('more').addEventListener('click',()=>{const index=state.limit;state.limit+=18;render();dom('results').querySelectorAll(':scope > details')[index]?.querySelector('summary, .item-link')?.focus();});
fetch('./data.json').then(r=>{if(!r.ok)throw Error('data');return r.json();}).then(data=>{state.items=data.items.map(x=>({...x,cover:normalizedCover(x.image)}));render();renderLatestRelease();}).catch(()=>{dom('result-count').textContent='Не удалось загрузить список. Открой оригинал афиши по ссылке выше.';});

const tabs=['all','tracks','films','out'];
const openRecDays=new Set(),openIssueCards=new Set();
let recView='all', issues=[], recLoading=true, recError=false;
const feedbackKey='digest-demo-feedback-v1';
let recFeedback=new Map();
try{const saved=JSON.parse(localStorage.getItem(feedbackKey)||'[]');if(Array.isArray(saved))recFeedback=new Map(saved.filter(x=>Array.isArray(x)&&typeof x[0]==='string'&&['like','skip'].includes(x[1])));}catch{}
function recScheduleLabel(m){
 const date=m.end!==m.start?isoFormat(m.start,showDay)+' – '+isoFormat(m.end):isoFormat(m.start);
 return [date,m.time].filter(Boolean).join(' · ');
}
function normalizedCover(image){
 if(!image?.url||typeof image.url!=='string'||!eventUrl(image.source)||!(eventUrl(image.url)||/^\/covers\/[a-z]+\.jpg$/.test(image.url)))return null;
 return {...image,original:image.url,position:'center 43%'};
}
function coverCredit(cover){
 return makeLink(cover.author?'Фото: '+cover.author:'Источник фото',cover.source);
}
function eventUrl(url){
 try{const u=new URL(url);return u.protocol==='https:'&&u.host.replace(/^www\./,'')+u.pathname.replace(/\/$/,'');}catch{return '';}
}
function itemsWithLikedRecommendations(){
 const out=state.items.slice(), extra=new Set();
 const correctDay=s=>typeof s==='string'&&/^20\d{2}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
 for(const issue of issues)for(const row of issue.entries){
  const [kind,title,desc,links,price,m]=row,key=recKey(row);
  if(kind==='Кино'||kind==='Музыка'||extra.has(key)||recFeedback.get(key)!=='like'||isWatchNews(row)||!m||!kinds[m.type]||!correctDay(m.start)||m.end&&!correctDay(m.end)||!eventUrl(m.url))continue;
  const end=m.end||m.start;if(end<m.start)continue;
  extra.add(key);
  const url=eventUrl(m.url), titleKey=normalize(title).replace(/[^\p{L}\p{N}]/gu,'');
  const duplicate=out.findIndex(x=>x.type===m.type&&(
   [x.links?.[0]?.url,...(x.screenings||[]).map(y=>y.url),...(x.showings||[]).map(y=>y.url)].some(y=>eventUrl(y)===url)||
   normalize(x.name).replace(/[^\p{L}\p{N}]/gu,'')===titleKey&&
   (simpleDate(x)?.date===m.start||(x.showings||[]).some(y=>y.day===m.start)||(x.screenings||[]).some(y=>y.day===m.start))
  ));
  if(duplicate!==-1){out[duplicate]={...out[duplicate],fromRec:true};continue;}
  const cover=normalizedCover(m.image);if(!cover)continue;
  const recSchedule={...m,end};
  const event={id:'rec:'+issue.iso+':'+issue.entries.indexOf(row),type:m.type,name:title,desc,fromRec:true,recSchedule,cover,time:m.time,
   date:m.type==='music'?recScheduleLabel(recSchedule):isoFormat(m.start),year:Number(m.start.slice(0,4)),
   place:m.city,city:m.city,venue:m.venue,country:m.country,region:m.country==='Россия'?'Россия':'За границей',
   format:m.format,links:[{name:'Афиша и билеты',url:m.url},...links.filter(([,u])=>eventUrl(u)&&eventUrl(u)!==url).map(([name,url])=>({name,url}))],source:'#rekomendatsii'};
  if(m.type==='theatre')event.showings=[{day:m.start,time:m.time,url:m.url}];
  if(m.type==='film')event.screenings=[{day:m.start,time:m.time,url:m.url,venue:m.venue,city:m.city,market:m.country,label:'Сеанс'}];
  out.push(event);
 }
 return out;
}
function eventHeart(key,title,addsToAgenda){
 const b=node('button','','rec-feedback-button rec-feedback-like rec-event-heart');b.type='button';
 const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
 const path=document.createElementNS(ns,'path');path.setAttribute('d','M20.7 4.8a5 5 0 0 0-7.1 0L12 6.4l-1.6-1.6a5 5 0 0 0-7.1 7.1L12 20.5l8.7-8.6a5 5 0 0 0 0-7.1Z');svg.append(path);b.append(svg);
 const update=()=>{
  const pressed=recFeedback.get(key)==='like';
  const label=addsToAgenda?(pressed?'Убрать из Афиши':'Добавить в Афишу'):(pressed?'Снять сердечко':'Отметить сердечком');
  b.title=label;b.setAttribute('aria-label',label+': '+title);b.setAttribute('aria-pressed',String(pressed));
 };
 b.addEventListener('click',()=>{if(recFeedback.get(key)==='like')recFeedback.delete(key);else recFeedback.set(key,'like');try{localStorage.setItem(feedbackKey,JSON.stringify([...recFeedback]));}catch{}update();render();});
 update();return b;
}

const recText=(tag,value,cls)=>{
 const node=document.createElement(tag);node.textContent=value;if(cls)node.className=cls;return node;
};
const category=kind=>kind==='Музыка'?'tracks':kind==='Кино'?'films':'out';
const recKey=([k,t])=>category(k)+'|'+normalize(t).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const activeHash=()=>location.hash.slice(1).split('/')[0];
function selectSection() {
 if(activeHash()==='skoro')history.replaceState(null,'',location.pathname+location.search+'#afisha');
 const route=activeHash(),slot=location.hash.split('/')[1],showFeed=route==='lenta'||route==='rekomendatsii'&&slot==='issues';
 const showRecs=route==='rekomendatsii'||showFeed,showOverview=route==='obzor';
 recView=showFeed?'issues':tabs.includes(slot)?slot:['theatre','exhibitions'].includes(slot)?'out':'all';
 if(showRecs&&!showFeed&&['theatre','exhibitions'].includes(slot)){
  history.replaceState(null,'',location.pathname+location.search+'#rekomendatsii/out');
 }
 dom('rec-title').textContent=showFeed?'Лента выпусков':'Подборки';
 dom('rec-intro').textContent=showFeed?'Выпуски по датам, от свежих к старым.':'Демонстрационные подборки: музыка, кино и события.';
 dom('rec-tabs').hidden=showFeed;
 dom('event-panel').hidden=showRecs||showOverview;
 dom('obzor').hidden=!showOverview;
 dom('rec-panel').hidden=!showRecs;
 dom('nav-events').removeAttribute('aria-current');
 dom('nav-recs').removeAttribute('aria-current');
 dom('nav-overview').removeAttribute('aria-current');
 dom('nav-feed').removeAttribute('aria-current');
 dom(showOverview?'nav-overview':showFeed?'nav-feed':showRecs?'nav-recs':'nav-events').setAttribute('aria-current','page');
 if(showRecs)renderRecs();
}
window.addEventListener('hashchange',selectSection);
dom('rec-tabs').addEventListener('click',e=>{
 const view=e.target.closest('button[data-rec]')?.dataset.rec;
 if(tabs.includes(view))location.hash='rekomendatsii/'+view;
});
function renderLatestRelease(){
 const latest=issues.find(x=>x.entries.length>0);
 dom('latest-release-date').hidden=!latest;
 if(latest)dom('latest-release-label').textContent=latest.date;
}
const isWatchNews=row=>/^\s*(?:Новость|Обновление афиши|В выпуске|Из списка «Буду смотреть»)\s*:/i.test(row[2]||'');
const isYandexTrack=url=>/^https:\/\/music\.yandex\.ru\/album\/\d+\/track\/\d+(?:[/?#]|$)/.test(url);
function trackTarget(links){
 const y=links.find(([,url])=>isYandexTrack(url));
 if(y)return y;
 return links.find(([,url])=>/^https:\/\/(?:[^/]+\.bandcamp\.com|(?:www\.)?soundcloud\.com|(?:www\.)?youtube\.com|youtu\.be|open\.spotify\.com|music\.apple\.com|zvuk\.com|vk\.com)\//.test(url))||links[0];
}
function recommendation(row,date,buttonIndex,inFeed=false){
 const [kind,title,rawDescription,links,price]=row,key=recKey(row),music=kind==='Музыка';
 const description=rawDescription.replace(/^\s*(?:Новость|Обновление афиши)\s*:\s*/i,'');
 const news=isWatchNews(row),canRate=!news&&!music&&kind!=='Кино';
 const item=node('li','','rec-item'+(inFeed?' feed-row':' rec-compact'));
 const head=node('div','','rec-card-head');
 const play=music?trackTarget(links):null;
 const titleTarget=play&&isYandexTrack(play[1])?play:kind==='Кино'?links.find(([,url])=>isKinopoiskPage(url)):null;
 const heading=titleTarget?makeLink(title,titleTarget[1]):node('strong',title);
 heading.classList.add('feed-item-title','rec-track-title');
 if(titleTarget){heading.title=titleTarget[0];heading.classList.add('track-play-link');}
 const body=node('div','','rec-body');
 body.append(recText('p',description,'rec-desc'));
 const amount=typeof price==='string'&&!/^(?:цена не подтверждена|условия прослушивания на платформе)$/i.test(price.trim())&&(!music)&&
  (kind!=='Кино'||row[5]?.type==='film'||news||/аренд|прокат онлайн|покупка онлайн|подписк/i.test(price))?price:null;
 if(amount)body.append(recText('p',amount,'rec-price verified'));
 const actions=node('div','','rec-links'), ordered=play?[play,...links.filter(l=>l[1]!==play[1])]:links;
 for(const [label,url] of ordered)if(eventUrl(url))actions.append(makeLink(label,url));
 if(actions.childElementCount)body.append(actions);
 const addsToAgenda=canRate&&normalizedCover(row[5]?.image)&&(row[5].end||row[5].start)>=localDay();
 if(addsToAgenda)body.append(recText('p','Сердечко добавит событие в Афишу','rec-price rec-availability-hint'));
 const controls=node('div','','rec-feedback');controls.setAttribute('role','group');controls.setAttribute('aria-label','Избранное');
 if(canRate)controls.append(eventHeart(key,title,addsToAgenda));
 if(inFeed){head.append(heading);if(canRate)head.append(controls);item.append(head,body);return item;}
 head.append(heading);
 if(canRate)head.append(controls);
 item.append(head,body);
 return item;
}
const groupOrder=['Музыка','Кино','Концерты','Театр','Выставки'];
function feedGroups(issue,nextIndex){
 const buckets=new Map();
 for(const row of issue.entries){if(!buckets.has(row[0]))buckets.set(row[0],[]);buckets.get(row[0]).push(row);}
 return [...buckets].sort(([a],[b])=>(groupOrder.indexOf(a)+1||99)-(groupOrder.indexOf(b)+1||99)).map(([kind,entries])=>{
  const group=node('section','','feed-section'),list=node('ol','','rec-list feed-list');
  for(const row of entries)list.append(recommendation(row,issue.iso,nextIndex(),true));
  group.append(node('h3',kind,'feed-category'),list);
  return group;
 });
}
const recTheatre=kind=>/^театр(?:ы|альные постановки)?$/i.test(String(kind||'').trim());
function collectRecGroups(editionList,view){
 const buckets=new Map();
 for(const issue of editionList.slice().sort((a,b)=>b.iso.localeCompare(a.iso))){
  const rows=issue.entries.filter(row=>!isWatchNews(row)&&(view==='all'||category(row[0])===view));
  for(const row of rows){
   if(!buckets.has(row[0]))buckets.set(row[0],[]);
   buckets.get(row[0]).push({row,date:issue.iso});
  }
 }
 if(view==='out'&&![...buckets.keys()].some(recTheatre))buckets.set('Театр',[]);
 return buckets;
}
const dayBlurbDefaults={
 '2026-12-14':{'Музыка':'5 треков: от мрачной электроники до тихого инди.'},
 '2026-12-15':{'Кино':'5 тревожных фильмов: от кукольной анимации до фолк-хоррора.'},
 '2026-12-16':{'Выставки':'Кукольная анимация Старевича, авторские куклы и мастерская «Союзмультфильма».','Концерты':'SPOKANKI: рождественский фолк а капелла в клубе Козлова.'}
};
function dayBlurb(date,kind,count){
 const supplied=issues.find(x=>x.iso===date)?.recSummaries?.[kind]||dayBlurbDefaults[date]?.[kind];
 if(supplied)return supplied;
 const plurals={
  'Музыка':['трек','трека','треков'],'Кино':['фильм','фильма','фильмов'],'Театр':['спектакль','спектакля','спектаклей'],
  'Концерты':['концерт','концерта','концертов'],'Выставки':['выставка','выставки','выставок']
 };
 const words=plurals[kind]||['рекомендация','рекомендации','рекомендаций'];
 const form=new Intl.PluralRules('ru').select(count);
 return count+' '+words[form==='one'?0:form==='few'?1:2];
}
const recDayFormatter=new Intl.DateTimeFormat('ru',{day:'numeric',month:'long',timeZone:'UTC'});
function recommendationGroups(nextIndex){
 return [...collectRecGroups(issues,recView)].map(([kind,entries])=>{
  const panel=node('section','','rec-group rec-category'), label=node('h3','','rec-group-head rec-category-head');
  const units=kind==='Музыка'?{one:'трек',few:'трека',many:'треков'}:{one:'позиция',few:'позиции',many:'позиций'};
  const qty=entries.length?entries.length+' '+(units[new Intl.PluralRules('ru').select(entries.length)]||units.many):'';
  const title=node('span','','rec-group-title');title.append(node('strong',kind));
  label.append(title);if(qty)label.append(node('span',qty,'rec-group-count'));
  const days=new Map();
  for(const {row,date} of entries){if(!days.has(date))days.set(date,[]);days.get(date).push(row);}
  panel.append(label);
  if(!entries.length&&recTheatre(kind)){
   const message=recText('p','Театральных рекомендаций пока нет. Ближайшие спектакли есть в Афише.','rec-intro');
   const link=node('a','Открыть театральную афишу');link.href='?type=theatre#afisha';
   message.append(document.createElement('br'),link);
   const day=node('div','','rec-day');day.append(message);panel.append(day);
  }
  for(const [date,rows] of days){
   const day=node('details','','rec-day'), stamp=node('time',isoFormat(date,date.slice(0,4)===localDay().slice(0,4)?recDayFormatter:fullShowDay),'rec-day-title');
   stamp.dateTime=date;
   const dayKey=recView+'|'+kind+'|'+date;
   day.open=openRecDays.has(dayKey);
   day.addEventListener('toggle',()=>{if(day.isConnected){if(day.open)openRecDays.add(dayKey);else openRecDays.delete(dayKey);}});
   const dateHeading=node('summary','','rec-day-head'),chevron=node('span','','artist-chevron');
   chevron.setAttribute('aria-hidden','true');
   const dateLabel=node('span','','rec-day-label');
   dateLabel.append(stamp,node('span',dayBlurb(date,kind,rows.length),'rec-day-blurb'));
   dateHeading.append(dateLabel,chevron);day.append(dateHeading);
   const list=node('ol','','rec-list group-items');
   rows.forEach(row=>list.append(recommendation(row,date,nextIndex())));
   day.append(list);panel.append(day);
  }
  return panel;
 });
}
function renderRecs(){
 document.querySelectorAll('#rec-tabs button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.rec===recView)));
 const out=dom('rec-issues');
 if(recLoading||recError){out.replaceChildren(recText('p',recLoading?'Загружаю выпуски…':'Не удалось загрузить выпуски. Попробуй обновить страницу.','rec-intro'));return;}
 const fragment=document.createDocumentFragment();let index=0;
 const nextIndex=()=>index++;
 if(recView==='issues'){
  for(const issue of issues){
   const block=node('details','','feed-card');block.open=openIssueCards.has(issue.iso);
   block.addEventListener('toggle',()=>{if(block.isConnected){if(block.open)openIssueCards.add(issue.iso);else openIssueCards.delete(issue.iso);}});
   const head=node('summary','','feed-head'), label=node('span','','feed-label');
   const time=recText('time',issue.date,'rec-date');time.dateTime=issue.iso;
   label.append(time,recText('strong',issue.title,'feed-title'),recText('span',issue.intro,'feed-intro'));
   head.append(label,node('span','','artist-chevron'));
   const content=node('div','','feed-content');
   content.append(...feedGroups(issue,nextIndex));
   block.append(head,content);fragment.append(block);
  }
 }else fragment.append(...recommendationGroups(nextIndex));
 if(!fragment.childNodes.length)fragment.append(recText('p','В этой подборке пока ничего нет.','rec-intro'));
 out.replaceChildren(fragment);
}

selectSection();
fetch('./recommendations.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('recommendations');return r.json()}).then(list=>{
 issues=list.sort((a,b)=>b.iso.localeCompare(a.iso));recLoading=false;renderRecs();renderLatestRelease();render();
}).catch(()=>{recLoading=false;recError=true;renderRecs();});
