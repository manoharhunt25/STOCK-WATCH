// STOCK Watch page script (kept out of index.html so the page can forbid inline scripts).
"use strict";
const VERSION = "2.1.0";
// ===== YOUR KEYS (only for opening this file locally) ================
// The hosted site uses keys stored on Netlify. To run this file from your
// computer instead, paste keys here or into the fields at the top of the page.
const CONFIG = {
  alpacaKeyId:   "",
  alpacaSecret:  "",
  twelveDataKey: ""
};
// =====================================================================

// ---------- Fixed data ----------
const BENCH = [
 {key:"QQQ",idx:"NDX",label:"Nasdaq-100",sub:"via QQQ",name:"Invesco QQQ Trust"},
 {key:"DIA",idx:"DJI",label:"Dow Jones",sub:"via DIA",name:"SPDR Dow Jones Industrial Average ETF"},
 {key:"SPY",idx:"SPX",label:"S&P 500",sub:"via SPY",name:"SPDR S&P 500 ETF Trust"}
];
const QUICK = [["AAPL","stock"],["NVDA","stock"],["MSFT","stock"],["TSLA","stock"],["AMZN","stock"],["GOOGL","stock"],["BTC","crypto"],["ETH","crypto"],["SOL","crypto"]];
const COIN_NAMES = {BTC:"Bitcoin",ETH:"Ethereum",SOL:"Solana",XRP:"XRP",DOGE:"Dogecoin",LTC:"Litecoin",AVAX:"Avalanche",LINK:"Chainlink",DOT:"Polkadot",ADA:"Cardano",UNI:"Uniswap",SHIB:"Shiba Inu",BCH:"Bitcoin Cash",AAVE:"Aave",USDC:"USD Coin",USDT:"Tether",PEPE:"Pepe",XTZ:"Tezos",SUSHI:"SushiSwap",GRT:"The Graph",CRV:"Curve",MKR:"Maker",BAT:"Basic Attention Token",YFI:"yearn.finance"};
// Sample watchlist: [symbol, name, category, otc?]
const STARTER = [
 ["AAPL","Apple","Big Tech"],["AMZN","Amazon.com","Big Tech"],
 ["NVDA","NVIDIA","Semis"],["AMD","Advanced Micro Devices","Semis"],["ASML","ASML Holding","Semis"],["AVGO","Broadcom","Semis"],["TSM","Taiwan Semiconductor","Semis"],["INTC","Intel","Semis"],["MRVL","Marvell Technology","Semis"],["LITE","Lumentum Holdings","Semis"],["COHR","Coherent Corp","Semis"],["CBRS","Cerebras Systems","Semis"],
 ["PLTR","Palantir Technologies","AI & Cloud"],["CRWV","CoreWeave","AI & Cloud"],["NBIS","Nebius Group","AI & Cloud"],["IREN","IREN Ltd","AI & Cloud"],["SOUN","SoundHound AI","AI & Cloud"],
 ["MU","Micron Technology","Storage"],["SNDK","SanDisk","Storage"],["STX","Seagate Technology","Storage"],["WDC","Western Digital","Storage"],
 ["QBTS","D-Wave Quantum","Quantum"],["QUBT","Quantum Computing Inc","Quantum"],["XNDU","Xanadu Quantum Technologies","Quantum"],
 ["SPCE","Virgin Galactic","Space"],["SPCX","Space Exploration Technologies","Space"],
 ["VOO","Vanguard S&P 500 ETF","Funds & Metals"],["GLD","SPDR Gold Trust","Funds & Metals"],["SLV","iShares Silver Trust","Funds & Metals"],["COPX","Global X Copper Miners ETF","Funds & Metals"],
 ["MSTR","Strategy Inc","Crypto"],
 ["BLK","BlackRock","Other"],["RACE","Ferrari","Other"],["VSXY","Victoria's Secret","Other"],["ECVT","Ecovyst","Other"],["INDO","Indonesia Energy","Other"],["HGRAF","HydroGraph Clean Power","Other",true]
];
const STARTER_CRYPTO = ["BTC","ETH","SOL","XRP"];
const TICKER=/^[A-Z][A-Z0-9.]{0,9}$/, COIN=/^[A-Z0-9]{1,10}$/, MAX_ITEMS=60;

// ---------- Helpers ----------
const $ = id=>document.getElementById(id);
const store = {get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
const uid = ()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const onHttp = /^https?:$/.test(location.protocol);
function fmtPx(v){ if(v==null||!isFinite(v)) return "—";
  const d = v>=1?2 : v>=0.01?4 : 6;
  return "$"+v.toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d}); }
function pct(s){ return (s&&s.price!=null&&s.prev) ? (s.price/s.prev-1)*100 : null; }
function cls(p){ return p==null?"fl": p>0.005?"up": p<-0.005?"dn":"fl"; }
function chgTxt(s){ const p=pct(s); if(p==null) return "—";
  const d=s.price-s.prev; const sign=p>0?"+":"";
  return `${sign}${d.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:Math.abs(d)<1?4:2})}  ${sign}${p.toFixed(2)}%`; }
