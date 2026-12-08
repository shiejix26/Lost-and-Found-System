// CvSU Bacoor Lost & Found — front-end prototype (localStorage, no database).
// Demo admin: admin@cvsu.edu.ph / Admin@123. Production needs a secure backend + hashed passwords.
const EMAIL_PATTERN=/^[a-zA-Z0-9._%+-]+@cvsu\.edu\.ph$/i;
const $=id=>document.getElementById(id);
// Storage: localStorage, with a window.name fallback when the browser/preview blocks localStorage.
let LS=false;try{localStorage.setItem("__t","1");localStorage.removeItem("__t");LS=true}catch{}
const WN=()=>{try{return JSON.parse(window.name||"{}")||{}}catch{return {}}};
const rawGet=k=>LS?localStorage.getItem(k):(WN()[k]??null);
const rawSet=(k,v)=>{if(LS)localStorage.setItem(k,v);else{const w=WN();w[k]=v;window.name=JSON.stringify(w)}};
const rawDel=k=>{if(LS)localStorage.removeItem(k);else{const w=WN();delete w[k];window.name=JSON.stringify(w)}};
const J=(k,d)=>{try{return JSON.parse(rawGet(k))??d}catch{return d}};
const S=(k,v)=>rawSet(k,JSON.stringify(v));
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const getReports=()=>J("cvsuReports",[]), getClaims=()=>J("cvsuClaims",[]), getAccounts=()=>J("cvsuAccounts",[]);
function getUser(){const u=J("cvsuUser",null);if(!u)return null;const a=getAccounts().find(x=>x.email===u.email);let alive=true;
  if(u.temp){try{alive=!!sessionStorage.getItem("cvsuAlive")}catch{}}
  if(!a||a.banned||!alive){rawDel("cvsuUser");return null}return{...u,role:a.role}}
const fmt=d=>new Date(/^\d{4}-\d\d-\d\d$/.test(d)?d+"T00:00:00":d).toLocaleDateString("en-PH",{year:"numeric",month:"long",day:"numeric"});
function setMessage(el,t,type){if(el){el.textContent=t;el.className="form-message "+type}}
function toast(t){const el=$("toast");if(!el)return;el.textContent=t;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2600)}
function log(action){const l=J("cvsuLog",[]);l.unshift({t:Date.now(),by:(getUser()||{}).email||"guest",action});S("cvsuLog",l.slice(0,100))}
const localISO=(d=new Date())=>new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10);
const NAME_RE=/^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ .,'-]{1,59}$/;
function idError(id){const y=+id.slice(0,4),cy=new Date().getFullYear();
  if(!/^\d{9}$/.test(id))return "Student/Personnel ID must be exactly 9 digits (example: 202411522).";
  if(y<2000||y>cy)return "The first 4 digits of the ID must be a valid year (2000 to "+cy+").";return ""}
function pwError(p){if(p.length<8)return "Password must be at least 8 characters.";if(p.length>64)return "Password must be at most 64 characters.";
  if(/\s/.test(p))return "Password must not contain spaces.";if(!/[A-Za-z]/.test(p)||!/\d/.test(p))return "Password must include at least one letter and one number.";return ""}
const digitsOnly=el=>el.addEventListener("input",()=>{el.value=el.value.replace(/\D/g,"").slice(0,9)});
const catKey=c=>/gadget/i.test(c)?"gadgets":/school/i.test(c)?"school":"personal";

// ---- seed demo data once ----
(function seed(){
  const a=getAccounts();
  if(!a.some(u=>u.role==="admin")){a.push({name:"Lost & Found Admin",email:"admin@cvsu.edu.ph",id:"202400001",password:"Admin@123",role:"admin"});S("cvsuAccounts",a)}
  if(rawGet("cvsuReports")===null){
    const d=n=>new Date(Date.now()-n*864e5).toISOString().slice(0,10);
    const mk=(id,name,status,category,location,n,emoji,description)=>({id,name,status,category,location,date:d(n),emoji,description,state:"active",reportedBy:"admin@cvsu.edu.ph",createdAt:Date.now()-n*864e5});
    S("cvsuReports",[
      mk("s1","Black Wallet","found","Personal belongings","Near the Library",1,"👛","Black wallet found near the Library."),
      mk("s2","Wireless Earbuds","lost","Gadgets & accessories","Computer Laboratory",2,"🎧","Earbuds in a small charging case."),
      mk("s3","Green Tumbler","found","Personal belongings","Main Campus",3,"🥤","Green reusable tumbler."),
      mk("s4","Blue Notebook","lost","School supplies","Classroom Building",4,"📘","Blue notebook with class notes."),
      mk("s5","Keychain with Keys","found","Personal belongings","Student Center",5,"🔑","Set of keys with a keychain."),
      mk("s6","Phone Charger","lost","Gadgets & accessories","Canteen",6,"🔌","Phone charger missing near the Canteen.")]);
  }
})();
const publicItems=()=>getReports().filter(r=>r.state==="active").sort((a,b)=>b.createdAt-a.createdAt).map(r=>({...r,categoryKey:catKey(r.category)}));