function parsePrice(v){ const n=parseFloat(String(v).replace(/[$,\s]/g,"")); return isFinite(n)&&n>0 ? n : null; }
function spark(svg,arr,prev,c){
  const w=200,h=34; const pts=arr.filter(v=>v!=null&&isFinite(v));
  if(pts.length<2){svg.innerHTML="";return;}
  let lo=Math.min(...pts, prev??Infinity), hi=Math.max(...pts, prev??-Infinity); if(hi-lo<1e-9){hi+=1;lo-=1;}
  const y=v=>h-2-(v-lo)/(hi-lo)*(h-4);
  const step=w/(pts.length-1);
  const line=pts.map((v,i)=>`${(i*step).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const col=c==="up"?"var(--up)":c==="dn"?"var(--down)":"var(--muted)";
  const base = prev!=null?`<line x1="0" x2="${w}" y1="${y(prev).toFixed(1)}" y2="${y(prev).toFixed(1)}" stroke="var(--line)" stroke-dasharray="3 3"/>`:"";
  const lx=(pts.length-1)*step, ly=y(pts[pts.length-1]);
  svg.innerHTML = `${base}<polygon points="0,${h} ${line} ${w},${h}" fill="${col}" opacity=".12"/><polyline points="${line}" fill="none" stroke="${col}" stroke-width="1.6" stroke-linejoin="round"/><circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="2.4" fill="${col}"/>`;
}
$("ver").textContent="v"+VERSION; $("verFoot").textContent="STOCK Watch v"+VERSION+".";

// ---------- The viewer's board (saved in this browser) ----------
// item:  {key, sym, kind:"stock"|"crypto", name, otc, cat}
//        key is the ticker for stocks and "SYM/USD" for crypto
// cat:   {id, name}
// alert: {id, key, dir:"above"|"below", price, created, fired, firedPx}
const BOARD_KEY="sw.board.v2";
let board={items:[],cats:[],alerts:[]};
function cleanItem(i){
  if(!i||typeof i!=="object") return null;
  const kind=i.kind==="crypto"?"crypto":"stock", sym=String(i.sym||"").toUpperCase();
  if(kind==="stock"? !TICKER.test(sym) : !COIN.test(sym)) return null;
  const out={key:kind==="crypto"?sym+"/USD":sym, sym, kind, name:String(i.name||sym).slice(0,80), otc:!!i.otc, cat:i.cat?String(i.cat):null};
  const sh=+i.shares; if(isFinite(sh)&&sh>0&&sh<1e12) out.shares=sh;
  return out;
}
function loadBoard(){
  try{
    const v=JSON.parse(store.get(BOARD_KEY)||"null");
    if(v&&Array.isArray(v.items)){
      const seen=new Set();
      board.items=v.items.map(cleanItem).filter(i=>i&&!seen.has(i.key)&&seen.add(i.key)).slice(0,MAX_ITEMS);
      board.cats=(Array.isArray(v.cats)?v.cats:[]).filter(c=>c&&c.id&&c.name).map(c=>({id:String(c.id),name:String(c.name).slice(0,40)}));
      board.alerts=(Array.isArray(v.alerts)?v.alerts:[]).filter(a=>a&&a.key&&(a.dir==="above"||a.dir==="below")&&isFinite(a.price));
      const ids=new Set(board.cats.map(c=>c.id)); board.items.forEach(i=>{ if(i.cat&&!ids.has(i.cat)) i.cat=null; });
      return;
    }
  }catch(e){}
  // First visit on v1.5: bring over stocks added with v1.1's "Add stock"
  try{ const old=JSON.parse(store.get("sw.custom")||"[]");
    if(Array.isArray(old)) old.forEach(c=>{ const it=cleanItem({...c,kind:"stock"}); if(it&&!board.items.some(x=>x.key===it.key)) board.items.push(it); });
    if(board.items.length) saveBoard();
  }catch(e){}
}
function saveBoard(){ store.set(BOARD_KEY,JSON.stringify(board)); schedulePushSync(); scheduleMailSync(); }
const itemByKey = key=>board.items.find(i=>i.key===key);
const catName = id=>board.cats.find(c=>c.id===id)?.name;
loadBoard();

// ---------- Live price state ----------
const S=new Map(); // key -> {key,name,kind,price,prev,high,low,spark,live,dirty,flash}
function ensureState(key,name,kind){
  if(!S.has(key)) S.set(key,{key,name,kind,price:null,prev:null,high:null,low:null,spark:[],live:false,dirty:true,flash:0});
  return S.get(key);
}
BENCH.forEach(b=>ensureState(b.key,b.name,"stock"));
board.items.forEach(i=>ensureState(i.key,i.name,i.kind));
function pushTick(s,px){
  if(px==null||!isFinite(px)) return;
  if(s.price!=null && px!==s.price) s.flash = px>s.price?1:-1;
  s.price=px;
  if(s.high!=null&&px>s.high) s.high=px;
  if(s.low!=null&&px<s.low) s.low=px;
  const last=s.spark[s.spark.length-1];
  if(last!==px){ s.spark.push(px); if(s.spark.length>150) s.spark.shift(); }
  s.live=true; s.dirty=true;
}

// ---------- Toasts ----------
function toast(title,text,{kind="",actions=[],sticky=false}={}){
  const el=document.createElement("div"); el.className="toast"+(kind?" "+kind:""); el.setAttribute("role",kind==="alert"?"alert":"status");
  const b=document.createElement("b"); b.textContent=title; el.append(b);
  if(text){ const t=document.createElement("span"); t.textContent=text; el.append(t); }
  const acts=document.createElement("div"); acts.className="acts";
  const close=()=>el.remove();
  actions.forEach(a=>{ const btn=document.createElement("button"); btn.type="button"; btn.className="btn small"; btn.textContent=a.label; btn.addEventListener("click",()=>{ a.fn(); close(); }); acts.append(btn); });
  const x=document.createElement("button"); x.type="button"; x.className="btn small ghost"; x.textContent="Dismiss"; x.addEventListener("click",close); acts.append(x);
  el.append(acts); $("toasts").prepend(el);
  while($("toasts").children.length>4) $("toasts").lastElementChild.remove();
  if(!sticky) setTimeout(close,7000);
}

// ---------- Market strip ----------
const benchEls={};
$("bench").innerHTML = BENCH.map(b=>`<div class="btile" id="b-${b.key}" tabindex="0" role="button" aria-label="${b.label} price history"><div class="lbl"><b>${b.label}</b><span>${b.sub}</span></div>
  <div class="row"><span class="px">—</span><span class="chg fl">—</span></div><svg viewBox="0 0 200 34" preserveAspectRatio="none"></svg></div>`).join("");
BENCH.forEach(b=>{ const el=$("b-"+b.key); benchEls[b.key]={px:el.querySelector(".px"),chg:el.querySelector(".chg"),svg:el.querySelector("svg"),sub:el.querySelector(".lbl span")};
  el.addEventListener("click",()=>openSheet(b.key));
  el.addEventListener("keydown",ev=>{ if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();openSheet(b.key);} }); });

// ---------- Logos ----------
// Served through the site's own /api/logo (cached a week). No logo, or no server
// (opened as a file): a coloured disc with the ticker's initials instead.
const AV_COLORS=["#5b6b8c","#4f7cac","#3f8f86","#7a6bb0","#b0695b","#8c7a3f","#5e8f4f","#a3577d"];
function initials(sym){ return sym.replace(/[^A-Z0-9]/g,"").slice(0,sym.length>4?2:3)||"?"; }
function avColor(t){ let h=0; for(const ch of t) h=(h*31+ch.charCodeAt(0))>>>0; return AV_COLORS[h%AV_COLORS.length]; }
function logoEl(key,sym,big){
  const el=document.createElement("span"); el.className="logo-av"+(big?" lg":""); el.setAttribute("aria-hidden","true");
  // Initials show at once; the logo replaces them only after it loads, so a slow or missing logo never leaves an empty disc.
  const fallback=()=>{ el.className="logo-av initials"+(big?" lg":""); el.style.setProperty("--av",avColor(sym)); el.replaceChildren(document.createTextNode(initials(sym))); };
  fallback();
  if(!onHttp) return el;
  const img=new Image(); img.alt=""; img.draggable=false; img.decoding="async"; img.loading="lazy"; img.referrerPolicy="no-referrer"; img.className="ld";
  img.onload=()=>{ if(!img.naturalWidth){ img.remove(); return; } el.className="logo-av"+(big?" lg":""); el.style.removeProperty("--av"); img.classList.remove("ld"); el.replaceChildren(img); };
  img.onerror=()=>img.remove(); img.src="/api/logo?symbol="+encodeURIComponent(key);
  el.append(img); return el;
}

// ---------- Light / dark theme ----------
// Follows the device setting until the viewer picks one; the choice is saved in this browser.
const mqDark=window.matchMedia("(prefers-color-scheme: dark)");
const SUN='<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const MOON='<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>';
const effectiveTheme=()=>document.documentElement.dataset.theme || (mqDark.matches?"dark":"light");
function syncTheme(){
  const t=effectiveTheme(), next=t==="dark"?"light":"dark", b=$("themeBtn");
  b.innerHTML=t==="dark"?SUN:MOON; b.setAttribute("aria-label","Switch to "+next+" theme"); b.title="Switch to "+next+" theme";
  $("themeColor").setAttribute("content",t==="dark"?"#10151f":"#f4f6fa");
  try{ if(boardView==="heat") hmPaint(); }catch(e){ /* heatmap not set up yet during start-up */ }
}
$("themeBtn").addEventListener("click",()=>{ const next=effectiveTheme()==="dark"?"light":"dark";
  document.documentElement.dataset.theme=next; store.set("sw.theme",next); syncTheme(); });
mqDark.addEventListener?.("change",()=>{ if(!store.get("sw.theme")) syncTheme(); });
syncTheme();

// ---------- Cards ----------
const BELL='<svg class="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a6 6 0 0 0-6 6c0 6.2-2.6 8.2-3 8.6V18h18v-1.4c-.4-.4-3-2.4-3-8.6a6 6 0 0 0-6-6Zm-2 18a2 2 0 0 0 4 0Z"/></svg>';
const cardEls={};
function makeCard(item){
  const el=document.createElement("div"); el.className="card"; el.dataset.key=item.key;
  el.innerHTML=`<div class="top"><span class="id"><span class="sym"></span><span class="name"></span></span><span class="tags"><span class="bell" hidden title="Price alert set">${BELL}</span>${item.otc?'<span class="tag" title="Over-the-counter stock">OTC</span>':""}<span class="age"></span><span class="live-dot" title="Waiting for prices"></span><button class="rm" type="button">×</button></span></div>
   <div class="row"><span class="px">—</span><span class="chg fl">—</span></div>
   <svg class="spark" viewBox="0 0 200 34" preserveAspectRatio="none" aria-hidden="true"></svg>
   <div class="range" hidden><span class="lo"></span><span class="bar"><i style="left:50%"></i></span><span class="hi"></span></div>`;
  el.querySelector(".sym").textContent=item.sym; el.querySelector(".name").textContent=item.name;
  el.querySelector(".top").prepend(logoEl(item.key,item.sym));
  const rm=el.querySelector(".rm"); rm.title="Remove "+item.sym; rm.setAttribute("aria-label","Remove "+item.sym+" from your board");
  rm.addEventListener("click",ev=>{ ev.stopPropagation(); removeItem(item.key); });
  el.tabIndex=0; el.setAttribute("role","button"); el.setAttribute("aria-label",item.sym+" details and alerts");
  el.addEventListener("click",()=>openSheet(item.key));
  el.addEventListener("keydown",ev=>{ if(ev.target===el&&(ev.key==="Enter"||ev.key===" ")){ ev.preventDefault(); openSheet(item.key); } });
  cardEls[item.key]={el,px:el.querySelector(".px"),chg:el.querySelector(".chg"),svg:el.querySelector("svg.spark"),src:el.querySelector(".live-dot"),
    bell:el.querySelector(".bell"),age:el.querySelector(".age"),lo:el.querySelector(".lo"),hi:el.querySelector(".hi"),mark:el.querySelector(".bar i"),range:el.querySelector(".range")};
  ensureState(item.key,item.name,item.kind).dirty=true;
}
board.items.forEach(makeCard);

// ---------- Board rendering: category sections, filter chips, drag to arrange ----------
let sortMode=store.get("sw.sort")||"mine", filterCat=store.get("sw.filter")||"all", sortables=[];
$("sort").value=sortMode;
$("sort").addEventListener("change",()=>{ sortMode=$("sort").value; store.set("sw.sort",sortMode); renderBoard(); });
$("q").addEventListener("input",()=>renderBoard());
function sortList(list){
  if(sortMode==="mine") return list;
  const P=i=>pct(S.get(i.key))??0, X=i=>S.get(i.key)?.price??0;
  const f = sortMode==="pct-asc"?(a,b)=>P(a)-P(b) : sortMode==="pct-desc"?(a,b)=>P(b)-P(a) : sortMode==="px-desc"?(a,b)=>X(b)-X(a) : (a,b)=>a.sym.localeCompare(b.sym);
  return [...list].sort(f);
}
function sections(){ return [...board.cats.map(c=>({id:c.id,name:c.name})), {id:null,name:board.cats.length?"Unsorted":"Watchlist"}]; }
// One list of every symbol is the default; "Group by category" adds section headings, chips and drag between groups.
let groupPref=store.get("sw.group")==="1";
const grouped=()=>groupPref&&board.cats.length>0;
function setGrouping(on){ groupPref=on; store.set("sw.group",on?"1":"0"); renderBoard(); if(boardView==="heat") hmRefresh(); }
function renderChips(){
  const box=$("chips");
  if(!grouped()){ box.hidden=true; filterCat="all"; return; }
  const opts=[{id:"all",name:"All"},...board.cats.map(c=>({id:c.id,name:c.name}))];
  if(board.items.some(i=>!i.cat)) opts.push({id:"none",name:"Unsorted"});
  if(!opts.some(o=>o.id===filterCat)) filterCat="all";
  box.hidden=false; box.replaceChildren(...opts.map(o=>{ const b=document.createElement("button"); b.type="button"; b.className="chip"; b.dataset.id=o.id; b.textContent=o.name; b.setAttribute("aria-pressed",o.id===filterCat); return b; }));
}
$("chips").addEventListener("click",e=>{ const b=e.target.closest(".chip"); if(!b) return; filterCat=b.dataset.id; store.set("sw.filter",filterCat); renderBoard(); });
function renderCatSelects(){
  for(const id of ["addCat","shCat"]){ const sel=$(id), keep=sel.value;
    sel.replaceChildren(new Option("Unsorted",""), ...board.cats.map(c=>new Option(c.name,c.id)));
    sel.value=[...sel.options].some(o=>o.value===keep)?keep:""; }
  $("addCat").hidden=!grouped();
  if(!grouped()) $("addCat").value="";
  const gb=$("groupBtn"); gb.setAttribute("aria-pressed",String(groupPref)); gb.title=board.cats.length?"Show your categories as separate groups":"Create categories to group your board";
}
// The drag tip shows until it is dismissed or the first card is dragged; the other tips explain why dragging is off.
function renderDragHint(canDrag,q){
  const h=$("dragHint");
  if(!window.Sortable){ h.replaceChildren(); return; }
  if(canDrag){
    if(store.get("sw.tip.drag")){ h.replaceChildren(); return; }
    const x=document.createElement("button"); x.type="button"; x.className="hint-x"; x.textContent="Got it";
    x.addEventListener("click",()=>{ store.set("sw.tip.drag","1"); h.replaceChildren(); });
    h.replaceChildren("Drag cards to reorder them or move them between categories.",x); return;
  }
  h.replaceChildren(sortMode!=="mine" ? "Switch the sort to My order to drag cards." : q ? "Clear the filter to drag cards." : "");
}
// Phones: filter, sort, import and categories sit behind one toggle, so the board starts on the first screen.
function setTools(open){ $("toolbar").classList.toggle("tools-open",open); $("toolsToggle").setAttribute("aria-expanded",String(open)); }
function markTools(){ const active=!!$("q").value.trim()||sortMode!=="mine"; $("toolsToggle").replaceChildren("Filter & sort",...(active?[Object.assign(document.createElement("span"),{className:"dotx",title:"Filter or sort is on"})]:[])); }
$("groupBtn").addEventListener("click",()=>{ const on=!groupPref; setGrouping(on);
  if(on&&!board.cats.length){ $("catsBtn").click(); } });
$("toolsToggle").addEventListener("click",()=>setTools($("toolsToggle").getAttribute("aria-expanded")!=="true"));
function renderBoard(){
  markTools();
  const empty=!board.items.length;
  $("emptyState").hidden=!empty; $("boardWrap").hidden=empty; $("tools").hidden=empty; $("toolsToggle").hidden=empty;
  renderChips(); renderCatSelects();
  sortables.forEach(s=>s.destroy()); sortables=[];
  const q=$("q").value.trim().toLowerCase();
  const canDrag = sortMode==="mine" && !q && !!window.Sortable;
  const frag=document.createDocumentFragment(), single=!grouped();
  for(const sec of single?[{id:"*",name:""}]:sections()){
    if(!single && filterCat!=="all" && filterCat!==(sec.id??"none")) continue;
    let list=single?board.items.slice():board.items.filter(i=>(i.cat||null)===sec.id);
    if(!single && sec.id===null && !list.length && board.cats.length) continue;
    if(q){ list=list.filter(i=>i.sym.toLowerCase().includes(q)||i.name.toLowerCase().includes(q)); if(!list.length) continue; }
    list=sortList(list);
    const el=document.createElement("section"); el.className="sec";
    if(!single){ const h=document.createElement("div"); h.className="sec-head";
      const t=document.createElement("h2"); t.textContent=sec.name; const n=document.createElement("span"); n.className="n"; n.textContent=list.length+(list.length===1?" item":" items");
      h.append(t,n); el.append(h); }
    const grid=document.createElement("div"); grid.className="wall"+(list.length?"":" is-empty"); grid.dataset.cat=sec.id??""; if(single) grid.dataset.single="1";
    list.forEach(i=>grid.append(cardEls[i.key].el));
    el.append(grid); frag.append(el);
    if(canDrag) sortables.push(Sortable.create(grid,{group:"board",animation:150,delay:180,delayOnTouchOnly:true,filter:".rm",preventOnFilter:false,
      ghostClass:"ghost",chosenClass:"chosen",onEnd:(e)=>{ if(!store.get("sw.tip.drag")){ store.set("sw.tip.drag","1"); $("dragHint").replaceChildren(); } syncFromDom(e); }}));
  }
  $("board").replaceChildren(frag);
  if(q && !$("board").children.length){ const p=document.createElement("p"); p.className="hint"; p.textContent="Nothing on your board matches that filter."; $("board").append(p); }
  renderDragHint(canDrag,q);
  renderBells();
}
function syncFromDom(){
  const byKey=new Map(board.items.map(i=>[i.key,i])), shown=new Map(), shownKeys=new Set();
  const one=document.querySelector('#board .wall[data-single="1"]');
  if(one){ // single list: reorder only, categories stay as they are
    const keys=[...one.querySelectorAll(".card")].map(c=>c.dataset.key), next=keys.map(k=>byKey.get(k)).filter(Boolean);
    board.items.forEach(it=>{ if(!next.includes(it)) next.push(it); });
    board.items=next; saveBoard(); renderBoard(); return; }
  document.querySelectorAll("#board .wall").forEach(w=>{ const keys=[...w.querySelectorAll(".card")].map(c=>c.dataset.key); shown.set(w.dataset.cat||null,keys); keys.forEach(k=>shownKeys.add(k)); });
  shown.forEach((keys,cat)=>keys.forEach(k=>{ const it=byKey.get(k); if(it) it.cat=cat; }));
  const next=[];
  for(const sec of sections()){
    if(shown.has(sec.id)) shown.get(sec.id).forEach(k=>{ const it=byKey.get(k); if(it) next.push(it); });
    else board.items.forEach(it=>{ if((it.cat||null)===sec.id && !shownKeys.has(it.key)) next.push(it); });
  }
  board.items.forEach(it=>{ if(!next.includes(it)) next.push(it); });
  board.items=next; saveBoard(); renderBoard();
}
function moveItem(key,delta){
  const it=itemByKey(key); if(!it) return;
  const same=board.items.filter(i=>(i.cat||null)===(it.cat||null)); const idx=same.indexOf(it), to=idx+delta;
  if(to<0||to>=same.length) return;
  const other=same[to], a=board.items.indexOf(it), b=board.items.indexOf(other);
  [board.items[a],board.items[b]]=[board.items[b],board.items[a]];
  if(sortMode!=="mine"){ sortMode="mine"; $("sort").value="mine"; store.set("sw.sort",sortMode); }
  saveBoard(); renderBoard(); updatePlace();
}

// ---------- Paint loop ----------
function paint(){
  for(const s of S.values()){
    if(!s.dirty) continue; s.dirty=false;
    const p=pct(s), c=cls(p), e=cardEls[s.key];
    if(e){
      e.px.textContent=fmtPx(s.price); e.chg.textContent=chgTxt(s); e.chg.className="chg "+c;
      paintAge(s,e);
      spark(e.svg,s.spark,s.prev,c);
      if(s.high!=null&&s.low!=null&&s.high>s.low){ e.range.hidden=false;
        e.lo.textContent="L "+fmtPx(s.low).slice(1); e.hi.textContent="H "+fmtPx(s.high).slice(1);
        e.mark.style.left=Math.max(0,Math.min(100,(s.price-s.low)/(s.high-s.low)*100))+"%";
      } else e.range.hidden=true;
      if(s.flash){ const f=s.flash>0?"f-up":"f-dn"; e.el.classList.remove("f-up","f-dn"); e.el.classList.add(f);
        clearTimeout(e.t); e.t=setTimeout(()=>e.el.classList.remove(f),650); }
    }
    s.flash=0;
    const b=benchEls[s.key];
    if(b){ const k=INDEX_RATIO[s.key]; // index points = live ETF price x (official index close / ETF close)
      b.px.textContent = k && s.price!=null ? (s.price*k).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) : fmtPx(s.price); b.chg.textContent=p==null?"—":(p>0?"+":"")+p.toFixed(2)+"%"; b.chg.className="chg "+c; spark(b.svg,s.spark,s.prev,c); }
    checkAlerts(s);
    if(cur.sym===s.key) updateSheetPrice();
  }
  let up=0,dn=0,fl=0; board.items.forEach(i=>{ const c=cls(pct(S.get(i.key))); c==="up"?up++:c==="dn"?dn++:fl++; });
  const t=up+dn+fl||1, g=$("gauge").children;
  g[0].style.width=up/t*100+"%"; g[1].style.width=fl/t*100+"%"; g[2].style.width=dn/t*100+"%";
  $("breadthTxt").textContent=`${up} up · ${dn} down · ${fl} flat`;
  requestAnimationFrame(paint);
}

// "As of" ages: how old the last trade is. Shown when a quote is over a minute old while
// its market is open (always open for crypto); the dot turns amber past 5 minutes.
function ageTxt(ms){ const m=Math.floor(ms/60000); return m<60?m+"m ago":m<2880?Math.floor(m/60)+"h ago":Math.floor(m/1440)+"d ago"; }
function paintAge(s,e){
  const open = s.kind==="crypto" || localSession()==="regular";
  const age = s.asOf ? Date.now()-s.asOf : null;
  const show = s.live && open && age!=null && age>=60e3, stale = show && age>=5*60e3;
  e.age.textContent = show ? ageTxt(age) : "";
  e.src.className = "live-dot"+(s.live?" on":"")+(stale?" stale":"");
  e.src.title = !s.live ? "Waiting for prices" : age!=null ? "Last trade "+(age<60e3?"under a minute ago":ageTxt(age))+(stale?" (no recent trades)":"") : "Live";
}
setInterval(()=>{ for(const s of S.values()){ const e=cardEls[s.key]; if(e) paintAge(s,e); } },15000);

// ---------- Clock & market session (ET) ----------
function etParts(){ const f=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",weekday:"short",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false});
  const o={}; f.formatToParts(new Date()).forEach(p=>o[p.type]=p.value); return o; }
function localSession(){ const o=etParts(); const m=(+o.hour%24)*60+ +o.minute;
  if(o.weekday==="Sat"||o.weekday==="Sun") return "closed";
  if(m>=570&&m<960) return "regular"; if(m>=240&&m<570) return "pre-market"; if(m>=960&&m<1200) return "after-hours"; return "closed"; }
function setMarket(session){
  const open=session==="regular";
  $("mktPill").className="pill "+(open?"ok":session==="closed"?"bad":"wait");
  $("mktTxt").textContent = open?"Market open": session==="closed"?"Market closed": session==="pre-market"?"Pre-market":"After hours";
}
setInterval(()=>{const o=etParts(); $("clock").textContent=`${o.hour}:${o.minute}:${o.second} ET`;},1000);
setMarket(localSession()); setInterval(()=>setMarket(localSession()),60000);

// ---------- Data connection: Netlify proxy, or the viewer's own keys when opened locally ----------
const ALP="https://data.alpaca.markets";
let alpId=store.get("mw.alpacaId")||CONFIG.alpacaKeyId, alpSec=store.get("mw.alpacaSecret")||CONFIG.alpacaSecret, tdKey=store.get("mw.twelvedata")||CONFIG.twelveDataKey;
let PROXY={alpaca:false,td:false}, snapTimer=null, snapFails=0;
$("alpId").value=alpId; $("alpSec").value=alpSec; $("tdKeyInput").value=tdKey;
$("keyForm").addEventListener("submit",e=>{ e.preventDefault();
  alpId=$("alpId").value.trim(); alpSec=$("alpSec").value.trim(); tdKey=$("tdKeyInput").value.trim();
  store.set("mw.alpacaId",alpId); store.set("mw.alpacaSecret",alpSec); store.set("mw.twelvedata",tdKey);
  HCACHE.clear(); startLive(); if(cur.sym) loadRange(); });
$("showKeys").addEventListener("click",e=>{ const on=e.currentTarget.getAttribute("aria-pressed")!=="true";
  e.currentTarget.setAttribute("aria-pressed",on); e.currentTarget.textContent=on?"Hide":"Show";
  ["alpId","alpSec","tdKeyInput"].forEach(id=>$(id).type=on?"text":"password"); });
async function detectProxy(){ if(!onHttp) return;
  try{ const r=await fetch("/api/health",{cache:"no-store"}); if(r.ok){ const j=await r.json(); PROXY={alpaca:!!j.alpaca,td:!!j.td,indexes:!!j.indexes,push:!!j.push,email:!!j.push&&!!(j.email||j.emailBackup)}; } }catch(e){} }
const ownAlp=()=>!!(alpId&&alpSec);
const useProxy=()=>PROXY.alpaca;
// Real index points: the server pairs each index's official close (FRED) with its ETF's close.
const INDEX_RATIO={};
async function loadIndexes(){ if(!PROXY.indexes) return;
  try{ const r=await fetch("/api/indexes"); if(!r.ok) return; const j=await r.json();
    BENCH.forEach(b=>{ const x=j[b.idx]; if(!x||!(x.ratio>0)||x.etf!==b.key) return;
      INDEX_RATIO[b.key]=x.ratio; const e=benchEls[b.key];
      e.sub.textContent="pts · live via "+b.key; e.sub.title=`Official close ${x.close.toLocaleString("en-US")} on ${x.date} (FRED), moved live with ${b.key}`;
      const st=S.get(b.key); if(st) st.dirty=true; });
  }catch(e){} }
const hasAlp=()=>ownAlp()||PROXY.alpaca;
function feed(state,txt){ $("feedPill").className="pill "+state; $("feedTxt").textContent=txt; }

async function alpGet(path,params){
  let r;
  if(useProxy()){
    const m=path.match(/^\/v2\/stocks\/([^/]+)\/bars$/);
    const url = path==="/v2/stocks/snapshots" ? "/api/snapshots?"+new URLSearchParams({symbols:params.symbols})
      : "/api/bars?"+new URLSearchParams({...params, symbol:decodeURIComponent(m[1])});
    r=await fetch(url);
  } else r=await fetch(ALP+path+"?"+new URLSearchParams(params),{headers:{"APCA-API-KEY-ID":alpId,"APCA-API-SECRET-KEY":alpSec}});
  if(r.status===401||r.status===403) throw Object.assign(new Error("The data provider rejected the key. Check the Key ID and Secret."),{auth:true});
  if(r.status===429) throw Object.assign(new Error("Too many requests right now. Try again in a minute."),{rate:true});
  if(!r.ok){ let msg="Data error "+r.status; try{ const j=await r.json(); if(j.message) msg=j.message; }catch(e){} throw new Error(msg); }
  return r.json();
}
// Sorted, so visitors watching the same symbols send identical requests (shared caching)
const stockKeys=()=>[...new Set([...BENCH.map(b=>b.key), ...board.items.filter(i=>i.kind==="stock"&&!i.otc).map(i=>i.key)])].sort();
function applySnapshot(s,d){
  const px=d.latestTrade?.p ?? d.dailyBar?.c; if(px==null) return;
  const tradeT=Date.parse(d.latestTrade?.t)||Date.now(), barT=Date.parse(d.dailyBar?.t)||0;
  const newSession = d.dailyBar && tradeT-barT > 20*3600e3; // pre-market: today's bar not formed yet
  if(newSession){ s.prev=d.dailyBar.c; s.high=null; s.low=null; }
  else { if(d.prevDailyBar?.c) s.prev=d.prevDailyBar.c;
    if(d.dailyBar){ s.high=Math.max(d.dailyBar.h,px); s.low=Math.min(d.dailyBar.l,px); } }
  if(s.spark.length<2 && d.dailyBar?.o && !newSession) s.spark=[s.prev,d.dailyBar.o];
  if(d.latestTrade?.t) s.asOf=tradeT;
  pushTick(s,px);
}
async function pollSnapshots(){
  clearTimeout(snapTimer); if(!hasAlp()) return;
  try{
    const keys=stockKeys();
    const j=await alpGet("/v2/stocks/snapshots",{symbols:keys.join(","),feed:"iex"});
    const map=j.snapshots||j;
    keys.forEach(k=>{ const d=map[k], s=S.get(k); if(d&&s) applySnapshot(s,d); });
    snapFails=0; feed("ok", useProxy()?"Live":"Live · own keys");
    snapTimer=setTimeout(pollSnapshots,stockDelay());
  }catch(err){
    if(err.auth){ feed("bad","Key rejected"); return; }
    snapFails++; feed("wait", err.rate?"Rate limited":"Reconnecting");
    snapTimer=setTimeout(pollSnapshots, err.rate?15000:Math.min(30000,2000*snapFails));
  }
}
// Refresh rates, tuned to keep server requests low: fast while the page is in
// view during trading, slower in a background tab, slowest when the market is closed.
function stockDelay(){ const s=localSession(); if(s==="closed") return 300000; if(document.hidden) return 30000; return s==="regular"?5000:15000; }
function cryptoDelay(){ return document.hidden?30000:5000; }
// Crypto comes straight from Alpaca's public feed (no server request); the
// site's /api/crypto is the fallback if the browser can't reach it directly.
let directCrypto=true;
async function fetchCryptoSnapshots(pairs){
  const q=encodeURIComponent(pairs.join(","));
  const direct=ALP+"/v1beta3/crypto/us/snapshots?symbols="+q, urls=[];
  if(directCrypto||!onHttp) urls.push(direct);
  if(onHttp) urls.push("/api/crypto?symbols="+q);
  for(const url of urls){
    try{ const r=await fetch(url); if(r.ok){ const j=await r.json(); if(j.snapshots) return j.snapshots; } }catch(e){}
    if(url===direct && onHttp) directCrypto=false;
  }
  return null;
}
async function pollCrypto(){
  const pairs=board.items.filter(i=>i.kind==="crypto").map(i=>i.key).sort(); if(!pairs.length) return;
  const map=await fetchCryptoSnapshots(pairs); if(!map) return;
  pairs.forEach(k=>{ const d=map[k], s=S.get(k); if(!d||!s) return;
    const px=d.latestTrade?.p ?? d.minuteBar?.c ?? d.dailyBar?.c; if(px==null) return;
    const base=d.prevDailyBar?.c ?? d.dailyBar?.o; if(base) s.prev=base;
    if(s.spark.length<1 && d.dailyBar?.o) s.spark=[d.dailyBar.o];
    if(d.dailyBar){ s.high=Math.max(d.dailyBar.h,px); s.low=Math.min(d.dailyBar.l,px); }
    const t=Date.parse(d.latestTrade?.t); if(t) s.asOf=t;
    pushTick(s,px); });
}
let cryptoTimer=null;
async function cryptoLoop(){ clearTimeout(cryptoTimer); await pollCrypto(); cryptoTimer=setTimeout(cryptoLoop,cryptoDelay()); }
cryptoLoop();
// OTC stocks via Twelve Data quotes: every 2 min in market hours, every 30 min otherwise (free tier: 800 calls/day)
async function pollOTC(){
  const viaProxy=PROXY.td; if(!tdKey && !viaProxy) return;
  for(const it of board.items.filter(i=>i.otc)){
    try{ const p=new URLSearchParams({symbol:it.sym}); if(!viaProxy) p.set("apikey",tdKey);
      const r=await fetch((viaProxy?"/api/quote?":"https://api.twelvedata.com/quote?")+p); const q=await r.json();
      if(q.status==="error"||!q.close) continue; const s=S.get(it.key);
      if(q.previous_close) s.prev=+q.previous_close; if(q.high) s.high=+q.high; if(q.low) s.low=+q.low;
      if(+q.last_quote_at||+q.timestamp) s.asOf=(+q.last_quote_at||+q.timestamp)*1000;
      pushTick(s,+q.close);
    }catch(e){}
  }
}
function otcLoop(){ pollOTC(); setTimeout(otcLoop, localSession()==="regular"?120000:1800000); }
function startLive(){
  const needKeys=!hasAlp();
  $("banner").hidden=!needKeys || !board.items.some(i=>i.kind==="stock");
  if(needKeys){ clearTimeout(snapTimer); feed(board.items.some(i=>i.kind==="crypto")?"ok":"wait", board.items.some(i=>i.kind==="crypto")?"Crypto live":"Stocks need a key"); return; }
  feed("wait","Connecting"); snapFails=0; pollSnapshots();
}

// ---------- Adding and removing ----------
let addKind="stock";
document.querySelectorAll("#addForm .seg button").forEach(b=>b.addEventListener("click",()=>{
  addKind=b.dataset.kind; document.querySelectorAll("#addForm .seg button").forEach(x=>x.setAttribute("aria-pressed",x===b));
  $("addSym").placeholder = addKind==="crypto" ? "Coin name or ticker, e.g. Bitcoin" : "Name or ticker, e.g. Tesla"; $("addSym").focus(); symSearch(); }));

// ---------- Find a symbol by name ----------
// symbols.txt lists US stocks and ETFs as SYMBOL|Name|rank (rank 0-300 from market cap). It loads the first
// time the add box is used, and all matching runs in the browser, so typing costs no API calls.
let SYMS=null, symLoading=null, symHits=[], symActive=-1;
const BRANDS={google:["GOOGL","GOOG"],facebook:["META"],instagram:["META"],whatsapp:["META"],tsmc:["TSM"],"berkshire":["BRK.B"],chase:["JPM"],"j&j":["JNJ"],"p&g":["PG"],"coke":["KO"],"pepsi":["PEP"],"walmart":["WMT"],"costco":["COST"],"gold":["GLD"],"silver":["SLV"],"s&p 500":["SPY","VOO","IVV"],"sp500":["SPY","VOO","IVV"],"nasdaq":["QQQ"],"dow":["DIA"],"russell":["IWM"]};
const squash=s=>s.toLowerCase().replace(/[^a-z0-9&]/g,"");
function loadSyms(){
  if(SYMS||symLoading) return symLoading;
  symLoading=fetch("/symbols.txt").then(r=>r.ok?r.text():"").then(t=>{
    SYMS=t.split("\n").filter(Boolean).map(l=>{ const [sym,name,rk]=l.split("|"); const low=name.toLowerCase();
      return {sym,name,rank:+rk||0,kind:"stock",low,flat:squash(name),words:low.split(/[^a-z0-9&]+/).filter(Boolean)}; });
    for(const [sym,name] of Object.entries(COIN_NAMES)){ const low=name.toLowerCase();
      SYMS.push({sym,name,rank:280,kind:"crypto",low,flat:squash(name),words:low.split(/[^a-z0-9]+/).filter(Boolean)}); }
  }).catch(()=>{ SYMS=[]; });
  return symLoading;
}
function findSyms(raw){
  const q=raw.trim().toLowerCase().replace(/^\$/,""), Q=q.toUpperCase(), flat=squash(q), toks=q.split(/[^a-z0-9&]+/).filter(Boolean);
  if(!q||!SYMS) return [];
  const brand=BRANDS[q]||BRANDS[flat]||[];
  const out=[];
  for(const s of SYMS){
    let sc=0;
    if(s.sym===Q || s.sym===Q.replace(/[-/]USD$/,"")) sc=650;
    else if(q.length>=1 && s.sym.startsWith(Q)) sc=430-(s.sym.length-Q.length)*20;
    if(q.length>=2){
      let n=0;
      if(s.low.startsWith(q)||s.flat.startsWith(flat)) n=520;
      else if(toks.length && toks.every(t=>s.words.some(w=>w.startsWith(t)))) n=460;
      else if(flat.length>=4 && s.flat.includes(flat)) n=300;
      sc=Math.max(sc,n);
    }
    if(brand.includes(s.sym)) sc=Math.max(sc,700-brand.indexOf(s.sym));
    if(!sc) continue;
    sc+=s.rank + (s.kind===addKind?60:0);
    out.push([sc,s]);
  }
  out.sort((a,b)=>b[0]-a[0]); return out.slice(0,8).map(x=>x[1]);
}
function closeSyms(){ symHits=[]; symActive=-1; $("symList").hidden=true; $("symList").replaceChildren(); $("addSym").setAttribute("aria-expanded","false"); $("addSym").removeAttribute("aria-activedescendant"); }
function paintSyms(){
  const ul=$("symList"), inp=$("addSym");
  if(!symHits.length){ closeSyms(); return; }
  ul.replaceChildren(...symHits.map((s,i)=>{
    const li=document.createElement("li"); li.id="sym-opt-"+i; li.setAttribute("role","option"); li.setAttribute("aria-selected",i===symActive?"true":"false");
    const key=s.kind==="crypto"?s.sym+"/USD":s.sym;
    const a=document.createElement("span"); a.className="sl-sym"; a.textContent=s.sym;
    const b=document.createElement("span"); b.className="sl-name"; b.textContent=s.name;
    li.append(logoEl(key,s.sym),a,b);
    if(s.kind==="crypto"){ const t=document.createElement("span"); t.className="sl-tag"; t.textContent="Crypto"; li.append(t); }
    else if(itemByKey(key)){ const t=document.createElement("span"); t.className="sl-tag"; t.textContent="On board"; li.append(t); }
    li.addEventListener("mousedown",e=>{ e.preventDefault(); pickSym(i); });
    return li; }));
  ul.hidden=false; inp.setAttribute("aria-expanded","true");
  if(symActive>=0){ inp.setAttribute("aria-activedescendant","sym-opt-"+symActive); $("sym-opt-"+symActive)?.scrollIntoView({block:"nearest"}); }
  else inp.removeAttribute("aria-activedescendant");
}
let symTimer=null;
function symSearch(){
  clearTimeout(symTimer);
  symTimer=setTimeout(async()=>{
    const v=$("addSym").value; if(!v.trim()){ closeSyms(); return; }
    await loadSyms(); if($("addSym").value!==v) return;
    symHits=findSyms(v); symActive=-1; paintSyms();
  },90);
}
async function pickSym(i){
  const s=symHits[i]; if(!s) return;
  closeSyms(); $("addSym").value=s.sym;
  submitAdd(s.sym,s.kind);
}
$("addSym").addEventListener("input",symSearch);
$("addSym").addEventListener("focus",()=>{ loadSyms(); if($("addSym").value.trim()) symSearch(); });
$("addSym").addEventListener("blur",()=>setTimeout(closeSyms,120));
$("addSym").addEventListener("keydown",e=>{
  if($("symList").hidden||!symHits.length){ if(e.key==="ArrowDown"&&$("addSym").value.trim()) symSearch(); return; }
  if(e.key==="ArrowDown"){ e.preventDefault(); symActive=(symActive+1)%symHits.length; paintSyms(); }
  else if(e.key==="ArrowUp"){ e.preventDefault(); symActive=symActive<=0?symHits.length-1:symActive-1; paintSyms(); }
  else if(e.key==="Escape"){ e.preventDefault(); closeSyms(); }
  else if(e.key==="Tab"&&symActive>=0){ $("addSym").value=symHits[symActive].sym; closeSyms(); }
});
/** What Enter or "Add" should add: the highlighted match, an exact ticker, else the best name match. */
function chooseFromBox(){
  const v=$("addSym").value.trim(); if(!v) return null;
  if(SYMS && !symHits.length && v.length>=2) symHits=findSyms(v);
  if(symActive>=0 && symHits[symActive]) return symHits[symActive];
  const U=v.toUpperCase().replace(/^\$/,"").replace(/[-/]USD$/,"");
  const exact=symHits.find(s=>s.sym===U && s.kind===addKind) || symHits.find(s=>s.sym===U);
  if(exact) return exact;
  // Typed in capitals like a ticker (HGRAF): keep it as a ticker, so OTC and new listings still work.
  const typedTicker=/^\$?[A-Z0-9.]{1,10}$/.test(v) && (addKind==="crypto"?COIN:TICKER).test(U);
  if(symHits.length && !typedTicker) return symHits[0];
  return null;
}
function cleanName(n,sym){
  return String(n||sym).replace(/\s+(Class [A-Z]\s+)?(Common Stock|Ordinary Shares|Common Shares|Shares)(\s*,.*)?$/i,"")
    .replace(/\s+American Depositary Shares?.*$/i,"").trim().slice(0,80) || sym;
}
async function lookup(sym,kind){
  if(kind==="crypto"){
    const pair=sym+"/USD";
    if(useProxy()){ try{ const r=await fetch("/api/asset?symbol="+encodeURIComponent(pair)); if(r.ok){ const j=await r.json();
      if(j.assetClass==="crypto") return {name:COIN_NAMES[sym]||String(j.name||sym).replace(/\s*\/\s*US Dollar.*$/i,"").trim()||sym}; } }catch(e){} }
    const map=await fetchCryptoSnapshots([pair]);
    if(map&&map[pair]) return {name:COIN_NAMES[sym]||sym};
    if(map===null) throw new Error("Couldn't reach the crypto feed. Try again in a moment.");
    throw new Error(`No crypto found for ${sym}. Use the coin's ticker, like BTC or ETH.`);
  }
  if(useProxy()){
    const r=await fetch("/api/asset?symbol="+encodeURIComponent(sym)); let j={}; try{ j=await r.json(); }catch(e){}
    if(r.status===404||r.status===400) throw new Error(j.message||`No US stock or ETF found for ${sym}.`);
    if(r.ok){
      if(j.assetClass && j.assetClass!=="us_equity") throw new Error(`${sym} isn't a US stock or ETF. For crypto, switch to Crypto.`);
      if(j.status && j.status!=="active") throw new Error(`${sym} is no longer actively traded.`);
      return {name:cleanName(j.name,sym), otc:j.exchange==="OTC"};
    }
  } else if(ownAlp()){
    try{ const r=await fetch("https://paper-api.alpaca.markets/v2/assets/"+encodeURIComponent(sym),{headers:{"APCA-API-KEY-ID":alpId,"APCA-API-SECRET-KEY":alpSec}});
      if(r.status===404) throw Object.assign(new Error(`No US stock or ETF found for ${sym}.`),{final:true});
      if(r.ok){ const j=await r.json(); if(j.class!=="us_equity") throw Object.assign(new Error(`${sym} isn't a US stock or ETF.`),{final:true});
        return {name:cleanName(j.name,sym), otc:j.exchange==="OTC"}; }
    }catch(e){ if(e.final) throw e; }
  }
  if(hasAlp()){
    try{ const j=await alpGet("/v2/stocks/snapshots",{symbols:sym,feed:"iex"}); if((j.snapshots||j)[sym]) return {name:sym,otc:false}; }catch(e){}
    throw new Error(`Couldn't find ${sym}. Check the symbol and try again.`);
  }
  return {name:sym, otc:false, unchecked:true};
}
function addMsg(text,kind){ const m=$("addMsg"); m.textContent=text; m.className="addmsg"+(kind?" "+kind:""); }
function insertItem(item){
  board.items.push(item); ensureState(item.key,item.name,item.kind); makeCard(item);
}
async function addSymbol(raw,kind,cat){
  const sym=String(raw).trim().toUpperCase().replace(/^\$/,"").replace(/[-/]USD$/,"");
  const key=kind==="crypto"?sym+"/USD":sym;
  if(!sym) throw new Error(kind==="crypto"?"Type a coin name or ticker, like Bitcoin or BTC.":"Type a company name or ticker, like Tesla or TSLA.");
  if(kind==="crypto"? !COIN.test(sym) : !TICKER.test(sym)) throw new Error(`No match for "${String(raw).trim().slice(0,40)}". Try the ${kind==="crypto"?"coin":"company"} name or its ticker, like ${kind==="crypto"?"Bitcoin or BTC":"Tesla or TSLA"}.`);
  if(itemByKey(key)){ showCard(key); throw new Error(`${sym} is already on your board.`); }
  if(board.items.length>=MAX_ITEMS) throw new Error(`Your board holds up to ${MAX_ITEMS} items. Remove one first.`);
  const info=await lookup(sym,kind);
  if(itemByKey(key)) return;
  const item={key,sym,kind,name:info.name,otc:!!info.otc,cat:cat||null};
  insertItem(item); saveBoard();
  if(item.otc) pollOTC(); else if(kind==="crypto") pollCrypto(); else if(hasAlp()) pollSnapshots();
  startLive(); renderBoard(); showCard(key);
  return {item,info};
}
$("addForm").addEventListener("submit",async e=>{
  e.preventDefault();
  await loadSyms();
  const pick=chooseFromBox(); closeSyms();
  submitAdd(pick?pick.sym:$("addSym").value, pick?pick.kind:addKind);
});
async function submitAdd(sym,kind){
  $("addBtn").disabled=true; addMsg("Looking up "+(String(sym).trim().toUpperCase()||"symbol")+"…");
  try{ const res=await addSymbol(sym,kind,$("addCat").value);
    if(res){ $("addSym").value="";
      const coin=res.item.kind==="stock" && COIN_NAMES[res.item.sym];
      addMsg(res.info.unchecked?`Added ${res.item.sym}. Prices appear once a data key is connected.`
        : `Added ${res.item.name} (${res.item.sym}).`+(coin?` Looking for ${coin} itself? Switch to Crypto and add ${res.item.sym} there.`:""), coin?"":"ok"); }
  }catch(err){
    const alt=SYMS&&findSyms(String(sym))[0], U=String(sym).trim().toUpperCase();
    addMsg((err.message||"Couldn't add that. Try again.")+(alt&&alt.sym!==U?` Did you mean ${alt.name} (${alt.sym})?`+(itemByKey(alt.kind==="crypto"?alt.sym+"/USD":alt.sym)?" It's already on your board.":""):""),"err"); }
  finally{ $("addBtn").disabled=false; }
}
$("quick").innerHTML=QUICK.map(([s,k])=>`<button class="chip" type="button" data-sym="${s}" data-kind="${k}">+ ${s}<small>${k==="crypto"?"crypto":""}</small></button>`).join("");
$("quick").addEventListener("click",async e=>{
  const b=e.target.closest(".chip"); if(!b||b.disabled) return; b.disabled=true;
  try{ await addSymbol(b.dataset.sym,b.dataset.kind,null); toast("Added "+b.dataset.sym,"Keep adding, or use the box above for any ticker."); }
  catch(err){ toast("Couldn't add "+b.dataset.sym,err.message); b.disabled=false; }
});
function catIdFor(name){ let c=board.cats.find(x=>x.name===name); if(!c){ c={id:uid(),name}; board.cats.push(c); } return c.id; }
function afterBulkAdd(){ saveBoard(); renderBoard(); startLive(); pollCrypto(); pollOTC(); if(hasAlp()) pollSnapshots(); }
function loadStarter(){
  let n=0;
  STARTER.forEach(([sym,name,cat,otc])=>{ if(!itemByKey(sym)&&board.items.length<MAX_ITEMS){ insertItem({key:sym,sym,kind:"stock",name,otc:!!otc,cat:catIdFor(cat)}); n++; } });
  STARTER_CRYPTO.forEach(sym=>{ const key=sym+"/USD"; if(!itemByKey(key)&&board.items.length<MAX_ITEMS){ insertItem({key,sym,kind:"crypto",name:COIN_NAMES[sym],otc:false,cat:catIdFor("Crypto")}); n++; } });
  afterBulkAdd();
  toast(n?"Sample watchlist loaded":"Nothing new to add", n?`Added ${n} symbols. Remove anything you don't want, rename the categories, or drag cards around.`:"Everything in the sample watchlist is already on your board.");
}
$("starterBtn").addEventListener("click",loadStarter);

// ---------- Import a pasted list ----------
// A line counts only if every word on it looks like a ticker, so names such
// as "ASML Holding NV" or "Global X Copper Miners ETF" are ignored.
function parseList(text,coinsAsCrypto){
  const out=[], seen=new Set();
  for(const line of String(text).split(/\r?\n/)){
    const toks=line.trim().split(/[\s,;]+/).filter(Boolean).map(t=>t.replace(/^\$/,""));
    if(!toks.length || !toks.every(t=>TICKER.test(t)||/^[A-Z0-9]{1,10}[-/]USDT?$/.test(t))) continue;
    for(const t of toks){
      let sym=t, kind="stock"; const m=t.match(/^([A-Z0-9]{1,10})[-/]USDT?$/);
      if(m){ sym=m[1]; kind="crypto"; } else if(coinsAsCrypto && COIN_NAMES[t]) kind="crypto";
      const key=kind==="crypto"?sym+"/USD":sym;
      if(!seen.has(key)){ seen.add(key); out.push({sym,kind,key}); }
    }
  }
  return out;
}
function importMsg(t,k){ const m=$("importMsg"); m.textContent=t; m.className="msg"+(k?" "+k:""); }
async function importList(){
  const parsed=parseList($("importText").value,$("importCoins").checked);
  if(!parsed.length){ importMsg("No tickers found. Put each ticker on its own line, or separate them with commas.","err"); return; }
  const skipped=parsed.filter(i=>itemByKey(i.key)).length;
  let todo=parsed.filter(i=>!itemByKey(i.key));
  const room=MAX_ITEMS-board.items.length, overflow=Math.max(0,todo.length-room); todo=todo.slice(0,Math.max(0,room));
  if(!todo.length){ importMsg(skipped?"Everything in that list is already on your board.":`Your board is full (${MAX_ITEMS} items). Remove some first.`,"err"); return; }
  const useCats=$("importCats").checked, known=new Map(STARTER.map(r=>[r[0],r]));
  const results=new Array(todo.length), failed=[]; let done=0, next=0;
  $("importGo").disabled=true; importMsg(`Adding 0 of ${todo.length}…`);
  async function worker(){
    while(next<todo.length){
      const i=next++, t=todo[i];
      try{
        if(t.kind==="stock" && known.has(t.sym)){ const r=known.get(t.sym); results[i]={...t,name:r[1],otc:!!r[3],catName:useCats?r[2]:null}; }
        else if(t.kind==="crypto" && COIN_NAMES[t.sym]){ results[i]={...t,name:COIN_NAMES[t.sym],otc:false,catName:useCats?"Crypto":null}; }
        else { const info=await lookup(t.sym,t.kind); results[i]={...t,name:info.name,otc:!!info.otc,catName:useCats&&t.kind==="crypto"?"Crypto":null}; }
      }catch(e){ failed.push(t.sym); }
      importMsg(`Adding ${++done} of ${todo.length}…`);
    }
  }
  await Promise.all([worker(),worker(),worker(),worker()]);
  let added=0;
  results.forEach(r=>{ if(r && !itemByKey(r.key)){ insertItem({key:r.key,sym:r.sym,kind:r.kind,name:r.name,otc:r.otc,cat:r.catName?catIdFor(r.catName):null}); added++; } });
  afterBulkAdd(); $("importGo").disabled=false;
  const parts=[`Added ${added} symbol${added===1?"":"s"}.`];
  if(skipped) parts.push(`${skipped} already on your board.`);
  if(failed.length) parts.push(`Couldn't find: ${failed.join(", ")}.`);
  if(overflow) parts.push(`${overflow} left out because the board holds ${MAX_ITEMS} items.`);
  importMsg(parts.join(" "), added?"ok":"err");
  if(added){ $("importText").value=""; toast(`Imported ${added} symbol${added===1?"":"s"}`, failed.length?`Couldn't find ${failed.join(", ")}.`:"Drag cards to arrange them, or open Categories to rename groups."); }
}
function openImport(){ importMsg(""); openModal($("importDlg"),$("importText")); }
$("importBtn").addEventListener("click",openImport);
$("importBtn2").addEventListener("click",openImport);
$("importGo").addEventListener("click",importList);
$("starterBtn2").addEventListener("click",()=>{ closeModal($("importDlg")); loadStarter(); });
function removeItem(key){
  const idx=board.items.findIndex(i=>i.key===key); if(idx<0) return;
  const item=board.items[idx], alerts=board.alerts.filter(a=>a.key===key);
  if(cur.sym===key) closeModal($("sheet"));
  board.items.splice(idx,1); board.alerts=board.alerts.filter(a=>a.key!==key);
  cardEls[key]?.el.remove(); delete cardEls[key];
  if(!BENCH.some(b=>b.key===key)) S.delete(key);
  saveBoard(); renderBoard(); renderAlerts(); startLive();
  toast(`Removed ${item.sym}`, alerts.length?`Its ${alerts.length} alert${alerts.length>1?"s were":" was"} removed too.`:"", {actions:[{label:"Undo",fn:()=>{
    if(itemByKey(key)) return;
    board.items.splice(Math.min(idx,board.items.length),0,item); board.alerts.push(...alerts);
    ensureState(item.key,item.name,item.kind); makeCard(item); saveBoard(); renderBoard(); renderAlerts(); startLive(); pollCrypto(); pollOTC();
  }}]});
}
function showCard(key){
  const it=itemByKey(key); if(!it) return;
  let changed=false;
  if($("q").value){ $("q").value=""; changed=true; }
  if(filterCat!=="all" && filterCat!==(it.cat||"none")){ filterCat="all"; store.set("sw.filter",filterCat); changed=true; }
  if(changed) renderBoard();
  const e=cardEls[key]; if(!e) return;
  e.el.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"center"});
  e.el.classList.add("f-up"); setTimeout(()=>e.el.classList.remove("f-up"),900);
}

// ---------- Categories ----------
function renderCats(){
  const list=$("catList"); list.replaceChildren();
  board.cats.forEach(c=>{
    const row=document.createElement("div"); row.className="cat-row";
    const inp=document.createElement("input"); inp.className="field"; inp.value=c.name; inp.maxLength=40; inp.setAttribute("aria-label","Category name");
    const n=document.createElement("span"); n.className="n"; const cnt=board.items.filter(i=>i.cat===c.id).length; n.textContent=cnt+(cnt===1?" item":" items");
    const del=document.createElement("button"); del.type="button"; del.className="btn"; del.textContent="Delete";
    const commit=()=>{ const v=inp.value.trim(); if(!v){ inp.value=c.name; return; }
      if(v!==c.name){ if(board.cats.some(x=>x!==c&&x.name.toLowerCase()===v.toLowerCase())){ catMsg("You already have a category with that name.","err"); inp.value=c.name; return; }
        c.name=v; saveBoard(); renderBoard(); catMsg("Renamed to "+v+".","ok"); } };
    inp.addEventListener("change",commit); inp.addEventListener("keydown",e=>{ if(e.key==="Enter"){ e.preventDefault(); inp.blur(); } });
    del.addEventListener("click",()=>{ board.items.forEach(i=>{ if(i.cat===c.id) i.cat=null; }); board.cats=board.cats.filter(x=>x!==c);
      if(filterCat===c.id) filterCat="all"; saveBoard(); renderCats(); renderBoard(); catMsg(`Deleted ${c.name}.`+(cnt?` Its cards moved to Unsorted.`:""),"ok"); });
    row.append(inp,n,del); list.append(row);
  });
}
function catMsg(t,k){ const m=$("catMsg"); m.textContent=t; m.className="msg"+(k?" "+k:""); }
$("catForm").addEventListener("submit",e=>{ e.preventDefault();
  const v=$("catName").value.trim(); if(!v){ catMsg("Type a name for the category.","err"); return; }
  if(board.cats.some(c=>c.name.toLowerCase()===v.toLowerCase())){ catMsg("You already have a category with that name.","err"); return; }
  if(board.cats.length>=20){ catMsg("You can have up to 20 categories.","err"); return; }
  board.cats.push({id:uid(),name:v}); $("catName").value=""; saveBoard(); renderCats(); renderBoard(); catMsg(grouped()?`Added ${v}. Drag cards into it, or pick it when adding.`:`Added ${v}. Set a symbol's category in its detail view, or turn on Group by category to drag cards into it.`,"ok"); });
$("catsBtn").addEventListener("click",()=>{ catMsg(""); renderCats(); openModal($("catsDlg"),$("catName")); });