// ---- cards & modal ----
function itemCard(i){return `<article class="item-card"><div class="item-thumb ${i.categoryKey==="gadgets"?"gadget":i.categoryKey==="school"?"school":""}">${i.photo?`<img class="thumb-img" src="${esc(i.photo)}" alt="">`:`<span>${esc(i.emoji||"📦")}</span>`}<b class="pill ${i.status}">${i.status}</b></div><div class="item-content"><small>${esc(i.category||"OTHER")}</small><h3>${esc(i.name)}</h3><p>⌖ &nbsp;${esc(i.location)}</p><p>▦ &nbsp;${esc(fmt(i.date))}</p><button type="button" data-item-id="${esc(i.id)}">View item details →</button></div></article>`}
function modal(html){closeModal();const m=document.createElement("div");m.className="modal";m.id="modal";m.setAttribute("role","dialog");m.setAttribute("aria-modal","true");m.innerHTML=`<div class="modal-box"><button class="modal-x" aria-label="Close">×</button>${html}</div>`;m.addEventListener("click",e=>{if(e.target===m||e.target.classList.contains("modal-x"))closeModal()});document.body.appendChild(m);return m}
function closeModal(){const m=$("modal");if(m)m.remove()}
function openItem(i){
  const u=getUser(),isFound=i.status==="found",own=!!u&&i.reportedBy===u.email;
  const m=modal(`${i.photo?`<img class="modal-img" src="${esc(i.photo)}" alt="">`:`<div class="modal-emoji">${esc(i.emoji||"📦")}</div>`}<b class="pill ${i.status}">${i.status}</b><h2>${esc(i.name)}</h2><p class="muted">${esc(i.category)} • ${esc(i.location)} • ${esc(fmt(i.date))}</p><p>${esc(i.description||"No additional description.")}</p>
  <div class="notice"><strong>Verification required.</strong><br>Claiming an item needs further verification. You must state the item's <b>condition</b> and its <b>private ownership markings</b> (details not visible in the listing, such as scratches, engravings, stickers, contents, or serial numbers). Claims that do not match will be rejected, and the item is released only after the admin confirms them.</div>
  ${own?'<div class="notice">This is your own report, so you cannot claim it. Manage it in <a href="my.html">My Account</a>.</div>':u?`<form id="claimForm">${isFound?`<label>Condition of the item (as you last saw it)</label><textarea id="claimCond" rows="2" maxlength="300" placeholder="e.g. Slightly worn, cracked corner, missing zipper pull" required></textarea><label>Private ownership markings</label><textarea id="claimMarks" rows="2" maxlength="300" placeholder="e.g. Initials engraved inside, sticker on the back, serial no., contents" required></textarea>`:`<label>Where/when did you find it?</label><textarea id="claimProof" rows="3" maxlength="300" required></textarea>`}<label>Contact number or alternate contact</label><input id="claimContact" placeholder="09XXXXXXXXX or name@cvsu.edu.ph" maxlength="60" required><button class="btn primary full" type="submit">${isFound?"Submit claim":"I found this item"}</button><p class="form-message" id="claimMsg"></p></form>`:`<a class="btn primary full" href="login.html">Log in to ${isFound?"claim":"respond"}</a>`}`);
  const f=m.querySelector("#claimForm");if(f)f.addEventListener("submit",e=>{e.preventDefault();
    const msg=$("claimMsg"),val=isFound?[$("claimCond").value.trim(),$("claimMarks").value.trim()]:[$("claimProof").value.trim()];
    if(!getReports().some(r=>r.id===i.id&&r.state==="active"))return setMessage(msg,"This item is no longer available.","error");
    if(val.some(x=>x.length<5))return setMessage(msg,"Please give more detail (at least 5 characters in each field).","error");
    const ct=$("claimContact").value.trim().replace(/[\s-]/g,"");if(!(/^(\+63|0)9\d{9}$/.test(ct)||EMAIL_PATTERN.test(ct)))return setMessage(msg,"Enter a valid PH mobile number (09XXXXXXXXX) or a CvSU email.","error");
    const c=getClaims();if(c.some(x=>x.itemId===i.id&&x.email===u.email&&x.state==="pending"))return setMessage($("claimMsg"),"You already have a pending claim for this item.","error");
    c.unshift({id:"c"+Date.now(),itemId:i.id,itemName:i.name,kind:isFound?"claim":"found-response",email:u.email,name:u.name,proof:isFound?"Condition: "+$("claimCond").value.trim()+" | Private markings: "+$("claimMarks").value.trim():$("claimProof").value.trim(),contact:$("claimContact").value.trim(),state:"pending",createdAt:Date.now()});S("cvsuClaims",c);log("Submitted claim on "+i.name);f.querySelector("button[type=submit]").disabled=true;
    setMessage($("claimMsg"),"Submitted! Track its status in My Account.","success");setTimeout(closeModal,1200)})}