// ---------- Price alerts ----------
function activeAlerts(){ return board.alerts.filter(a=>!a.fired); }
function renderBells(){
  const on=new Set(activeAlerts().map(a=>a.key));
  Object.entries(cardEls).forEach(([k,e])=>e.bell.hidden=!on.has(k));
  const n=activeAlerts().length, fired=board.alerts.length-n; $("alertCount").hidden=!n; $("alertCount").textContent=n;
  $("alertsBtn").setAttribute("aria-label",`Price alerts: ${n} active${fired?`, ${fired} triggered`:""}`);
}
const symOf=key=>key.replace(/\/USD$/,"");
function alertRow(a,withSym){
  const li=document.createElement("li");
  const what=document.createElement("span"); what.className="what";
  if(withSym){ const s=document.createElement("button"); s.type="button"; s.className="sym-link"; s.textContent=symOf(a.key); s.addEventListener("click",()=>{ closeModal($("alertsDlg")); openSheet(a.key); }); what.append(s); }
  const d=document.createElement("span"); d.className="dir "+a.dir; d.textContent=a.dir==="above"?"Rises to":"Falls to";
  const p=document.createElement("span"); p.className="num"; p.textContent=fmtPx(a.price);
  const st=document.createElement("span"); st.className="state"+(a.fired?" fired":"");
  st.textContent=a.fired?`Triggered ${new Date(a.fired).toLocaleString("en-US",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})} at ${fmtPx(a.firedPx)}`:"Watching";
  what.append(d,p,st);
  const acts=document.createElement("span"); acts.className="acts";
  if(a.fired){ const re=document.createElement("button"); re.type="button"; re.className="btn small"; re.textContent="Turn back on";
    re.addEventListener("click",()=>{ const s=S.get(a.key);
      if(s?.price!=null && ((a.dir==="above"&&s.price>=a.price)||(a.dir==="below"&&s.price<=a.price))){ toast("Price is already past "+fmtPx(a.price),"Set a new level for this alert instead."); return; }
      a.fired=null; a.firedPx=null; saveBoard(); renderAlerts(); }); acts.append(re); }
  const rm=document.createElement("button"); rm.type="button"; rm.className="btn small"; rm.textContent="Delete";
  rm.addEventListener("click",()=>{ board.alerts=board.alerts.filter(x=>x!==a); saveBoard(); renderAlerts(); }); acts.append(rm);
  li.append(what,acts); return li;
}
function renderAlerts(){
  renderBells();
  if(cur.sym){ $("alList").replaceChildren(...board.alerts.filter(a=>a.key===cur.sym).sort((x,y)=>y.price-x.price).map(a=>alertRow(a,false))); }
  const all=[...board.alerts].sort((x,y)=>(!!x.fired-!!y.fired)||symOf(x.key).localeCompare(symOf(y.key))||y.price-x.price);
  $("allAlerts").replaceChildren(...all.map(a=>alertRow(a,true))); $("noAlerts").hidden=!!all.length;
  $("notifState").textContent = !("Notification" in window) ? "This browser can't show notifications, so alerts appear on the page only."
    : Notification.permission==="granted" ? "Browser notifications are on." : Notification.permission==="denied" ? "Browser notifications are blocked for this site, so alerts appear on the page only. You can allow them in your browser's site settings." : "Browser notifications turn on when you set your first alert.";
}
function alMsg(t,k){ const m=$("alMsg"); m.textContent=t; m.className="msg"+(k?" "+k:""); }
$("alForm").addEventListener("submit",async e=>{
  e.preventDefault(); const key=cur.sym; if(!key) return;
  const below=parsePrice($("alBelow").value), above=parsePrice($("alAbove").value), price=S.get(key)?.price;
  if($("alBelow").value.trim() && below==null || $("alAbove").value.trim() && above==null){ alMsg("Enter prices as numbers, like 95 or 102.50.","err"); return; }
  if(below==null && above==null){ alMsg("Enter a lower price, a higher price, or both.","err"); return; }
  if(price!=null){
    if(below!=null && below>=price){ alMsg(`The falls-to price must be below the current ${fmtPx(price)}.`,"err"); return; }
    if(above!=null && above<=price){ alMsg(`The rises-to price must be above the current ${fmtPx(price)}.`,"err"); return; }
  }
  if(board.alerts.length>=100){ alMsg("You can have up to 100 alerts. Delete some first.","err"); return; }
  const now=Date.now(), added=[];
  if(below!=null){ board.alerts.push({id:uid(),key,dir:"below",price:below,created:now,fired:null}); added.push("falls to "+fmtPx(below)); }
  if(above!=null){ board.alerts.push({id:uid(),key,dir:"above",price:above,created:now,fired:null}); added.push("rises to "+fmtPx(above)); }
  saveBoard(); $("alBelow").value=""; $("alAbove").value=""; renderAlerts();
  alMsg(`Alert set: ${symOf(key)} ${added.join(" or ")}.`+(PROXY.push&&!pushSub&&pushCapable()?" To get it even when this page is closed, turn on notifications in Alerts.":""),"ok");
  if("Notification" in window && Notification.permission==="default"){ try{ await Notification.requestPermission(); }catch(e){} renderAlerts(); }
});
let unseen=0, audioCtx=null;
function beep(){ try{ audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)(); const o=audioCtx.createOscillator(), g=audioCtx.createGain();
  o.frequency.value=880; g.gain.setValueAtTime(.0001,audioCtx.currentTime); g.gain.exponentialRampToValueAtTime(.15,audioCtx.currentTime+.02); g.gain.exponentialRampToValueAtTime(.0001,audioCtx.currentTime+.5);
  o.connect(g).connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime+.5); }catch(e){} }
function checkAlerts(s){
  if(!s.live||s.price==null) return;
  let hit=false;
  for(const a of board.alerts){
    if(a.key!==s.key||a.fired) continue;
    if((a.dir==="below"&&s.price<=a.price)||(a.dir==="above"&&s.price>=a.price)){
      a.fired=Date.now(); a.firedPx=s.price; hit=true;
      const sym=symOf(a.key), title=`${sym} ${a.dir==="above"?"rose to":"fell to"} ${fmtPx(a.price)}`, body=`Now ${fmtPx(s.price)}. Your alert has been turned off.`;
      toast(title,body,{kind:"alert",sticky:true,actions:[{label:"View",fn:()=>openSheet(a.key)}]});
      if("Notification" in window && Notification.permission==="granted"){
        // Same tag as the server's push for this alert, so the two never show twice
        if(swReg) swReg.showNotification(title,{body,tag:a.id,icon:"/icon-192.png",badge:"/favicon-32.png",data:{url:"/?open="+encodeURIComponent(a.key)}}).catch(()=>{});
        else try{ const n=new Notification("STOCK Watch: "+title,{body,tag:a.id}); n.onclick=()=>{ window.focus(); openSheet(a.key); }; }catch(e){} }
      beep();
      if(document.hidden){ unseen++; document.title=`(${unseen}) STOCK Watch`; }
    }
  }
  if(hit){ saveBoard(); renderAlerts(); }
}
document.addEventListener("visibilitychange",()=>{ if(document.hidden) return; unseen=0; document.title="STOCK Watch";
  // back in view: refresh now instead of waiting out the slower background interval
  if(hasAlp()) pollSnapshots(); cryptoLoop(); });
$("alertsBtn").addEventListener("click",()=>{ renderAlerts(); renderPush(); renderMail(); mailSync(); openModal($("alertsDlg")); });

// ---------- Notifications when the page is closed (Web Push) ----------
// The server keeps a copy of this browser's alerts and checks prices every minute.
// "var" because saveBoard() may run before this section during start-up.
var swReg=null, pushSub=null, pushSig=null, pushTimer=null;
const isIOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const isStandalone=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
const pushCapable=()=>"serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window;
// OTC symbols are priced by Twelve Data, which is too limited to check every minute, so they stay page-only
function serverAlerts(){ const otc=new Set(board.items.filter(i=>i.otc).map(i=>i.key));
  return activeAlerts().filter(a=>!otc.has(a.key)).map(a=>({id:a.id,key:a.key,dir:a.dir,price:a.price})); }
async function pushPost(action,payload){
  const r=await fetch("/api/push?do="+action,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload)});
  const j=await r.json().catch(()=>({})); if(!r.ok) throw Object.assign(new Error(j.message||"The server couldn't do that."),{status:r.status}); return j; }
function applyFired(list){ let changed=false;
  for(const f of list||[]){ const a=board.alerts.find(x=>x.id===f.id); if(a&&!a.fired){ a.fired=f.fired||Date.now(); a.firedPx=f.px??null; changed=true; } }
  if(changed){ saveBoard(); renderAlerts(); } }
function schedulePushSync(){ if(!pushSub) return; if(JSON.stringify(serverAlerts())===pushSig) return; clearTimeout(pushTimer); pushTimer=setTimeout(pushSync,800); }
async function pushSync(){ if(!pushSub) return; const alerts=serverAlerts();
  try{ const j=await pushPost("sync",{endpoint:pushSub.endpoint,alerts}); pushSig=JSON.stringify(alerts); applyFired(j.fired); }
  catch(e){ if(e.status===404){ await pushSub.unsubscribe().catch(()=>{}); pushSub=null; renderPush(); } } }
function pushMsg(t,k){ const m=$("pushMsg"); m.textContent=t||""; m.className="msg"+(k?" "+k:""); }
function renderPush(){
  const box=$("pushBox"), st=$("pushState"), on=$("pushOn"), test=$("pushTest"), off=$("pushOff");
  if(!onHttp||!PROXY.push){ box.hidden=true; return; }
  box.hidden=false; on.hidden=test.hidden=off.hidden=true;
  if(!pushCapable()){
    st.textContent = isIOS&&!isStandalone()
      ? "On iPhone and iPad, add STOCK Watch to your Home Screen first: tap Share, then Add to Home Screen, and open it from there. Then turn on notifications here."
      : "This browser can't receive notifications while the page is closed. Alerts still show while it's open.";
    return; }
  if(Notification.permission==="denied"){
    st.textContent=/Android/i.test(navigator.userAgent)
      ? "Notifications are blocked for this site. On Android: first allow your browser itself to show notifications (Settings, Apps, Chrome, Notifications), then allow them for this site (tap the icon left of the address, then Permissions, Notifications). Reload this page afterwards."
      : "Notifications are blocked for this site. Allow them in your browser's site settings (the icon left of the address), then reload this page.";
    return; }
  if(pushSub){ test.hidden=off.hidden=false;
    st.textContent="On for this device. Your alerts arrive even when STOCK Watch is closed: stocks during US trading hours (4 a.m. to 8 p.m. ET), crypto at any time. OTC stock alerts only show while the page is open."; }
  else { on.hidden=false; st.textContent="Get your price alerts on this device even when STOCK Watch is closed. Each device you want alerts on needs this turned on once."; }
}
function keyBytes(b64){ const s=atob(b64.replace(/-/g,"+").replace(/_/g,"/")+"===".slice((b64.length+3)%4)); return Uint8Array.from(s,c=>c.charCodeAt(0)); }
$("pushOn").addEventListener("click",async()=>{
  const b=$("pushOn"); b.disabled=true; pushMsg("");
  try{
    const perm=await Notification.requestPermission();
    if(perm!=="granted"){ pushMsg(perm==="denied"?"Notifications were blocked. Allow them in your browser's site settings to use this.":"Notifications weren't allowed, so nothing changed.","err"); renderPush(); return; }
    swReg=swReg||await navigator.serviceWorker.register("/sw.js"); await navigator.serviceWorker.ready;
    const {key}=await fetch("/api/push?do=key").then(r=>r.json());
    pushSub=await swReg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:keyBytes(key)});
    const alerts=serverAlerts(); const j=await pushPost("subscribe",{subscription:pushSub.toJSON(),alerts}); pushSig=JSON.stringify(alerts); applyFired(j.fired);
    renderPush(); await pushPost("test",{endpoint:pushSub.endpoint});
    pushMsg("Notifications are on. A test notification is on its way.","ok");
  }catch(e){ pushMsg("Couldn't turn on notifications: "+(e.message||e),"err"); }
  finally{ b.disabled=false; }
});
$("pushTest").addEventListener("click",async()=>{ pushMsg(""); try{ await pushPost("test",{endpoint:pushSub.endpoint}); pushMsg("Test sent. It should appear within a few seconds.","ok"); }catch(e){ pushMsg("Couldn't send a test: "+e.message,"err"); if(e.status===404){ pushSub=null; renderPush(); } } });
$("pushOff").addEventListener("click",async()=>{ try{ await pushPost("unsubscribe",{endpoint:pushSub.endpoint}); }catch(e){}
  await pushSub?.unsubscribe().catch(()=>{}); pushSub=null; pushSig=null; renderPush(); pushMsg("Turned off for this device. Alerts now show only while the page is open.","ok"); });
async function initPush(){
  if(!onHttp||!PROXY.push||!("serviceWorker" in navigator)){ renderPush(); return; }
  try{ swReg=await navigator.serviceWorker.register("/sw.js"); pushSub=await swReg.pushManager?.getSubscription()||null; }catch(e){}
  navigator.serviceWorker.addEventListener("message",e=>{
    if(e.data?.type==="alert-fired") pushSync();
    if(e.data?.type==="open"){ const k=new URL(e.data.url,location.href).searchParams.get("open"); if(k&&S.has(k)) openSheet(k); } });
  if(pushSub) pushSync();
  renderPush();
}

// ---------- Email alerts ----------
// The server keeps this browser's alerts under a private token and emails the address
// when a level is crossed, but only after the address is confirmed from its inbox.
var mail=null, mailSig=null, mailTimer=null;
const MAIL_KEY="sw.email.v1";
function saveMail(){ if(mail) store.set(MAIL_KEY,JSON.stringify(mail)); else store.del(MAIL_KEY); }
function mailMsg(t,k){ const m=$("mailMsg"); m.textContent=t||""; m.className="msg"+(k?" "+k:""); }
function scheduleMailSync(){ if(!mail?.token) return; if(JSON.stringify(serverAlerts())===mailSig) return; clearTimeout(mailTimer); mailTimer=setTimeout(mailSync,900); }
async function mailSync(){ if(!mail?.token) return; const alerts=serverAlerts();
  try{ const j=await pushPost("email-sync",{token:mail.token,alerts}); mailSig=JSON.stringify(alerts);
    if(j.confirmed!==mail.confirmed){ mail.confirmed=j.confirmed; saveMail(); renderMail(); } applyFired(j.fired); }
  catch(e){ if(e.status===404){ mail=null; mailSig=null; saveMail(); renderMail(); } } }
function renderMail(){
  const box=$("mailBox"); if(!onHttp||!PROXY.email){ box.hidden=true; return; }
  box.hidden=false; const st=$("mailState"), form=$("mailForm"), off=$("mailOff");
  if(mail?.confirmed){ form.hidden=true; off.hidden=false;
    st.textContent=`On. Alerts go to ${mail.email}: stocks during US trading hours (4 a.m. to 8 p.m. ET), crypto at any time. Each alert sends one email, then turns off.`; }
  else if(mail){ form.hidden=false; off.hidden=false; $("mailAddr").value=mail.email; $("mailGo").textContent="Send again";
    st.textContent=`Waiting for you to confirm ${mail.email}. Open the email from STOCK Watch and select "Confirm email alerts". Check your spam folder if you can't find it.`; }
  else { form.hidden=false; off.hidden=true; $("mailGo").textContent="Send confirmation";
    st.textContent="Get your price alerts by email, even when STOCK Watch is closed. We send a confirmation email first. Your address is used only for these alerts."; }
}
$("mailForm").addEventListener("submit",async e=>{ e.preventDefault(); const b=$("mailGo"), email=$("mailAddr").value.trim();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){ mailMsg("Enter a valid email address.","err"); return; }
  b.disabled=true; mailMsg("");
  try{ const alerts=serverAlerts(); const j=await pushPost("email-start",{email,alerts,token:mail?.token});
    mail={email:j.email,token:j.token,confirmed:!!j.confirmed}; mailSig=JSON.stringify(alerts); saveMail(); renderMail();
    mailMsg(j.confirmed?"Email alerts are already on for this address.":`Confirmation email sent to ${j.email}.`,"ok"); }
  catch(err){ mailMsg(err.message||"Couldn't send the confirmation email.","err"); }
  finally{ b.disabled=false; } });
$("mailOff").addEventListener("click",async()=>{ const t=mail?.token; try{ if(t) await pushPost("email-stop",{token:t}); }catch(e){}
  mail=null; mailSig=null; saveMail(); renderMail(); mailMsg("Email alerts are off. We won't email you again.","ok"); });
async function initMail(){
  try{ mail=JSON.parse(store.get(MAIL_KEY)||"null"); }catch(e){ mail=null; }
  if(mail&&!(mail.token&&mail.email)) mail=null;
  const q=new URLSearchParams(location.search), conf=q.get("email-confirm"), stop=q.get("email-stop");
  if(conf||stop) history.replaceState(null,"",location.pathname);
  if(conf&&PROXY.email){ try{ const j=await pushPost("email-confirm",{token:conf});
      if(mail?.token===conf){ mail.confirmed=true; saveMail(); }
      toast("Email alerts confirmed",`Price alerts will go to ${j.email}.`); }
    catch(e){ toast("Couldn't confirm email alerts",e.status===404?"This link has expired or the alerts were stopped. Sign up again in Alerts.":e.message,{kind:"alert"}); } }
  if(stop&&PROXY.email){ try{ await pushPost("email-stop",{token:stop}); }catch(e){}
    if(mail?.token===stop){ mail=null; saveMail(); }
    toast("Email alerts stopped","We won't email you again. You can turn them back on in Alerts."); }
  if(mail) mailSync();
  renderMail();
}

// ---------- Paper trading ----------
// A practice account in this browser: pretend cash, market orders that fill at the live
// price, average-cost positions, realized and unrealized gains. No server involved.
const PP_KEY="sw.paper.v1";
function ppFresh(start){ return {start,cash:start,positions:{},orders:[],realized:0,created:Date.now()}; }
let paper=(()=>{ try{ const p=JSON.parse(store.get(PP_KEY)||"null");
  if(p&&isFinite(p.cash)&&p.positions&&Array.isArray(p.orders)) return {...ppFresh(+p.start||100000),...p,orders:p.orders.slice(-500)}; }catch(e){} return ppFresh(100000); })();
const savePaper=()=>store.set(PP_KEY,JSON.stringify(paper));
let ptSide="buy";
const ppMoney=v=>(v<0?"−":"")+"$"+Math.abs(v).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
const ppQty=q=>(+q.toFixed(6)).toLocaleString("en-US",{maximumFractionDigits:6});
const ppSigned=v=>(v>0?"+":"")+ppMoney(v);
const ppPct=v=>(v>0?"+":v<0?"−":"")+Math.abs(v).toFixed(2)+"%";
const ppPx=key=>{ const s=S.get(key); return s&&s.price!=null&&isFinite(s.price)?s.price:null; };
function ppTotals(){
  let invested=0, cost=0;
  for(const [k,pos] of Object.entries(paper.positions)){ const px=ppPx(k)??pos.avg; invested+=pos.qty*px; cost+=pos.qty*pos.avg; }
  const equity=paper.cash+invested;
  return {equity,invested,unreal:invested-cost,total:equity-paper.start};
}
function ppOrder(key,side,qty){
  const px=ppPx(key), it=itemByKey(key);
  if(px==null) throw new Error("There's no live price for this symbol yet. Try again in a moment.");
  if(!(qty>0)||!isFinite(qty)) throw new Error("Type a quantity greater than zero.");
  qty=+qty.toFixed(6);
  const pos=paper.positions[key]||{qty:0,avg:0};
  if(side==="buy"){
    const total=qty*px; if(total>paper.cash+1e-6) throw new Error(`That costs ${ppMoney(total)}, but you have ${ppMoney(paper.cash)} in cash.`);
    pos.avg=(pos.qty*pos.avg+total)/(pos.qty+qty); pos.qty=+(pos.qty+qty).toFixed(6); paper.cash-=total; paper.positions[key]=pos;
  } else {
    if(qty>pos.qty+1e-9) throw new Error(pos.qty?`You own ${ppQty(pos.qty)}, so you can't sell ${ppQty(qty)}.`:"You don't own any of this yet.");
    paper.realized+=qty*(px-pos.avg); paper.cash+=qty*px; pos.qty=+(pos.qty-qty).toFixed(6);
    if(pos.qty<=1e-9) delete paper.positions[key]; else paper.positions[key]=pos;
  }
  paper.cash=+paper.cash.toFixed(6);
  const o={id:uid(),t:Date.now(),key,sym:it?.sym||symOf(key),side,qty,px}; paper.orders.push(o); if(paper.orders.length>500) paper.orders.shift();
  savePaper(); return o;
}
// Detail view panel
function updateTrade(){
  if(!cur.sym) return; const key=cur.sym, pos=paper.positions[key], px=ppPx(key);
  $("ptSide").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.s===ptSide)));
  $("ptGo").textContent=(ptSide==="buy"?"Buy ":"Sell ")+symOf(key);
  $("ptPos").textContent = pos
    ? `You own ${ppQty(pos.qty)} at an average of ${fmtPx(pos.avg)}${px!=null?`, now worth ${ppMoney(pos.qty*px)} (${ppSigned(pos.qty*(px-pos.avg))})`:""}. Cash: ${ppMoney(paper.cash)}.`
    : `You don't own any yet. Cash: ${ppMoney(paper.cash)}.`;
  const q=+$("ptQty").value;
  $("ptEst").textContent = q>0&&px!=null ? `About ${ppMoney(q*px)} at ${fmtPx(px)}${ptSide==="buy"&&q*px>paper.cash?" (more than your cash)":""}.` : px==null?"Waiting for a live price.":"";
}
$("ptSide").addEventListener("click",e=>{ const b=e.target.closest("button"); if(!b) return; ptSide=b.dataset.s; $("ptMsg").textContent=""; updateTrade(); });
$("ptQty").addEventListener("input",updateTrade);
$("ptMax").addEventListener("click",()=>{ const px=ppPx(cur.sym); if(px==null) return;
  const max=ptSide==="buy"?Math.floor(paper.cash/px*1e6)/1e6:(paper.positions[cur.sym]?.qty||0);
  $("ptQty").value=max>0?String(+max.toFixed(6)):""; updateTrade(); });
$("ptForm").addEventListener("submit",e=>{ e.preventDefault(); const m=$("ptMsg");
  try{ const o=ppOrder(cur.sym,ptSide,+$("ptQty").value);
    m.className="msg ok"; m.textContent=`${o.side==="buy"?"Bought":"Sold"} ${ppQty(o.qty)} ${o.sym} at ${fmtPx(o.px)} (${ppMoney(o.qty*o.px)}).`;
    $("ptQty").value=""; updateTrade(); if(boardView==="paper") renderPaper(); }
  catch(err){ m.className="msg err"; m.textContent=err.message; } });
// Board view
function renderPaper(){
  if(boardView!=="paper") return;
  const t=ppTotals(), cls=v=>v>0?"up":v<0?"dn":"";
  const box=(label,val,c)=>{ const d=document.createElement("div"); const sp=document.createElement("span"); sp.textContent=label; const b=document.createElement("b"); b.textContent=val; if(c) b.className=c; d.append(sp,b); return d; };
  $("ppSum").replaceChildren(
    box("Account value",ppMoney(t.equity)),
    box("Cash",ppMoney(paper.cash)),
    box("Invested",ppMoney(t.invested)),
    box(`Total gain since start (${ppMoney(paper.start)})`,`${ppSigned(t.total)} · ${ppPct(t.total/paper.start*100)}`,cls(t.total)),
    box("Open positions",ppSigned(t.unreal),cls(t.unreal)),
    box("Closed trades",ppSigned(paper.realized),cls(paper.realized)));
  const keys=Object.keys(paper.positions);
  if(!keys.length){ const p=document.createElement("p"); p.className="pp-empty"; p.textContent="No positions yet. Open a symbol on your board and use Paper trade to buy your first shares."; $("ppPos").replaceChildren(p); }
  else {
    const tb=document.createElement("table"); tb.className="pp-pos";
    tb.innerHTML="<thead><tr><th>Symbol</th><th>Quantity</th><th>Average cost</th><th>Price</th><th>Value</th><th>Gain</th><th>Gain %</th><th>Share of account</th></tr></thead>";
    const body=document.createElement("tbody");
    keys.map(k=>{ const pos=paper.positions[k], px=ppPx(k); return {k,pos,px,val:pos.qty*(px??pos.avg)}; }).sort((a,b)=>b.val-a.val).forEach(({k,pos,px,val})=>{
      const it=itemByKey(k), tr=document.createElement("tr"), g=px!=null?pos.qty*(px-pos.avg):null;
      const td=(txt,c)=>{ const d=document.createElement("td"); d.textContent=txt; if(c) d.className=c; tr.append(d); };
      const who=document.createElement("td"); const w=document.createElement("div"); w.className="who"; const nm=document.createElement("div");
      const b=document.createElement("b"); b.textContent=symOf(k); const sm=document.createElement("small"); sm.textContent=it?it.name:"Not on your board (no live price)"; nm.append(b,sm);
      w.append(logoEl(k,symOf(k)),nm); who.append(w); tr.append(who);
      td(ppQty(pos.qty)); td(fmtPx(pos.avg)); td(px!=null?fmtPx(px):"—"); td(ppMoney(val));
      td(g==null?"—":ppSigned(g),g==null?"":cls(g)); td(g==null?"—":ppPct((px/pos.avg-1)*100),g==null?"":cls(g)); td((val/t.equity*100).toFixed(1)+"%");
      if(it) tr.addEventListener("click",()=>openSheet(k));
      body.append(tr); });
    tb.append(body); $("ppPos").replaceChildren(tb);
  }
  const list=paper.orders.slice(-50).reverse();
  if(!list.length){ const p=document.createElement("p"); p.className="pp-empty"; p.textContent="Your orders will show here."; $("ppOrders").replaceChildren(p); }
  else {
    const tb=document.createElement("table"); tb.className="pp-pos trades";
    tb.innerHTML="<thead><tr><th>When</th><th>Symbol</th><th>Side</th><th>Quantity</th><th>Price</th><th>Total</th></tr></thead>";
    const body=document.createElement("tbody");
    list.forEach(o=>{ const tr=document.createElement("tr"); const td=(txt,c)=>{ const d=document.createElement("td"); d.textContent=txt; if(c) d.className=c; tr.append(d); };
      td(new Date(o.t).toLocaleString("en-US",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})); td(o.sym); td(o.side==="buy"?"Buy":"Sell","side "+o.side);
      td(ppQty(o.qty)); td(fmtPx(o.px)); td(ppMoney(o.qty*o.px)); body.append(tr); });
    tb.append(body); $("ppOrders").replaceChildren(tb);
  }
  $("ppStart").value=String(paper.start);
}
$("ppReset").addEventListener("click",()=>{
  const start=+$("ppStart").value, m=$("ppMsg");
  if($("ppReset").dataset.armed!=="1"){ $("ppReset").dataset.armed="1"; $("ppReset").textContent="Tap again to erase and start over";
    m.className="msg"; m.textContent=`This erases your positions and orders and starts again with ${ppMoney(start)}.`;
    setTimeout(()=>{ $("ppReset").dataset.armed=""; $("ppReset").textContent="Start over"; },5000); return; }
  paper=ppFresh(start); savePaper(); $("ppReset").dataset.armed=""; $("ppReset").textContent="Start over";
  m.className="msg ok"; m.textContent=`New practice account with ${ppMoney(start)}.`; renderPaper(); });
setInterval(()=>{ if(!document.hidden){ if(boardView==="paper") renderPaper(); if(!$("sheet").hidden) updateTrade(); } },5000);

// ---------- Heatmap ----------
// Every symbol on the board (or a chosen set) as a tile: size by holding value or equal,
// colour by the change over the chosen period. 1D uses live prices; longer periods use the
// close on the period's start date from /api/history, against the live price (or the end
// date's close for a custom range).
const HM_KEY="sw.heat";
const hm=Object.assign({period:"1D",from:"",to:"",scope:"all",picks:[],size:"equal"},(()=>{ try{ return JSON.parse(store.get(HM_KEY)||"{}"); }catch(e){ return {}; } })());
let boardView=["heat","paper"].includes(store.get("sw.boardview"))?store.get("sw.boardview"):"cards";
const HMCACHE=new Map(); let hmData=null, hmReq=0, hmTiles=[], hmTipKey=null;
const saveHm=()=>store.set(HM_KEY,JSON.stringify(hm));
const ymd=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const niceDate=s=>new Date(s+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"});
function hmRange(){
  if(hm.period==="custom") return hm.from?{start:hm.from,end:hm.to&&hm.to<ymd(new Date())?hm.to:""}:null;
  const d=new Date();
  switch(hm.period){
    case "5D": d.setDate(d.getDate()-7); break;
    case "1M": d.setMonth(d.getMonth()-1); break;
    case "3M": d.setMonth(d.getMonth()-3); break;
    case "6M": d.setMonth(d.getMonth()-6); break;
    case "YTD": d.setMonth(0,0); break;          // Dec 31 of last year
    case "1Y": d.setFullYear(d.getFullYear()-1); break;
    case "5Y": d.setFullYear(d.getFullYear()-5); break;
    default: return null;                          // 1D: live data only
  }
  return {start:ymd(d)<"2016-01-04"?"2016-01-04":ymd(d),end:""};
}
// Colour scale: how big a move counts as "deep red/green" grows with the period
function hmScale(){ const r=hmRange(); if(!r) return 3;
  const days=((r.end?Date.parse(r.end):Date.now())-Date.parse(r.start))/864e5;
  return days<=8?5:days<=40?10:days<=100?15:days<=200?20:days<=400?30:days<=1200?60:100; }
const DARK_NEUTRAL=[59,68,86], LIGHT_NEUTRAL=[201,206,216];
const NEG=[[229,104,111],[206,48,58]], POS=[[70,178,122],[16,146,82]];
function hmColor(p,scale){
  const neutral=effectiveTheme()==="dark"?DARK_NEUTRAL:LIGHT_NEUTRAL;
  if(p==null) return {bg:`rgb(${neutral})`,light:effectiveTheme()!=="dark"};
  const t=Math.max(-1,Math.min(1,p/scale)), a=Math.abs(t), [soft,deep]=t<0?NEG:POS;
  const mix=(x,y,k)=>x.map((v,i)=>Math.round(v+(y[i]-v)*k));
  const c=a<.5?mix(neutral,soft,a/.5):mix(soft,deep,(a-.5)/.5);
  const lum=(.299*c[0]+.587*c[1]+.114*c[2]);
  return {bg:`rgb(${c})`,light:lum>170};
}
function hmItems(){
  let list=board.items;
  if(hm.scope==="pick") list=list.filter(i=>hm.picks.includes(i.key));
  else if(hm.scope.startsWith("cat:")){ const id=hm.scope.slice(4)||null; list=list.filter(i=>(i.cat||null)===(id==="none"?null:id)); }
  return list;
}
function renderHmControls(){
  $("hmPeriod").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.p===hm.period)));
  $("hmSize").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.s===hm.size)));
  $("hmCustom").hidden=hm.period!=="custom";
  $("hmTo").max=$("hmFrom").max=ymd(new Date()); $("hmFrom").value=hm.from; $("hmTo").value=hm.to;
  const sel=$("hmScope"), opts=[["all","Whole board"]];
  if(board.cats.length) sections().forEach(c=>{ if(board.items.some(i=>(i.cat||null)===c.id)) opts.push(["cat:"+(c.id??"none"),c.name]); });
  opts.push(["pick","Choose symbols…"]);
  if(!opts.some(o=>o[0]===hm.scope)) hm.scope="all";
  sel.replaceChildren(...opts.map(([v,t])=>{ const o=document.createElement("option"); o.value=v; o.textContent=t; return o; })); sel.value=hm.scope;
  const pick=$("hmPick"); pick.hidden=hm.scope!=="pick";
  if(hm.scope==="pick") pick.replaceChildren(...board.items.map(i=>{ const b=document.createElement("button"); b.type="button"; b.className="chip"; b.textContent=i.sym;
    b.setAttribute("aria-pressed",String(hm.picks.includes(i.key)));
    b.onclick=()=>{ hm.picks=hm.picks.includes(i.key)?hm.picks.filter(k=>k!==i.key):[...hm.picks,i.key]; saveHm(); renderHmControls(); hmRefresh(); }; return b; }));
}
async function hmFetch(){
  const r=hmRange(); if(!r){ hmData=null; return; }
  const keys=hmItems().filter(i=>!i.otc).map(i=>i.key).sort();
  const ck=`${r.start}|${r.end}|${keys.join(",")}`, hit=HMCACHE.get(ck);
  if(hit&&Date.now()-hit.at<10*60e3){ hmData=hit.data; return; }
  const id=++hmReq; hmData={loading:true};
  hmMsg("Loading prices for this period…");
  if(!onHttp||!PROXY.alpaca&&keys.some(k=>!k.includes("/"))){ hmData={error:"Longer periods need the hosted site's data connection."}; return; }
  const stocks=keys.filter(k=>!k.includes("/")), coins=keys.filter(k=>k.includes("/")), chunks=[];
  for(let i=0;i<stocks.length;i+=80) chunks.push(stocks.slice(i,i+80));
  for(let i=0;i<coins.length;i+=40) chunks.push(coins.slice(i,i+40));
  try{
    const parts=await Promise.all(chunks.map(c=>fetch("/api/history?"+new URLSearchParams({symbols:c.join(","),start:r.start,...(r.end?{end:r.end}:{})})).then(async res=>{
      const j=await res.json().catch(()=>({})); if(!res.ok) throw new Error(j.message||"Couldn't load this period."); return j; })));
    if(id!==hmReq) return;
    hmData=Object.assign({},...parts); HMCACHE.set(ck,{at:Date.now(),data:hmData});
  }catch(e){ if(id===hmReq) hmData={error:e.message}; }
}
// Reference and end price for one symbol in the current period
function hmPoint(it){
  const s=S.get(it.key);
  if(hm.period==="1D") return s&&s.price!=null&&s.prev? {ref:s.prev,end:s.price,refLbl:"Previous close",endLbl:"Now"} : null;
  if(it.otc||!hmData||hmData.loading||hmData.error) return null;
  const d=hmData[it.key]; if(!d?.start) return null;
  const r=hmRange();
  if(r.end){ if(!d.end) return null; return {ref:d.start.c,end:d.end.c,refLbl:"Close "+niceDate(d.start.d),endLbl:"Close "+niceDate(d.end.d)}; }
  if(s?.price==null) return null;
  return {ref:d.start.c,end:s.price,refLbl:"Close "+niceDate(d.start.d),endLbl:"Now"};
}
// Squarified treemap (Bruls et al.): rows of tiles that stay close to square
function squarify(nodes,x,y,w,h){
  const total=nodes.reduce((a,n)=>a+n.w,0), out=[]; if(!total||w<=0||h<=0) return out;
  const vals=nodes.map(n=>n.w*w*h/total); let rect={x,y,w,h}, row=[];
  const worst=(r,side)=>{ const sum=r.reduce((a,i)=>a+vals[i],0), mx=Math.max(...r.map(i=>vals[i])), mn=Math.min(...r.map(i=>vals[i]));
    return Math.max(side*side*mx/(sum*sum),(sum*sum)/(side*side*mn)); };
  const flush=()=>{ const sum=row.reduce((a,i)=>a+vals[i],0); if(!sum) return;
    if(rect.w>=rect.h){ const cw=sum/rect.h; let yy=rect.y; row.forEach(i=>{ const hh=vals[i]/cw; out.push({n:nodes[i],x:rect.x,y:yy,w:cw,h:hh}); yy+=hh; }); rect={x:rect.x+cw,y:rect.y,w:rect.w-cw,h:rect.h}; }
    else { const rh=sum/rect.w; let xx=rect.x; row.forEach(i=>{ const ww=vals[i]/rh; out.push({n:nodes[i],x:xx,y:rect.y,w:ww,h:rh}); xx+=ww; }); rect={x:rect.x,y:rect.y+rh,w:rect.w,h:rect.h-rh}; }
    row=[]; };
  for(let i=0;i<vals.length;){ const side=Math.min(rect.w,rect.h);
    if(!row.length||worst([...row,i],side)<=worst(row,side)){ row.push(i); i++; } else flush(); }
  flush(); return out;
}
function hmMsg(t){ const m=document.createElement("div"); m.className="hm-msg"; m.textContent=t; const map=$("hmMap"); map.style.height="220px"; map.replaceChildren(m); $("hmTip").hidden=true; }
// Build tiles (positions); hmPaint() fills colours and numbers and runs again as prices move
function hmLayout(){
  if(boardView!=="heat") return;
  const map=$("hmMap"), items=hmItems(); hmTiles=[]; $("hmTip").hidden=true; hmTipKey=null;
  if(hm.scope==="pick"&&!items.length){ hmMsg("Choose the symbols to include, above."); hmSummary([]); return; }
  if(!items.length){ hmMsg("Nothing to show here yet."); hmSummary([]); return; }
  if(hmData?.loading){ hmMsg("Loading prices for this period…"); return; }
  if(hmData?.error){ hmMsg(hmData.error); hmSummary([]); return; }
  if(hm.period==="custom"&&!hmRange()){ hmMsg("Pick a start date (and an end date if you like), then press Show."); hmSummary([]); return; }
  let nodes=items.map(it=>({it,w:1}));
  let note="";
  if(hm.size==="hold"){
    const held=nodes.filter(n=>n.it.shares>0);
    if(!held.length) note="Add the shares you own in each symbol's detail view (tap a card, then Your holding) to size tiles by holding. Showing equal sizes for now.";
    else { const skipped=nodes.length-held.length; nodes=held.map(n=>{ const s=S.get(n.it.key); return {...n,w:Math.max(n.it.shares*(s?.price||0),1e-9)}; });
      if(skipped) note=`${skipped} symbol${skipped>1?"s":""} without shares entered ${skipped>1?"are":"is"} left out of this view.`; }
  }
  if(!note&&items.some(i=>i.otc)&&hm.period!=="1D") note="OTC stocks show grey for periods longer than 1D.";
  $("hmNote").textContent=note;
  const W=map.clientWidth||600, H=Math.round(W<560?Math.max(420,W*1.3):Math.min(640,Math.max(380,W*.52)));
  map.style.height=H+"px";
  // Group by category when showing the whole board and there's more than one category
  const groups=[]; if(hm.scope==="all"&&grouped()){ for(const sec of sections()){ const g=nodes.filter(n=>(n.it.cat||null)===sec.id); if(g.length) groups.push({name:sec.name,nodes:g,w:g.reduce((a,n)=>a+n.w,0)}); } }
  else groups.push({name:"",nodes,w:nodes.reduce((a,n)=>a+n.w,0)});
  groups.sort((a,b)=>b.w-a.w); groups.forEach(g=>g.nodes.sort((a,b)=>b.w-a.w));
  const frag=document.createDocumentFragment();
  const labelled=groups.length>1;
  for(const gr of squarify(groups,0,0,W,H)){
    const g=gr.n, top=labelled&&gr.h>60&&gr.w>70?18:0;
    if(top){ const el=document.createElement("div"); el.className="hm-group"; Object.assign(el.style,{left:gr.x+"px",top:gr.y+"px",width:gr.w+"px",height:gr.h+"px"});
      const sp=document.createElement("span"); sp.textContent=g.name; el.append(sp); frag.append(el); }
    for(const t of squarify(g.nodes,gr.x,gr.y+top,gr.w,gr.h-top)){
      const it=t.n.it, el=document.createElement("button"); el.type="button"; el.className="hm-tile";
      Object.assign(el.style,{left:t.x+"px",top:t.y+"px",width:t.w+"px",height:t.h+"px"});
      const m=Math.min(t.w,t.h), big=t.w>=70&&t.h>=78, mid=t.w>=38&&t.h>=30;
      if(big){ const lg=logoEl(it.key,it.sym); const sz=Math.round(Math.min(44,Math.max(22,m*.24))); lg.style.width=lg.style.height=sz+"px"; lg.style.fontSize=Math.round(sz*.34)+"px"; el.append(lg); }
      const sym=document.createElement("span"); sym.className="s"; sym.textContent=it.sym; sym.style.fontSize=Math.round(Math.max(10,Math.min(28,m/(big?4.6:3.4))))+"px";
      const pc=document.createElement("span"); pc.className="p"; pc.style.fontSize=Math.round(Math.max(9,Math.min(20,m/(big?6.4:4.8))))+"px";
      if(mid) el.append(sym,pc);
      el.setAttribute("aria-label",it.sym);
      el.addEventListener("pointerenter",e=>{ if(e.pointerType==="mouse") hmTip(it.key,el,e); });
      el.addEventListener("pointermove",e=>{ if(e.pointerType==="mouse") hmTipMove(e); });
      el.addEventListener("pointerleave",e=>{ if(e.pointerType==="mouse"){ $("hmTip").hidden=true; hmTipKey=null; } });
      el.addEventListener("focus",()=>hmTip(it.key,el,null));
      el.addEventListener("blur",()=>{ if(!$("hmTip").classList.contains("touch")){ $("hmTip").hidden=true; hmTipKey=null; } });
      el.addEventListener("click",e=>{
        // Mouse: open details. Touch: first tap shows the card, second tap (or its button) opens details
        if(e.pointerType==="mouse"||e.detail===0&&!matchMedia("(hover:none)").matches){ openSheet(it.key); return; }
        if(hmTipKey===it.key&&$("hmTip").classList.contains("touch")) { openSheet(it.key); return; }
        hmTip(it.key,el,null,true);
      });
      hmTiles.push({key:it.key,el,sym,pc,it,big,mid}); frag.append(el);
    }
  }
  map.replaceChildren(frag); hmPaint();
}
function hmPaint(){
  if(boardView!=="heat"||!hmTiles.length) return;
  const scale=hmScale(), pts=[];
  for(const t of hmTiles){
    const p=hmPoint(t.it), chg=p?(p.end/p.ref-1)*100:null, c=hmColor(chg,scale);
    t.el.style.background=c.bg; t.el.classList.toggle("light",c.light);
    t.pc.textContent=chg==null?"—":(chg>0?"+":chg<0?"−":"")+Math.abs(chg).toFixed(2)+"%";
    t.el.setAttribute("aria-label",`${t.it.sym} ${t.pc.textContent}`);
    pts.push({it:t.it,p,chg});
  }
  hmSummary(pts);
  const neg=hmColor(-scale,scale).bg, mid=hmColor(0,scale).bg, pos=hmColor(scale,scale).bg;
  $("hmGrad").style.background=`linear-gradient(90deg,${neg},${mid},${pos})`; $("hmLo").textContent="−"+scale+"%"; $("hmHi").textContent="+"+scale+"%";
  if(hmTipKey&&!$("hmTip").hidden) hmTipFill(hmTipKey);
}
const PERIOD_LBL={"1D":"Today","5D":"Past 5 days","1M":"Past month","3M":"Past 3 months","6M":"Past 6 months","YTD":"Year to date","1Y":"Past year","5Y":"Past 5 years"};
function hmSummary(pts){
  const el=$("hmSum"); const have=pts.filter(x=>x.chg!=null);
  if(!have.length){ el.textContent=""; return; }
  const r=hmRange(); const lbl=hm.period==="custom"&&r?`${niceDate(r.start)} to ${r.end?niceDate(r.end):"now"}`:PERIOD_LBL[hm.period];
  const up=have.filter(x=>x.chg>0).length, dn=have.filter(x=>x.chg<0).length;
  const held=have.filter(x=>x.it.shares>0);
  let avg, how;
  if(hm.size==="hold"&&held.length){ const v0=held.reduce((a,x)=>a+x.it.shares*x.p.ref,0), v1=held.reduce((a,x)=>a+x.it.shares*x.p.end,0); avg=(v1/v0-1)*100; how=`your holdings ${v1-v0>=0?"gained":"lost"} ${fmtPx(Math.abs(v1-v0))}, now worth ${fmtPx(v1)}`; }
  else { avg=have.reduce((a,x)=>a+x.chg,0)/have.length; how="average of the tiles shown"; }
  const sign=avg>0?"+":avg<0?"−":"";
  el.innerHTML=""; const b=document.createElement("b"); b.textContent=lbl+": ";
  const v=document.createElement("b"); v.className=avg>0?"up":avg<0?"dn":""; v.textContent=sign+Math.abs(avg).toFixed(2)+"%";
  el.append(b,v,document.createTextNode(` (${how}). ${up} up, ${dn} down.`));
}
function hmTipFill(key){
  const t=hmTiles.find(x=>x.key===key); if(!t) return; const it=t.it, p=hmPoint(it), tip=$("hmTip");
  const hd=document.createElement("div"); hd.className="hd"; const nm=document.createElement("div");
  const b=document.createElement("b"); b.textContent=it.sym; const sm=document.createElement("small"); sm.textContent=it.name; nm.append(b,sm);
  hd.append(logoEl(it.key,it.sym),nm);
  const dl=document.createElement("dl"); const row=(k,v,cls)=>{ const dt=document.createElement("dt"); dt.textContent=k; const dd=document.createElement("dd"); dd.textContent=v; if(cls) dd.className=cls; dl.append(dt,dd); };
  if(p){ const chg=(p.end/p.ref-1)*100;
    row(p.refLbl,fmtPx(p.ref)); row(p.endLbl,fmtPx(p.end));
    row("Change",(chg>0?"+":chg<0?"−":"")+fmtPx(Math.abs(p.end-p.ref)).replace("$","$")+"  "+(chg>0?"+":chg<0?"−":"")+Math.abs(chg).toFixed(2)+"%",chg>0?"up":chg<0?"dn":"");
    if(it.shares>0) row("Your holding",`${it.shares} × ${fmtPx(p.end)} = ${fmtPx(it.shares*p.end)}`);
  } else row("Change", it.otc&&hm.period!=="1D"?"No data for this period (OTC)":"Waiting for prices");
  dl.querySelectorAll("dd.up").forEach(d=>d.style.color="var(--up)"); dl.querySelectorAll("dd.dn").forEach(d=>d.style.color="var(--down)");
  tip.replaceChildren(hd,dl);
  if(tip.classList.contains("touch")){ const btn=document.createElement("button"); btn.type="button"; btn.className="btn small primary"; btn.textContent="Open details"; btn.onclick=()=>openSheet(key); tip.append(btn); }
}
function hmTip(key,el,e,touch){
  const tip=$("hmTip"); hmTipKey=key; tip.classList.toggle("touch",!!touch); hmTiles.forEach(t=>t.el.classList.toggle("on",t.key===key&&!!touch));
  hmTipFill(key); tip.hidden=false;
  if(e) hmTipMove(e); else { const box=$("hmMap").getBoundingClientRect(), r=el.getBoundingClientRect(); hmPlace(r.left-box.left+r.width/2, r.top-box.top+r.height/2); }
}
function hmTipMove(e){ const box=$("hmMap").getBoundingClientRect(); hmPlace(e.clientX-box.left+16,e.clientY-box.top+16); }
function hmPlace(x,y){ const tip=$("hmTip"), map=$("hmMap"); const w=tip.offsetWidth, h=tip.offsetHeight;
  if(x+w>map.clientWidth-8) x=Math.max(8,x-w-32); if(y+h>map.clientHeight-8) y=Math.max(8,y-h-32);
  tip.style.left=x+"px"; tip.style.top=y+"px"; }