function bindItemClicks(grid){grid.addEventListener("click",e=>{const b=e.target.closest("[data-item-id]");if(b){const i=publicItems().find(x=>x.id===b.dataset.itemId);if(i)openItem(i)}})}

// ---- public pages ----
function setupMenu(){const t=$("menuToggle"),l=$("navLinks");if(t&&l)t.addEventListener("click",()=>{const o=l.classList.toggle("open");t.setAttribute("aria-expanded",String(o))})}
function setupAccountNav(){const l=$("accountNav"),u=getUser();if(l&&u){l.textContent=u.role==="admin"?"Admin Panel":"My Account";l.href=u.role==="admin"?"admin.html":"my.html"}}
function renderHome(){const g=$("homeItems");if(!g)return;g.innerHTML=publicItems().slice(0,3).map(itemCard).join("");bindItemClicks(g)}
function renderBrowse(){const g=$("browseItems");if(!g)return;const s=$("browseSearch"),st=$("statusFilter"),c=$("categoryFilter"),em=$("browseEmpty");
  const up=()=>{const q=s.value.trim().toLowerCase(),r=publicItems().filter(i=>(i.name+" "+i.location+" "+i.category+" "+(i.description||"")).toLowerCase().includes(q)&&(st.value==="all"||i.status===st.value)&&(c.value==="all"||i.categoryKey===c.value));g.innerHTML=r.map(itemCard).join("");em.hidden=r.length>0};
  [s,st,c].forEach(e=>e.addEventListener("input",up));bindItemClicks(g);up()}
function setupShowPassword(){document.querySelectorAll(".show-pass").forEach(b=>b.addEventListener("click",()=>{const i=$(b.dataset.target);i.type=i.type==="password"?"text":"password";b.textContent=i.type==="password"?"Show":"Hide"}))}

// ---- auth ----
function setupRegister(){const f=$("registerForm");if(!f)return;const idEl=$("campusId");digitsOnly(idEl);idEl.setAttribute("inputmode","numeric");idEl.maxLength=9;idEl.placeholder="e.g. 202411522";$("fullName").maxLength=60;$("regEmail").maxLength=100;$("regPassword").maxLength=64;$("confirmPassword").maxLength=64;f.addEventListener("submit",e=>{e.preventDefault();const name=$("fullName").value.trim().replace(/\s+/g," "),email=$("regEmail").value.trim().toLowerCase(),id=$("campusId").value.trim(),pw=$("regPassword").value,cf=$("confirmPassword").value,m=$("registerMessage");
  if(!name||!email||!id||!pw||!cf)return setMessage(m,"Please complete all required fields.","error");
  if(!EMAIL_PATTERN.test(email))return setMessage(m,"Use your CvSU email ending in @cvsu.edu.ph.","error");
  if(!NAME_RE.test(name))return setMessage(m,"Enter a valid full name (letters only, at least 2 characters).","error");const ie=idError(id);if(ie)return setMessage(m,ie,"error");const pe=pwError(pw);if(pe)return setMessage(m,pe,"error");
  if(pw!==cf)return setMessage(m,"Passwords do not match.","error");
  if(!$("terms").checked)return setMessage(m,"Please agree to use the system responsibly.","error");
  const a=getAccounts();if(a.some(u=>u.email===email))return setMessage(m,"This email is already registered. Please log in.","error");if(a.some(u=>u.id===id))return setMessage(m,"This ID is already registered to another account.","error");
  a.push({name,email,id,password:pw,role:"user",createdAt:Date.now()});S("cvsuAccounts",a);setMessage(m,"Account created. Redirecting to login...","success");f.querySelector("button[type=submit]").disabled=true;setTimeout(()=>location.href="login.html",1200)})}