document.addEventListener("pointerdown",e=>{ const tip=$("hmTip"); if(!tip.hidden&&tip.classList.contains("touch")&&!tip.contains(e.target)&&!e.target.closest(".hm-tile")){ tip.hidden=true; hmTipKey=null; hmTiles.forEach(t=>t.el.classList.remove("on")); } });
async function hmRefresh(){ if(boardView!=="heat") return; renderHmControls(); hmData=hmRange()?{loading:true}:null; hmLayout(); await hmFetch(); hmLayout(); }
function applyBoardView(){
  const heat=boardView==="heat", pp=boardView==="paper";
  $("boardView").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.v===boardView)));
  $("board").hidden=heat||pp; $("heat").hidden=!heat; $("paper").hidden=!pp; $("dragHint").hidden=heat||pp;
  if(heat||pp) $("chips").hidden=true;
}
$("boardView").addEventListener("click",e=>{ const b=e.target.closest("button"); if(!b) return; boardView=b.dataset.v; store.set("sw.boardview",boardView); renderBoard(); if(boardView==="heat") hmRefresh(); if(boardView==="paper") renderPaper();
  // On small screens, bring the chosen view to the top instead of leaving it below the fold
  if(innerWidth<=760){ const r=$("viewRow").getBoundingClientRect(); if(r.top<0||r.top>innerHeight*0.35) $("viewRow").scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"}); } });
$("hmPeriod").addEventListener("click",e=>{ const b=e.target.closest("button"); if(!b) return; hm.period=b.dataset.p;
  if(hm.period==="custom"&&!hm.from){ const d=new Date(); d.setMonth(d.getMonth()-3); hm.from=ymd(d); }
  saveHm(); hmRefresh(); });
$("hmApply").addEventListener("click",()=>{ const f=$("hmFrom").value, t=$("hmTo").value;
  if(!f){ $("hmNote").textContent="Pick a start date."; return; }
  if(t&&t<=f){ $("hmNote").textContent="The end date must be after the start date."; return; }
  hm.from=f; hm.to=t; saveHm(); hmRefresh(); });
$("hmScope").addEventListener("change",()=>{ hm.scope=$("hmScope").value; if(hm.scope==="pick"&&!hm.picks.length) hm.picks=board.items.slice(0,8).map(i=>i.key); saveHm(); hmRefresh(); });
$("hmSize").addEventListener("click",e=>{ const b=e.target.closest("button"); if(!b) return; hm.size=b.dataset.s; saveHm(); renderHmControls(); hmLayout(); });
let hmResize=null; window.addEventListener("resize",()=>{ clearTimeout(hmResize); hmResize=setTimeout(hmLayout,150); });
// Live tiles: recolour every 5 s; rebuild the layout once a minute (holding values drift)
setInterval(()=>{ if(boardView==="heat"&&!document.hidden) hmPaint(); },5000);
setInterval(()=>{ if(boardView==="heat"&&!document.hidden&&$("hmTip").hidden) hmLayout(); },60000);
renderBoard=(orig=>function(){ orig(); applyBoardView(); })(renderBoard);

// ---------- Modals ----------
let lastFocus=null;
function openModal(m,focusEl){ lastFocus=document.activeElement; m.hidden=false; document.body.style.overflow="hidden"; (focusEl||m.querySelector("[data-close],#shClose")).focus(); }
function closeModal(m){ if(m.hidden) return; m.hidden=true; if(m.id==="sheet"){ cur.sym=null; cur.pts=null; }
  if(!document.querySelector(".modal:not([hidden])")) document.body.style.overflow=""; lastFocus?.focus?.(); }
document.querySelectorAll(".modal").forEach(m=>{ m.addEventListener("click",e=>{ if(e.target===m||e.target.closest("[data-close]")) closeModal(m); }); });
$("shClose").addEventListener("click",()=>closeModal($("sheet")));
document.addEventListener("keydown",e=>{ if(e.key!=="Escape") return; const open=[...document.querySelectorAll(".modal:not([hidden])")].pop(); if(open) closeModal(open); });

// ---------- Detail sheet: history chart, alerts, category ----------
const RANGES=[
 {k:"1D",td:{interval:"5min",outputsize:78},alp:{tf:"5Min",back:5,sessions:1},label:"today's session"},
 {k:"5D",td:{interval:"30min",outputsize:65},alp:{tf:"30Min",back:9,sessions:5},label:"past 5 days"},
 {k:"1M",td:{interval:"2h",outputsize:88},alp:{tf:"1Hour",back:31},label:"past month"},
 {k:"6M",td:{interval:"1day",outputsize:126},alp:{tf:"1Day",back:183},label:"past 6 months"},
 {k:"YTD",td:{interval:"1day",ytd:true},alp:{tf:"1Day",ytd:true},label:"year to date"},
 {k:"5Y",td:{interval:"1week",outputsize:261},alp:{tf:"1Week",back:1827},label:"past 5 years"},
 {k:"ALL",td:{interval:"1month",outputsize:5000},alp:{tf:"1Month",start:"2015-12-01"},label:"lifetime"}
];
const HCACHE=new Map(); const cur={sym:null,range:store.get("mw.range")||"1D",pts:null,req:0};
$("tabs").innerHTML=RANGES.map(r=>`<button class="tab" type="button" data-r="${r.k}" aria-pressed="${r.k===cur.range}">${r.k==="ALL"?"Lifetime":r.k}</button>`).join("");
$("tabs").addEventListener("click",e=>{const b=e.target.closest(".tab"); if(!b) return; cur.range=b.dataset.r; store.set("mw.range",cur.range);
  document.querySelectorAll(".tab").forEach(t=>t.setAttribute("aria-pressed",t.dataset.r===cur.range)); loadRange();});

function openSheet(key){
  const s=S.get(key); if(!s) return; cur.sym=key;
  const it=itemByKey(key);
  $("shSym").textContent=symOf(key); $("shName").textContent=s.name+(s.kind==="crypto"?" · priced in USD":"");
  $("shLogo").replaceChildren(BENCH.some(b=>b.key===key)?"":logoEl(key,symOf(key),true));
  alMsg(""); $("alBelow").value=""; $("alAbove").value="";
  updateSheetPrice(); renderAlerts();
  $("placePanel").hidden=!it; updatePlace();
  openModal($("sheet"),$("shClose")); loadRange(); setView(view);
}
function updateSheetPrice(){
  const s=S.get(cur.sym); if(!s) return;
  if(!cur.pts){ $("shPx").textContent=fmtPx(s.price); }
  if(s.price!=null){ $("alBelow").placeholder="below "+fmtPx(s.price); $("alAbove").placeholder="above "+fmtPx(s.price); }
}
function updateHold(){
  const it=itemByKey(cur.sym); if(!it) return; const s=S.get(cur.sym);
  if(document.activeElement!==$("shShares")) $("shShares").value=it.shares||"";
  $("shHold").textContent = it.shares&&s?.price ? `Worth ${fmtPx(it.shares*s.price)} at the current price. Sizes this symbol in the heatmap; saved only in this browser.` : "Sizes this symbol by its value in the heatmap. Saved only in this browser.";
}
$("shShares").addEventListener("input",()=>{ const it=itemByKey(cur.sym); if(!it) return; const v=+$("shShares").value;
  if(isFinite(v)&&v>0&&v<1e12) it.shares=v; else delete it.shares; saveBoard(); updateHold(); if(boardView==="heat") hmLayout(); });
function updatePlace(){
  updateHold(); $("ptQty").value=""; $("ptMsg").textContent=""; updateTrade();
  const it=itemByKey(cur.sym); if(!it) return;
  renderCatSelects(); $("shCat").value=it.cat||"";
  const same=board.items.filter(i=>(i.cat||null)===(it.cat||null)), idx=same.indexOf(it);
  $("mvUp").disabled=idx<=0; $("mvDn").disabled=idx>=same.length-1;
}
$("shCat").addEventListener("change",()=>{ const it=itemByKey(cur.sym); if(!it) return;
  it.cat=$("shCat").value||null; const i=board.items.indexOf(it); board.items.splice(i,1); board.items.push(it);
  saveBoard(); renderBoard(); updatePlace(); toast(`Moved ${it.sym}`, "to "+(catName(it.cat)||"Unsorted")+"."); });
$("mvUp").addEventListener("click",()=>moveItem(cur.sym,-1));
$("mvDn").addEventListener("click",()=>moveItem(cur.sym,1));

// Twelve Data free tier: 8 requests/minute, so keep a sliding window
const tdCalls=[];
async function tdThrottle(){ for(;;){ const now=Date.now(); while(tdCalls.length&&now-tdCalls[0]>61000) tdCalls.shift();
  if(tdCalls.length<8){ tdCalls.push(now); return; } showMsg("Waiting for the free-tier rate limit (8 charts per minute)…");
  await new Promise(r=>setTimeout(r,61000-(now-tdCalls[0])+50)); } }
function parseLocal(str){ const [d,t]=str.split(" "); const [y,m,dd]=d.split("-").map(Number); const [hh,mm,ss]=(t||"0:0:0").split(":").map(Number); return new Date(y,m-1,dd,hh||0,mm||0,ss||0).getTime(); }
async function fetchTD(key,r){
  const viaProxy=PROXY.td||!tdKey; const p=new URLSearchParams({symbol:key,interval:r.td.interval,order:"ASC"}); if(!viaProxy) p.set("apikey",tdKey);
  if(r.td.ytd){ p.set("start_date",new Date().getFullYear()+"-01-01"); p.set("outputsize","5000"); } else p.set("outputsize",r.td.outputsize);
  await tdThrottle();
  const res=await fetch((viaProxy?"/api/td?":"https://api.twelvedata.com/time_series?")+p);
  const j=await res.json();
  if(j.status!=="ok"||!j.values) throw new Error(j.message||"No history returned for this symbol.");
  return {pts:j.values.map(v=>({t:parseLocal(v.datetime),c:+v.close,h:+v.high,l:+v.low,o:+v.open})),src:"Twelve Data",tz:"exchange time"};
}
async function fetchAlp(key,r){
  const a=r.alp, crypto=S.get(key).kind==="crypto", now=Math.floor(Date.now()/300000)*300000; // 5-min steps so shared caches hit
  let start;
  if(a.ytd) start=new Date(new Date().getFullYear(),0,1).toISOString();
  else if(a.start) start=a.start+"T00:00:00Z";
  else start=new Date(now-(crypto&&a.sessions? a.sessions : a.back)*864e5).toISOString();
  const pts=[]; let token=null, guard=0;
  do{
    const p={timeframe:a.tf,start,limit:10000,sort:"asc"}; if(token) p.page_token=token;
    let j, bars;
    if(crypto){ p.symbols=key;
      const res=await fetch(ALP+"/v1beta3/crypto/us/bars?"+new URLSearchParams(p)); if(!res.ok) throw new Error("Couldn't load crypto history.");
      j=await res.json(); bars=j.bars?.[key]||[];
    } else {
      p.feed="sip"; p.adjustment="all"; p.end=new Date(now-16*60e3).toISOString(); // free plan: consolidated data older than 15 min
      j=await alpGet("/v2/stocks/"+encodeURIComponent(key)+"/bars",p); bars=j.bars||[];
    }
    bars.forEach(b=>pts.push({t:Date.parse(b.t),c:b.c,h:b.h,l:b.l,o:b.o}));
    token=j.next_page_token;
  }while(token && ++guard<10);
  if(!pts.length) throw new Error("No history found for "+symOf(key)+". It may trade OTC or outside the exchanges covered.");
  let out=pts;
  if(a.sessions && !crypto){ const day=t=>new Date(t).toLocaleDateString("en-CA",{timeZone:"America/New_York"});
    const keep=new Set([...new Set(pts.map(p=>day(p.t)))].slice(-a.sessions)); out=pts.filter(p=>keep.has(day(p.t))); }
  const note = r.k==="ALL" ? " History from this source starts in 2016 (2021 for crypto)." : "";
  return {pts:out,src:"Alpaca",tz:"your local time",note};
}
async function loadRange(){
  if(!cur.sym) return; const key=cur.sym, r=RANGES.find(x=>x.k===cur.range); const id=++cur.req;
  const ck=key+"|"+r.k; const ttl=r.k==="1D"?60e3: r.k==="5D"?5*60e3: 60*60e3;
  const hit=HCACHE.get(ck); if(hit&&Date.now()-hit.at<ttl){ render(hit.data,r); return; }
  const isCrypto=S.get(key).kind==="crypto", isOtc=itemByKey(key)?.otc;
  const viaTD = PROXY.td ? (r.k==="ALL" || isOtc || (!hasAlp() && !isCrypto)) : !!tdKey;
  if(!viaTD && !hasAlp() && !isCrypto){ showMsg("Stock history needs a free data key. See the note at the top of the page."); setStats(null); return; }
  showMsg("Loading "+r.label+"…"); cur.pts=null;
  try{ const data = viaTD? await fetchTD(key,r).catch(e=>{ if(hasAlp()||isCrypto) return fetchAlp(key,r); throw e; }) : await fetchAlp(key,r);
    if(id!==cur.req) return; HCACHE.set(ck,{at:Date.now(),data}); render(data,r);
  }catch(err){ if(id!==cur.req) return; showMsg(err.message||"Couldn't load history."); setStats(null); }
}
function showMsg(t){ $("shMsg").textContent=t; $("shMsg").hidden=false; $("chart").style.display="none"; $("tip").hidden=true; }
function fmtT(t,k){ const d=new Date(t);
  if(k==="1D") return d.toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"});
  if(k==="5D") return d.toLocaleDateString("en-US",{weekday:"short",day:"numeric"});
  if(k==="5Y") return d.toLocaleDateString("en-US",{month:"short",year:"2-digit"});
  if(k==="ALL") return String(d.getFullYear());
  return d.toLocaleDateString("en-US",{month:"short",day:"numeric"}); }
function fmtTip(t,k){ const d=new Date(t);
  const date=d.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"});
  return (k==="1D"||k==="5D"||k==="1M")? date+" "+d.toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"}) : date; }
function render(data,r){
  let pts=data.pts.filter(p=>isFinite(p.c));
  const s=S.get(cur.sym);
  if(r.k==="1D" && s.live && s.price!=null && pts.length && s.price!==pts[pts.length-1].c) pts=[...pts,{t:Date.now(),c:s.price}];
  if(pts.length<2){ showMsg("Not enough history for this range yet."); setStats(null); return; }
  cur.pts=pts; cur.rk=r.k; cur.src=data;
  $("shMsg").hidden=true; $("chart").style.display="";
  drawChart();
  const first=pts[0].c, last=pts[pts.length-1].c, ch=(last/first-1)*100;
  const hi=Math.max(...pts.map(p=>p.h||p.c)), lo=Math.min(...pts.map(p=>p.l||p.c));
  $("shPx").textContent=fmtPx(last);
  $("shChg").textContent=`${ch>=0?"+":""}${(last-first).toLocaleString("en-US",{maximumFractionDigits:2,minimumFractionDigits:2})}  ${ch>=0?"+":""}${ch.toFixed(2)}%`;
  $("shChg").className="chg "+cls(ch); $("shPer").textContent=r.label;
  setStats({Start:fmtPx(first),High:fmtPx(hi),Low:fmtPx(lo),Last:fmtPx(last),"From high":((last/hi-1)*100).toFixed(2)+"%",Bars:pts.length.toLocaleString()});
  $("shSrc").textContent=`History: ${data.src}, times in ${data.tz}.${data.note||""}`;
}
function setStats(o){ $("stats").innerHTML = o? Object.entries(o).map(([k,v])=>`<div><span>${k}</span><b>${v}</b></div>`).join("") : "";
  if(!o){ $("shPx").textContent=fmtPx(S.get(cur.sym)?.price); $("shChg").textContent="—"; $("shChg").className="chg fl"; $("shPer").textContent=""; $("shSrc").textContent=""; } }
function drawChart(){
  const pts=cur.pts; if(!pts) return; const svg=$("chart");
  const W=Math.max(300,$("chartbox").clientWidth), H=280, m={l:6,r:64,t:12,b:24};
  svg.setAttribute("viewBox",`0 0 ${W} ${H}`);
  const cs=pts.map(p=>p.c); let lo=Math.min(...cs), hi=Math.max(...cs); const pad=(hi-lo)*0.08||hi*0.01||1; lo-=pad; hi+=pad;
  // show alert levels on the chart when they fall inside the range
  const levels=board.alerts.filter(a=>a.key===cur.sym&&!a.fired&&a.price>=lo&&a.price<=hi);
  const x=i=>m.l+i/(pts.length-1)*(W-m.l-m.r), y=v=>m.t+(1-(v-lo)/(hi-lo))*(H-m.t-m.b);
  const up=cs[cs.length-1]>=cs[0], col=up?"var(--up)":"var(--down)";
  const span=hi-lo, step0=span/4, mag=Math.pow(10,Math.floor(Math.log10(step0))), step=[1,2,2.5,5,10].map(f=>f*mag).find(s=>s>=step0);
  let g=""; for(let v=Math.ceil(lo/step)*step; v<=hi; v+=step){ const yy=y(v).toFixed(1);
    g+=`<line x1="${m.l}" x2="${W-m.r}" y1="${yy}" y2="${yy}" stroke="var(--line)" stroke-width="1"/><text x="${W-m.r+8}" y="${(+yy+4)}">${v>=1000?v.toLocaleString("en-US",{maximumFractionDigits:0}):v.toFixed(v<10?2:0)}</text>`; }
  levels.forEach(a=>{ const yy=y(a.price).toFixed(1); g+=`<line x1="${m.l}" x2="${W-m.r}" y1="${yy}" y2="${yy}" stroke="var(--warn)" stroke-dasharray="6 4" stroke-width="1.2"/>`; });
  const nx=W<500?3:5; for(let k=0;k<nx;k++){ const i=Math.round(k/(nx-1)*(pts.length-1)); const anchor=k===0?"start":k===nx-1?"end":"middle";
    g+=`<text x="${x(i).toFixed(1)}" y="${H-6}" text-anchor="${anchor}">${fmtT(pts[i].t,cur.rk)}</text>`; }
  const line=pts.map((p,i)=>`${x(i).toFixed(1)},${y(p.c).toFixed(1)}`).join(" ");
  const base=`<line x1="${m.l}" x2="${W-m.r}" y1="${y(cs[0]).toFixed(1)}" y2="${y(cs[0]).toFixed(1)}" stroke="var(--muted)" stroke-dasharray="3 4" opacity=".6"/>`;
  svg.innerHTML=`${g}${base}<polygon points="${m.l},${H-m.b} ${line} ${x(pts.length-1).toFixed(1)},${H-m.b}" fill="${col}" opacity=".13"/>
   <polyline points="${line}" fill="none" stroke="${col}" stroke-width="1.8" stroke-linejoin="round"/>
   <circle cx="${x(pts.length-1).toFixed(1)}" cy="${y(cs[cs.length-1]).toFixed(1)}" r="3.5" fill="${col}"/>
   <g id="hov" visibility="hidden"><line id="hvl" y1="${m.t}" y2="${H-m.b}" stroke="var(--fg)" stroke-width="1" opacity=".5"/><circle id="hvc" r="4" fill="${col}" stroke="var(--panel)" stroke-width="2"/></g>`;
  svg.onpointermove=e=>{ const rc=svg.getBoundingClientRect(); const px=(e.clientX-rc.left)/rc.width*W;
    const i=Math.max(0,Math.min(pts.length-1,Math.round((px-m.l)/(W-m.l-m.r)*(pts.length-1)))); const p=pts[i];
    svg.querySelector("#hov").setAttribute("visibility","visible");
    svg.querySelector("#hvl").setAttribute("x1",x(i)); svg.querySelector("#hvl").setAttribute("x2",x(i));
    svg.querySelector("#hvc").setAttribute("cx",x(i)); svg.querySelector("#hvc").setAttribute("cy",y(p.c));
    const chg=(p.c/pts[0].c-1)*100; const tip=$("tip"); tip.hidden=false;
    tip.innerHTML=`${fmtTip(p.t,cur.rk)}<br><b>${fmtPx(p.c)}</b> <span style="color:${chg>=0?"var(--up)":"var(--down)"}">${chg>=0?"+":""}${chg.toFixed(2)}%</span>`;
    const left=x(i)/W*rc.width; tip.style.left=Math.min(Math.max(0,left-tip.offsetWidth/2),rc.width-tip.offsetWidth)+"px"; };
  svg.onpointerleave=()=>{ svg.querySelector("#hov")?.setAttribute("visibility","hidden"); $("tip").hidden=true; };
}
window.addEventListener("resize",()=>{ if($("sheet").hidden) return; if(view==="chart"&&cur.pts) drawChart(); if(view==="bt"&&bt.last&&bt.key===cur.sym) drawEquity(bt.last); if(view==="fc"&&fc.res&&fc.key===cur.sym) renderForecast(); });
setInterval(()=>{ if(cur.sym&&cur.rk==="1D"&&cur.src){ const hit=HCACHE.get(cur.sym+"|1D"); if(hit) render(hit.data,RANGES[0]); } },5000);

// ---------- Detail views: Chart / Backtest / News ----------
let view=store.get("sw.view")||"chart";
function setView(v){
  view=v; store.set("sw.view",v);
  document.querySelectorAll("#views button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.v===v));
  $("vChart").hidden=v!=="chart"; $("vBt").hidden=v!=="bt"; $("vNews").hidden=v!=="news"; $("vFc").hidden=v!=="fc";
  if(v==="fc") runForecast();
  if(v==="chart" && cur.pts) drawChart();
  if(v==="bt"){ if(bt.key!==cur.sym) runBacktest(); else if(bt.last) drawEquity(bt.last); }
  if(v==="news") loadNews();
}
$("views").addEventListener("click",e=>{ const b=e.target.closest("button[data-v]"); if(b) setView(b.dataset.v); });

// ---------- Forecast: a range of odds, like a weather forecast ----------
// The spread of the range comes from how much the price has moved day to day (half an exponentially
// weighted average that favours recent days, half the past year). There is no trend: the middle of the
// range is today's price. A self-check replays the same method over the past two years and counts how
// often the 80% range actually held.
const FC_Z={50:0.6745,80:1.2816};
const FC_H={stock:[["1 week",5],["1 month",21],["3 months",63]],crypto:[["1 week",7],["1 month",30],["3 months",90]]};
const fc={key:null,res:null,h:1,req:0};
/** Daily volatility (as a log-return standard deviation) at each index, using only data up to it. */
function fcSigmas(rets){
  const n=rets.length, out=new Array(n).fill(null); if(n<60) return out;
  let ew=rets.slice(0,20).reduce((a,r)=>a+r*r,0)/20, s1=0, s2=0;
  for(let i=0;i<n;i++){
    const r=rets[i]; if(i>=20) ew=0.94*ew+0.06*r*r;
    s1+=r; s2+=r*r; if(i>=252){ const o=rets[i-252]; s1-=o; s2-=o*o; }
    const m=Math.min(i+1,252);
    if(i>=59){ const v=Math.max(0,(s2-s1*s1/m)/(m-1)); out[i]=Math.sqrt(0.5*ew+0.5*v); }
  }
  return out;
}
/** Add h trading days (weekdays) to a date, or h calendar days for crypto. */
function fcEnd(from,h,crypto){ const d=new Date(from); if(crypto){ d.setDate(d.getDate()+h); return d.getTime(); }
  let k=0; while(k<h){ d.setDate(d.getDate()+1); const w=d.getDay(); if(w!==0&&w!==6) k++; } return d.getTime(); }
/** Forecast ranges for each horizon from daily closes; pure function (tested). */
function fcModel(bars,price,crypto,now=Date.now()){
  if(bars.length<80) throw new Error("Not enough daily history for a forecast yet (it needs about 4 months).");
  const c=bars.map(b=>b.c), rets=c.slice(1).map((v,i)=>Math.log(v/c[i])), sig=fcSigmas(rets);
  const sigma=sig[sig.length-1]; if(!(sigma>0)) throw new Error("Not enough price movement to estimate a range.");
  const P=price>0?price:c[c.length-1], H=FC_H[crypto?"crypto":"stock"], since=now-2*365.25*864e5;
  const horizons=H.map(([label,h])=>{
    const w=z=>[P*Math.exp(-z*sigma*Math.sqrt(h)),P*Math.exp(z*sigma*Math.sqrt(h))];
    let hit=0,n=0; // self-check: ranges set on past days, compared with the close h days later
    for(let i=0;i+h<c.length;i++){ const sd=sig[i-1]; if(sd==null||bars[i].t<since) continue;
      const lr=Math.log(c[i+h]/c[i]), half=FC_Z[80]*sd*Math.sqrt(h); n++; if(Math.abs(lr)<=half) hit++; }
    return {label,h,end:fcEnd(now,h,crypto),b50:w(FC_Z[50]),b80:w(FC_Z[80]),acc:n>=30?{hit,n}:null};
  });
  return {P,sigma,horizons,last:bars[bars.length-1].t,hist:bars};
}
async function runForecast(){
  const key=cur.sym; if(!key) return; const id=++fc.req, st=S.get(key);
  $("fcNote").textContent=`How this works: the range comes from how much ${symOf(key)} moved each day over the past year, with recent days counting more. It does not guess a direction, so the middle of the range is today's price. It shows odds, not a prediction, and it is not investment advice. Earnings, news and market shocks can move the price outside the range.`;
  if(fc.key===key&&fc.res){ renderForecast(); return; }
  $("fcMsg").hidden=false; $("fcMsg").textContent="Loading daily prices…"; $("fcOut").hidden=true; $("fcMove").textContent="";
  try{
    const {bars}=await fetchDaily(key,"3"); if(id!==fc.req) return;
    fc.res=fcModel(bars,st?.price,st?.kind==="crypto"); fc.key=key; renderForecast();
  }catch(err){ if(id===fc.req){ $("fcMsg").hidden=false; $("fcMsg").textContent=err.message||"Couldn't build a forecast."; } }
}
function renderForecast(){
  const r=fc.res, sym=symOf(cur.sym), H=r.horizons, sel=H[fc.h]||H[1];
  $("fcMsg").hidden=true; $("fcOut").hidden=false;
  $("fcH").replaceChildren(...H.map((x,i)=>{ const b=document.createElement("button"); b.type="button"; b.textContent=x.label; b.dataset.i=i; b.setAttribute("aria-pressed",String(i===fc.h)); return b; }));
  $("fcMove").textContent=`Typical daily move: about ±${(r.sigma*100).toFixed(1)}%`;
  const day=t=>new Date(t).toLocaleDateString("en-US",{month:"short",day:"numeric"});
  $("fcSum").textContent=`By ${day(sel.end)}, ${sym} will likely be between ${fmtPx(sel.b50[0])} and ${fmtPx(sel.b50[1])} (50% chance), and very likely between ${fmtPx(sel.b80[0])} and ${fmtPx(sel.b80[1])} (80% chance). Today: ${fmtPx(r.P)}.`;
  const th=["Horizon","By","Likely range (50%)","Wide range (80%)","Past accuracy of the 80% range"];
  const tbl=$("fcTable"), head=document.createElement("tr"); head.append(...th.map(t=>{ const e=document.createElement("th"); e.textContent=t; return e; }));
  tbl.replaceChildren(head, ...H.map((x,i)=>{ const tr=document.createElement("tr"); if(i===fc.h) tr.className="on";
    const acc=x.acc?Math.round(100*x.acc.hit/x.acc.n)+"%":"—";
    [x.label,day(x.end),`${fmtPx(x.b50[0])} – ${fmtPx(x.b50[1])}`,`${fmtPx(x.b80[0])} – ${fmtPx(x.b80[1])}`,acc].forEach(v=>{ const td=document.createElement("td"); td.textContent=v; tr.append(td); });
    return tr; }));
  const a=sel.acc, chk=$("fcCheck");
  if(a){ const p=Math.round(100*a.hit/a.n), how=p<72?"lower than the 80% it aims for, so treat this range as too narrow.":p>88?"higher than 80%, so the range has been wider than needed.":"close to the 80% it aims for.";
    const adjTxt={"1 week":"one-week","1 month":"one-month","3 months":"three-month"}[sel.label]||sel.label;
    chk.replaceChildren("Self-check: over the past two years, the ",Object.assign(document.createElement("b"),{textContent:adjTxt}),` 80% range held `,Object.assign(document.createElement("b"),{textContent:p+"%"}),` of the time — ${how}`+(a.n/sel.h<20?` That covers only about ${Math.max(1,Math.round(a.n/sel.h))} separate ${adjTxt} periods, so it's a rough guide.`:"")); }
  else chk.textContent="Self-check: not enough history yet to test past ranges.";
  drawForecast(sel);
}
function drawForecast(sel){
  const r=fc.res, svg=$("fcChart"), W=Math.max(300,$("fcBox").clientWidth), Hh=280, m={l:6,r:76,t:14,b:24};
  svg.setAttribute("viewBox",`0 0 ${W} ${Hh}`); svg.style.height=Hh+"px";
  const crypto=S.get(cur.sym)?.kind==="crypto", back=Math.max(sel.h*3,crypto?90:63);
  const hist=r.hist.slice(-back-1).map(b=>({t:b.t,v:b.c})); hist.push({t:Date.now(),v:r.P});
  const steps=[]; for(let k=0;k<=sel.h;k++) steps.push({t:fcEnd(Date.now(),k,crypto),k});
  const band=(z,k)=>[r.P*Math.exp(-z*r.sigma*Math.sqrt(k)),r.P*Math.exp(z*r.sigma*Math.sqrt(k))];
  const vals=[...hist.map(p=>p.v),...band(FC_Z[80],sel.h)];
  let lo=Math.min(...vals), hi=Math.max(...vals); const pad=(hi-lo)*0.08||hi*0.02; lo-=pad; hi+=pad;
  const t0=hist[0].t, t1=sel.end, x=t=>m.l+(t-t0)/Math.max(1,t1-t0)*(W-m.l-m.r), y=v=>m.t+(1-(v-lo)/(hi-lo))*(Hh-m.t-m.b);
  const span=hi-lo, step0=span/4, mag=Math.pow(10,Math.floor(Math.log10(step0))), step=[1,2,2.5,5,10].map(f=>f*mag).find(s=>s>=step0);
  let g=""; for(let v=Math.ceil(lo/step)*step; v<=hi; v+=step){ const yy=y(v).toFixed(1); g+=`<line x1="${m.l}" x2="${W-m.r}" y1="${yy}" y2="${yy}" stroke="var(--line)"/>`; }
  const nx=W<500?3:4; for(let k=0;k<nx;k++){ const t=t0+(t1-t0)*k/(nx-1), anchor=k===0?"start":k===nx-1?"end":"middle";
    g+=`<text x="${x(t).toFixed(1)}" y="${Hh-6}" text-anchor="${anchor}">${new Date(t).toLocaleDateString("en-US",{month:"short",day:"numeric"})}</text>`; }
  const poly=z=>{ const up=steps.map(s=>`${x(s.t).toFixed(1)},${y(band(z,s.k)[1]).toFixed(1)}`), dn=steps.slice().reverse().map(s=>`${x(s.t).toFixed(1)},${y(band(z,s.k)[0]).toFixed(1)}`); return up.concat(dn).join(" "); };
  const line=hist.map(p=>`${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(" "), xn=x(Date.now()).toFixed(1), xe=x(sel.end).toFixed(1);
  const lab=(v,txt,bold)=>`<text x="${W-m.r+8}" y="${(y(v)+4).toFixed(1)}"${bold?' style="fill:var(--fg)"':""}>${txt}</text>`;
  const b80=band(FC_Z[80],sel.h), b50=band(FC_Z[50],sel.h);
  // keep end labels apart when the bands are narrow
  const ys=[[b80[1],fmtPx(b80[1])],[b50[1],fmtPx(b50[1])],[r.P,fmtPx(r.P),1],[b50[0],fmtPx(b50[0])],[b80[0],fmtPx(b80[0])]].map(([v,t,b])=>({yy:y(v),t,b,v}));
  for(let i=1;i<ys.length;i++) if(ys[i].yy-ys[i-1].yy<13) ys[i].yy=ys[i-1].yy+13;
  svg.innerHTML=`${g}
    <polygon points="${poly(FC_Z[80])}" fill="var(--accent)" opacity=".16"/>
    <polygon points="${poly(FC_Z[50])}" fill="var(--accent)" opacity=".30"/>
    <line x1="${xn}" x2="${xe}" y1="${y(r.P).toFixed(1)}" y2="${y(r.P).toFixed(1)}" stroke="var(--accent)" stroke-width="1.4" stroke-dasharray="4 4"/>
    <line x1="${xn}" x2="${xn}" y1="${m.t}" y2="${Hh-m.b}" stroke="var(--line-2)" stroke-dasharray="2 3"/>
    <text x="${(+xn-6).toFixed(1)}" y="${m.t+10}" text-anchor="end">Today</text>
    <polyline points="${line}" fill="none" stroke="var(--fg)" stroke-width="1.8" stroke-linejoin="round"/>
    <circle cx="${xn}" cy="${y(r.P).toFixed(1)}" r="3.5" fill="var(--fg)"/>
    ${ys.map(o=>`<text x="${W-m.r+8}" y="${(o.yy+4).toFixed(1)}"${o.b?' style="fill:var(--fg)"':""}>${o.t}</text>`).join("")}`;
  svg.setAttribute("aria-label",`${symOf(cur.sym)} forecast for ${sel.label}: 50% range ${fmtPx(b50[0])} to ${fmtPx(b50[1])}, 80% range ${fmtPx(b80[0])} to ${fmtPx(b80[1])}`);
}
$("fcH").addEventListener("click",e=>{ const b=e.target.closest("button[data-i]"); if(!b) return; fc.h=+b.dataset.i; store.set("sw.fch",String(fc.h)); renderForecast(); });
fc.h=Math.min(2,Math.max(0,+(store.get("sw.fch")||1)));

// ---------- News (Alpaca / Benzinga) ----------
const NEWSCACHE=new Map();
function timeAgo(ms){ const s=Math.max(0,(Date.now()-ms)/1000);
  if(s<3600) return Math.max(1,Math.round(s/60))+" min ago"; if(s<86400) return Math.round(s/3600)+" h ago";
  if(s<7*86400) return Math.round(s/86400)+" d ago"; return new Date(ms).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"}); }
async function loadNews(){
  const key=cur.sym; if(!key) return;
  const list=$("newsList"), msg=$("newsMsg");
  const hit=NEWSCACHE.get(key);
  if(hit && Date.now()-hit.at<5*60e3){ renderNews(hit.items); return; }
  list.replaceChildren(); msg.hidden=false; msg.textContent="Loading headlines…";
  const st=S.get(key);
  try{
    let r;
    // The site's server searches major outlets; without it (own keys, opened as a file) use Alpaca directly
    if(onHttp) r=await fetch("/api/news?"+new URLSearchParams({symbol:key,name:st?.name||"",limit:"12"}));
    else if(ownAlp()) r=await fetch(ALP+"/v1beta1/news?"+new URLSearchParams({symbols:st?.kind==="crypto"?key.replace("/",""):key,limit:"12",sort:"desc"}),{headers:{"APCA-API-KEY-ID":alpId,"APCA-API-SECRET-KEY":alpSec}});
    else throw new Error("News needs the hosted site or a data key.");
    if(r.status===429) throw new Error("Too many requests right now. Try again in a minute.");
    if(!r.ok){ let m="Couldn't load news ("+r.status+")."; try{ const j=await r.json(); if(j.message) m=j.message; }catch(e){} throw new Error(m); }
    const j=await r.json(); const items=Array.isArray(j.news)?j.news:[];
    items.provider=j.provider||"alpaca";
    NEWSCACHE.set(key,{at:Date.now(),items});
    if(cur.sym===key && view==="news") renderNews(items);
  }catch(err){ if(cur.sym===key){ msg.hidden=false; msg.textContent=err.message||"Couldn't load news."; } }
}
// Outlet marks: initials on a fixed colour per outlet, so sources are recognisable at a glance
const OUTLETS={reuters:["R","#e8701a"],bloomberg:["B","#2f2f8f"],cnbc:["CN","#005594"],wsj:["WSJ","#3a3a3a"],"wall street journal":["WSJ","#3a3a3a"],ft:["FT","#b0703c"],"financial times":["FT","#b0703c"],
  marketwatch:["MW","#3d8a46"],"barron's":["BA","#1f4e79"],"ap news":["AP","#c8102e"],"yahoo finance":["Y!","#6001d2"],"investor's business daily":["IBD","#14417d"],
  morningstar:["M","#c3272b"],fortune:["F","#a3122a"],forbes:["F","#2c2c2c"],"business insider":["BI","#1d4f91"],"the new york times":["NYT","#333"],
  axios:["AX","#2a52be"],techcrunch:["TC","#0a9e01"],"the motley fool":["MF","#5b3fa3"],nasdaq:["N","#0996c7"],coindesk:["CD","#163a63"],"the block":["TB","#222"],decrypt:["D","#1b6e5b"]};
function outletMark(src){ const k=String(src||"").toLowerCase().trim(), bare=k.replace(/^the /,"");
  const name=Object.keys(OUTLETS).find(o=>k===o||bare===o||k.startsWith(o+" ")||bare.startsWith(o+" ")); const hit=name&&OUTLETS[name];
  const [t,c]=hit||[(src||"?").replace(/[^A-Za-z]/g,"").slice(0,2).toUpperCase()||"?",avColor(k||"?")];
  const el=document.createElement("span"); el.className="outlet"; el.style.setProperty("--av",c); el.textContent=t; el.setAttribute("aria-hidden","true"); return el; }
function renderNews(items){
  const list=$("newsList"), msg=$("newsMsg");
  const NAMES={google:"Google News",bing:"Bing News",yahoo:"Yahoo Finance"};
  const via=String(items.provider||"").split("+").map(p=>NAMES[p]).filter(Boolean).join(" and ");
  $("newsSrc").textContent = items.provider==="alpaca"
    ? "Major outlets had nothing recent on this symbol, so these headlines come from Alpaca's news feed. Links open the original article in a new tab."
    : "Headlines from Reuters, Bloomberg, CNBC, The Wall Street Journal and other major outlets"+(via?", found through "+via:"")+". Links open the original article in a new tab.";
  const safe=items.filter(n=>n&&n.headline&&/^https?:\/\//i.test(n.url||""));
  if(!safe.length){ list.replaceChildren(); msg.hidden=false; msg.textContent="No recent headlines for "+symOf(cur.sym)+" from major outlets."; return; }
  msg.hidden=true;
  list.replaceChildren(...safe.map(n=>{
    const li=document.createElement("li");
    const src=n.source?String(n.source).replace(/^\w/,c=>c.toUpperCase()):"";
    const a=document.createElement("a"); a.href=n.url; a.target="_blank"; a.rel="noopener noreferrer"; a.textContent=String(n.headline).replace(/<[^>]*>/g,"");
    const meta=document.createElement("span"); meta.className="meta";
    if(src){ const b=document.createElement("b"); b.textContent=src; meta.append(b); }
    if(n.created_at){ meta.append((src?", ":"")+timeAgo(Date.parse(n.created_at))); }
    li.append(outletMark(src),a,meta);
    const sum=String(n.summary||"").replace(/<[^>]*>/g,"").trim();
    if(sum){ const p=document.createElement("p"); p.textContent=sum.length>240?sum.slice(0,237)+"…":sum; li.append(p); }
    return li;
  }));
}

// ---------- Backtesting ----------
const STRATS={
  sma:{desc:"Holds the asset while its fast moving average is above its slow one, and sits in cash otherwise. A classic trend-following rule (50/200 is the \"golden cross\").",
    params:[["fast","Fast average (days)",50,2,250,1],["slow","Slow average (days)",200,5,400,1]]},
  rsi:{desc:"Buys when the RSI drops below the buy level (oversold) and sells when it climbs above the sell level (overbought). A mean-reversion rule.",
    params:[["period","RSI length (days)",14,2,60,1],["buy","Buy below",30,5,50,1],["sell","Sell above",70,50,95,1]]},
  breakout:{desc:"Buys when the price closes above its highest close of the last N days, and sells when it closes below its lowest close of the last M days. A momentum rule.",
    params:[["entry","Buy on N-day high",55,5,250,1],["exit","Sell on M-day low",20,5,250,1]]},
  dca:{desc:"Invests the same amount on the first trading day of every month, whatever the price, and never sells. Compared with investing the same total all at once on day one.",
    params:[["amount","Monthly amount ($)",500,10,1000000,10]]}
};
const COST=["cost","Cost per trade (%)",0,0,5,0.01];
const bt={key:null,last:null,req:0};
function renderBtParams(){
  const s=$("btStrat").value, defs=[...STRATS[s].params, ...(s==="dca"?[]:[COST])];
  $("btParams").replaceChildren(...defs.map(([id,label,val,min,max,step])=>{
    const l=document.createElement("label"); l.textContent=label;
    const i=document.createElement("input"); i.type="number"; i.className="field n"; i.id="bt_"+id; i.value=val; i.min=min; i.max=max; i.step=step; i.required=true;
    l.append(i); return l; }));
  $("btDesc").textContent=STRATS[s].desc;
}
$("btStrat").addEventListener("change",()=>{ renderBtParams(); runBacktest(); });
$("btPeriod").addEventListener("change",()=>runBacktest());
$("btForm").addEventListener("submit",e=>{ e.preventDefault(); runBacktest(); });
renderBtParams();

// Indicators (values at index i use closes up to and including i)
function smaSeries(c,n){ const out=new Array(c.length).fill(null); let s=0; for(let i=0;i<c.length;i++){ s+=c[i]; if(i>=n) s-=c[i-n]; if(i>=n-1) out[i]=s/n; } return out; }
function rsiSeries(c,n){ const out=new Array(c.length).fill(null); if(c.length<=n) return out;
  let g=0,l=0; for(let i=1;i<=n;i++){ const d=c[i]-c[i-1]; if(d>0) g+=d; else l-=d; } g/=n; l/=n;
  out[n]= l===0?100:100-100/(1+g/l);
  for(let i=n+1;i<c.length;i++){ const d=c[i]-c[i-1]; g=(g*(n-1)+Math.max(d,0))/n; l=(l*(n-1)+Math.max(-d,0))/n; out[i]= l===0?100:100-100/(1+g/l); }
  return out; }
// want[i] = 1 if the rule wants to be invested after the close of day i
function signalSeries(strat,c,p){
  const n=c.length, want=new Array(n).fill(0); let first=0, inPos=0;
  if(strat==="sma"){ const f=smaSeries(c,p.fast), s=smaSeries(c,p.slow); first=Math.max(p.fast,p.slow)-1;
    for(let i=first;i<n;i++) want[i]= f[i]>s[i]?1:0; }
  else if(strat==="rsi"){ const r=rsiSeries(c,p.period); first=p.period;
    for(let i=first;i<n;i++){ if(!inPos&&r[i]<p.buy) inPos=1; else if(inPos&&r[i]>p.sell) inPos=0; want[i]=inPos; } }
  else if(strat==="breakout"){ first=Math.max(p.entry,p.exit);
    for(let i=first;i<n;i++){ let hi=-Infinity, lo=Infinity;
      for(let k=i-p.entry;k<i;k++) hi=Math.max(hi,c[k]); for(let k=i-p.exit;k<i;k++) lo=Math.min(lo,c[k]);
      if(!inPos&&c[i]>hi) inPos=1; else if(inPos&&c[i]<lo) inPos=0; want[i]=inPos; } }
  return {want,first};
}
function maxDrawdown(vals){ let peak=-Infinity, dd=0; for(const v of vals){ peak=Math.max(peak,v); dd=Math.min(dd,v/peak-1); } return dd; }
function annualised(total,days){ const yrs=days/365.25; return yrs>0.2 ? Math.pow(1+total,1/yrs)-1 : null; }
// Position strategies: start with $10,000 at the close of day `start`
function backtestPositions(bars,want,start,costPct,perYear){
  const c=bars.map(b=>b.c), n=c.length, cost=costPct/100, START=10000;
  let eq=START, held=0, open=null, daysIn=0; const trades=[], curve=[{t:bars[start].t,v:eq}], bench=[{t:bars[start].t,v:START}], rets=[];
  for(let i=start+1;i<n;i++){
    const pos=want[i-1];
    if(pos!==held){ eq*=1-cost;
      if(pos){ open={entryT:bars[i-1].t,entryPx:c[i-1]}; }
      else if(open){ trades.push({...open,exitT:bars[i-1].t,exitPx:c[i-1],ret:c[i-1]/open.entryPx-1}); open=null; }
      held=pos; }
    const r=pos? c[i]/c[i-1]-1 : 0; eq*=1+r; rets.push(r); if(pos) daysIn++;
    curve.push({t:bars[i].t,v:eq}); bench.push({t:bars[i].t,v:START*c[i]/c[start]});
  }
  if(open) trades.push({...open,exitT:bars[n-1].t,exitPx:c[n-1],ret:c[n-1]/open.entryPx-1,open:true});
  const days=(bars[n-1].t-bars[start].t)/864e5, total=eq/START-1, bTotal=c[n-1]/c[start]-1;
  const mean=rets.reduce((a,b)=>a+b,0)/(rets.length||1), sd=Math.sqrt(rets.reduce((a,b)=>a+(b-mean)**2,0)/(rets.length||1));
  const closed=trades.filter(t=>!t.open);
  return {kind:"pos",curve,bench,trades,
    total,cagr:annualised(total,days),maxDD:maxDrawdown(curve.map(p=>p.v)),
    bTotal,bCagr:annualised(bTotal,days),bMaxDD:maxDrawdown(bench.map(p=>p.v)),
    sharpe: sd>0? mean/sd*Math.sqrt(perYear) : null,
    exposure: daysIn/Math.max(1,n-1-start), winRate: closed.length? closed.filter(t=>t.ret>0).length/closed.length : null,
    nTrades: trades.length, final:eq, from:bars[start].t, to:bars[n-1].t};
}
function backtestDCA(bars,start,amount){
  const c=bars.map(b=>b.c), n=c.length; let shares=0, invested=0, month=null; const curve=[], paid=[];
  for(let i=start;i<n;i++){ const d=new Date(bars[i].t), m=d.getUTCFullYear()*12+d.getUTCMonth();
    if(m!==month){ month=m; shares+=amount/c[i]; invested+=amount; }
    curve.push({t:bars[i].t,v:shares*c[i]}); paid.push({t:bars[i].t,v:invested}); }
  const final=shares*c[n-1], lump=invested*c[n-1]/c[start];
  return {kind:"dca",curve,bench:paid,invested,final,total:final/invested-1,lumpFinal:lump,lumpTotal:lump/invested-1,
    maxDD:maxDrawdown(curve.map((p,i)=>p.v/Math.max(1,paid[i].v))), buys:new Set(bars.slice(start).map(b=>{const d=new Date(b.t);return d.getUTCFullYear()*12+d.getUTCMonth();})).size,
    from:bars[start].t, to:bars[n-1].t};
}
// Daily closes for backtesting, with ~300 extra days before the test window to warm up indicators
const DAILY=new Map();
async function fetchDaily(key,period){
  const ck=key+"|"+period, hit=DAILY.get(ck); if(hit&&Date.now()-hit.at<60*60e3) return hit.data;
  const st=S.get(key), crypto=st.kind==="crypto", otc=itemByKey(key)?.otc;
  const now=Math.floor(Date.now()/3600e3)*3600e3, years=period==="max"?null:+period;
  const fetchStart=years? new Date(now-(years*365.25+300)*864e5).toISOString() : "2015-01-01T00:00:00Z";
  let bars=[], src="";
  if(crypto){
    let token=null, guard=0;
    do{ const p={symbols:key,timeframe:"1Day",start:fetchStart,limit:10000,sort:"asc"}; if(token) p.page_token=token;
      const r=await fetch(ALP+"/v1beta3/crypto/us/bars?"+new URLSearchParams(p)); if(!r.ok) throw new Error("Couldn't load crypto history.");
      const j=await r.json(); (j.bars?.[key]||[]).forEach(b=>bars.push({t:Date.parse(b.t),c:b.c})); token=j.next_page_token; }while(token&&++guard<10);
    src="Alpaca crypto";
  } else if(!otc && hasAlp()){
    let token=null, guard=0;
    do{ const p={timeframe:"1Day",start:fetchStart,end:new Date(now-16*60e3).toISOString(),limit:10000,sort:"asc",adjustment:"all",feed:"sip"}; if(token) p.page_token=token;
      const j=await alpGet("/v2/stocks/"+encodeURIComponent(key)+"/bars",p); (j.bars||[]).forEach(b=>bars.push({t:Date.parse(b.t),c:b.c})); token=j.next_page_token; }while(token&&++guard<10);
    src="Alpaca (split- and dividend-adjusted)";
  } else if(PROXY.td||tdKey){
    const viaProxy=PROXY.td||!tdKey, p=new URLSearchParams({symbol:key,interval:"1day",outputsize:"5000",order:"ASC",start_date:fetchStart.slice(0,10)}); if(!viaProxy) p.set("apikey",tdKey);
    await tdThrottle(); const r=await fetch((viaProxy?"/api/td?":"https://api.twelvedata.com/time_series?")+p); const j=await r.json();
    if(j.status!=="ok"||!j.values) throw new Error(j.message||"No daily history for this symbol.");
    bars=j.values.map(v=>({t:parseLocal(v.datetime),c:+v.close})); src="Twelve Data";
  } else throw new Error("Backtests need a data key. See the note at the top of the page.");
  bars=bars.filter(b=>isFinite(b.c)&&b.c>0);
  const data={bars,src}; DAILY.set(ck,{at:Date.now(),data}); return data;
}
function readParams(){ const s=$("btStrat").value, p={}; let bad=null;
  for(const [id,label,,min,max] of [...STRATS[s].params, ...(s==="dca"?[]:[COST])]){
    const v=parseFloat($("bt_"+id).value); if(!isFinite(v)||v<min||v>max){ bad=`${label} must be between ${min} and ${max}.`; break; }
    p[id]= id==="cost"||id==="amount" ? v : Math.round(v); }
  if(!bad && s==="sma" && p.fast>=p.slow) bad="The fast average must be shorter than the slow one.";
  if(!bad && s==="rsi" && p.buy>=p.sell) bad="The buy level must be below the sell level.";
  return {s,p,bad}; }
function btShowMsg(t){ $("btMsg").hidden=false; $("btMsg").textContent=t; $("btOut").hidden=true; }
async function runBacktest(){
  const key=cur.sym; if(!key) return; const id=++bt.req;
  const {s,p,bad}=readParams(); if(bad){ btShowMsg(bad); return; }
  const period=$("btPeriod").value;
  btShowMsg("Loading daily prices…"); $("btRun").disabled=true;
  try{
    const {bars,src}=await fetchDaily(key,period); if(id!==bt.req) return;
    const evalFrom = period==="max" ? -Infinity : Date.now()-(+period)*365.25*864e5;
    let start=bars.findIndex(b=>b.t>=evalFrom); if(start<0) start=bars.length;
    let res;
    if(s==="dca"){ if(bars.length-start<25) throw new Error("Not enough daily history for this period yet."); res=backtestDCA(bars,start,p.amount); }
    else {
      const {want,first}=signalSeries(s,bars.map(b=>b.c),p);
      start=Math.max(start,first);
      if(bars.length-start<25) throw new Error(`Not enough history: this rule needs ${first+25} trading days and only ${bars.length} are available. Try a longer period or shorter settings.`);
      res=backtestPositions(bars,want,start,p.cost||0,S.get(key).kind==="crypto"?365:252);
    }
    res.src=src; res.strat=s; bt.key=key; bt.last=res; renderBacktest(res);
  }catch(err){ if(id===bt.req) btShowMsg(err.message||"Couldn't run the backtest."); }
  finally{ if(id===bt.req) $("btRun").disabled=false; }
}
const pctTxt=(v,d=1)=>v==null||!isFinite(v)?"—":(v>0?"+":"")+(v*100).toFixed(d)+"%";
const usd=v=>"$"+Math.round(v).toLocaleString("en-US");
const dShort=t=>new Date(t).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"});
function renderBacktest(r){
  $("btMsg").hidden=true; $("btOut").hidden=false;
  const range=`${dShort(r.from)} – ${dShort(r.to)}`, sym=symOf(cur.sym);
  let stats, verdict, legend;
  if(r.kind==="dca"){
    stats={"Invested":usd(r.invested),"Value now":usd(r.final),"Gain":pctTxt(r.total),"Lump sum instead":pctTxt(r.lumpTotal),"Monthly buys":r.buys,"Worst dip vs invested":pctTxt(r.maxDD)};
    verdict=`Investing monthly in ${sym} from ${range} turned ${usd(r.invested)} into ${usd(r.final)} (${pctTxt(r.total)}). Putting the same total in on day one would have returned ${pctTxt(r.lumpTotal)}.`;
    legend=[["Portfolio value","var(--accent)"],["Amount invested","var(--muted)"]];
  } else {
    stats={"Strategy return":pctTxt(r.total),"Buy & hold":pctTxt(r.bTotal),"Per year":pctTxt(r.cagr),"Worst drop":pctTxt(r.maxDD),"Buy & hold worst drop":pctTxt(r.bMaxDD),
      "Trades":r.nTrades,"Win rate":r.winRate==null?"—":Math.round(r.winRate*100)+"%","Time invested":Math.round(r.exposure*100)+"%","Sharpe (approx.)":r.sharpe==null?"—":r.sharpe.toFixed(2)};
    const beat=r.total>r.bTotal, safer=r.maxDD>r.bMaxDD;
    verdict=`From ${range}, $10,000 in this strategy became ${usd(r.final)} (${pctTxt(r.total)}), versus ${pctTxt(r.bTotal)} for simply holding ${sym}. `+
      (beat? "It beat buy-and-hold" : "It trailed buy-and-hold")+(safer? ", with a smaller worst drop." : ", and its worst drop was no smaller.");
    legend=[["Strategy","var(--accent)"],["Buy & hold","var(--muted)"]];
  }
  $("btVerdict").textContent=verdict;
  $("btStats").replaceChildren(...Object.entries(stats).map(([k,v])=>{ const d=document.createElement("div"), a=document.createElement("span"), b=document.createElement("b"); a.textContent=k; b.textContent=v; d.append(a,b); return d; }));
  $("btLegend").replaceChildren(...legend.map(([t,col])=>{ const s=document.createElement("span"), i=document.createElement("i"); i.style.background=col; s.append(i,document.createTextNode(t)); return s; }),
    Object.assign(document.createElement("span"),{textContent:"Data: "+r.src}));
  const wrap=$("btTradesWrap"); wrap.hidden=r.kind==="dca"||!r.trades.length;
  if(!wrap.hidden){
    const head=document.createElement("tr"); ["Bought","Sold","Return"].forEach(h=>{ const th=document.createElement("th"); th.textContent=h; head.append(th); });
    const rows=r.trades.slice(-8).reverse().map(t=>{ const tr=document.createElement("tr");
      [dShort(t.entryT)+" at "+fmtPx(t.entryPx), t.open?"Still holding":dShort(t.exitT)+" at "+fmtPx(t.exitPx), pctTxt(t.ret)].forEach((v,i)=>{ const td=document.createElement("td"); td.textContent=v; if(i===2) td.className=t.ret>=0?"up":"dn"; tr.append(td); });
      return tr; });
    const cap=document.createElement("caption"); cap.className="msg"; cap.style.textAlign="left"; cap.style.paddingBottom="6px"; cap.textContent=r.trades.length>8?`Last 8 of ${r.trades.length} trades`:"Trades";
    $("btTrades").replaceChildren(cap,head,...rows);
  }
  drawEquity(r);
}
function drawEquity(r){
  const svg=$("btChart"), W=Math.max(300,$("btBox").clientWidth), H=260, m={l:6,r:72,t:12,b:24};
  svg.setAttribute("viewBox",`0 0 ${W} ${H}`); svg.style.height=H+"px";
  const A=r.curve, B=r.bench, all=[...A,...B].map(p=>p.v);
  let lo=Math.min(...all), hi=Math.max(...all); const pad=(hi-lo)*0.08||hi*0.02||1; lo=Math.max(0,lo-pad); hi+=pad;
  const t0=A[0].t, t1=A[A.length-1].t, x=t=>m.l+(t-t0)/Math.max(1,t1-t0)*(W-m.l-m.r), y=v=>m.t+(1-(v-lo)/(hi-lo))*(H-m.t-m.b);
  const span=hi-lo, step0=span/4, mag=Math.pow(10,Math.floor(Math.log10(step0))), step=[1,2,2.5,5,10].map(f=>f*mag).find(s=>s>=step0);
  let g=""; for(let v=Math.ceil(lo/step)*step; v<=hi; v+=step){ const yy=y(v).toFixed(1);
    g+=`<line x1="${m.l}" x2="${W-m.r}" y1="${yy}" y2="${yy}" stroke="var(--line)"/><text x="${W-m.r+8}" y="${+yy+4}">${usd(v)}</text>`; }
  const nx=W<500?3:5; for(let k=0;k<nx;k++){ const t=t0+(t1-t0)*k/(nx-1), anchor=k===0?"start":k===nx-1?"end":"middle";
    g+=`<text x="${x(t).toFixed(1)}" y="${H-6}" text-anchor="${anchor}">${new Date(t).toLocaleDateString("en-US",{month:"short",year:"2-digit"})}</text>`; }
  const line=pts=>pts.map(p=>`${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
  const bStyle = r.kind==="dca" ? `stroke="var(--muted)" stroke-width="1.4"` : `stroke="var(--muted)" stroke-width="1.4" stroke-dasharray="5 4"`;
  svg.innerHTML=`${g}<polyline points="${line(B)}" fill="none" ${bStyle}/>
    <polygon points="${x(t0).toFixed(1)},${H-m.b} ${line(A)} ${x(t1).toFixed(1)},${H-m.b}" fill="var(--accent)" opacity=".1"/>
    <polyline points="${line(A)}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="${x(t1).toFixed(1)}" cy="${y(A[A.length-1].v).toFixed(1)}" r="3.5" fill="var(--accent)"/>`;
}

// ---------- Start ----------
renderBoard(); renderAlerts(); requestAnimationFrame(paint);
detectProxy().then(()=>{
  loadIndexes(); setInterval(loadIndexes,3*3600e3);
  if(PROXY.alpaca){ $("keyForm").hidden=true; alpId=alpSec=""; if(PROXY.td) tdKey="";
    ["mw.alpacaId","mw.alpacaSecret","mw.twelvedata"].forEach(k=>store.del(k)); }
  else $("keyForm").hidden=false;
  startLive(); otcLoop(); initPush(); initMail();
  if(boardView==="heat") hmRefresh(); if(boardView==="paper") renderPaper();
  // Opened from a notification (/?open=AAPL): show that symbol, then tidy the address
  const want=new URLSearchParams(location.search).get("open");
  if(want){ history.replaceState(null,"",location.pathname); if(S.has(want)) setTimeout(()=>openSheet(want),300); }
});
setInterval(()=>{ if(sortMode!=="mine" && !document.querySelector(".card.chosen")) renderBoard(); },10000);