function setupLogin(){const f=$("loginForm");if(!f)return;f.addEventListener("submit",e=>{e.preventDefault();const email=$("email").value.trim().toLowerCase(),m=$("loginMessage");
  if(!EMAIL_PATTERN.test(email))return setMessage(m,"Use your CvSU email ending in @cvsu.edu.ph.","error");
  if(!$("password").value)return setMessage(m,"Please enter your password.","error");
  const lk=J("cvsuLock",{n:0,until:0});if(Date.now()<lk.until)return setMessage(m,"Too many failed attempts. Try again in "+Math.ceil((lk.until-Date.now())/1000)+" seconds.","error");
  const u=getAccounts().find(x=>x.email===email&&x.password===$("password").value);
  if(!u){lk.n++;if(lk.n>=5){lk.until=Date.now()+6e4;lk.n=0}S("cvsuLock",lk);return setMessage(m,"No matching account. Check your details or register first.","error")}S("cvsuLock",{n:0,until:0});
  if(u.banned)return setMessage(m,"This account is suspended. Contact the administrator.","error");
  S("cvsuUser",{name:u.name,email:u.email,id:u.id,role:u.role,temp:!$("remember").checked});try{sessionStorage.setItem("cvsuAlive","1")}catch{}log("Logged in");setMessage(m,"Login successful. Redirecting...","success");setTimeout(()=>location.href=u.role==="admin"?"admin.html":"index.html",800)})}
function logout(){log("Logged out");rawDel("cvsuUser");location.href="index.html"}

// ---- report ----
function shrink(file){return new Promise(res=>{if(!file)return res("");const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const s=Math.min(1,480/im.width),c=document.createElement("canvas");c.width=im.width*s;c.height=im.height*s;const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);res(c.toDataURL("image/jpeg",.7))};im.onerror=()=>res("");im.src=r.result};r.readAsDataURL(file)})}
function setupReport(){const f=$("reportForm");if(!f)return;const u=getUser(),n=$("reportLoginNotice");
  if(!u){f.querySelectorAll("input,select,textarea,button").forEach(e=>e.disabled=true);return}
  n.textContent="Signed in as "+u.email+". "+(u.role==="admin"?"Admin reports are published immediately.":"Reports are reviewed by the admin before being published.");
  $("date").max=localISO();$("date").min=localISO(new Date(Date.now()-365*864e5));$("itemName").maxLength=60;$("location").maxLength=80;$("description").maxLength=500;
  if(new URLSearchParams(location.search).get("type")==="found")$("reportType").value="found";
  f.addEventListener("submit",async e=>{e.preventDefault();const m=$("reportMessage"),v=id=>$(id).value.trim(),bad=t=>setMessage(m,t,"error");
    if(!$("reportType").value||!v("itemName")||!$("category").value||!v("location")||!v("date")||!v("description"))return setMessage(m,"Please complete all required fields.","error");
    if(!$("accurate").checked)return bad("Please confirm the information is accurate.");
    if(v("itemName").length<2)return bad("Item name must be at least 2 characters.");
    if(v("date")>localISO())return bad("The date cannot be in the future.");
    if(v("date")<localISO(new Date(Date.now()-365*864e5)))return bad("The date cannot be more than one year ago.");
    if(v("description").length<10)return bad("Description must be at least 10 characters.");
    const ph=$("photo").files[0];if(ph&&(!/^image\//.test(ph.type)||ph.size>5*1048576))return bad("The photo must be an image under 5 MB.");
    const sb=f.querySelector("button[type=submit]");sb.disabled=true;
    const photo=await shrink($("photo").files[0]),r=getReports();
    r.unshift({id:"r"+Date.now(),name:v("itemName"),status:$("reportType").value,category:$("category").value,location:v("location"),date:v("date"),description:v("description"),photo,emoji:"📦",reportedBy:u.email,state:u.role==="admin"?"active":"pending",createdAt:Date.now()});
    try{S("cvsuReports",r)}catch{sb.disabled=false;return bad("Storage is full. Try a smaller photo.")}
    log("Submitted report: "+v("itemName"));setMessage(m,u.role==="admin"?"Published.":"Submitted for admin review. Track it in My Account.","success");f.reset();setTimeout(()=>location.href=u.role==="admin"?"browse.html":"my.html",1300)})}

// ---- my account ----
const badge=s=>`<span class="st st-${s}">${s}</span>`;
function renderMy(){const root=$("myRoot");if(!root)return;const u=getUser();
  if(!u){root.innerHTML='<div class="notice">Please <a href="login.html">log in</a> to view your account.</div>';return}
  const draw=()=>{const rs=getReports().filter(r=>r.reportedBy===u.email),cs=getClaims().filter(c=>c.email===u.email);
    root.innerHTML=`<div class="acct"><div><h2>${esc(u.name)}</h2><p class="muted">${esc(u.email)} • ID ${esc(u.id)}</p></div><button class="btn outline" data-act="logout">Log out</button></div>
    <h3>My Reports (${rs.length})</h3>${rs.length?`<div class="tbl-wrap"><table><tr><th>Item</th><th>Type</th><th>Status</th><th></th></tr>${rs.map(r=>`<tr><td>${esc(r.name)}<br><small>${esc(r.location)}</small></td><td>${r.status}</td><td>${badge(r.state)}</td><td>${r.state==="active"?`<button class="mini" data-act="mine-return" data-id="${r.id}">Mark resolved</button> `:""}<button class="mini danger" data-act="mine-del" data-id="${r.id}">Delete</button></td></tr>`).join("")}</table></div>`:'<p class="muted">No reports yet. <a href="report.html">Report an item</a>.</p>'}
    <h3>My Claims & Responses (${cs.length})</h3>${cs.length?`<div class="tbl-wrap"><table><tr><th>Item</th><th>Type</th><th>Status</th></tr>${cs.map(c=>`<tr><td>${esc(c.itemName)}</td><td>${c.kind}</td><td>${badge(c.state)}${c.state==="approved"?"<br><small>Go to the lost &amp; found office with a valid ID.</small>":""}</td></tr>`).join("")}</table></div>`:'<p class="muted">No claims yet.</p>'}`};
  root.addEventListener("click",e=>{const b=e.target.closest("[data-act]");if(!b)return;const a=b.dataset.act;
    if(a==="logout")return logout();
    let r=getReports();if(a==="mine-del"){if(!confirm("Delete this report?"))return;r=r.filter(x=>x.id!==b.dataset.id);S("cvsuClaims",getClaims().filter(c=>c.itemId!==b.dataset.id))}else r=r.map(x=>x.id===b.dataset.id?{...x,state:"returned"}:x);
    S("cvsuReports",r);log("Updated own report");draw()});draw()}

// ---- admin ----
function renderAdmin(){const root=$("adminRoot");if(!root)return;const u=getUser();
  if(!u||u.role!=="admin"){root.innerHTML='<div class="notice">Admin access only. <a href="login.html">Log in as administrator</a>.</div>';return}
  let tab="overview",rf="all";
  const csv=()=>{const rows=[["Item","Type","Category","Location","Date","Status","Reported by"],...getReports().map(r=>[r.name,r.status,r.category,r.location,r.date,r.state,r.reportedBy])];const b=new Blob([rows.map(r=>r.map(c=>{c=String(c);if(/^[=+\-@]/.test(c))c="'"+c;return '"'+c.replace(/"/g,'""')+'"'}).join(",")).join("\n")],{type:"text/csv"});const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="lost-and-found-report.csv";a.click()};
  const views={
    overview(){const r=getReports(),c=getClaims(),n=s=>r.filter(x=>x.state===s).length,cats={};r.forEach(x=>cats[x.category]=(cats[x.category]||0)+1);const max=Math.max(1,...Object.values(cats));
      return `<div class="stats">${[["Pending reports",n("pending")],["Active listings",n("active")],["Returned",n("returned")],["Pending claims",c.filter(x=>x.state==="pending").length],["Users",getAccounts().filter(x=>x.role!=="admin").length],["Lost / Found",r.filter(x=>x.status==="lost").length+" / "+r.filter(x=>x.status==="found").length]].map(([a,b])=>`<div class="stat"><b>${b}</b><span>${a}</span></div>`).join("")}</div><h3>Reports by category</h3>${Object.entries(cats).map(([k,v])=>`<div class="bar"><span>${esc(k)}</span><i style="width:${v/max*100}%"></i><b>${v}</b></div>`).join("")||"<p class='muted'>No data.</p>"}<p><button class="btn outline" data-act="csv">⬇ Export reports (CSV)</button></p>`},
    reports(){const r=getReports().filter(x=>rf==="all"||x.state===rf);
      return `<select id="rf">${["all","pending","active","returned","rejected"].map(s=>`<option ${s===rf?"selected":""}>${s}</option>`).join("")}</select><div class="tbl-wrap"><table><tr><th>Item</th><th>Type</th><th>By</th><th>Status</th><th>Actions</th></tr>${r.map(x=>`<tr><td>${x.photo?`<img class="tiny" src="${esc(x.photo)}" alt="">`:""}<b>${esc(x.name)}</b><br><small>${esc(x.location)} • ${esc(x.date)}<br>${esc(x.description)}</small></td><td>${x.status}</td><td><small>${esc(x.reportedBy)}</small></td><td>${badge(x.state)}</td><td>${x.state==="pending"?`<button class="mini" data-act="r-active" data-id="${x.id}">Approve</button> <button class="mini danger" data-act="r-rejected" data-id="${x.id}">Reject</button>`:""}${x.state==="active"?`<button class="mini" data-act="r-returned" data-id="${x.id}">Mark returned</button> `:""}<button class="mini danger" data-act="r-del" data-id="${x.id}">Delete</button></td></tr>`).join("")||"<tr><td colspan=5>None.</td></tr>"}</table></div>`},
    claims(){const c=getClaims();return `<div class="tbl-wrap"><table><tr><th>Item</th><th>Claimant</th><th>Proof / details</th><th>Status</th><th></th></tr>${c.map(x=>`<tr><td>${esc(x.itemName)}<br><small>${x.kind}</small></td><td>${esc(x.name)}<br><small>${esc(x.email)}<br>${esc(x.contact)}</small></td><td><small>${esc(x.proof)}</small></td><td>${badge(x.state)}</td><td>${x.state==="pending"?`<button class="mini" data-act="c-approved" data-id="${x.id}">Approve</button> <button class="mini danger" data-act="c-rejected" data-id="${x.id}">Reject</button>`:""}</td></tr>`).join("")||"<tr><td colspan=5>No claims.</td></tr>"}</table></div>`},
    users(){return `<div class="tbl-wrap"><table><tr><th>Name</th><th>Email</th><th>ID</th><th>Role</th><th></th></tr>${getAccounts().map(x=>`<tr><td>${esc(x.name)}</td><td>${esc(x.email)}</td><td>${esc(x.id)}</td><td>${x.role}${x.banned?" (suspended)":""}</td><td>${x.role==="admin"?"":`<button class="mini" data-act="u-ban" data-id="${esc(x.email)}">${x.banned?"Reinstate":"Suspend"}</button> <button class="mini" data-act="u-admin" data-id="${esc(x.email)}">Make admin</button> <button class="mini danger" data-act="u-del" data-id="${esc(x.email)}">Delete</button>`}</td></tr>`).join("")}</table></div>`},
    log(){return `<div class="tbl-wrap"><table><tr><th>Time</th><th>User</th><th>Action</th></tr>${J("cvsuLog",[]).map(l=>`<tr><td>${new Date(l.t).toLocaleString()}</td><td>${esc(l.by)}</td><td>${esc(l.action)}</td></tr>`).join("")||"<tr><td colspan=3>Empty.</td></tr>"}</table></div>`}};
  const draw=()=>{root.innerHTML=`<div class="acct"><div><h2>Admin Dashboard</h2><p class="muted">${esc(u.email)}</p></div><button class="btn outline" data-act="logout">Log out</button></div><div class="tabs">${Object.keys(views).map(t=>`<button class="${t===tab?"on":""}" data-tab="${t}">${t[0].toUpperCase()+t.slice(1)}</button>`).join("")}</div>${views[tab]()}`;const s=$("rf");if(s)s.onchange=()=>{rf=s.value;draw()}};
  root.addEventListener("click",e=>{const t=e.target.closest("[data-tab]");if(t){tab=t.dataset.tab;return draw()}
    const b=e.target.closest("[data-act]");if(!b)return;const [a,v]=b.dataset.act.split("-"),id=b.dataset.id;
    if(b.dataset.act==="logout")return logout();if(b.dataset.act==="csv")return csv();if(b.dataset.act==="u-admin"&&!confirm("Give this user admin rights?"))return;
    let R=getReports(),C=getClaims(),A=getAccounts();
    if(a==="r"){if(v==="del"){if(!confirm("Delete this report?"))return;R=R.filter(x=>x.id!==id);S("cvsuClaims",C.filter(c=>c.itemId!==id))}else R=R.map(x=>x.id===id?{...x,state:v}:x);S("cvsuReports",R)}
    if(a==="c"){const cl=C.find(x=>x.id===id);C=C.map(x=>x.id===id?{...x,state:v}:(v==="approved"&&x.itemId===cl.itemId&&x.state==="pending"?{...x,state:"rejected"}:x));S("cvsuClaims",C);if(v==="approved")S("cvsuReports",R.map(x=>x.id===cl.itemId?{...x,state:"returned"}:x))}
    if(a==="u"){if(v==="del"){if(!confirm("Delete this user?"))return;A=A.filter(x=>x.email!==id)}else A=A.map(x=>x.email===id?(v==="ban"?{...x,banned:!x.banned}:{...x,role:"admin"}):x);S("cvsuAccounts",A)}
    log(b.dataset.act+" "+id);draw()});draw()}

function setupForgot(){const f=$("forgotForm");if(!f)return;digitsOnly($("fId"));f.addEventListener("submit",e=>{e.preventDefault();const m=$("forgotMessage"),email=$("fEmail").value.trim().toLowerCase(),pw=$("fPass").value,a=getAccounts(),u=a.find(x=>x.email===email&&x.id===$("fId").value.trim());
  if(!u)return setMessage(m,"Email and campus ID do not match any account.","error");const pe=pwError(pw);if(pe)return setMessage(m,pe,"error");
  u.password=pw;S("cvsuAccounts",a);setMessage(m,"Password updated. Redirecting to login...","success");setTimeout(()=>location.href="login.html",1200)})}
function setupFx(){
  const hd=document.querySelector(".site-header");if(hd)addEventListener("scroll",()=>hd.classList.toggle("scrolled",scrollY>8),{passive:true});
  document.querySelectorAll(".steps article,.quick-card,.section-head").forEach(e=>e.classList.add("rv"));
  const R=getReports(),vals={reports:R.length,active:R.filter(r=>r.state==="active").length,returned:R.filter(r=>r.state==="returned").length,users:getAccounts().filter(a=>a.role!=="admin").length};
  const count=el=>{const t=vals[el.dataset.count]||0,t0=performance.now();const f=n=>{const p=Math.min(1,(n-t0)/1200);el.textContent=Math.round(t*(1-Math.pow(1-p,3)));if(p<1)requestAnimationFrame(f)};requestAnimationFrame(f)};
  if(!("IntersectionObserver" in window)){document.querySelectorAll(".rv").forEach(e=>e.classList.add("in"));document.querySelectorAll("[data-count]").forEach(e=>e.textContent=vals[e.dataset.count]||0);return}
  const io=new IntersectionObserver(es=>es.forEach(x=>{if(x.isIntersecting){x.target.classList.add("in");const c=x.target.querySelector("[data-count]");if(c)count(c);io.unobserve(x.target)}}),{threshold:.15});
  document.querySelectorAll(".rv").forEach(e=>io.observe(e))}
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeModal()});
document.addEventListener("DOMContentLoaded",()=>{
  if(!LS){const b=document.createElement("div");b.className="warn-bar";b.textContent="Your browser is blocking local storage, so data only lasts for this tab. Open the site in Chrome/Edge from your computer for permanent saving.";document.body.prepend(b)}
  [setupMenu,setupAccountNav,renderHome,renderBrowse,setupShowPassword,setupRegister,setupLogin,setupForgot,setupReport,renderMy,renderAdmin,setupFx].forEach(fn=>{try{fn()}catch(e){console.error(fn.name,e)}})});
