
// KENANGAN KOPI NUSANTARA — SUPABASE CLIENT
const SUPABASE_URL = "https://zvpcgwzjitismkldcufk.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_zt0UfGiNvRM1YJxmGxAuWg_YxE8iO6Q";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);
const REGION_ART={
"Sumatera":"assets/photos/origins/v54-sumatera.jpg","Jawa Barat":"assets/photos/origins/v54-jawa-barat.jpg","Jawa Tengah":"assets/photos/origins/v52-jawa-tengah.jpg","Jawa Timur":"assets/photos/origins/v54-jawa-timur.jpg","Indonesia Timur":"assets/photos/origins/v54-indonesia-timur.jpg"
};
const REGION_TEXT={
"Sumatera":"Bold, earthy, chocolate-led expressions.","Jawa Barat":"Fruity, grape, berry and winey character.","Jawa Tengah":"Sweet, smooth and comforting cups.","Jawa Timur":"Sweet, chocolate and caramel-driven profile.","Indonesia Timur":"Bold body with pronounced acidity."
};
let cart=JSON.parse(localStorage.getItem("kenangan_cart")||"[]");
let activeRegion="All";

const SEEDED_STORIES=[
 {id:"seed-1",name:"RAKA",city:"JAKARTA",coffee:"Pangalengan",method:"V60",rating:5,text:"The fruit character from West Java completely changed how I think about Indonesian coffee."},
 {id:"seed-2",name:"NADIA",city:"BANDUNG",coffee:"Kerinci Mossto",method:"Pour Over",rating:5,text:"Seasonal coffee gave me a reason to come back to the café and try something new."},
 {id:"seed-3",name:"ARYA",city:"BALI",coffee:"Bajawa",method:"French Press",rating:5,text:"Different beans. Different landscapes. Different memories. Bajawa felt warm, floral and deeply comforting."}
];
let communityStories=JSON.parse(localStorage.getItem("kenangan_stories")||"[]");
let deletedStories=JSON.parse(localStorage.getItem("kenangan_deleted_stories")||"[]");
let editedSeedStories=JSON.parse(localStorage.getItem("kenangan_edited_stories")||"{}");

// V11 Stories data layer: use the real local Node API when available,
// while keeping localStorage as a graceful fallback for the Vercel/static demo.
const STORIES_API="/api/stories";
let apiStories=null;
let storyApiAvailable=false;
let currentUser=JSON.parse(localStorage.getItem("kenangan_user")||"null");
let authToken=localStorage.getItem("kenangan_auth_token")||"";
const AUTH_API="/api/auth";


function normalizeLocalStories(){
 let changed=false;
 communityStories=communityStories.map((s,i)=>{
   if(!s.id){changed=true;return {...s,id:`legacy-${Date.now()}-${i}-${Math.random().toString(36).slice(2,8)}`};}
   return s;
 });
 if(changed)localStorage.setItem("kenangan_stories",JSON.stringify(communityStories));
}
normalizeLocalStories();

function getAllStories(){
 if(Array.isArray(apiStories)) return apiStories.filter(s=>s.status!=="unsent");
 const seeded=SEEDED_STORIES
  .filter(s=>!deletedStories.includes(s.id))
  .map(s=>editedSeedStories[s.id]?{...s,...editedSeedStories[s.id],id:s.id}:s);
 return [...communityStories,...seeded];
}
function storyIsLocal(id){return communityStories.some(s=>String(s.id)===String(id));}
function canManageStory(s){return !!currentUser && !!s.authorId && String(s.authorId)===String(currentUser.id);}
function renderStories(){
 const all=getAllStories();
 const grid=document.getElementById("storyGrid"); if(!grid)return;
 document.getElementById("storyCount").textContent=String(all.length).padStart(2,"0")+" STORIES";
 grid.innerHTML=all.map((s,i)=>`
  <article class="story-card ${i<3?'featured':''}">
   <div class="story-top"><span>${String(i+1).padStart(2,"0")}</span><span class="story-stars" aria-label="${Number(s.rating)} out of 5">${"★".repeat(Number(s.rating))}${"☆".repeat(5-Number(s.rating))}</span></div>
   <p>“${esc(s.text)}”</p>
   <div class="story-meta"><b>— ${esc(s.name).toUpperCase()} · ${esc(s.city).toUpperCase()}</b><small>${esc(s.coffee)} · ${esc(s.method)}</small></div>
   <div class="story-controls"><span>${canManageStory(s)?"YOUR STORY":"COMMUNITY STORY"}</span>${canManageStory(s)?`<div class="story-actions"><button type="button" onclick="editStory('${esc(String(s.id))}')">EDIT</button><button type="button" onclick="unsendStory('${esc(String(s.id))}')">UNSEND ×</button></div>`:""}</div>
  </article>`).join("");
}
function findStory(id){return getAllStories().find(s=>String(s.id)===String(id));}
async function authFetch(url,options={}){
 const headers={"Content-Type":"application/json",...(options.headers||{})};
 if(authToken)headers.Authorization=`Bearer ${authToken}`;
 const res=await fetch(url,{...options,headers});
 if(!res.ok)throw new Error(`Auth API ${res.status}`);
 return res.json();
}
function setSession(data){currentUser=data?.user||null;authToken=data?.token||"";if(currentUser)localStorage.setItem("kenangan_user",JSON.stringify(currentUser));else localStorage.removeItem("kenangan_user");if(authToken)localStorage.setItem("kenangan_auth_token",authToken);else localStorage.removeItem("kenangan_auth_token");updateAccountUI();renderStories();}
async function restoreSession(){
 if(!authToken){updateAccountUI();return;}
 try{
  const data=await authFetch(`${AUTH_API}/me`);
  currentUser=data.user;
  localStorage.setItem('kenangan_user',JSON.stringify(currentUser));
 }catch{
  // Vercel/static mode: keep the browser session instead of wiping it when /api is unavailable.
  currentUser=JSON.parse(localStorage.getItem('kenangan_user')||'null');
 }
 updateAccountUI();renderStories();
}
async function hashText(text){
 if(window.crypto?.subtle){
  const bytes=new TextEncoder().encode(text); const digest=await crypto.subtle.digest('SHA-256',bytes);
  return [...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,'0')).join('');
 }
 return btoa(unescape(encodeURIComponent(text)));
}
function localAccounts(){return JSON.parse(localStorage.getItem('kenangan_accounts')||'[]');}
function saveLocalAccounts(list){localStorage.setItem('kenangan_accounts',JSON.stringify(list));}
function localToken(){return `local-${Date.now()}-${Math.random().toString(36).slice(2,12)}`;}
async function localRegister(payload){
 const accounts=localAccounts(); const email=payload.email.toLowerCase();
 if(accounts.some(a=>a.email===email))throw new Error('LOCAL_409');
 const user={id:`local-${Date.now()}`,name:payload.name,email,createdAt:new Date().toISOString()};
 accounts.push({...user,passwordHash:await hashText(payload.password)}); saveLocalAccounts(accounts);
 return {token:localToken(),user};
}
async function localLogin(payload){
 const accounts=localAccounts(); const email=payload.email.toLowerCase(); const hash=await hashText(payload.password);
 const account=accounts.find(a=>a.email===email && a.passwordHash===hash);
 if(!account)throw new Error('LOCAL_401');
 const {passwordHash,...user}=account; return {token:localToken(),user};
}
function updateAccountUI(){const button=document.querySelector('.actions button[onclick="openAccount()"]');if(button)button.innerHTML=currentUser?'◉':'◯';}
function openAccount(){document.getElementById("accountModal").classList.add("open");renderAccount();}
function closeAccount(){document.getElementById("accountModal").classList.remove("open");}
function renderAccount(){document.querySelector('#accountModal .account-box')?.classList.remove('orders-account-box');const el=document.getElementById("accountContent");if(!el)return;if(currentUser){el.innerHTML=`<span class="eyebrow">YOUR KENANGAN</span><h2>Welcome back, ${esc(currentUser.name)}.</h2><p class="form-intro">Your account connects your stories to your Kenangan identity.</p><div class="account-panel"><div><span>NAME</span><b>${esc(currentUser.name)}</b></div><div><span>EMAIL</span><b>${esc(currentUser.email)}</b></div><div><span>STATUS</span><b>ACCOUNT ACTIVE</b></div></div><div class="account-actions"><button class="btn" onclick="location.hash='stories';closeAccount()">MY STORIES →</button><button class="btn secondary-btn" onclick="showMyOrders()">MY ORDERS →</button><button class="text-link" onclick="logoutAccount()">LOG OUT</button></div>`;}else{el.innerHTML=`<span class="eyebrow">YOUR KENANGAN</span><h2>Join the coffee journey.</h2><p class="form-intro">Create an account to publish, edit, and unsend your own Coffee Stories.</p><div class="auth-switch"><button class="active" id="loginTab" onclick="showAuthForm('login')">LOGIN</button><button id="registerTab" onclick="showAuthForm('register')">CREATE ACCOUNT</button></div><form id="authForm" class="auth-form" onsubmit="submitAuth(event)"></form><div id="authMessage" class="auth-message"></div>`;showAuthForm('login');}}
function showAuthForm(mode){const form=document.getElementById("authForm");if(!form)return;document.getElementById("loginTab")?.classList.toggle("active",mode==='login');document.getElementById("registerTab")?.classList.toggle("active",mode==='register');form.dataset.mode=mode;form.innerHTML=mode==='login'?`<label>EMAIL<input id="authEmail" type="email" required autocomplete="email" placeholder="you@example.com"></label><label>PASSWORD<input id="authPassword" type="password" required minlength="6" autocomplete="current-password" placeholder="••••••••"></label><button class="btn full" type="submit">LOGIN →</button>`:`<label>NAME<input id="authName" required maxlength="40" autocomplete="name" placeholder="Your name"></label><label>EMAIL<input id="authEmail" type="email" required autocomplete="email" placeholder="you@example.com"></label><label>PASSWORD<input id="authPassword" type="password" required minlength="6" autocomplete="new-password" placeholder="Minimum 6 characters"></label><button class="btn full" type="submit">CREATE ACCOUNT →</button>`;}
async function submitAuth(e){
 e.preventDefault();
 const mode=e.currentTarget.dataset.mode;
 const payload={email:document.getElementById('authEmail').value.trim(),password:document.getElementById('authPassword').value};
 if(mode==='register')payload.name=document.getElementById('authName').value.trim();
 const msg=document.getElementById('authMessage'); msg.textContent='';
 try{
  let data;
  try{
   data=await authFetch(`${AUTH_API}/${mode}`,{method:'POST',body:JSON.stringify(payload)});
  }catch(apiErr){
   // Deployed/static mode fallback: accounts live in this browser so the site remains usable on Vercel.
   data=mode==='register'?await localRegister(payload):await localLogin(payload);
   data.local=true;
  }
  setSession(data); closeAccount();
  alert(mode==='register'?'Account created. Welcome to Kenangan!':'Welcome back to Kenangan!');
 }catch(err){
  const m=String(err.message||'');
  msg.textContent=m.includes('LOCAL_409')||m.includes('409')?'Email is already registered.':m.includes('LOCAL_401')||m.includes('401')?'Email or password is incorrect.':'Unable to create the account right now. Please try again.';
 }
}
function showMyOrders(){
 const box=document.querySelector('#accountModal .account-box');
 box?.classList.add('orders-account-box');
 document.getElementById("accountContent").innerHTML=`<div class="orders-head"><div><span class="eyebrow">YOUR KENANGAN</span><h2>My Orders.</h2><p class="form-intro">A complete record of the coffees you have chosen, from order placed to the next cup.</p></div><button class="orders-back" onclick="renderAccount()">← ACCOUNT</button></div><div id="myOrdersContent"></div>`;
 loadMyOrders()
}
async function logoutAccount(){try{if(authToken)await authFetch(`${AUTH_API}/logout`,{method:"POST"});}catch{}setSession(null);renderAccount();}
async function storyFetch(url,options={}){
 const headers={"Content-Type":"application/json",...(options.headers||{})};if(authToken)headers.Authorization=`Bearer ${authToken}`;const res=await fetch(url,{...options,headers});
 if(!res.ok)throw new Error(`Story API ${res.status}`);
 return res.json();
}
async function loadStories(){
 try{
   const remote=await storyFetch(STORIES_API);
   storyApiAvailable=true;
   apiStories=Array.isArray(remote)?remote:[];
   // One-time migration: move older local user stories into the backend.
   const remoteIds=new Set(apiStories.map(s=>String(s.id)));
   for(const localStory of communityStories){
     if(!remoteIds.has(String(localStory.id))){
       try{
         const created=await storyFetch(STORIES_API,{method:"POST",body:JSON.stringify(localStory)});
         apiStories.unshift(created); remoteIds.add(String(created.id));
       }catch{}
     }
   }
   renderStories();
 }catch{
   storyApiAvailable=false; apiStories=null; renderStories();
 }
}
async function unsendStory(id){
 const story=findStory(id);if(!story||!canManageStory(story)){alert("You can only unsend your own story.");return;} if(!story)return;
 const ok=confirm(`Unsend “${story.text.slice(0,55)}${story.text.length>55?'…':''}”? This story will be removed from Coffee Stories.`);
 if(!ok)return;
 try{
   if(storyApiAvailable){
     await storyFetch(`${STORIES_API}/${encodeURIComponent(id)}`,{method:"DELETE"});
     apiStories=apiStories.filter(s=>String(s.id)!==String(id));
   }else if(storyIsLocal(id)){
     communityStories=communityStories.filter(s=>String(s.id)!==String(id));
     localStorage.setItem("kenangan_stories",JSON.stringify(communityStories));
   }else if(String(id).startsWith("seed-")){
     if(!deletedStories.includes(id))deletedStories.push(id);
     localStorage.setItem("kenangan_deleted_stories",JSON.stringify(deletedStories));
   }
   renderStories();
 }catch(e){alert("Story could not be unsent. Please try again.");}
}
function editStory(id){
 const story=findStory(id);if(!story||!canManageStory(story)){alert("You can only edit your own story.");return;} if(!story)return;
 const select=document.getElementById("editStoryCoffee");
 select.innerHTML=PRODUCTS.map(p=>`<option value="${esc(p.name)}">${esc(p.name)} — ${esc(p.region)}</option>`).join("");
 document.getElementById("editStoryId").value=id;
 document.getElementById("editStoryName").value=story.name;
 document.getElementById("editStoryCity").value=story.city;
 document.getElementById("editStoryCoffee").value=story.coffee;
 document.getElementById("editStoryMethod").value=story.method;
 document.getElementById("editStoryRating").value=String(story.rating);
 document.getElementById("editStoryText").value=story.text;
 document.getElementById("editStoryModal").classList.add("open");
}
function closeEditStory(){document.getElementById("editStoryModal").classList.remove("open");}
async function saveEditedStory(e){
 e.preventDefault();
 const id=document.getElementById("editStoryId").value;
 const updated={name:document.getElementById("editStoryName").value.trim(),city:document.getElementById("editStoryCity").value.trim(),coffee:document.getElementById("editStoryCoffee").value,method:document.getElementById("editStoryMethod").value,rating:Number(document.getElementById("editStoryRating").value),text:document.getElementById("editStoryText").value.trim(),authorId:currentUser?.id};
 if(!updated.name||!updated.city||!updated.text)return;
 try{
   if(storyApiAvailable){
     const saved=await storyFetch(`${STORIES_API}/${encodeURIComponent(id)}`,{method:"PUT",body:JSON.stringify(updated)});
     apiStories=apiStories.map(s=>String(s.id)===String(id)?saved:s);
   }else{
     const idx=communityStories.findIndex(s=>String(s.id)===String(id));
     if(idx>-1){communityStories[idx]={...communityStories[idx],...updated};localStorage.setItem("kenangan_stories",JSON.stringify(communityStories));}
     else if(String(id).startsWith("seed-")){editedSeedStories[id]=updated;localStorage.setItem("kenangan_edited_stories",JSON.stringify(editedSeedStories));}
   }
   closeEditStory();renderStories();
 }catch(e){alert("Story could not be updated. Please try again.");}
}
function openStoryForm(){
 if(!currentUser){openAccount();return;}
 const select=document.getElementById("storyCoffee");
 select.innerHTML=PRODUCTS.map(p=>`<option value="${esc(p.name)}">${esc(p.name)} — ${esc(p.region)}</option>`).join("");
 document.getElementById("storyName").value=currentUser.name;
 document.getElementById("storyModal").classList.add("open");
}
function closeStoryForm(){document.getElementById("storyModal").classList.remove("open");}
async function submitStory(e){
 e.preventDefault();
 const story={id:(crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2)),name:document.getElementById("storyName").value.trim(),city:document.getElementById("storyCity").value.trim(),coffee:document.getElementById("storyCoffee").value,method:document.getElementById("storyMethod").value,rating:Number(document.getElementById("storyRating").value),text:document.getElementById("storyText").value.trim(),authorId:currentUser?.id};
 if(!story.name||!story.city||!story.text)return;
 try{
   if(storyApiAvailable){
     const created=await storyFetch(STORIES_API,{method:"POST",body:JSON.stringify(story)});
     apiStories=[created,...apiStories];
   }else{
     story.authorId=currentUser?.id;
     communityStories.unshift(story);
     localStorage.setItem("kenangan_stories",JSON.stringify(communityStories));
   }
   document.getElementById("storyForm").reset();
   closeStoryForm(); renderStories();
   document.getElementById("stories").scrollIntoView({behavior:"smooth",block:"start"});
 }catch(e){alert("Story could not be published. Please try again.");}
}

const PRODUCT_DESCRIPTIONS = {
 "Aceh Gayo Bourbon":"A refined Gayo cup with the comforting depth of dark chocolate and brown sugar, lifted by a bright citrus finish. Smooth, balanced and quietly elegant, it is an inviting expression of northern Sumatra.",
 "Aceh Gayo Natural":"Lush berry sweetness meets mellow chocolate and raisin-like depth. The natural process gives this Gayo coffee a fruit-forward character that feels rich, rounded and wonderfully expressive.",
 "Aceh Gayo Wine":"A more adventurous Gayo expression, opening with vivid red-fruit character before moving into a winey sweetness and dark-chocolate finish. Rich, layered and made for curious coffee drinkers.",
 "Mandheling":"Deep and unmistakably Indonesian, Mandheling brings herbal tones, dark chocolate richness and a gentle spice character. Full and comforting in the cup, with the earthy depth that makes this classic so distinctive.",
 "Lintong":"A warm, grounded profile where chocolate and brown sugar sweetness meet a subtle earthy character. Smooth and comforting, Lintong is an easy choice for those who enjoy a deeper, more mellow cup.",
 "Kerinci":"Bright tropical fruit meets soft caramel sweetness in this expressive Kerinci lot. Its natural-process character creates a lively yet approachable cup with a sweet finish that keeps you coming back.",
 "Kerinci Mossto":"A limited seasonal expression built for exploration: juicy red grape and crisp apple character unfold over an earthy backbone. Unusual, vibrant and intriguing, this is a cup for those who want to discover something beyond the familiar.",
 "Pangalengan":"A bright West Java classic with sparkling citrus, silky caramel sweetness and delicate floral notes. Clean, elegant and refreshing, Pangalengan captures the lighter, more aromatic side of Indonesian coffee.",
 "Halu Honey":"Sweet berry character meets creamy chocolate in a honey-processed cup with a soft, lingering sweetness. Lively yet smooth, Halu Honey is an approachable choice with plenty of personality.",
 "Papandayan":"Silky caramel sweetness leads into ripe stone-fruit character, rounded by a gentle nutty finish. Honey processing gives Papandayan a polished, sweet and comforting cup with an elegant texture.",
 "Rancabali Anaerob":"An expressive anaerobic profile bursting with berries and red cherries, followed by a distinctive winey character. Juicy, aromatic and memorable, Rancabali is made for drinkers who love adventurous fruit-forward coffees.",
 "Patuha":"Sweet, candy-like notes meet juicy berry character for a playful and vibrant cup. Patuha is naturally expressive and delightfully approachable, with a sweetness that makes every sip feel effortless.",
 "Manglayang":"Fresh fruitiness, ripe grape and crisp green apple create a bright, lively profile. Clean and energetic, Manglayang offers a refreshing take on West Java natural-process coffee.",
 "Kamojang Wine":"Bold jackfruit character meets a winey sweetness with a pleasantly funky edge. Complex and unconventional, Kamojang Wine is an expressive choice for anyone drawn to distinctive, fermentation-driven cups.",
 "Puntang":"Juicy cherry and grape notes unfold into a naturally sweet finish. Bright yet rounded, Puntang delivers a fruit-forward cup that feels elegant without losing its playful character.",
 "Ciwidey":"Crisp apple and ripe peach meet smooth caramel sweetness in a bright, polished cup. Balanced and refreshing, Ciwidey brings together fruit clarity and comforting sweetness beautifully.",
 "Garut":"Rich raisin sweetness leads into ripe stone-fruit character with a subtle whiskey-like impression. Warm, aromatic and intriguing, Garut offers a deeper side of West Java's natural-process coffees.",
 "Palasari Anaerobic":"A café-exclusive seasonal lot from Palasari, Bandung, shaped by anaerobic processing. Bright citrus and orange meet soft peach for a vibrant, aromatic cup that rewards slow discovery.",
 "Manglayang Strong Wine":"A bold seasonal expression with boozy aromatics, wine-like depth and pronounced sweetness. Rich, playful and unapologetically expressive, it is designed for a memorable café experience rather than an everyday cup.",
 "Temanggung":"A deep and comforting profile where tobacco-like character meets chocolate richness and gentle spice. Warm, distinctive and full of personality, Temanggung is made for those who prefer a darker, more grounded cup.",
 "Dieng":"Bright citrus and delicate florals sit over a soft brown-sugar sweetness. Clean and refreshing with a gentle finish, Dieng offers an elegant highland character that is easy to enjoy.",
 "Kaliangkrik Anaerobic":"A seasonal anaerobic expression balancing rich chocolate and almond tones with a vivid passionfruit lift. Sweet, layered and intriguing, this is a limited cup for drinkers who enjoy contrast and complexity.",
 "Damar Kandang":"Chocolate richness is softened by creamy coconut and a touch of vanilla sweetness. Smooth, comforting and naturally rounded, Damar Kandang feels like a warm, familiar cup with an Indonesian character.",
 "Posong Honey":"Ripe stone fruit meets fresh green-fruit brightness in a honey-processed cup with a naturally sweet feel. Light, lively and refreshing, Posong brings a graceful balance of fruit and sweetness.",
 "Bismo":"Sweet sugarcane character meets cocoa depth and soft vanilla. Gentle, rounded and comforting, Bismo is an easy-drinking profile that stays pleasantly sweet from first sip to finish.",
 "Merapi Selo":"An intriguing natural-process cup with whiskey-barrel-like aromatics, nutty depth and a touch of rum-like sweetness. Warm and distinctive, Merapi Selo offers a richer, more contemplative coffee experience.",
 "Ijen":"A balanced East Java classic combining chocolate depth with bright citrus and a subtle herbal edge. Smooth, comforting and distinctly characterful, Ijen is a dependable choice for a refined everyday cup.",
 "Argupuro":"Sweetness takes the lead, followed by generous chocolate richness and smooth caramel. Rounded and comforting, Argupuro is an inviting East Java profile with a naturally satisfying finish.",
 "Ijen CM":"A refined carbonic maceration profile where rich chocolate and smooth caramel meet the elegant lift of bergamot and bright citrus. Layered, aromatic and beautifully expressive, Ijen CM offers a distinctive East Java cup for those who enjoy nuanced and adventurous coffees.",
 "Lawu":"Roasted hazelnut and chocolate richness are lifted by a subtle rum-like character. Warm, smooth and indulgent, Lawu offers a naturally processed cup with a deep, comforting finish.",
 "Kawi Bhutak":"Brown sugar sweetness blends with cocoa and soft vanilla for a smooth, rounded profile. Gentle and comforting, Kawi Bhutak is a beautifully balanced choice for lovers of sweet, chocolate-led coffees.",
 "Bondowoso":"Nutty almond character meets a lively passionfruit lift, grounded by chocolate sweetness. Bright yet rounded, Bondowoso creates an appealing contrast between tropical freshness and familiar cocoa depth.",
 "Ijen Raung":"Dark chocolate and caramel create a rich foundation, finished with a pleasant nutty character. Deep, sweet and comforting, Ijen Raung is an inviting expression of East Java's fuller-bodied style.",
 "Kintamani":"Bright citrus and delicate florals are balanced by soft brown-sugar sweetness. Refreshing, aromatic and clean, Kintamani is a vibrant introduction to Bali's distinctive coffee character.",
 "Bajawa":"Juicy red fruit meets rich chocolate and delicate floral aromatics. Naturally expressive and beautifully balanced, Bajawa offers a lively cup with enough depth to keep every sip interesting.",
 "Manggarai":"Berry brightness meets caramel sweetness and cocoa depth. Rounded and expressive, Manggarai delivers a rich tropical character with a smooth, satisfying finish.",
 "Bajawa Honey":"Tropical fruit and honey-like sweetness melt into a comforting chocolate base. Smooth, fragrant and naturally sweet, Bajawa Honey is an inviting expression of Flores coffee.",
 "Kalimutu":"Crisp citrus brings brightness to a soft cocoa and brown-sugar foundation. Clean, balanced and refreshing, Kalimutu offers a graceful cup with a gentle sweetness.",
 "Toraja Sapan":"Herbal aromatics meet dark chocolate richness and warm spice. Full and distinctive, Toraja Sapan delivers the deeper, more structured character that makes Sulawesi coffees so compelling.",
 "Toraja Pulu-Pulu":"Juicy berry notes meet cocoa richness and a subtle winey character. Naturally expressive and layered, Pulu-Pulu brings a fruit-driven edge to the bold personality of Sulawesi coffee.",
 "Enrekang":"Smooth caramel sweetness is lifted by citrus brightness and rounded with nutty depth. Balanced and approachable, Enrekang offers a lively yet comforting cup with a clean finish.",
 "Jayawijaya":"Chocolate richness sits alongside a bold, earthy character and gentle sweetness. Full-bodied and grounded, Jayawijaya delivers a strong, comforting cup with unmistakable presence.",
 "Papua Wamena Honey":"Floral aromatics and chocolate depth meet a bright citrus lift. Elegant and refreshing, this Wamena expression balances a gentle sweetness with a lively finish.",
 "Papua Baliem":"Tropical fruit leads into smooth caramel sweetness with delicate floral lift. Fragrant, rounded and expressive, Papua Baliem offers a bright yet substantial cup from the highlands of Papua.",
 "Halmahera":"Cocoa richness meets warm spice and subtle nuttiness. Full, grounded and characterful, Halmahera presents a bold Maluku profile with a satisfying, lingering finish."
};
function productDescription(p){return PRODUCT_DESCRIPTIONS[p.name]||`A distinctive Indonesian coffee shaped by ${p.process.toLowerCase()} processing, with ${p.notes.toLowerCase()} unfolding across the cup. Balanced, expressive and selected to showcase the character of its origin.`;}

const rp=n=>"Rp"+n.toLocaleString("id-ID");
const esc=s=>String(s).replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));

function renderRegions(){
 const regions=Object.keys(REGION_ART);
 document.getElementById("regions").innerHTML=regions.map((r,i)=>`
 <article class="region-card" data-action="select-region" data-region="${r}" tabindex="0" role="button">
  <img src="${REGION_ART[r]}" alt="${r} coffee region">
  <div class="region-number">0${i+1}</div>
  <div class="region-copy"><span>ORIGIN 0${i+1}</span><h3>${r}</h3><p>${REGION_TEXT[r]}</p><b>EXPLORE ORIGIN →</b></div>
 </article>`).join("");
 document.getElementById("finderRegions").innerHTML=regions.map(r=>`<button onclick="chooseFinderRegion('${r}',this)">${r.toUpperCase()}</button>`).join("");
}
function selectRegion(region){
 const products=PRODUCTS.filter(p=>p.region===region);
 const sample=products.slice(0,4);
 const detail=document.getElementById("regionDetail");
 detail.innerHTML=`<div class="region-detail-copy"><span class="eyebrow">ORIGIN ${String(Object.keys(REGION_ART).indexOf(region)+1).padStart(2,"0")}</span><h3>${region}</h3><p>${REGION_TEXT[region]}</p><div class="region-count">${products.length} COFFEES IN THE COLLECTION</div><button class="btn" onclick="filterRegion('${region}');location.hash='shop'">SHOP ${region.toUpperCase()} →</button></div><div class="region-picks"><span class="eyebrow">SELECTED ORIGINS</span>${sample.map(p=>`<button type="button" class="origin-pick-btn" data-action="open-product" data-product="${esc(p.name)}"><b>${esc(p.name)}</b><small>${esc(p.notes)}</small></button>`).join("")}</div>`;
 detail.classList.add("show");
 detail.scrollIntoView({behavior:"smooth",block:"center"});
}

function renderSeasonal(){
 const list=PRODUCTS.filter(p=>p.type==="Seasonal");
 const el=document.getElementById("seasonalGrid");
 if(!el)return;
 el.innerHTML=list.map((p,i)=>`<article class="seasonal-item">
   <div class="seasonal-item-art"><img src="${productArt(p)}" alt="${esc(p.name)}"><span>DROP 0${i+1}</span></div>
   <div class="seasonal-item-copy"><span class="eyebrow">${esc(p.region).toUpperCase()} · ${esc(p.process).toUpperCase()}</span><h3>${esc(p.name)}</h3><p>${esc(p.notes)}</p><div class="exclusive-line"><b>CAFÉ EXCLUSIVE</b><small>NOT AVAILABLE ONLINE</small></div><button type="button" class="seasonal-discover-btn" data-action="open-product" data-product="${esc(p.name)}">DISCOVER THIS COFFEE →</button></div>
 </article>`).join("");
}
const PRODUCT_PHOTO_BY_NAME = {
  "Aceh Gayo Bourbon": "assets/photos/products/arabica/aceh-gayo-bourbon.jpg",
  "Aceh Gayo Natural": "assets/photos/products/arabica/aceh-gayo-natural.jpg",
  "Aceh Gayo Wine": "assets/photos/products/arabica/aceh-gayo-wine.jpg",
  "Mandheling": "assets/photos/products/arabica/mandheling.jpg",
  "Lintong": "assets/photos/products/arabica/lintong.jpg",
  "Kerinci": "assets/photos/products/arabica/kerinci.jpg",
  "Pangalengan": "assets/photos/products/arabica/pangalengan.jpg",
  "Halu Honey": "assets/photos/products/arabica/halu-honey.jpg",
  "Papandayan": "assets/photos/products/arabica/papandayan.jpg",
  "Rancabali Anaerob": "assets/photos/products/arabica/rancabali-anaerob.jpg",
  "Patuha": "assets/photos/products/arabica/patuha.jpg",
  "Manglayang": "assets/photos/products/arabica/manglayang.jpg",
  "Kamojang Wine": "assets/photos/products/arabica/kamojang-wine.jpg",
  "Puntang": "assets/photos/products/arabica/puntang.jpg",
  "Ciwidey": "assets/photos/products/arabica/ciwidey.jpg",
  "Garut": "assets/photos/products/arabica/garut.jpg",
  "Temanggung": "assets/photos/products/arabica/temanggung.jpg",
  "Dieng": "assets/photos/products/arabica/dieng.jpg",
  "Damar Kandang": "assets/photos/products/arabica/damar-kandang.jpg",
  "Posong Honey": "assets/photos/products/arabica/posong-honey.jpg",
  "Bismo": "assets/photos/products/arabica/bismo.jpg",
  "Merapi Selo": "assets/photos/products/arabica/merapi-selo.jpg",
  "Ijen": "assets/photos/products/arabica/ijen.jpg",
  "Argupuro": "assets/photos/products/arabica/argopuro.jpg",
  "Lawu": "assets/photos/products/arabica/lawu.jpg",
  "Kawi Bhutak": "assets/photos/products/arabica/kawi-bhutak.jpg",
  "Bondowoso": "assets/photos/products/arabica/bondowoso.jpg",
  "Ijen Raung": "assets/photos/products/arabica/ijen-raung.jpg",
  "Kintamani": "assets/photos/products/arabica/kintamani.jpg",
  "Bajawa": "assets/photos/products/arabica/bajawa.jpg",
  "Manggarai": "assets/photos/products/arabica/manggarai.jpg",
  "Bajawa Honey": "assets/photos/products/arabica/bajawa-honey.jpg",
  "Kalimutu": "assets/photos/products/arabica/kalimutu.jpg",
  "Toraja Sapan": "assets/photos/products/arabica/toraja-sapan.jpg",
  "Toraja Pulu-Pulu": "assets/photos/products/arabica/toraja-pulu-pulu.jpg",
  "Enrekang": "assets/photos/products/arabica/enrekang.jpg",
  "Jayawijaya": "assets/photos/products/arabica/jayawijaya.jpg",
  "Papua Wamena Honey": "assets/photos/products/arabica/papua-wamena-honey.jpg",
  "Papua Baliem": "assets/photos/products/arabica/papua-baliem.jpg",
  "Halmahera": "assets/photos/products/arabica/halmahera.jpg"
};

const SEASONAL_PHOTO_BY_NAME = {
  "Kerinci Mossto": "assets/photos/products/seasonal/seasonal-kerinci-mossto.webp",
  "Palasari Anaerobic": "assets/photos/products/seasonal/seasonal-palasari-anaerobic.webp",
  "Manglayang Strong Wine": "assets/photos/products/seasonal/seasonal-manglayang-strong-wine.webp",
  "Kaliangkrik Anaerobic": "assets/photos/products/seasonal/seasonal-kaliangkrik-anaerobic.webp",
  "Ijen CM": "assets/photos/products/seasonal/seasonal-ijen-cm.webp"
};

function productArt(p){
 const seasonalPhoto=SEASONAL_PHOTO_BY_NAME[p?.name];
 if(seasonalPhoto)return seasonalPhoto;
 const productPhoto=PRODUCT_PHOTO_BY_NAME[p?.name];
 if(productPhoto)return productPhoto;
 const palettes={"Sumatera":["#24342b","#b08a4a"],"Jawa Barat":["#4a3325","#c89a58"],"Jawa Tengah":["#171512","#b08a4a"],"Jawa Timur":["#5a3b28","#d0a66a"],"Indonesia Timur":["#24342b","#d1aa70"]};
 const [ink,gold]=palettes[p.region]||["#171512","#b08a4a"];
 const title=p.name.toUpperCase();
 const notes=p.notes.toUpperCase().split(" · ");
 const note1=notes[0]||"INDONESIAN COFFEE";
 const note2=notes.slice(1).join(" · ").slice(0,34);
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000"><defs><radialGradient id="g"><stop stop-color="${gold}" stop-opacity=".25"/><stop offset="1" stop-color="${gold}" stop-opacity="0"/></radialGradient><filter id="s"><feGaussianBlur stdDeviation="16"/></filter></defs><rect width="800" height="1000" fill="#e7dfd1"/><circle cx="650" cy="180" r="260" fill="url(#g)"/><ellipse cx="400" cy="845" rx="250" ry="52" fill="#2d241e" opacity=".2" filter="url(#s)"/><g transform="translate(175 115)"><rect x="20" y="18" width="430" height="700" rx="28" fill="#171512" opacity=".22"/><rect width="430" height="700" rx="28" fill="#f7f0e3"/><rect x="24" y="24" width="382" height="652" rx="20" fill="#fbf6ed" stroke="${gold}" stroke-width="2"/><text x="215" y="92" text-anchor="middle" font-family="Georgia" font-size="25" letter-spacing="6" fill="#171512">KENANGAN</text><text x="215" y="120" text-anchor="middle" font-family="Arial" font-size="9" letter-spacing="4" fill="#5a493c">KOPI NUSANTARA</text><circle cx="215" cy="300" r="105" fill="${ink}"/><path d="M215 200 C160 275 170 345 215 405 C260 345 270 275 215 200Z" fill="${gold}"/><path d="M215 222 C192 275 199 335 215 372 C231 335 238 275 215 222Z" fill="#f5f0e7" opacity=".72"/><text x="215" y="485" text-anchor="middle" font-family="Georgia" font-size="20" fill="#171512">${title}</text><text x="215" y="516" text-anchor="middle" font-family="Arial" font-size="9" letter-spacing="3" fill="#5a493c">${p.process.toUpperCase()}</text><line x1="105" y1="552" x2="325" y2="552" stroke="${gold}"/><text x="215" y="584" text-anchor="middle" font-family="Arial" font-size="9" letter-spacing="1.5" fill="#4a3325">${note1}</text><text x="215" y="606" text-anchor="middle" font-family="Arial" font-size="8" letter-spacing="1.3" fill="#4a3325">${note2}</text><text x="215" y="648" text-anchor="middle" font-family="Arial" font-size="8" letter-spacing="3" fill="#8a7867">100 G · ROASTED IN INDONESIA</text></g></svg>`;
 return 'data:image/svg+xml;charset=UTF-8,'+encodeURIComponent(svg);
}
function renderProducts(){
 const proc=document.getElementById("processFilter").value;
 const list=PRODUCTS.filter(p=>p.type==="Regular"&&(activeRegion==="All"||p.region===activeRegion)&&(proc==="All"||p.process===proc));
 document.getElementById("shopCount").textContent=`${list.length} coffee${list.length!==1?"s":""}`;
 document.getElementById("products").innerHTML=list.map((p,i)=>`
 <article class="product-card">
  <div class="product-art"><img src="${productArt(p)}" alt="${esc(p.name)}"><span class="product-badge">${p.badge||"REGULAR"}</span></div>
  <div class="product-info"><div class="origin-line">${p.region.toUpperCase()} · ${p.process.toUpperCase()}</div><h3>${esc(p.name)}</h3><div class="notes">${esc(p.notes)}</div><div class="card-actions"><span class="price">${rp(p.price)} / 100g</span><button type="button" data-action="open-product" data-product="${esc(p.name)}">VIEW</button><button type="button" data-action="add-cart" data-product="${esc(p.name)}">ADD TO CART</button></div></div>
 </article>`).join("")||`<p>No coffee found for this filter.</p>`;
}
function filterRegion(r){
 activeRegion=r;
 document.querySelectorAll(".filter").forEach(b=>b.classList.toggle("active",b.dataset.region===r));
 renderProducts();
}
document.querySelectorAll(".filter").forEach(b=>b.addEventListener("click",()=>filterRegion(b.dataset.region)));
document.getElementById("processFilter").addEventListener("change",renderProducts);

function chooseFinderRegion(r,el){
 document.querySelectorAll(".finder-regions button").forEach(b=>b.classList.remove("active"));
 el.classList.add("active");
 const beans=PRODUCTS.filter(p=>p.region===r&&p.type==="Regular");
 document.getElementById("finderProgress").textContent="STEP 02 · CHOOSE YOUR BEAN";
 document.getElementById("finderBeans").innerHTML=beans.map(p=>`<button class="bean-btn" onclick='showFinder(${JSON.stringify(p.name)},this)'><b>${esc(p.name)}</b><small>${esc(p.process)} · ${esc(p.notes)}</small></button>`).join("");
 document.getElementById("finderCharacter").classList.remove("show");
 document.getElementById("finderExperience").classList.remove("show");
 document.getElementById("finderResult").innerHTML='<div class="result-copy"><strong>Choose a bean to discover its natural character.</strong><small>The tasting notes come from the coffee itself — not from a flavor selector.</small></div>';
 document.getElementById("finderBeans").scrollIntoView({behavior:"smooth",block:"center"});
}
function showFinder(name,el){
 const p=PRODUCTS.find(x=>x.name===name); if(!p)return;
 document.querySelectorAll(".bean-btn").forEach(b=>b.classList.remove("active"));
 if(el)el.classList.add("active");
 document.getElementById("finderProgress").textContent="STEP 03 · DISCOVER ITS CHARACTER";
 document.getElementById("finderCharacter").innerHTML=`<div class="character-grid">
   <div class="character-art"><img src="${productArt(p)}" alt="${esc(p.name)}"></div>
   <div class="character-copy"><span class="eyebrow">YOUR SELECTED BEAN</span><h3>${esc(p.name)}</h3><div class="character-notes">${esc(p.notes)}</div><div class="character-meta"><span>ORIGIN · ${esc(p.region).toUpperCase()}</span><span>VARIETY · ${esc(p.variety).toUpperCase()}</span><span>PROCESS · ${esc(p.process).toUpperCase()}</span></div></div>
 </div>`;
 document.getElementById("finderCharacter").classList.add("show");
 document.getElementById("finderExperience").innerHTML=`<div class="experience-title">OPTIONAL · CHOOSE YOUR CAFÉ EXPERIENCE</div><div class="experience-options">
   <button onclick="chooseExperience('POUR OVER',this)">POUR OVER</button>
   <button onclick="chooseExperience('V60',this)">V60</button>
   <button onclick="chooseExperience('ESPRESSO',this)">ESPRESSO</button>
   <button onclick="chooseExperience('FRENCH PRESS',this)">FRENCH PRESS</button>
 </div>`;
 document.getElementById("finderExperience").classList.add("show");
 window.finderSelection={bean:p.name,experience:""};
 updateFinderResult();
 document.getElementById("finderCharacter").scrollIntoView({behavior:"smooth",block:"center"});
}
function chooseExperience(method,el){
 document.querySelectorAll(".experience-options button").forEach(b=>b.classList.remove("active"));
 el.classList.add("active");
 if(!window.finderSelection)window.finderSelection={bean:"",experience:""};
 window.finderSelection.experience=method;
 updateFinderResult();
}
function updateFinderResult(){
 const p=PRODUCTS.find(x=>x.name===window.finderSelection?.bean); if(!p)return;
 const exp=window.finderSelection.experience;
 document.getElementById("finderProgress").textContent=exp?"STEP 04 · YOUR COFFEE JOURNEY":"STEP 03 · DISCOVER ITS CHARACTER";
 document.getElementById("finderResult").innerHTML=`<div class="result-copy"><span class="eyebrow">YOUR COFFEE JOURNEY</span><strong>${esc(p.name)} · ${esc(p.region)}</strong><small>${esc(p.process)} · ${esc(p.notes)}${exp?` · EXPERIENCE: ${esc(exp)}`:""}</small></div><a class="result-cta" href="#cafe">DISCOVER AT THE CAFÉ →</a>`;
}
function productId(p){return p.id||p.name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");}
function addToCart(name, quantity=1){
 const p=PRODUCTS.find(x=>x.name===name);
 if(!p||p.type==="Seasonal")return;
 const qty=Math.max(1,Math.min(99,Math.floor(Number(quantity)||1)));
 const id=productId(p); const item=cart.find(x=>x.id===id||x.name===name);
 if(item)item.qty=Math.min(99,item.qty+qty);else cart.push({id,name:p.name,qty,price:p.price,region:p.region});
 saveCart();openCart();
}
function saveCart(){localStorage.setItem("kenangan_cart",JSON.stringify(cart));renderCart()}
function cartSubtotal(){return cart.reduce((a,x)=>a+Number(x.price||0)*Number(x.qty||0),0)}
function renderCart(){
 cart=cart.filter(x=>{const p=PRODUCTS.find(p=>p.name===x.name||productId(p)===x.id);return p&&p.type!=="Seasonal";});
 localStorage.setItem("kenangan_cart",JSON.stringify(cart));
 const count=document.getElementById("count"); if(count)count.textContent=cart.reduce((a,x)=>a+Number(x.qty||0),0);
 const host=document.getElementById("cartItems"); if(!host)return;
 host.innerHTML=cart.length?cart.map((x,i)=>`<div class="cart-row"><div class="cart-item-copy"><h4>${esc(x.name)}</h4><small>${esc(x.region||"")} · 100g</small><strong>${rp(x.price)}</strong></div><div class="cart-item-controls"><div class="qty"><button type="button" data-cart-action="qty-down" data-cart-index="${i}" aria-label="Decrease ${esc(x.name)}">−</button><span>${x.qty}</span><button type="button" data-cart-action="qty-up" data-cart-index="${i}" aria-label="Increase ${esc(x.name)}">+</button></div><button type="button" class="remove-item" data-cart-action="remove" data-cart-index="${i}" aria-label="Remove ${esc(x.name)}">REMOVE</button></div></div>`).join(""):`<div class="empty-cart"><span class="eyebrow">YOUR CART</span><h3>Your cart is waiting.</h3><p>Add a regular coffee from the collection to begin your order.</p><button type="button" class="text-link" data-cart-action="continue">CONTINUE SHOPPING →</button></div>`;
 const total=document.getElementById("cartTotal"); if(total)total.textContent=rp(cartSubtotal());
 const checkoutBtn=document.querySelector(".cart-bottom .btn.full"); if(checkoutBtn)checkoutBtn.disabled=!cart.length;
}
function changeQty(i,d){if(!cart[i])return;cart[i].qty=Math.max(0,Math.min(99,Number(cart[i].qty||0)+d));if(cart[i].qty===0)cart.splice(i,1);saveCart()}
function removeFromCart(i){if(!cart[i])return;cart.splice(i,1);saveCart()}
function openCart(){const d=document.getElementById("cartDrawer");if(!d)return;d.classList.add("open");document.getElementById("cartBackdrop")?.classList.add("open");renderCart()}
function closeCart(){document.getElementById("cartDrawer")?.classList.remove("open");document.getElementById("cartBackdrop")?.classList.remove("open")}
function checkout(){
 if(!cart.length)return;
 if(!currentUser){closeCart();openAccount();return alert("Please login to continue to checkout.");}
 closeCart();
 document.getElementById("checkoutName").value=currentUser.name||"";
 document.getElementById("checkoutEmail").value=currentUser.email||"";
 document.getElementById("checkoutSummary").innerHTML=cart.map(x=>`<div><span>${esc(x.name)} × ${x.qty}</span><strong>${rp(x.price*x.qty)}</strong></div>`).join("")+`<div><span>Shipping</span><strong>${rp(20000)}</strong></div><div class="checkout-grand"><span>TOTAL</span><strong>${rp(cartSubtotal()+20000)}</strong></div>`;
 document.getElementById("checkoutMessage").textContent="";document.getElementById("checkoutModal").classList.add("open");
}
function searchProducts(q){
 const l=q.toLowerCase();const res=PRODUCTS.filter(p=>`${p.name} ${p.region} ${p.process} ${p.notes}`.toLowerCase().includes(l)).slice(0,8);
 document.getElementById("searchResults").innerHTML=res.map(p=>`<div class="search-item" onclick="closeSearch();location.hash='shop';filterRegion('${p.region}')"><b>${esc(p.name)}</b><small>${esc(p.region)} · ${esc(p.process)} · ${esc(p.notes)}</small></div>`).join("");
}
document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeCart();closeSearch();closeAccount();closeStoryForm();closeProduct();closeJournal()}});
document.addEventListener("click",e=>{if(e.target.id==="cartBackdrop")closeCart();});
renderRegions();
renderSeasonal();renderProducts();renderCart();renderStories();
restoreSession().then(()=>loadStories()).then(()=>{const m=document.getElementById("storyMode");if(m)m.textContent=storyApiAvailable?"DATABASE CONNECTED":"LOCAL FALLBACK";});

function openProduct(name){
 const p=PRODUCTS.find(x=>x.name===name); if(!p)return;
 const isSeasonal=p.type==="Seasonal";
 document.getElementById("productDetail").innerHTML=`<div class="detail-grid">
 <div class="detail-art"><img src="${productArt(p)}" alt="${esc(p.name)}"></div>
 <div class="detail-content">
  <span class="eyebrow">${esc(p.region).toUpperCase()} · ${esc(p.process).toUpperCase()}</span>
  <h2>${esc(p.name)}</h2>
  <p class="detail-notes">${esc(p.notes)}</p>
  <div class="detail-facts"><div><span>VARIETY</span><strong>${esc(p.variety)}</strong></div><div><span>PROCESS</span><strong>${esc(p.process)}</strong></div><div><span>FORMAT</span><strong>100G</strong></div></div>
  <p class="detail-copy">${esc(productDescription(p))}</p>
  <div class="detail-purchase"><strong class="detail-price">${rp(p.price)} <small>/ 100g</small></strong>
  ${isSeasonal?'<div class="seasonal-detail-note"><b>CAFÉ EXCLUSIVE</b><span>This seasonal coffee is not available for online purchase. Discover it at the Kenangan café.</span></div>':'<div class="detail-buy-row"><div class="detail-qty"><button type="button" class="detail-qty-btn" data-delta="-1">−</button><span id="detailQty">1</span><button type="button" class="detail-qty-btn" data-delta="1">+</button></div><button type="button" class="btn detail-add-btn">ADD TO CART →</button></div>'}</div>
 </div></div>`;
 window.detailSelection={name:p.name,qty:1};
 const modal=document.getElementById("productModal");
 modal.classList.add("open");
 // Bind the detail controls after the modal HTML exists. This avoids inline-handler
 // issues and makes the primary CTA reliably clickable inside the scrollable modal.
 modal.querySelectorAll(".detail-qty-btn").forEach(btn=>{
   btn.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();adjustDetailQty(Number(btn.dataset.delta)||0);});
 });
 const addBtn=modal.querySelector(".detail-add-btn");
 if(addBtn){
   addBtn.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();addDetailToCart(p.name);});
 }
}
function adjustDetailQty(delta){
 const q=document.getElementById("detailQty"); if(!q)return;
 window.detailSelection=window.detailSelection||{name:"",qty:1};
 window.detailSelection.qty=Math.max(1,Math.min(99,window.detailSelection.qty+delta)); q.textContent=window.detailSelection.qty;
}
function addDetailToCart(name){
 const qty=window.detailSelection?.name===name?window.detailSelection.qty:1;
 addToCart(name,qty); closeProduct();
}
function closeProduct(){document.getElementById("productModal").classList.remove("open")}


// V27 — account/checkout resilience for both local Node and Vercel/static deployment.
function closeCheckout(){document.getElementById('checkoutModal')?.classList.remove('open');}
function closeOrderSuccess(){document.getElementById('orderSuccessModal')?.classList.remove('open');}
function localOrders(){return JSON.parse(localStorage.getItem('kenangan_orders')||'[]');}
function saveLocalOrders(list){localStorage.setItem('kenangan_orders',JSON.stringify(list));}
function showOrderSuccess(order){
 const box=document.getElementById('orderSuccessContent'); if(!box)return;
 box.innerHTML=`<span class="eyebrow">ORDER CONFIRMED</span><h2>Thank you, ${esc(currentUser?.name||order.customer?.name||'Coffee Lover')}.</h2><p class="form-intro">Your Kenangan coffee journey has begun. Your order has been recorded successfully.</p><div class="order-confirm"><span>ORDER NUMBER</span><strong>${esc(order.id)}</strong><span>TOTAL</span><strong>${rp(order.total)}</strong><span>STATUS</span><strong>${esc(order.status||'ORDER PLACED')}</strong></div><div class="form-actions"><button type="button" class="btn" onclick="closeOrderSuccess();showMyOrders()">VIEW MY ORDERS →</button><button type="button" class="text-link" onclick="closeOrderSuccess()">CONTINUE SHOPPING</button></div>`;
 document.getElementById('orderSuccessModal')?.classList.add('open');
}
async function submitCheckout(e){
 e.preventDefault();
 if(!currentUser){closeCheckout();openAccount();return;}
 const message=document.getElementById('checkoutMessage'); message.textContent='';
 const customer={name:document.getElementById('checkoutName').value.trim(),email:document.getElementById('checkoutEmail').value.trim(),phone:document.getElementById('checkoutPhone').value.trim(),postalCode:document.getElementById('checkoutPostal').value.trim(),address:document.getElementById('checkoutAddress').value.trim(),city:document.getElementById('checkoutCity').value.trim(),province:document.getElementById('checkoutProvince').value.trim()};
 const payload={customer,items:cart.map(x=>({productId:x.id,qty:Number(x.qty)})),shippingFee:20000};
 try{
  let order;
  try{
   order=await authFetch('/api/orders',{method:'POST',body:JSON.stringify(payload)});
  }catch(apiErr){
   // Vercel/static demo fallback. This keeps checkout functional without pretending it is a server database.
   const subtotal=cartSubtotal();
   order={id:`KN-${new Date().toISOString().slice(0,10).replace(/-/g,'')}-LOCAL-${String(localOrders().length+1).padStart(3,'0')}`,userId:currentUser.id,customer,items:cart.map(x=>({...x,lineTotal:Number(x.price)*Number(x.qty)})),subtotal,shipping:20000,total:subtotal+20000,status:'ORDER PLACED',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),local:true};
   const orders=localOrders(); orders.unshift(order); saveLocalOrders(orders);
  }
  cart=[];saveCart();closeCheckout();showOrderSuccess(order);
 }catch(err){message.textContent=err?.message||'Unable to place the order. Please check your details and try again.';}
}
function orderStatusMarkup(status){
 const steps=['ORDER PLACED','PREPARING','SHIPPED','DELIVERED'];
 const current=Math.max(0,steps.indexOf(String(status||'ORDER PLACED').toUpperCase()));
 return `<div class="order-status-track">${steps.map((step,i)=>`<div class="status-step ${i<current?'done':''} ${i===current?'current':''}"><span>${i<current?'✓':String(i+1).padStart(2,'0')}</span><small>${step}</small></div>`).join('')}</div>`;
}
function orderItemData(item){
 // Resolve by coffee name first. Older/local orders may not contain productId,
 // and comparing two missing ids would incorrectly match the first coffee (Aceh Gayo Bourbon).
 const itemName=String(item?.name||item?.product?.name||'').trim();
 const itemId=String(item?.productId||item?.product?.id||'').trim();
 let product=itemName?PRODUCTS.find(p=>String(p.name).trim().toLowerCase()===itemName.toLowerCase()):null;
 if(!product && itemId){
   product=PRODUCTS.find(p=>String(p.id||'').trim()===itemId);
   if(!product){
     const normalized=itemId.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
     product=PRODUCTS.find(p=>productId(p)===normalized);
   }
 }
 const name=itemName||product?.name||'Indonesian Coffee';
 const price=Number(item?.price??product?.price??0);
 const qty=Number(item?.qty||1);
 return {product,name,price,qty,lineTotal:Number(item?.lineTotal??(price*qty))};
}
async function loadMyOrders(){
 const host=document.getElementById('myOrdersContent'); if(!host)return;
 host.innerHTML='<div class="orders-loading"><span class="eyebrow">YOUR COFFEE JOURNEY</span><p>Loading your orders…</p></div>';
 try{
  let orders;
  try{orders=await authFetch('/api/orders');}
  catch{orders=localOrders().filter(o=>o.userId===currentUser?.id);}
  if(!orders.length){host.innerHTML='<div class="orders-empty"><div class="empty-mark">K</div><span class="eyebrow">NO ORDERS YET</span><h3>Your next Kenangan starts here.</h3><p>Explore Indonesian origins, choose a regular coffee, and make your first order. Your coffee journey will be saved here.</p><button class="btn" onclick="closeAccount();location.hash=\'shop\'">EXPLORE COFFEE →</button></div>';return;}
  const totalSpent=orders.reduce((sum,o)=>sum+Number(o.total||0),0);
  const totalCoffees=orders.reduce((sum,o)=>sum+(o.items||[]).reduce((n,i)=>n+Number(i.qty||0),0),0);
  host.innerHTML=`<div class="orders-overview"><div><span>ORDERS</span><strong>${String(orders.length).padStart(2,'0')}</strong></div><div><span>COFFEES</span><strong>${String(totalCoffees).padStart(2,'0')}</strong></div><div><span>TOTAL SPENT</span><strong>${rp(totalSpent)}</strong></div></div><div class="orders-note"><span>KENANGAN DELIVERY</span><p>Every regular coffee order is prepared for delivery. Seasonal coffees remain café-exclusive.</p></div><div class="orders-list">${orders.map((o,index)=>{
    const status=String(o.status||'ORDER PLACED').toUpperCase();
    const items=(o.items||[]).map(orderItemData);
    const city=o.customer?.city||o.customer?.province||'Delivery address';
    return `<article class="order-card order-card-premium">
      <div class="order-card-head"><div><span class="order-kicker">ORDER ${String(index+1).padStart(2,'0')}</span><h3>${esc(o.id)}</h3><small>${new Date(o.createdAt).toLocaleString('id-ID',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})} · ${esc(city)}</small></div><div class="order-total-block"><span>${esc(status)}</span><strong>${rp(o.total)}</strong></div></div>
      ${orderStatusMarkup(status)}
      <div class="order-items-section">
        <div class="order-items-heading"><span>ORDER ITEMS (${items.length})</span><button type="button" class="order-receipt-link" onclick="openOrderReceipt('${esc(o.id)}')">VIEW RECEIPT →</button></div>
        <div class="order-items">${items.map(item=>`<div class="order-item">
          <div class="order-item-main">
            <div class="order-item-art"><img src="${productArt(item.product||{name:item.name,region:'Indonesia',process:'Roasted',notes:''})}" alt="${esc(item.name)}"></div>
            <div class="order-item-copy"><b>${esc(item.name)}</b><small>${esc(item.product?.region||'Indonesia')}<br>${esc(item.product?.process||'Roasted')} · 100g</small><span>QTY ${item.qty}</span></div>
          </div>
          <div class="order-item-price"><span>ITEM TOTAL</span><strong>${rp(item.lineTotal)}</strong></div>
        </div>`).join('')}</div>
      </div>
      <div class="order-bottom"><div class="order-price-breakdown"><div><span>SUBTOTAL</span><b>${rp(o.subtotal??(Number(o.total||0)-Number(o.shipping||20000)))}</b></div><div><span>DELIVERY</span><b>${rp(o.shipping??20000)}</b></div><div class="grand"><span>TOTAL</span><b>${rp(o.total)}</b></div></div><div class="order-actions"><button class="btn order-shop-btn" type="button" onclick="closeAccount();location.hash=\'shop\'">SHOP COFFEE →</button></div></div>
    </article>`;
  }).join('')}</div>`;
 }catch(err){host.innerHTML='<div class="orders-error"><span class="eyebrow">ORDER HISTORY</span><h3>We could not load your orders.</h3><p>Please try again in a moment.</p><button class="btn" onclick="loadMyOrders()">TRY AGAIN →</button></div>';}
}
function openOrderReceipt(orderId){
 const orders=localOrders();
 const order=orders.find(o=>String(o.id)===String(orderId));
 if(!order){
   const cards=[...document.querySelectorAll('.order-card-premium h3')];
   const card=cards.find(el=>el.textContent.trim()===String(orderId))?.closest('.order-card-premium');
   if(!card)return;
   const total=card.querySelector('.order-total-block strong')?.textContent||'';
   const modal=document.getElementById('orderReceiptModal');
   if(modal){document.getElementById('orderReceiptContent').innerHTML=`<span class="eyebrow">KENANGAN RECEIPT</span><h2>Order Receipt.</h2><p class="form-intro">${esc(orderId)} · ${esc(total)}</p><button class="btn" type="button" onclick="window.print()">PRINT RECEIPT →</button>`;modal.classList.add('open');}
   return;
 }
 const items=(order.items||[]).map(orderItemData);
 const modal=document.getElementById('orderReceiptModal');
 const box=document.getElementById('orderReceiptContent');
 if(!modal||!box)return;
 box.innerHTML=`<span class="eyebrow">KENANGAN RECEIPT</span><h2>Order Receipt.</h2><p class="form-intro">${esc(order.id)} · ${new Date(order.createdAt).toLocaleString('id-ID',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})}</p><div class="receipt-lines">${items.map(i=>`<div><span>${esc(i.name)} × ${i.qty}</span><b>${rp(i.lineTotal)}</b></div>`).join('')}<div><span>DELIVERY</span><b>${rp(order.shipping??20000)}</b></div><div class="receipt-total"><span>TOTAL</span><b>${rp(order.total)}</b></div></div><div class="form-actions"><button class="btn" type="button" onclick="window.print()">PRINT RECEIPT →</button><button class="text-link" type="button" onclick="closeOrderReceipt()">CLOSE</button></div>`;
 modal.classList.add('open');
}
function closeOrderReceipt(){document.getElementById('orderReceiptModal')?.classList.remove('open');}
function openSearch(){const m=document.getElementById('searchModal');if(!m)return;m.classList.add('open');const input=document.getElementById('searchInput');if(input){input.value='';searchProducts('');setTimeout(()=>input.focus(),50);}}
function closeSearch(){document.getElementById('searchModal')?.classList.remove('open');}
const JOURNAL_CONTENT={
 'natural-washed':{eyebrow:'COFFEE 101',title:'Natural vs Washed: What’s the Difference?',readtime:'8 MIN READ',type:'long'},
 'five-origins':{eyebrow:'ORIGIN STORIES',title:'Five Indonesian Coffee Origins You Should Try',readtime:'11 MIN READ',type:'origins'},
 'brew-guide':{eyebrow:'BREWING GUIDE',title:'Finding the Right Brew for Your Bean',readtime:'6 MIN READ',type:'brew'},
 'coffee-roasting':{eyebrow:'COFFEE KNOWLEDGE',title:'The Art of Roasting: How Roast Level Shapes Your Coffee’s Flavor',readtime:'10 MIN READ',type:'roast'},
 'coffee-tasting':{eyebrow:'COFFEE EDUCATION',title:'Understanding Coffee Tasting Notes: How to Taste and Describe Coffee',readtime:'12 MIN READ',type:'tasting'},
 'farm-to-cup':{eyebrow:'BEHIND THE BEANS',title:'The People Behind Every Cup: From Farm to Cup',readtime:'12 MIN READ',type:'farm'},
 'coffee-sustainability':{eyebrow:'SUSTAINABILITY',title:'Coffee and Sustainability: Building a Better Future, One Cup at a Time',readtime:'11 MIN READ',type:'sustainability'},
 'arabica-robusta':{eyebrow:'COFFEE KNOWLEDGE',title:'Arabica vs Robusta: What’s the Difference?',readtime:'12 MIN READ',type:'species'},
 'coffee-extraction':{eyebrow:'COFFEE SCIENCE',title:'The Science of Coffee Extraction: How Water Unlocks Flavor',readtime:'12–14 MIN READ',type:'extraction'},
  'specialty-coffee':{eyebrow:"SPECIALTY COFFEE",title:"Specialty Coffee Explained: What Makes a Coffee Special?",readtime:"11 MIN READ",type:'series'},
  'espresso-101':{eyebrow:"ESPRESSO GUIDE",title:"Espresso 101: Understanding the Foundation of Modern Coffee",readtime:"12 MIN READ",type:'series'},
  'milk-latte-art':{eyebrow:"MILK & LATTE ART",title:"Milk and Latte Art: The Craft Behind a Silky Cup",readtime:"11 MIN READ",type:'series'},
  'coffee-fermentation':{eyebrow:"PROCESSING SCIENCE",title:"Coffee Fermentation: The Science Behind Experimental Processing",readtime:"12 MIN READ",type:'series'},
  'read-coffee-bag':{eyebrow:"BUYING GUIDE",title:"How to Read a Coffee Bag: Decode Origin, Variety, Process, and Roast Date",readtime:"10 MIN READ",type:'series'},
  'indonesian-coffee-heritage':{eyebrow:"COFFEE CULTURE",title:"Indonesian Coffee Heritage: From Java to the Archipelago",readtime:"12 MIN READ",type:'series'},
  'home-coffee-corner':{eyebrow:"HOME BREWING",title:"Build Your Home Coffee Corner: Essential Tools and Brewing Setup",readtime:"10 MIN READ",type:'series'},
  'single-origin-blend':{eyebrow:"COFFEE KNOWLEDGE",title:"Single Origin vs Coffee Blends: Two Ways to Experience Coffee",readtime:"10 MIN READ",type:'series'},
  'coffee-food-pairing':{eyebrow:"FLAVOR & PAIRING",title:"Coffee and Food Pairing: Discovering Flavor Harmony",readtime:"10 MIN READ",type:'series'},
  'decaf-coffee':{eyebrow:"COFFEE KNOWLEDGE",title:"Decaf Coffee: How Caffeine Is Removed and What Remains in the Cup",readtime:"11 MIN READ",type:'series'},
  'future-indonesian-coffee':{eyebrow:"THE FUTURE OF COFFEE",title:"The Future of Indonesian Coffee: Innovation, Adaptation, and New Generations",readtime:"13 MIN READ",type:'series'}
};

function naturalWashedArticleMarkup(){
 return `
  <article class="journal-article">
   <figure class="journal-cover">
    <img src="assets/photos/journal/article-natural-washed/coffee-cherries-hero.webp" alt="Ripe red coffee cherries growing among glossy green leaves in an Indonesian highland coffee farm" fetchpriority="high">
    <figcaption>Every cup begins long before roasting — with a ripe coffee cherry and the choices made after harvest.</figcaption>
   </figure>
   <h2 class="journal-article-headline">Natural vs Washed: What’s the Difference?</h2>
   <div class="journal-byline"><span class="journal-author-mark">K</span><strong>Kenangan Coffee Editorial</strong><span class="journal-byline-divider">·</span><time datetime="2026-11-18">18 November 2026</time><span class="journal-byline-divider">·</span><span>8 min read</span></div>
   <p class="journal-standfirst">Two popular processing methods can take the same coffee cherry in different directions. Discover how Natural and Washed processing shape the character in your cup — and why neither method is automatically better.</p>

   <div class="journal-article-copy">
    <p>When we enjoy a cup of coffee, it is easy to focus on the origin printed on the bag, the roast level, or the tasting notes that promise berries, citrus, chocolate, or florals. Yet another important part of the story happens between harvest and roasting: <strong>post-harvest processing</strong>. This is where the freshly picked coffee fruit is prepared so that its seeds can become the green coffee beans that roasters work with.</p>
    <p>Inside every coffee cherry are usually two seeds, protected by layers of fruit. The skin and pulp surround a sticky layer called <em>mucilage</em>; beneath it sits a protective parchment layer around the seed. How much of this fruit is removed, when it is removed, and how the remaining coffee is dried are central differences between Natural and Washed processing.</p>
    <p>These methods do more than describe a farm technique. They influence how a coffee develops during drying and fermentation, and they can contribute to the sweetness, acidity, body, aroma, and clarity we notice when tasting. Let’s follow each method from the harvest to the final cup.</p>

    <section class="journal-article-section">
     <div class="journal-section-heading"><span>01</span><div><span class="eyebrow">THE DRY PROCESS</span><h3>What Is Natural Processing?</h3></div></div>
     <p>Natural processing, also known as the <strong>dry process</strong>, is one of the oldest ways of preparing coffee. Instead of removing the fruit immediately, producers dry the coffee cherry while the skin, pulp, and mucilage are still wrapped around the seeds. The fruit remains attached during most of the drying stage, and the dried outer layers are removed later during hulling.</p>
     <figure class="journal-inline-figure journal-inline-wide">
      <img src="assets/photos/sections/seasonal.jpg" alt="Coffee cherries laid out across raised drying beds at a highland coffee farm" loading="lazy">
      <figcaption>In Natural processing, whole coffee cherries are spread out to dry and are turned regularly to encourage even drying.</figcaption>
     </figure>
     <h4>How the Natural process works</h4>
     <ol class="journal-number-list">
      <li><strong>Harvest and sort.</strong> Ripe cherries are selected and sorted to remove leaves, stones, damaged fruit, and cherries that are not suitable for the lot.</li>
      <li><strong>Dry the whole cherry.</strong> The cherries are spread on patios, raised beds, or other suitable drying surfaces. Producers turn or move them regularly so that air can circulate and moisture can leave more evenly.</li>
      <li><strong>Monitor the drying stage.</strong> Temperature, humidity, airflow, the depth of the coffee layer, and weather all affect the pace of drying. Careful monitoring helps reduce the risk of uneven drying or unwanted fermentation.</li>
      <li><strong>Hull and prepare the green coffee.</strong> Once the cherries have reached a stable drying condition, the dried skin and fruit are removed. The beans are then cleaned, sorted, and prepared for storage or export.</li>
     </ol>
     <div class="journal-taste-card">
      <div class="journal-taste-icon">✳</div><div><strong>What might you taste?</strong><p>Natural coffees are often associated with ripe-fruit or dried-fruit impressions, noticeable sweetness, and a fuller mouthfeel. Berry, tropical-fruit, or wine-like notes may appear in some lots, but these are tendencies — not a promise that every Natural coffee will taste the same.</p></div>
     </div>
     <p>Because the fruit dries together with the seeds, Natural processing can encourage a layered and expressive profile. It can also use less process water than a traditional Washed method. However, it asks for close attention: cherries must be dried evenly, protected from excess moisture, and moved with care. If drying is inconsistent, quality can become uneven from one part of the lot to another.</p>
    </section>

    <section class="journal-article-section">
     <div class="journal-section-heading"><span>02</span><div><span class="eyebrow">THE WET PROCESS</span><h3>What Is Washed Processing?</h3></div></div>
     <p>Washed processing, also known as the <strong>wet process</strong>, takes a different route. The outer skin and pulp are removed soon after the cherries arrive at the processing station. The seeds are still covered by mucilage, so that sticky layer must also be broken down or removed before the coffee is dried.</p>
     <p>In a common traditional method, the pulped coffee is allowed to ferment for a carefully managed period. During fermentation, naturally occurring microorganisms and enzymes help loosen the mucilage. The coffee is then washed with water, leaving the seeds inside their parchment layer. Finally, the parchment coffee is dried until it is stable for storage and later milling.</p>
     <div class="journal-process-flow" aria-label="Typical washed coffee processing sequence">
      <div><span>01</span><b>Sort cherries</b><small>Select ripe, sound fruit</small></div><i>→</i>
      <div><span>02</span><b>Pulp</b><small>Remove skin and pulp</small></div><i>→</i>
      <div><span>03</span><b>Ferment & wash</b><small>Loosen and remove mucilage</small></div><i>→</i>
      <div><span>04</span><b>Dry parchment</b><small>Stabilise the green coffee</small></div>
     </div>
     <figure class="journal-inline-figure journal-inline-wide">
      <img src="assets/photos/sections/best-sellers.jpg" alt="Freshly brewed coffee poured into a cup, ready for tasting" loading="lazy">
      <figcaption>The purpose of careful processing is not to impose one flavour, but to prepare the coffee so its qualities can be appreciated in the cup.</figcaption>
     </figure>
     <h4>How the Washed process works</h4>
     <ol class="journal-number-list">
      <li><strong>Sort the harvested cherries.</strong> Producers remove foreign material and separate fruit that does not meet the lot’s quality requirements.</li>
      <li><strong>Remove the skin and pulp.</strong> A pulping machine separates the outer fruit from the seeds. A layer of mucilage remains attached to the parchment coffee.</li>
      <li><strong>Ferment and wash.</strong> Fermentation, or an appropriate mechanical or enzymatic method, loosens the mucilage. Washing then removes the loosened material from the parchment.</li>
      <li><strong>Dry the parchment coffee.</strong> The cleaned parchment coffee is dried under controlled conditions. It is later hulled to remove the parchment, then cleaned and sorted as green coffee.</li>
     </ol>
     <div class="journal-taste-card journal-taste-card-washed">
      <div class="journal-taste-icon">◌</div><div><strong>What might you taste?</strong><p>Washed coffees are often described as clean, clear, and well-defined. Depending on the coffee, you may notice a more distinct acidity, delicate florals, citrus, or a transparent expression of the origin. Body can feel lighter than in some Natural coffees, although this is not a fixed rule.</p></div>
     </div>
     <p>Washed processing can make the coffee’s flavour profile feel more clearly separated and easier to read. It also requires reliable water access, careful fermentation management, and responsible handling of the water and organic by-products created during processing. The skill of the producer remains essential at every stage.</p>
    </section>

    <section class="journal-article-section">
     <div class="journal-section-heading"><span>03</span><div><span class="eyebrow">SIDE BY SIDE</span><h3>Natural vs Washed: What Is the Difference?</h3></div></div>
     <p>The clearest difference is <strong>when the coffee fruit is removed</strong>. Natural coffee is dried as a whole cherry; Washed coffee has its skin and pulp removed before drying, and the mucilage is removed through fermentation and washing or another suitable method. That one decision changes the way the coffee moves through the post-harvest process.</p>
     <div class="journal-table-wrap" role="region" aria-label="Natural and Washed coffee processing comparison" tabindex="0">
      <table class="journal-comparison-table">
       <thead><tr><th>Aspect</th><th>Natural (Dry Process)</th><th>Washed (Wet Process)</th></tr></thead>
       <tbody>
        <tr><th>Fruit removal</th><td>Whole cherry stays around the seed during drying.</td><td>Skin and pulp are removed before drying; mucilage is removed before the parchment dries.</td></tr>
        <tr><th>Main drying form</th><td>Whole coffee cherries.</td><td>Cleaned parchment coffee.</td></tr>
        <tr><th>Water use</th><td>Usually lower process-water demand.</td><td>Usually higher, especially when fermentation and washing use water.</td></tr>
        <tr><th>Common cup tendency</th><td>Fruit-forward, sweet, layered.</td><td>Clean, clear, defined.</td></tr>
        <tr><th>Body & acidity</th><td>Can feel fuller, with softer or rounder acidity.</td><td>Can feel lighter, with more noticeable or defined acidity.</td></tr>
        <tr><th>Key management focus</th><td>Even drying, airflow, turning, and protection from excess moisture.</td><td>Sorting, fermentation control, washing, water quality, and effluent handling.</td></tr>
       </tbody>
      </table>
     </div>
     <p class="journal-table-note">These are broad tendencies, not strict rules. The final cup also depends on cultivar, growing environment, cherry ripeness, processing decisions, drying, storage, roasting, and brewing.</p>
    </section>

    <section class="journal-article-section">
     <div class="journal-section-heading"><span>04</span><div><span class="eyebrow">FIND YOUR PREFERENCE</span><h3>Which One Should You Choose?</h3></div></div>
     <p>There is no universal winner. Think about the kind of experience you want from your next cup. If you enjoy coffees that feel generous, fruit-led, and expressive, a well-made Natural lot may be a great place to start. If you prefer definition, clarity, and a more distinct sense of acidity or origin, try a Washed lot.</p>
     <div class="journal-choice-grid">
      <div class="journal-choice-card"><span class="eyebrow">TRY NATURAL IF YOU LIKE</span><h4>Fruit & sweetness</h4><ul><li>Ripe or dried-fruit impressions</li><li>A rounder, fuller mouthfeel</li><li>Layered, expressive flavour</li><li>A cup that feels bold and generous</li></ul></div>
      <div class="journal-choice-card"><span class="eyebrow">TRY WASHED IF YOU LIKE</span><h4>Clarity & definition</h4><ul><li>Clean, well-separated flavours</li><li>Bright or clearly defined acidity</li><li>Delicate floral or citrus notes</li><li>A cup that highlights origin character</li></ul></div>
     </div>
     <h4>A simple way to compare them at home</h4>
     <p>Brew a Natural coffee and a Washed coffee side by side using the same brewer, water, coffee-to-water ratio, and brew time as closely as possible. Smell the dry grounds first, then notice the aroma after brewing. Taste each cup while it is hot, warm, and cooler: sweetness, acidity, body, and aftertaste can become easier to distinguish as the temperature changes. Write down what you notice before reading the bag’s tasting notes. The goal is not to find a correct answer; it is to discover the profile you enjoy.</p>
    </section>

    <section class="journal-article-section journal-indonesia-note">
     <div class="journal-section-heading"><span>05</span><div><span class="eyebrow">A NOTE FROM NUSANTARA</span><h3>Where Does Indonesian Wet-Hulled Coffee Fit?</h3></div></div>
     <p>When exploring Indonesian coffee, you may also encounter the term <strong>wet-hulled</strong>, commonly known locally as <em>giling basah</em>. It is a distinct processing method and should not be treated as another name for Washed coffee. In wet-hulling, the parchment is removed while the coffee is still relatively moist, before the green beans complete their drying. This differs from the usual Washed route, where parchment coffee is dried first and hulled later.</p>
     <p>You may also see <strong>Honey</strong> or <strong>pulped natural</strong> processing. These methods sit between the two broad approaches: the outer skin is removed, but some mucilage is left on the coffee as it dries. They are useful reminders that coffee processing is not limited to only two choices — producers have many ways to shape a lot according to their environment, equipment, and desired result.</p>
    </section>

    <section class="journal-conclusion">
     <span class="eyebrow">THE TAKEAWAY</span>
     <h3>One cherry. Two journeys. Countless ways to enjoy coffee.</h3>
     <p>Natural and Washed processing are two different ways of preparing coffee after harvest. Natural keeps the whole cherry around the seed while it dries; Washed removes the fruit earlier and cleans away the mucilage before drying. Each method asks for knowledge, consistency, and care from the producer — and each can produce a beautiful cup.</p>
     <p>The next time you choose a coffee, look beyond the origin and roast. Notice the processing method, brew it with curiosity, and let your own palate decide. That is part of the joy of discovering Indonesian coffee: every bean has a journey, and every cup can become a new Kenangan.</p>
    </section>

    <div class="journal-sources"><span class="eyebrow">FURTHER READING</span><a href="https://www.intracen.org/sites/default/files/uploadedFiles/intracenorg/Content/Publications/ITC_Coffee_4th_Report_20210930_web_pages.pdf" target="_blank" rel="noopener">The Coffee Guide, 4th Edition · International Trade Centre ↗</a><a href="https://www.aeki-aice.org/en/coffee-processing-process/" target="_blank" rel="noopener">Coffee Processing: 10 Steps from Harvest to Brewing · AEKI-AICE ↗</a></div>
   </div>

   <div class="journal-related">
    <div class="journal-related-heading"><span class="eyebrow">KEEP EXPLORING</span><h3>More from the Journal.</h3></div>
    <button type="button" class="journal-related-card" onclick="openJournal('five-origins')"><img src="assets/photos/journal/indonesian-coffee-origins-hero.webp" alt="Indonesian highland coffee landscape" loading="lazy"><span><small>ORIGIN STORIES</small><b>Five Indonesian Coffee Origins You Should Try</b><em>READ STORY →</em></span></button>
    <button type="button" class="journal-related-card" onclick="openJournal('brew-guide')"><img src="assets/photos/journal/brew-guide-hero.webp" alt="Coffee brewing in a glass dripper" loading="lazy"><span><small>BREWING GUIDE</small><b>Finding the Right Brew for Your Bean</b><em>READ STORY →</em></span></button>
   </div>
  </article>`;
}

function fiveOriginsArticleMarkup(){
 return `
  <article class="journal-article journal-origins-article">
   <figure class="journal-cover">
    <img src="assets/photos/journal/indonesian-coffee-origins-hero.webp" alt="Lanskap perkebunan kopi Indonesia di dataran tinggi saat matahari terbit" fetchpriority="high" onerror="this.onerror=null;this.src='assets/photos/journal/indonesian-coffee-origins-hero.webp'">
    <figcaption>Dari pegunungan Sumatera hingga perkebunan di kepulauan timur, setiap daerah menyimpan cerita kopi yang berbeda.</figcaption>
   </figure>
   <h2 class="journal-article-headline">Five Indonesian Coffee Origins You Should Try</h2>
   <div class="journal-byline"><span class="journal-author-mark">K</span><strong>Kenangan Coffee Editorial</strong><span class="journal-byline-divider">·</span><time datetime="2026-11-20">20 November 2026</time><span class="journal-byline-divider">·</span><span>11 min read</span></div>
   <p class="journal-standfirst">Satu kepulauan, begitu banyak karakter dalam cangkir. Kenali lima kawasan kopi Indonesia melalui lanskap, tradisi budidaya, proses pascapanen, dan cita rasa yang membuat setiap origin layak dijelajahi.</p>

   <div class="journal-article-copy">
    <p>Indonesia bukan sekadar negara penghasil kopi; Indonesia adalah rangkaian lanskap yang membentuk pengalaman minum kopi dengan cara berbeda. Pegunungan vulkanik, ketinggian kebun, curah hujan, varietas tanaman, kebiasaan petani, hingga metode pascapanen ikut menentukan karakter biji yang akhirnya diseduh. Karena itu, dua kopi yang sama-sama berasal dari Indonesia belum tentu menghadirkan rasa yang serupa.</p>
    <p>Di balik nama daerah pada kemasan, ada komunitas petani, pengetahuan lokal, dan keputusan kecil yang berlangsung sejak buah dipetik sampai biji siap dipanggang. Artikel ini mengajak kamu mengenal lima kawasan besar yang sudah akrab dalam perjalanan kopi Nusantara: Sumatera, Jawa Barat, Jawa Tengah, Jawa Timur, dan Indonesia Timur. Di dalamnya, kita juga akan berjumpa dengan nama-nama origin yang dikenal luas, seperti Gayo, Mandheling, Java Preanger, Ijen-Raung, Toraja, Flores Bajawa, dan Kintamani.</p>
    <p>Perlu diingat, istilah rasa seperti cokelat, rempah, citrus, floral, atau buah-buahan adalah catatan sensori yang membantu kita membayangkan karakter kopi. Catatan tersebut bukan bahan tambahan di dalam biji, dan bukan jaminan bahwa setiap lot dari satu daerah akan terasa sama. Varietas, tingkat kematangan buah, proses, penyimpanan, roasting, serta cara seduh dapat menghasilkan pengalaman yang berbeda.</p>

    <section class="journal-origin-overview" aria-labelledby="origin-overview-title">
     <span class="eyebrow">A JOURNEY THROUGH THE ARCHIPELAGO</span>
     <h3 id="origin-overview-title">Five Regions, Many Ways to Enjoy Coffee.</h3>
     <div class="journal-origin-overview-grid">
      <a href="#origin-sumatera"><span>01</span><b>Sumatera</b><small>Bold · earthy · full-bodied</small></a>
      <a href="#origin-jabar"><span>02</span><b>Jawa Barat</b><small>Fruity · bright · expressive</small></a>
      <a href="#origin-jateng"><span>03</span><b>Jawa Tengah</b><small>Sweet · warm · balanced</small></a>
      <a href="#origin-jatim"><span>04</span><b>Jawa Timur</b><small>Spiced · clean · structured</small></a>
      <a href="#origin-east"><span>05</span><b>Indonesia Timur</b><small>Complex · diverse · memorable</small></a>
     </div>
    </section>

    <section class="journal-article-section journal-origin-section" id="origin-sumatera">
     <div class="journal-section-heading"><span>01</span><div><span class="eyebrow">THE ISLAND OF MANY EXPRESSIONS</span><h3>Sumatera: Bold, Earthy, and Full of Character</h3></div></div>
     <figure class="journal-inline-figure journal-origin-image"><img src="assets/photos/origins/v54-sumatera.jpg" alt="Lanskap dataran tinggi Sumatera dengan pegunungan dan kebun kopi" loading="lazy"><figcaption>Perbukitan dan dataran tinggi Sumatera menjadi rumah bagi beragam komunitas dan kebun kopi.</figcaption></figure>
     <p>Ketika membicarakan kopi Sumatera, dua nama yang sering muncul adalah <strong>Gayo</strong> dari dataran tinggi Aceh dan <strong>Mandheling</strong> dari Sumatera Utara. Keduanya memiliki identitas geografis dan tradisi produksi masing-masing, sehingga sebaiknya tidak dianggap sebagai satu nama untuk origin yang sama. Di sekitar kawasan Danau Toba, Lintong juga dikenal sebagai salah satu nama kopi Arabika yang dicari para penikmat kopi.</p>
     <p>Kopi Gayo tumbuh di kawasan pegunungan Aceh Tengah, Bener Meriah, dan Gayo Lues. Lingkungan dataran tinggi, pemilihan buah matang, serta keterampilan petani menjadi bagian penting dari identitasnya. Dokumen indikasi geografis ASEAN mencatat kopi Arabika Gayo memiliki aroma kuat, cita rasa kompleks, keasaman relatif ringan, dan body yang tebal. Gayo juga tercatat sebagai produk indikasi geografis Indonesia sejak 2010.</p>
     <p>Mandheling dan beberapa kopi Sumatera Utara kerap diasosiasikan dengan tekstur yang mantap serta kesan rasa yang dalam. Pada banyak lot, penikmat dapat menemukan nuansa kakao, rempah, herbal, atau karakter earthy. Sebagian kopi Sumatera diproses dengan metode <em>giling basah</em> atau <em>wet-hulling</em>, sebuah tahapan pascapanen yang berbeda dari washed process biasa. Metode ini ikut membentuk identitas tekstur dan profil rasa, tetapi bukan satu-satunya faktor penentu kualitas.</p>
     <div class="journal-taste-card"><div class="journal-taste-icon">✳</div><div><strong>What to look for in the cup</strong><p>Mulailah dengan mencari kesan body yang terasa penuh, cokelat, rempah, herbal, atau earthy. Perhatikan juga apakah keasamannya lembut dan bagaimana rasa tertinggal setelah kopi ditelan. Karakter setiap lot dapat berbeda, jadi gunakan catatan ini sebagai petunjuk awal, bukan aturan mutlak.</p></div></div>
     <p><strong>Cocok untuk siapa?</strong> Sumatera menarik bagi penikmat yang menyukai kopi dengan tekstur terasa, rasa yang dalam, dan karakter yang nyaman diminum perlahan. Cobalah menyeduhnya dengan French Press atau sebagai espresso blend, lalu bandingkan hasilnya dengan metode pour-over untuk melihat sisi lain dari biji yang sama.</p>
    </section>

    <section class="journal-article-section journal-origin-section" id="origin-jabar">
     <div class="journal-section-heading"><span>02</span><div><span class="eyebrow">JAVA PREANGER COUNTRY</span><h3>Jawa Barat: Fruity, Bright, and Expressive</h3></div></div>
     <figure class="journal-inline-figure journal-origin-image"><img src="assets/photos/origins/v54-jawa-barat.jpg" alt="Perkebunan kopi dan pegunungan di Jawa Barat" loading="lazy"><figcaption>Dataran tinggi Priangan dan kawasan sekitarnya membentuk salah satu cerita panjang kopi Jawa Barat.</figcaption></figure>
     <p>Jawa Barat memiliki sejarah panjang dalam perjalanan kopi Indonesia. Salah satu nama yang paling dikenal adalah <strong>Java Preanger</strong>, atau kopi Arabika Priangan. Nama Preanger merujuk pada kawasan Priangan di Jawa Barat, yang memiliki kebun-kebun dataran tinggi dengan kondisi alam yang beragam. Wilayah seperti Pangalengan, Ciwidey, Garut, dan beberapa kawasan pegunungan lain juga dikenal melalui lot kopi dengan karakter masing-masing.</p>
     <p>Java Preanger tercatat sebagai salah satu kopi Indonesia yang memperoleh pengakuan indikasi geografis. Namun, nama daerah bukan berarti seluruh biji akan mempunyai profil rasa yang seragam. Perbedaan ketinggian, varietas, tingkat kematangan buah, proses washed, natural, atau honey, serta keputusan roasting dapat membuat satu lot terasa berbeda dari lot lainnya.</p>
     <p>Dalam cangkir, kopi dari Jawa Barat dapat menghadirkan pengalaman yang cerah dan ekspresif. Beberapa lot memperlihatkan kesan citrus, buah, floral, atau rasa manis yang bersih; lot lainnya mungkin terasa lebih bulat dengan sentuhan karamel atau cokelat. Jika kamu menemukan catatan grape, berry, atau wine-like pada kemasan, anggap itu sebagai petunjuk aroma dan rasa yang mungkin muncul pada lot tersebut, bukan identitas wajib semua kopi Jawa Barat.</p>
     <div class="journal-taste-card journal-taste-card-washed"><div class="journal-taste-icon">◌</div><div><strong>What to look for in the cup</strong><p>Perhatikan keseimbangan antara keasaman, rasa manis, dan kejernihan rasa. Cobalah mengenali apakah sensasi citrus atau buah muncul lebih dulu, kemudian lihat bagaimana rasa manisnya bertahan ketika kopi mulai mendingin.</p></div></div>
     <p><strong>Cocok untuk siapa?</strong> Jawa Barat layak dicoba oleh penikmat yang senang mengeksplorasi kopi filter dengan aroma yang terbuka dan karakter yang dinamis. V60 atau Kalita dapat membantu menonjolkan detail rasa, terutama ketika rasio seduh dan ukuran gilingan dijaga konsisten.</p>
    </section>

    <section class="journal-article-section journal-origin-section" id="origin-jateng">
     <div class="journal-section-heading"><span>03</span><div><span class="eyebrow">THE CENTRAL HIGHLANDS</span><h3>Jawa Tengah: Sweet, Warm, and Balanced</h3></div></div>
     <figure class="journal-inline-figure journal-origin-image"><img src="assets/photos/origins/v52-jawa-tengah.jpg" alt="Lanskap pegunungan dan perkebunan di Jawa Tengah" loading="lazy"><figcaption>Kawasan Sindoro-Sumbing, Temanggung, dan dataran tinggi sekitarnya memiliki tradisi kopi yang beragam.</figcaption></figure>
     <p>Jawa Tengah menawarkan pemandangan kopi yang tidak kalah menarik. Nama seperti <strong>Java Sindoro-Sumbing</strong>, Temanggung, dan Dieng sering hadir dalam percakapan mengenai kopi dari dataran tinggi bagian tengah Pulau Jawa. Di kawasan ini, ketinggian, kondisi tanah, iklim mikro, serta jenis tanaman membuat produk kopi bisa sangat bervariasi. Sebagian kebun menghasilkan Arabika, sementara daerah lain juga dikenal dengan Robusta.</p>
     <p>Karena itu, penting untuk membaca informasi pada kemasan dengan teliti. Nama Temanggung, misalnya, tidak otomatis menunjukkan satu jenis kopi atau satu metode proses. Periksa apakah bijinya Arabika atau Robusta, bagaimana proses pascapanennya, dan siapa produsen atau kelompok tani yang mengerjakannya. Asosiasi eksportir kopi Indonesia mencatat Temanggung Robusta dan Java Sindoro-Sumbing Arabika sebagai dua nama indikasi geografis yang berbeda.</p>
     <p>Secara sensori, sejumlah lot dari kawasan ini dapat terasa hangat dan nyaman dengan kesan manis, kacang, rempah, atau cokelat. Pada proses tertentu, rasa buah dan floral juga dapat muncul. Jangan terpaku pada satu deskripsi: biji yang sama-sama berasal dari Jawa Tengah dapat menunjukkan karakter berbeda ketika varietas dan prosesnya tidak sama.</p>
     <div class="journal-taste-card"><div class="journal-taste-icon">✳</div><div><strong>What to look for in the cup</strong><p>Amati rasa manis alami, tekstur, dan keseimbangan setelah kopi mulai dingin. Jika kamu mencoba Arabika dan Robusta dari kawasan ini, bandingkan keduanya secara terpisah agar perbedaan varietas tidak tertukar dengan pengaruh proses.</p></div></div>
     <p><strong>Cocok untuk siapa?</strong> Pilihan dari Jawa Tengah menarik bagi penikmat yang ingin mengeksplorasi rasa yang terasa akrab sekaligus menemukan detail baru. Kopi dengan body menengah dapat dinikmati sebagai pour-over, sedangkan lot yang lebih pekat juga dapat menjadi pilihan untuk seduhan susu atau kopi harian.</p>
    </section>

    <section class="journal-article-section journal-origin-section" id="origin-jatim">
     <div class="journal-section-heading"><span>04</span><div><span class="eyebrow">VOLCANIC EAST JAVA</span><h3>Jawa Timur: Spiced, Clean, and Distinctive</h3></div></div>
     <figure class="journal-inline-figure journal-origin-image"><img src="assets/photos/origins/v54-jawa-timur.jpg" alt="Bentang pegunungan vulkanik dan perkebunan di Jawa Timur" loading="lazy"><figcaption>Kawasan Ijen-Raung memperlihatkan hubungan erat antara lanskap vulkanik dan budidaya kopi di Jawa Timur.</figcaption></figure>
     <p>Di Jawa Timur, salah satu nama penting adalah <strong>Java Ijen-Raung</strong>. Kawasan dataran tinggi di sekitar Pegunungan Ijen dan Raung menjadi rumah bagi perkebunan kopi serta komunitas produsen yang telah lama mengolah hasil panen setempat. Dalam catatan mengenai kopi Indonesia, Java Coffee dari dataran tinggi Ijen pernah digambarkan memiliki aroma dan rasa yang baik, nada rempah, keasaman yang bersih, serta body menengah.</p>
     <p>Nama Ijen-Raung juga tercatat dalam daftar indikasi geografis kopi Arabika Indonesia. Di luar itu, Jawa Timur memiliki banyak kawasan dan produsen lain, sehingga pengalaman dalam cangkir tetap bergantung pada asal kebun yang lebih spesifik, varietas, serta proses pascapanen yang digunakan. Satu label provinsi saja belum cukup untuk menjelaskan seluruh karakter sebuah kopi.</p>
     <p>Beberapa lot dapat terasa rapi dan seimbang, dengan sentuhan cokelat, citrus, herbal, atau rempah. Kopi natural dari kawasan yang sama mungkin terasa lebih manis atau menonjolkan buah, sedangkan washed dapat memberi kesan lebih bersih. Perbedaan ini memperlihatkan bahwa proses bukan sekadar keterangan teknis; ia merupakan bagian dari cerita rasa yang dibangun bersama oleh petani dan pengolah.</p>
     <div class="journal-taste-card journal-taste-card-washed"><div class="journal-taste-icon">◌</div><div><strong>What to look for in the cup</strong><p>Cari keseimbangan antara aroma rempah, rasa manis, dan keasaman yang terasa bersih. Coba seduh dengan air dan rasio yang sama seperti kopi Jawa Barat agar perbedaan origin lebih mudah dikenali.</p></div></div>
     <p><strong>Cocok untuk siapa?</strong> Jawa Timur patut dicoba oleh penikmat yang menginginkan kopi dengan karakter jelas namun tetap seimbang. Untuk eksplorasi, gunakan metode pour-over; untuk sajian yang lebih pekat, uji juga sebagai espresso dan perhatikan bagaimana karakter rempah serta cokelatnya berubah.</p>
    </section>

    <section class="journal-article-section journal-origin-section" id="origin-east">
     <div class="journal-section-heading"><span>05</span><div><span class="eyebrow">ACROSS THE EASTERN ISLANDS</span><h3>Indonesia Timur: Diverse, Complex, and Memorable</h3></div></div>
     <figure class="journal-inline-figure journal-origin-image"><img src="assets/photos/origins/v54-indonesia-timur.jpg" alt="Lanskap kepulauan dan dataran tinggi Indonesia bagian timur" loading="lazy"><figcaption>Di luar Jawa dan Sumatera, banyak komunitas di Sulawesi, Nusa Tenggara, dan Papua ikut menjaga keragaman kopi Nusantara.</figcaption></figure>
     <p>Istilah Indonesia Timur dalam artikel ini digunakan sebagai pengelompokan editorial untuk memperkenalkan beberapa wilayah kopi di bagian timur kepulauan, bukan sebagai satu origin tunggal. Di dalamnya ada nama yang sangat dikenal, seperti <strong>Toraja</strong> dan <strong>Kalosi</strong> dari Sulawesi, <strong>Flores Bajawa</strong> dari Nusa Tenggara Timur, serta kopi dari kawasan <strong>Baliem Wamena</strong> di Papua. Setiap wilayah memiliki kondisi alam, komunitas, dan tradisi produksi yang tidak sama.</p>
     <p>Kopi Toraja tumbuh di kawasan pegunungan Sulawesi Selatan dan dikenal melalui aroma yang kuat serta rasa yang kompleks. Catatan dari Kementerian Luar Negeri Indonesia menggambarkan Toraja/Kalosi sebagai kopi dengan aroma baik, rasa kompleks, body menengah, dan kepahitan yang seimbang. Toraja Arabica juga tercantum sebagai kopi indikasi geografis Indonesia pada 2013. Di Flores, Arabika Bajawa memperoleh pengakuan indikasi geografis pada 2012.</p>
     <p>Di Bali, <strong>Kintamani</strong> juga layak masuk daftar eksplorasi. Kopi Arabika Kintamani Bali memiliki pengakuan indikasi geografis sejak 2008. Wilayah pegunungan di sekitar Kintamani dikenal dengan sistem pertanian komunitas dan budidaya kopi yang hidup berdampingan dengan tanaman lain. Profil rasa pada lot tertentu dapat menampilkan citrus, floral, atau rasa manis yang segar, tetapi pengalaman sebenarnya tetap dipengaruhi oleh proses, panen, dan roasting. Secara geografis, Bali berada di kawasan Indonesia bagian tengah; karena itu, Kintamani kami hadirkan sebagai catatan lintas-kepulauan, bukan sebagai bagian dari kategori Indonesia Timur dalam pembagian lima kawasan artikel ini.</p>
     <p>Sementara itu, kopi Flores Bajawa dapat memberikan pengalaman yang berbeda lagi. Beberapa lot dikenal melalui kesan kacang, karamel, cokelat, atau buah tropis. Kopi dari Papua, termasuk wilayah Baliem, menambah luasnya cerita kopi dataran tinggi Nusantara. Keragaman ini mengingatkan kita bahwa sebutan Indonesia Timur tidak bisa disederhanakan menjadi satu profil rasa atau satu cara pengolahan.</p>
     <div class="journal-taste-card"><div class="journal-taste-icon">✳</div><div><strong>What to look for in the cup</strong><p>Jangan hanya mencari satu rasa khas. Pada Toraja, perhatikan kompleksitas dan keseimbangan; pada Kintamani, cermati kesegaran dan kesan citrus jika muncul; pada Bajawa, eksplorasi nuansa manis, kacang, atau cokelat. Bandingkan setiap lot secara terpisah dan catat pengalamanmu sendiri.</p></div></div>
     <p><strong>Cocok untuk siapa?</strong> Kawasan ini menarik bagi penikmat yang senang mencoba kopi dengan identitas daerah yang kuat dan profil yang beragam. Pilih satu origin terlebih dahulu, cari informasi proses dan varietasnya, lalu nikmati tanpa terburu-buru membandingkannya dengan kopi dari pulau lain.</p>
    </section>

    <section class="journal-article-section">
     <div class="journal-section-heading"><span>06</span><div><span class="eyebrow">A SIMPLE TASTING GUIDE</span><h3>How to Explore the Differences at Home</h3></div></div>
     <p>Mencoba lima kawasan kopi sekaligus bisa terasa seperti perjalanan kecil tanpa harus meninggalkan rumah. Agar perbandingan terasa adil, siapkan kopi dengan tingkat roasting yang relatif sebanding, gunakan metode seduh yang sama, dan jaga rasio kopi terhadap air tetap konsisten. Dengan begitu, kamu dapat lebih mudah melihat perbedaan dari origin dan lot, bukan semata-mata dari teknik seduh.</p>
     <ol class="journal-number-list">
      <li><strong>Mulai dari aroma kering.</strong> Cium bubuk kopi sebelum diseduh. Catat kesan awal seperti cokelat, kacang, herbal, bunga, rempah, atau buah.</li>
      <li><strong>Gunakan metode yang sama.</strong> Seduh setiap kopi dengan brewer, rasio air, suhu, dan waktu yang sedekat mungkin. Jika menggunakan V60, pertahankan resep dasar lalu lakukan penyesuaian kecil hanya jika diperlukan.</li>
      <li><strong>Cicipi pada beberapa suhu.</strong> Saat kopi panas, aroma mungkin terasa dominan. Ketika mulai hangat, rasa manis, keasaman, dan body sering lebih mudah dikenali.</li>
      <li><strong>Tulis kesanmu sendiri.</strong> Tidak perlu langsung memakai istilah profesional. Catatan seperti “terasa seperti jeruk”, “lebih tebal”, atau “ada kesan rempah” sudah cukup untuk membangun preferensi pribadi.</li>
      <li><strong>Ulangi dengan proses berbeda.</strong> Jika tersedia, bandingkan washed dan natural dari daerah yang sama. Ini membantu memisahkan pengaruh origin dari pengaruh proses.</li>
     </ol>
     <figure class="journal-inline-figure journal-inline-wide"><img src="assets/photos/journal/brew-guide-hero.webp" alt="Proses menyeduh kopi menggunakan dripper pour-over" loading="lazy"><figcaption>Gunakan resep seduh yang konsisten agar perbedaan antar-origin lebih mudah diamati.</figcaption></figure>
    </section>

    <section class="journal-article-section">
     <div class="journal-section-heading"><span>07</span><div><span class="eyebrow">CHOOSING YOUR NEXT CUP</span><h3>Which Indonesian Origin Should You Try First?</h3></div></div>
     <div class="journal-table-wrap" role="region" aria-label="Ringkasan lima kawasan kopi Indonesia" tabindex="0">
      <table class="journal-comparison-table">
       <thead><tr><th>Region</th><th>Names to explore</th><th>Starting flavour cues</th><th>Try it if you enjoy</th></tr></thead>
       <tbody>
        <tr><th>Sumatera</th><td>Gayo, Mandheling, Lintong</td><td>Earthy, cocoa, herbal, spice</td><td>Body penuh dan rasa mendalam</td></tr>
        <tr><th>Jawa Barat</th><td>Java Preanger, Pangalengan</td><td>Fruit, citrus, floral, sweet</td><td>Kejernihan dan eksplorasi rasa</td></tr>
        <tr><th>Jawa Tengah</th><td>Sindoro-Sumbing, Temanggung, Dieng</td><td>Sweet, nutty, warm spice</td><td>Kopi harian yang seimbang</td></tr>
        <tr><th>Jawa Timur</th><td>Ijen-Raung, Argopuro</td><td>Spice, chocolate, clean acidity</td><td>Karakter tegas namun rapi</td></tr>
        <tr><th>Indonesia Timur</th><td>Toraja, Flores Bajawa, Baliem Wamena</td><td>Complex, cocoa, spice, tropical fruit</td><td>Keragaman origin dan karakter</td></tr>
       </tbody>
      </table>
     </div>
     <p class="journal-table-note">Tabel ini adalah panduan awal, bukan standar rasa resmi. Kintamani di Bali juga patut dicoba sebagai origin lintas-kepulauan. Tasting notes dapat berbeda antar-kebun, varietas, musim panen, proses pascapanen, tingkat roasting, dan resep seduh.</p>
    </section>

    <section class="journal-conclusion">
     <span class="eyebrow">THE TAKEAWAY</span>
     <h3>Five regions. Countless stories in every cup.</h3>
     <p>Sumatera, Jawa Barat, Jawa Tengah, Jawa Timur, dan Indonesia Timur memperlihatkan betapa luasnya karakter kopi Indonesia. Dari body yang terasa penuh hingga cangkir yang cerah dan ekspresif, setiap kawasan menawarkan pintu masuk yang berbeda untuk mengenal petani, lanskap, dan proses di balik biji kopi.</p>
     <p>Tidak ada satu origin yang harus menjadi favorit semua orang. Mulailah dari rasa yang kamu sukai, cobalah daerah yang belum pernah kamu kenal, lalu biarkan pengalamanmu berkembang dari satu cangkir ke cangkir berikutnya. Sebab menjelajahi kopi Nusantara bukan sekadar mencari rasa terbaik, melainkan menemukan cerita yang ingin kamu bawa pulang.</p>
    </section>

    <div class="journal-sources"><span class="eyebrow">SOURCES & FURTHER READING</span><a href="https://gaeki.or.id/en/areal-dan-produksi/" target="_blank" rel="noopener">Indonesia Coffee Exporters Association (GAEKI/ICEA) · Coffee Production & Geographical Indications ↗</a><a href="https://ajcep.asean.org/wp-content/uploads/2021/01/GEOGRAPHICAL-INDICATIONS-IN-THE-ASEAN-REGION.pdf" target="_blank" rel="noopener">ASEAN / EUIPO · Geographical Indications in the ASEAN Region — Gayo Arabica Coffee ↗</a><a href="https://gaeki.or.id/wp-content/uploads/2013/09/Brosur-Kopi-Specialti-A4-tanpa-background.pdf" target="_blank" rel="noopener">GAEKI · The Characteristic of Indonesian Arabica Specialty Coffee ↗</a><a href="https://kemlu.go.id/files/repositori/56577/Indoinvites%20I.pdf" target="_blank" rel="noopener">Ministry of Foreign Affairs of Indonesia · Indonesia Invites: Exotic & Unique Indonesian Coffee ↗</a></div>
   </div>

   <div class="journal-related">
    <div class="journal-related-heading"><span class="eyebrow">KEEP EXPLORING</span><h3>More from the Journal.</h3></div>
    <button type="button" class="journal-related-card" onclick="openJournal('natural-washed')"><img src="assets/photos/journal/article-natural-washed/coffee-cherries-hero.webp" alt="Buah kopi merah di antara daun hijau" loading="lazy"><span><small>COFFEE 101</small><b>Natural vs Washed: What’s the Difference?</b><em>READ STORY →</em></span></button>
    <button type="button" class="journal-related-card" onclick="openJournal('brew-guide')"><img src="assets/photos/journal/brew-guide-hero.webp" alt="Kopi diseduh dengan dripper" loading="lazy"><span><small>BREWING GUIDE</small><b>Finding the Right Brew for Your Bean</b><em>READ STORY →</em></span></button>
   </div>
  </article>`;
}

function brewGuideArticleMarkup(){
 return `
  <article class="journal-article journal-brew-article">
   <figure class="journal-cover journal-brew-cover">
    <img src="assets/photos/journal/brew-guide-hero.webp" alt="Seduhan pour-over V60 dengan ketel leher angsa, carafe kaca, dan biji kopi di meja kayu" fetchpriority="high" onerror="this.onerror=null;this.src='assets/photos/journal/v52-brew-guide.jpg'">
    <figcaption>Metode seduh yang tepat bukan untuk mengubah asal biji, melainkan membantu karakter alaminya tampil lebih jelas.</figcaption>
   </figure>
   <h2 class="journal-article-headline">Finding the Right Brew for Your Bean</h2>
   <div class="journal-byline"><span class="journal-author-mark">K</span><strong>Kenangan Coffee Editorial</strong><span class="journal-byline-divider">·</span><time datetime="2026-11-20">20 November 2026</time><span class="journal-byline-divider">·</span><span>6 min read</span></div>
   <p class="journal-standfirst">Setiap biji kopi menyimpan karakter yang unik. Dengan metode seduh yang tepat, kamu bisa menonjolkan kejernihan rasa, aroma buah, body yang penuh, atau manis yang lembut. Temukan cara menyeduh yang paling sesuai dengan kopi pilihanmu.</p>

   <div class="journal-article-copy">
    <p>Kopi yang sama bisa terasa sangat berbeda ketika diseduh dengan metode yang berbeda. Satu biji Arabika yang diseduh menggunakan V60 mungkin menampilkan aroma floral dan keasaman yang segar, sementara ketika dibuat dengan French Press, cangkirnya dapat terasa lebih tebal dan teksturnya lebih nyata. Bukan berarti salah satu hasil lebih baik. Keduanya hanya menonjolkan sisi yang berbeda dari kopi yang sama.</p>
    <p>Itulah alasan memilih alat seduh sebaiknya dimulai dari pertanyaan sederhana: <strong>rasa seperti apa yang ingin kamu nikmati?</strong> Apakah kamu ingin mengenali detail rasa dari suatu origin, mencari cangkir yang nyaman dan berisi, atau membuat espresso pekat sebagai dasar minuman susu? Setelah tujuan itu jelas, pilihan metode akan terasa jauh lebih mudah.</p>

    <div class="journal-brew-quote"><span aria-hidden="true">“</span><p>Tidak ada satu metode seduh yang paling benar untuk semua kopi. Metode terbaik adalah metode yang membantu kamu menikmati karakter biji yang sedang ada di tanganmu.</p></div>

    <section class="journal-article-section" id="brew-bean-character">
     <div class="journal-section-heading"><span>01</span><div><span class="eyebrow">COFFEE FUNDAMENTALS</span><h3>Kenali Karakter Biji Kopimu</h3></div></div>
     <p>Sebelum memilih alat seduh, luangkan waktu untuk mengenali biji kopi yang akan digunakan. Informasi pada kemasan dapat memberi petunjuk awal, tetapi pengalaman mencicipi tetap menjadi panduan utama. Perhatikan empat hal berikut.</p>
     <div class="journal-brew-profile-grid">
      <div class="journal-brew-profile"><span class="journal-brew-profile-icon">◈</span><b>Origin & varietas</b><p>Asal kebun, varietas, ketinggian, dan lingkungan tumbuh dapat memengaruhi karakter rasa. Catatan fruity, floral, earthy, atau spicy adalah petunjuk sensori, bukan jaminan untuk setiap lot.</p></div>
      <div class="journal-brew-profile"><span class="journal-brew-profile-icon">◐</span><b>Proses pascapanen</b><p>Natural, washed, honey, dan wet-hulled dapat menghasilkan pengalaman yang berbeda. Pelajari prosesnya agar kamu punya gambaran tentang karakter yang mungkin muncul.</p></div>
      <div class="journal-brew-profile"><span class="journal-brew-profile-icon">◒</span><b>Tingkat sangrai</b><p>Light roast sering dipilih ketika ingin mengeksplorasi karakter origin dan detail rasa. Medium memberi ruang untuk keseimbangan, sedangkan dark roast cenderung menonjolkan rasa sangrai, cokelat, dan body.</p></div>
      <div class="journal-brew-profile"><span class="journal-brew-profile-icon">◉</span><b>Kesegaran & penyimpanan</b><p>Simpan biji dalam wadah tertutup, jauh dari panas, cahaya, udara berlebih, dan kelembapan. Giling sesaat sebelum menyeduh untuk membantu menjaga aroma.</p></div>
     </div>
     <figure class="journal-inline-figure journal-inline-wide">
      <img src="assets/photos/journal/v52-brew-guide.jpg" alt="Perangkat pour-over, biji kopi, dan carafe untuk menyeduh kopi secara manual" loading="lazy">
      <figcaption>Mulailah dengan mengenali biji dan menyiapkan alat yang bersih. Konsistensi kecil membuat proses eksplorasi lebih menyenangkan.</figcaption>
     </figure>
    </section>

    <section class="journal-article-section" id="brew-methods">
     <div class="journal-section-heading"><span>02</span><div><span class="eyebrow">BREWING METHODS</span><h3>Lima Metode Seduh dan Karakter Rasanya</h3></div></div>
     <p>Setiap alat bekerja dengan cara yang berbeda. Ada yang membiarkan air mengalir melewati bubuk kopi, ada yang merendam kopi di dalam air, dan ada pula yang menggunakan tekanan. Perbedaan cara ekstraksi ini memengaruhi kejernihan, tekstur, intensitas, serta rasa akhir.</p>
     <div class="journal-brew-method-grid">
      <article class="journal-brew-method-card"><div class="journal-brew-method-icon">◒</div><span class="eyebrow">FILTER · POUR OVER</span><h4>V60 / Kalita</h4><p>Air mengalir melewati bubuk kopi dan filter kertas. Hasilnya sering terasa bersih, dengan detail aroma dan rasa yang lebih mudah dikenali.</p><small>Cocok untuk: fruity, floral, dan kopi yang ingin dieksplorasi asalnya.</small></article>
      <article class="journal-brew-method-card"><div class="journal-brew-method-icon">▤</div><span class="eyebrow">IMMERSION</span><h4>French Press</h4><p>Bubuk kopi direndam bersama air sebelum dipisahkan dengan saringan logam. Minyak kopi dan partikel halus lebih banyak tertinggal dalam cangkir, sehingga body terasa penuh.</p><small>Cocok untuk: cokelat, kacang, rempah, dan penikmat tekstur tebal.</small></article>
      <article class="journal-brew-method-card"><div class="journal-brew-method-icon">◍</div><span class="eyebrow">IMMERSION + PRESSURE</span><h4>AeroPress</h4><p>Air dan kopi direndam singkat, lalu didorong melewati filter menggunakan tekanan manual. Metode ini fleksibel dan mudah disesuaikan dengan resep pribadi.</p><small>Cocok untuk: eksperimen resep, cangkir seimbang, dan seduhan praktis.</small></article>
      <article class="journal-brew-method-card"><div class="journal-brew-method-icon">◉</div><span class="eyebrow">PRESSURE BREW</span><h4>Espresso</h4><p>Air panas dialirkan melalui kopi yang digiling halus dengan tekanan mesin. Hasilnya pekat dan terkonsentrasi, sering menjadi dasar espresso-based drinks.</p><small>Cocok untuk: rasa intens, cokelat, karamel, dan minuman berbasis susu.</small></article>
      <article class="journal-brew-method-card"><div class="journal-brew-method-icon">❄</div><span class="eyebrow">COLD EXTRACTION</span><h4>Cold Brew</h4><p>Kopi direndam dalam air bersuhu dingin atau ruang selama beberapa jam, lalu disaring. Seduhan ini dinikmati dingin dan dapat dibuat sebagai konsentrat atau siap minum.</p><small>Cocok untuk: minuman dingin yang lembut dan mudah dipadukan.</small></article>
     </div>
     <p class="journal-table-note">Catatan: deskripsi rasa di atas merupakan kecenderungan umum, bukan hasil yang pasti. Jenis biji, rasio, gilingan, suhu, durasi, filter, dan teknik seduh dapat mengubah hasil akhir.</p>
    </section>

    <section class="journal-article-section" id="brew-variables">
     <div class="journal-section-heading"><span>03</span><div><span class="eyebrow">THE BREWING VARIABLES</span><h3>Empat Kunci untuk Mengatur Hasil Seduhan</h3></div></div>
     <p>Alat seduh hanya satu bagian dari proses. Untuk mendapatkan hasil yang konsisten, perhatikan empat variabel yang paling mudah kamu kendalikan: ukuran gilingan, rasio kopi dan air, suhu air, serta waktu kontak. Ubah satu variabel pada satu waktu agar kamu tahu perubahan mana yang membuat rasa menjadi lebih baik.</p>
     <div class="journal-brew-variable-grid">
      <div><b>01 · Ukuran gilingan</b><p>Gilingan lebih halus memperbesar luas permukaan kopi dan umumnya mempercepat ekstraksi. Gilingan lebih kasar memperlambatnya. Sesuaikan dengan alat dan waktu seduh.</p></div>
      <div><b>02 · Rasio kopi dan air</b><p>Rasio menentukan seberapa pekat minuman. Sebagai titik awal untuk filter coffee, coba sekitar 1:15–1:17, lalu sesuaikan dengan selera dan jenis biji.</p></div>
      <div><b>03 · Suhu air</b><p>Air yang lebih panas dapat membantu ekstraksi, tetapi suhu yang tepat juga dipengaruhi sangrai dan karakter kopi. Untuk filter, 92–96°C merupakan rentang awal yang banyak digunakan.</p></div>
      <div><b>04 · Waktu kontak</b><p>Waktu terlalu singkat dapat menghasilkan cangkir tipis atau asam tajam; terlalu lama bisa meningkatkan rasa pahit atau kering. Perhatikan aliran air dan ukuran gilingan.</p></div>
     </div>
     <div class="journal-brew-highlight"><strong>Mulai dari resep sederhana</strong><p>Untuk V60, panduan Hario menggunakan 15 gram kopi dan 250 ml air, gilingan medium hingga medium-fine, suhu sekitar 92–96°C, serta waktu seduh kurang lebih 2,5 menit. Anggap angka ini sebagai titik awal, bukan formula yang wajib diikuti semua kopi.</p></div>
    </section>

    <section class="journal-article-section" id="brew-recommendations">
     <div class="journal-section-heading"><span>04</span><div><span class="eyebrow">MATCH BEAN & BREWER</span><h3>Memilih Metode Berdasarkan Karakter Kopi</h3></div></div>
     <p>Setelah memahami metode dan variabelnya, kamu bisa mulai mencocokkan kopi dengan alat seduh. Rekomendasi ini bukan batasan. Justru menarik untuk mencoba satu biji menggunakan dua metode berbeda dan mencatat apa yang berubah.</p>
     <div class="journal-table-wrap"><table class="journal-comparison-table journal-brew-table"><thead><tr><th>Karakter yang ingin ditonjolkan</th><th>Metode yang bisa dicoba</th><th>Hal yang perlu diperhatikan</th></tr></thead><tbody>
      <tr><th>Fruity & floral</th><td>V60, Kalita, AeroPress</td><td>Mulai dengan filter paper dan rasio konsisten untuk melihat kejernihan aroma.</td></tr>
      <tr><th>Chocolate & nutty</th><td>French Press, V60, Moka Pot</td><td>Bandingkan body dan rasa manis pada beberapa tingkat gilingan.</td></tr>
      <tr><th>Earthy & full-bodied</th><td>French Press, AeroPress, Espresso</td><td>Perhatikan tekstur, intensitas, dan rasa akhir agar tidak terasa terlalu berat.</td></tr>
      <tr><th>Bright & clean</th><td>V60, Kalita, AeroPress paper filter</td><td>Jaga aliran air dan hindari perubahan resep yang terlalu banyak sekaligus.</td></tr>
      <tr><th>Dark roast & bold</th><td>Espresso, Moka Pot, French Press</td><td>Coba suhu sedikit lebih rendah atau waktu lebih singkat bila rasa terlalu pahit.</td></tr>
     </tbody></table></div>
     <figure class="journal-inline-figure journal-inline-wide">
      <img src="assets/photos/sections/create-coffee.jpg" alt="Kopi hitam dituangkan ke dalam cangkir di samping biji kopi" loading="lazy">
      <figcaption>Rasa terbaik bukan hanya soal alat, tetapi juga tentang resep yang sesuai dengan biji dan preferensimu.</figcaption>
     </figure>
    </section>

    <section class="journal-article-section" id="brew-recipes">
     <div class="journal-section-heading"><span>05</span><div><span class="eyebrow">STARTER RECIPES</span><h3>Resep Awal yang Bisa Kamu Uji di Rumah</h3></div></div>
     <p>Gunakan resep berikut sebagai titik awal. Timbang kopi dan air bila memungkinkan, gunakan air yang bersih, dan catat hasilnya. Jika alat atau ukuran sajianmu berbeda, sesuaikan jumlah bahan sambil mempertahankan rasio.</p>
     <div class="journal-brew-recipe-grid">
      <div class="journal-brew-recipe"><span class="eyebrow">V60 · POUR OVER</span><b>15 g kopi · 250 g air</b><p>Gilingan medium-fine · 92–96°C · sekitar 2,5–3 menit. Basahi seluruh bubuk pada awal seduh dan beri waktu bloom sekitar 30 detik.</p></div>
      <div class="journal-brew-recipe"><span class="eyebrow">FRENCH PRESS</span><b>30 g kopi · 450 g air</b><p>Gilingan kasar · 92–96°C · sekitar 4 menit. Aduk perlahan, tekan plunger dengan lembut, lalu tuangkan kopi agar tidak terus terekstraksi di dalam bejana.</p></div>
      <div class="journal-brew-recipe"><span class="eyebrow">AEROPRESS</span><b>16–18 g kopi per sajian</b><p>Gunakan gilingan medium atau medium-fine. AeroPress memberi ruang untuk bereksperimen; suhu sekitar 85°C dan waktu rendam sekitar 60 detik dapat menjadi awal mengikuti panduan resmi produsennya.</p></div>
      <div class="journal-brew-recipe"><span class="eyebrow">ESPRESSO</span><b>18–20 g in · sekitar 36–40 g out</b><p>Rasio sekitar 1:2 dan waktu ekstraksi 25–30 detik sering dipakai sebagai titik awal. Hasilnya tetap perlu disesuaikan dengan mesin, basket, kopi, dan rasa yang kamu cari.</p></div>
     </div>
     <p class="journal-table-note">Resep espresso di atas merangkum praktik rata-rata yang dilaporkan dalam artikel Specialty Coffee Association; bukan standar tunggal untuk setiap mesin atau biji.</p>
    </section>

    <section class="journal-article-section" id="brew-troubleshooting">
     <div class="journal-section-heading"><span>06</span><div><span class="eyebrow">TROUBLESHOOT YOUR CUP</span><h3>Jika Rasanya Belum Pas, Apa yang Harus Diubah?</h3></div></div>
     <p>Jangan buru-buru mengganti biji kopi ketika hasil seduhan belum sesuai harapan. Coba kenali rasa yang muncul, kemudian ubah satu variabel pada satu waktu.</p>
     <div class="journal-brew-fix-grid">
      <div><b>Asam tajam, tipis, atau terasa belum matang</b><p>Periksa apakah air mengalir terlalu cepat. Coba giling sedikit lebih halus, naikkan suhu secara bertahap, atau tambah waktu kontak.</p></div>
      <div><b>Pahit berlebihan atau terasa kering</b><p>Coba gilingan sedikit lebih kasar, waktu seduh lebih singkat, atau suhu sedikit lebih rendah. Pastikan juga kopi tidak tertinggal terlalu lama dalam French Press.</p></div>
      <div><b>Terlalu encer atau kurang intens</b><p>Periksa rasio. Kamu dapat menambah dosis kopi atau mengurangi air sedikit demi sedikit sambil menjaga cara seduh tetap konsisten.</p></div>
      <div><b>Terlalu pekat atau berat</b><p>Tambahkan air atau kurangi dosis kopi. Untuk espresso, evaluasi rasio hasil seduhan dan sesuaikan dengan gaya minuman yang ingin dibuat.</p></div>
     </div>
    </section>

    <section class="journal-article-section" id="brew-home-routine">
     <div class="journal-section-heading"><span>07</span><div><span class="eyebrow">A SIMPLE HOME ROUTINE</span><h3>Bangun Ritual Seduh yang Konsisten</h3></div></div>
     <ol class="journal-number-list">
      <li><strong>Siapkan alat dan air bersih.</strong> Pastikan brewer, server, dan cangkir tidak menyimpan aroma sisa seduhan sebelumnya.</li>
      <li><strong>Timbang biji kopi.</strong> Mulailah dengan dosis yang sama setiap kali agar perubahan rasa lebih mudah diamati.</li>
      <li><strong>Giling sesaat sebelum menyeduh.</strong> Gunakan ukuran yang sesuai dengan alat, lalu ratakan bubuk kopi sebelum air dituangkan.</li>
      <li><strong>Catat waktu dan jumlah air.</strong> Gunakan timer dan timbangan. Untuk pour-over, basahi bubuk secara merata dan tuangkan dengan aliran stabil.</li>
      <li><strong>Cicipi saat suhu berubah.</strong> Aroma dan rasa dapat terasa berbeda ketika kopi mulai mendingin. Catat manis, asam, body, aroma, dan aftertaste yang kamu temukan.</li>
      <li><strong>Ubah satu hal pada percobaan berikutnya.</strong> Misalnya, giling sedikit lebih halus tanpa mengubah dosis, suhu, dan teknik tuang pada saat yang sama.</li>
     </ol>
    </section>

    <div class="journal-conclusion"><span class="eyebrow">THE KENANGAN NOTE</span><h3>Metode Terbaik adalah yang Membuatmu Menikmati Kopi.</h3><p>V60 dapat membantu kamu mengenali detail, French Press menawarkan body yang lebih penuh, AeroPress membuka ruang eksperimen, sedangkan espresso menghadirkan intensitas dalam sajian kecil. Tidak ada metode yang harus dipilih hanya karena sedang populer.</p><p>Mulailah dari karakter biji, tentukan rasa yang kamu cari, lalu bereksperimen secara bertahap. Setiap seduhan adalah kesempatan untuk memahami kopi sedikit lebih dekat — dari kebun tempat ia tumbuh sampai cangkir yang kamu nikmati.</p></div>

    <div class="journal-sources"><span class="eyebrow">FURTHER READING & BREWING REFERENCES</span>
     <a href="https://www.hario.co.uk/pages/brew-guides-v60-expert" target="_blank" rel="noopener">Hario UK · Expert V60 Brew Guide ↗</a>
     <a href="https://bodumuk.com/brew-guide/" target="_blank" rel="noopener">Bodum · French Press Brew Guide ↗</a>
     <a href="https://aeropress.com/pages/how-to-use" target="_blank" rel="noopener">AeroPress · Official How to Use Guide ↗</a>
     <a href="https://sca.coffee/sca-news/25-magazine/issue-3/defining-ever-changing-espresso-25-magazine-issue-3-zyx36" target="_blank" rel="noopener">Specialty Coffee Association · Defining the Ever-Changing Espresso ↗</a>
    </div>
    <div class="journal-related">
     <div class="journal-related-heading"><span class="eyebrow">KEEP EXPLORING</span><h3>More from the Journal.</h3></div>
     <button type="button" class="journal-related-card" onclick="openJournal('natural-washed')"><img src="assets/photos/journal/article-natural-washed/coffee-cherries-hero.webp" alt="Buah kopi merah dan proses pengolahan kopi" loading="lazy"><span><small>COFFEE 101</small><b>Natural vs Washed: What’s the Difference?</b><em>READ STORY →</em></span></button>
     <button type="button" class="journal-related-card" onclick="openJournal('five-origins')"><img src="assets/photos/journal/indonesian-coffee-origins-hero.webp" alt="Lanskap dataran tinggi kopi Indonesia" loading="lazy"><span><small>ORIGIN STORIES</small><b>Five Indonesian Coffee Origins You Should Try</b><em>READ STORY →</em></span></button>
    </div>
   </div>
  </article>`;
}

function roastArticleMarkup(){
 return `
  <article class="journal-article journal-roast-article">
   <figure class="journal-cover journal-roast-cover">
    <img src="assets/photos/journal/roasting-hero.webp" alt="Biji kopi sangrai keluar dari mesin drum roaster menuju cooling tray" fetchpriority="high" onerror="this.onerror=null;this.src='assets/photos/journal/v52-brew-guide.jpg'">
    <figcaption>Roasting mengubah green coffee menjadi biji yang siap digiling dan diseduh — sekaligus membentuk aroma serta karakter rasa.</figcaption>
   </figure>
   <h2 class="journal-article-headline">The Art of Roasting: How Roast Level Shapes Your Coffee’s Flavor</h2>
   <div class="journal-byline"><span class="journal-author-mark">K</span><strong>Kenangan Coffee Editorial</strong><span class="journal-byline-divider">·</span><time datetime="2026-11-26">26 November 2026</time><span class="journal-byline-divider">·</span><span>10 min read</span></div>
   <p class="journal-standfirst">Dari biji hijau hingga menjadi secangkir kopi yang penuh karakter. Kenali seni sangrai dan bagaimana setiap tingkat roasting membentuk pengalaman rasa yang berbeda.</p>

   <div class="journal-article-copy">
    <div class="journal-roast-intro">
     <h3>More Than Just Roasting Beans</h3>
     <p>Pernahkah kamu bertanya-tanya mengapa dua cangkir kopi dapat menghadirkan aroma, rasa, dan karakter yang begitu berbeda? Salah satu jawabannya terletak pada proses penting yang sering kali tidak terlihat oleh penikmat kopi: <em>coffee roasting</em>. Di balik perubahan warna biji, ada rangkaian perubahan fisik dan kimia yang membantu membentuk identitas setiap cangkir.</p>
    </div>
    <figure class="journal-inline-figure journal-roast-cherry-banner">
     <img src="assets/photos/journal/roast-cherries.webp" alt="Buah kopi matang berwarna merah di antara daun hijau pada perkebunan dataran tinggi" loading="lazy" onerror="this.onerror=null;this.src='assets/photos/journal/article-natural-washed/coffee-cherries-hero.webp'">
     <figcaption>Perjalanan roasting dimulai jauh sebelum biji masuk mesin — dari buah kopi yang dipanen dan diproses dengan cermat.</figcaption>
    </figure>

    <section class="journal-article-section" id="roast-green-beans">
     <div class="journal-section-heading"><span>01</span><div><span class="eyebrow">BEFORE THE ROAST</span><h3>The Journey of Green Coffee Beans</h3></div></div>
     <div class="journal-roast-media-row">
      <div>
       <p>Sebelum disangrai, kopi hadir sebagai <strong>green coffee beans</strong> — biji kopi mentah yang telah dipisahkan dari buah dan dikeringkan melalui proses pascapanen. Biji ini belum memiliki aroma khas seperti kopi seduh yang biasa kita kenal. Potensi rasanya masih dipengaruhi oleh asal kebun, varietas, tingkat kematangan saat panen, dan metode pengolahan.</p>
       <p>Setelah buah kopi dipanen, produsen dapat menggunakan proses Natural, Washed, Honey, atau metode lain yang sesuai dengan karakter lot dan kondisi setempat. Biji kemudian dikeringkan, disortir, dan disimpan sebelum memasuki tahap roasting. Setiap keputusan di tahap awal ini memberi konteks bagi roaster saat menyusun profil sangrai.</p>
      </div>
      <figure class="journal-inline-figure"><img src="assets/photos/journal/green-coffee-beans.webp" alt="Biji kopi hijau atau green coffee beans di dalam karung goni" loading="lazy" onerror="this.onerror=null;this.src='assets/photos/journal/roast-cherries.webp'"><figcaption>Green coffee beans menjadi bahan awal yang akan dikembangkan melalui panas.</figcaption></figure>
     </div>
     <div class="journal-roast-note"><strong>What the roaster looks at</strong><p>Origin, varietas, proses pascapanen, ukuran, kepadatan, dan kadar air membantu roaster memahami bahan baku. Tidak ada satu profil sangrai yang otomatis cocok untuk semua biji.</p></div>
    </section>

    <section class="journal-article-section" id="roast-process">
     <div class="journal-section-heading"><span>02</span><div><span class="eyebrow">INSIDE THE ROASTING MACHINE</span><h3>Understanding the Roasting Process</h3></div></div>
     <p>Roasting adalah proses pemanasan terkontrol. Selama biji menerima panas, kandungan air berkurang, warna berubah, struktur mengembang, dan reaksi kimia membentuk senyawa aroma serta rasa. Detail suhu dan durasi bergantung pada mesin, ukuran batch, karakter green coffee, dan profil yang dituju; karena itu, tahapan berikut adalah gambaran umum, bukan resep angka yang berlaku untuk semua roaster.</p>
     <figure class="journal-inline-figure journal-roast-process-image"><img src="assets/photos/journal/roasting-drum-detail.webp" alt="Biji kopi bergerak di dalam drum mesin roasting" loading="lazy" onerror="this.onerror=null;this.src='assets/photos/journal/roasting-hero.webp'"><figcaption>Drum yang berputar membantu menggerakkan biji agar menerima panas secara lebih merata.</figcaption></figure>
     <div class="journal-roast-stage-grid" aria-label="Tahapan umum roasting kopi">
      <div><span>01</span><b>Drying Phase</b><small>Mengurangi kadar air dan mengubah warna biji dari hijau menuju kuning.</small></div>
      <div><span>02</span><b>Browning Phase</b><small>Reaksi pencokelatan, termasuk Maillard reaction, membantu membangun warna dan aroma.</small></div>
      <div><span>03</span><b>First Crack</b><small>Letupan yang terdengar saat struktur biji mengembang dan tekanan di dalamnya meningkat.</small></div>
      <div><span>04</span><b>Development</b><small>Roaster mengatur perkembangan rasa setelah first crack hingga titik akhir sangrai.</small></div>
      <div><span>05</span><b>Cooling</b><small>Biji segera didinginkan untuk menghentikan perkembangan panas lebih lanjut.</small></div>
     </div>
     <p><strong>First crack</strong> sering menjadi momen penting yang dikenali melalui suara letupan kecil. Namun, proses tidak selalu berhenti saat suara pertama terdengar. Roaster mengevaluasi warna, aroma, data waktu dan suhu, serta tujuan rasa sebelum menentukan kapan biji dikeluarkan dari mesin. Setelah itu, pendinginan yang cepat membantu menjaga titik sangrai yang sudah dipilih.</p>
     <div class="journal-roast-note"><strong>A small detail that matters</strong><p>Waktu setelah first crack sering disebut <em>development time</em>. Perubahan singkat pada tahap ini dapat memengaruhi karakter akhir, sehingga roaster mengamati keseluruhan profil — bukan hanya satu angka atau satu suara.</p></div>
    </section>

    <section class="journal-article-section" id="roast-levels">
     <div class="journal-section-heading"><span>03</span><div><span class="eyebrow">THREE ROAST EXPRESSIONS</span><h3>Light, Medium, and Dark Roast</h3></div></div>
     <p>Istilah Light, Medium, dan Dark Roast membantu kita membayangkan tingkat perkembangan sangrai. Kategori ini bukan ukuran kualitas. Masing-masing dapat menghasilkan kopi yang menarik ketika profilnya sesuai dengan karakter biji dan tujuan roaster.</p>
     <div class="journal-roast-level-grid">
      <article class="journal-roast-level-card journal-roast-light"><span class="journal-roast-bean" aria-hidden="true"></span><span class="eyebrow">LIGHT ROAST</span><h4>Bringing Out the Origin</h4><p>Biasanya menampilkan warna lebih terang, karakter asal yang lebih mudah dikenali, serta kesan floral, fruity, atau citrus pada lot tertentu.</p><ul><li>Acidity dapat terasa lebih menonjol.</li><li>Body sering terasa lebih ringan.</li><li>Cocok untuk eksplorasi detail rasa.</li></ul></article>
      <article class="journal-roast-level-card journal-roast-medium"><span class="journal-roast-bean" aria-hidden="true"></span><span class="eyebrow">MEDIUM ROAST</span><h4>Finding the Balance</h4><p>Menawarkan titik tengah antara karakter origin dan rasa hasil sangrai, dengan kemungkinan munculnya kesan manis, cokelat, karamel, atau kacang.</p><ul><li>Rasa dapat terasa lebih seimbang.</li><li>Body sering berada di tingkat sedang.</li><li>Fleksibel untuk berbagai metode seduh.</li></ul></article>
      <article class="journal-roast-level-card journal-roast-dark"><span class="journal-roast-bean" aria-hidden="true"></span><span class="eyebrow">DARK ROAST</span><h4>Bold, Deep and Intense</h4><p>Karakter sangrai lebih dominan, dengan kesan roasted, dark chocolate, karamel gelap, atau bittersweet pada beberapa profil.</p><ul><li>Acidity sering terasa lebih rendah.</li><li>Body dapat terasa lebih penuh.</li><li>Perlu dijaga agar tidak menjadi pahit berlebihan.</li></ul></article>
     </div>
     <div class="journal-table-wrap" role="region" aria-label="Perbandingan tingkat sangrai kopi" tabindex="0">
      <table class="journal-comparison-table journal-roast-comparison">
       <thead><tr><th>Aspek</th><th>Light Roast</th><th>Medium Roast</th><th>Dark Roast</th></tr></thead>
       <tbody>
        <tr><th>Warna biji</th><td>Cokelat lebih terang</td><td>Cokelat sedang</td><td>Cokelat gelap</td></tr>
        <tr><th>Karakter aroma</th><td>Sering floral atau fruity</td><td>Manis, cokelat, nutty</td><td>Roasted, karamel gelap</td></tr>
        <tr><th>Acidity</th><td>Dapat terasa lebih jelas</td><td>Cenderung seimbang</td><td>Sering terasa lebih rendah</td></tr>
        <tr><th>Body</th><td>Sering lebih ringan</td><td>Sedang hingga penuh</td><td>Dapat terasa lebih penuh</td></tr>
        <tr><th>Karakter umum</th><td>Origin-forward</td><td>Balanced</td><td>Roast-forward</td></tr>
       </tbody>
      </table>
     </div>
     <p class="journal-table-note">Perbandingan ini bersifat umum. Hasil dapat berubah menurut biji, profil sangrai, ukuran gilingan, dan metode ekstraksi.</p>
    </section>

    <section class="journal-article-section" id="roast-flavour">
     <div class="journal-section-heading"><span>04</span><div><span class="eyebrow">WHAT CHANGES IN THE CUP?</span><h3>How Roasting Shapes Coffee Flavor</h3></div></div>
     <p>Roasting memengaruhi lebih dari sekadar warna. Panas mengubah komposisi kimia dan struktur biji sehingga dapat memengaruhi aroma, rasa, tekstur, dan bagaimana kopi diekstraksi ketika diseduh. Lima aspek berikut dapat menjadi panduan saat kamu mencicipi kopi.</p>
     <div class="journal-roast-flavour-grid">
      <div><span>01</span><b>Acidity</b><p>Kesan cerah atau segar yang dapat mengingatkan pada citrus, apel, atau buah beri. Profil sangrai yang lebih berkembang sering mengubah bagaimana keasaman dirasakan.</p></div>
      <div><span>02</span><b>Sweetness</b><p>Persepsi manis dapat muncul sebagai kesan madu, gula merah, karamel, atau buah. Manis bukan berarti ada gula tambahan di dalam kopi.</p></div>
      <div><span>03</span><b>Body</b><p>Sensasi tekstur ketika kopi berada di mulut. Tingkat sangrai, jenis biji, dan metode seduh sama-sama dapat memengaruhinya.</p></div>
      <div><span>04</span><b>Aroma</b><p>Senyawa volatil yang terbentuk selama pemanasan menghasilkan aroma yang beragam, dari floral dan buah hingga cokelat dan roasted.</p></div>
      <div><span>05</span><b>Aftertaste</b><p>Rasa yang tertinggal setelah kopi ditelan. Perhatikan apakah kesannya bersih, manis, cokelat, kering, atau terlalu pahit.</p></div>
     </div>
     <p>Hal penting yang perlu diingat: tingkat sangrai tidak bekerja sendirian. Bahan baku dan profil waktu–suhu berinteraksi satu sama lain. Dua kopi yang sama-sama disebut Medium Roast belum tentu memiliki rasa yang sama, dan dua batch dari biji yang sama pun dapat berbeda jika profil sangrainya berubah.</p>
    </section>

    <section class="journal-article-section" id="roast-your-preference">
     <div class="journal-section-heading"><span>05</span><div><span class="eyebrow">FIND YOUR PREFERENCE</span><h3>Finding Your Perfect Roast</h3></div></div>
     <p>Tidak ada satu roast level yang paling baik untuk semua orang. Pilihan terbaik adalah kopi yang sesuai dengan rasa yang kamu sukai, cara kamu menyeduhnya, dan pengalaman yang ingin kamu dapatkan.</p>
     <div class="journal-roast-preference-grid">
      <div><b>Mulai dari Light Roast jika…</b><ul><li>Kamu menyukai kesan fruity, floral, atau citrus.</li><li>Kamu ingin mengeksplorasi karakter origin.</li><li>Kamu menikmati kopi filter dengan rasa yang detail.</li></ul></div>
      <div><b>Coba Medium Roast jika…</b><ul><li>Kamu mencari rasa yang relatif seimbang.</li><li>Kamu menyukai perpaduan manis, cokelat, dan nutty.</li><li>Kamu ingin mencoba beberapa metode seduh.</li></ul></div>
      <div><b>Jelajahi Dark Roast jika…</b><ul><li>Kamu menyukai rasa roasted yang kuat.</li><li>Kamu mencari kesan dark chocolate dan bittersweet.</li><li>Kamu menikmati kopi yang intens atau dipadukan dengan susu.</li></ul></div>
     </div>
     <figure class="journal-inline-figure journal-roast-brew-image"><img src="assets/photos/journal/roast-brewing-cup.webp" alt="Secangkir kopi hasil seduhan dengan biji kopi sangrai di meja kayu" loading="lazy" onerror="this.onerror=null;this.src='assets/photos/journal/v52-brew-guide.jpg'"><figcaption>Bandingkan kopi dengan metode seduh yang sama untuk mengenali perbedaan profil secara lebih adil.</figcaption></figure>
     <h4>Try a simple side-by-side tasting</h4>
     <ol class="journal-number-list">
      <li>Pilih kopi dari origin dan varietas yang sama, jika tersedia, dengan tiga tingkat sangrai berbeda.</li>
      <li>Gunakan dosis, rasio air, suhu, gilingan, dan alat seduh yang dibuat sedekat mungkin.</li>
      <li>Cicipi ketika kopi masih hangat, lalu ulangi saat suhunya turun. Catat aroma, acidity, sweetness, body, dan aftertaste.</li>
      <li>Pilih profil yang paling kamu nikmati. Tidak perlu mencari jawaban yang paling benar — tujuannya mengenali seleramu sendiri.</li>
     </ol>
    </section>

    <section class="journal-article-section" id="roast-freshness">
     <div class="journal-section-heading"><span>06</span><div><span class="eyebrow">AFTER THE ROAST</span><h3>Preserving Coffee Freshness</h3></div></div>
     <p>Setelah keluar dari mesin, biji kopi masih melepaskan gas, terutama karbon dioksida. Proses ini dikenal sebagai <em>degassing</em>. Karena itu, kopi yang baru disangrai terkadang membutuhkan waktu istirahat sebelum menghasilkan seduhan yang terasa lebih stabil. Durasi yang sesuai dapat berbeda menurut roast level, jenis biji, kemasan, dan metode penyeduhan.</p>
     <div class="journal-roast-storage-list">
      <div><span>01</span><p><strong>Simpan rapat.</strong> Gunakan kemasan kedap udara atau wadah khusus kopi yang bersih dan tertutup baik.</p></div>
      <div><span>02</span><p><strong>Jauhkan dari panas dan cahaya.</strong> Letakkan kopi di tempat sejuk, kering, dan tidak terkena sinar matahari langsung.</p></div>
      <div><span>03</span><p><strong>Pilih whole beans.</strong> Biji utuh umumnya lebih lambat kehilangan aroma dibandingkan kopi yang sudah digiling. Giling mendekati waktu seduh.</p></div>
      <div><span>04</span><p><strong>Perhatikan tanggal roasting.</strong> Gunakan tanggal sangrai untuk memahami usia kopi dan merencanakan waktu terbaik untuk menikmatinya.</p></div>
      <div><span>05</span><p><strong>Beli sesuai kebutuhan.</strong> Pilih ukuran kemasan yang realistis untuk kebiasaan minummu agar kopi tidak tersimpan terlalu lama setelah dibuka.</p></div>
     </div>
    </section>

    <section class="journal-conclusion journal-roast-conclusion">
     <span class="eyebrow">THE KENANGAN NOTE</span>
     <h3>Every Roast Has Its Own Character.</h3>
     <p>Light, Medium, dan Dark Roast bukanlah perlombaan untuk menentukan mana yang paling unggul. Ketiganya adalah pendekatan berbeda untuk mengembangkan potensi biji kopi. Dengan mengenali karakter masing-masing, kamu dapat memilih kopi yang terasa paling dekat dengan seleramu.</p>
     <p>Di KENANGAN KOPI NUSANTARA, kami percaya setiap biji memiliki cerita — dari kebun tempat ia tumbuh, proses yang dilalui, hingga keputusan sang roaster. Temukan profil yang kamu sukai, seduh dengan cara yang tepat, dan nikmati perjalanan rasa di setiap cangkir.</p>
     <a class="journal-roast-cta" href="#shop" onclick="closeJournal()">EXPLORE OUR ROASTED BEANS →</a>
    </section>

    <div class="journal-sources"><span class="eyebrow">RESEARCH & FURTHER READING</span>
     <a href="https://www.eeca.govt.nz/assets/EECA-Resources/Co-funding/Sector-Decarb-Files/Technology-Scan-Coffee.pdf" target="_blank" rel="noopener">New Zealand Specialty Coffee Association & EECA · Technology Scan: Coffee Roasting Process (2024) ↗</a>
     <a href="https://pure-oai.bham.ac.uk/ws/portalfiles/portal/134813977/Paper_Coffee_Bean_PEPT_May_21.pdf" target="_blank" rel="noopener">University of Birmingham · Coffee Bean Particle Motion in a Spouted Bed (2021) ↗</a>
     <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC11002029/" target="_blank" rel="noopener">The Effect of Roast Profiles on the Dynamics of Titratable Acidity During Coffee Roasting (2024) ↗</a>
    </div>

    <div class="journal-related">
     <div class="journal-related-heading"><span class="eyebrow">KEEP EXPLORING</span><h3>More from the Journal.</h3></div>
     <button type="button" class="journal-related-card" onclick="openJournal('natural-washed')"><img src="assets/photos/journal/article-natural-washed/coffee-cherries-hero.webp" alt="Buah kopi merah di antara daun hijau" loading="lazy"><span><small>COFFEE 101</small><b>Natural vs Washed: What’s the Difference?</b><em>READ STORY →</em></span></button>
     <button type="button" class="journal-related-card" onclick="openJournal('five-origins')"><img src="assets/photos/journal/indonesian-coffee-origins-hero.webp" alt="Lanskap perkebunan kopi Indonesia" loading="lazy"><span><small>ORIGIN STORIES</small><b>Five Indonesian Coffee Origins You Should Try</b><em>READ STORY →</em></span></button>
     <button type="button" class="journal-related-card" onclick="openJournal('brew-guide')"><img src="assets/photos/journal/brew-guide-hero.webp" alt="Kopi diseduh dengan dripper" loading="lazy"><span><small>BREWING GUIDE</small><b>Finding the Right Brew for Your Bean</b><em>READ STORY →</em></span></button>
    </div>
   </div>
  </article>`;
}

function coffeeTastingArticleMarkup(){
 return `
  <article class="journal-article journal-tasting-article">
   <figure class="journal-cover journal-tasting-cover">
    <img src="assets/photos/journal/coffee-tasting-hero.webp" alt="Coffee cupping bowls, roasted beans, tasting notebook, chocolate, nuts, citrus, and flowers arranged on a warm wooden table" fetchpriority="high">
    <figcaption>Every tasting begins with curiosity: pause, smell, sip, and notice the character that unfolds in the cup.</figcaption>
   </figure>
   <h2 class="journal-article-headline">Understanding Coffee Tasting Notes: How to Taste and Describe Coffee</h2>
   <div class="journal-byline"><span class="journal-author-mark">K</span><strong>Kenangan Coffee Editorial</strong><span class="journal-byline-divider">·</span><time datetime="2026-11-26">26 November 2026</time><span class="journal-byline-divider">·</span><span>12 min read</span></div>
   <p class="journal-standfirst">Setiap cangkir memiliki cerita sensorik yang berbeda. Kenali aroma, acidity, sweetness, body, flavor, dan aftertaste untuk memahami karakter kopi dengan lebih percaya diri.</p>

   <div class="journal-article-copy">
    <div class="journal-tasting-opening">
     <div>
      <span class="eyebrow">EVERY CUP HAS ITS OWN STORY</span>
      <p>Pernahkah kamu menikmati secangkir kopi dan menemukan kesan cokelat, buah beri, bunga, kacang, atau citrus di dalamnya? Deskripsi seperti itu disebut <em>tasting notes</em> — bahasa yang digunakan untuk menggambarkan kemiripan aroma dan rasa yang dikenali ketika kopi dicium dan dicicipi.</p>
      <p>Catatan rasa bukan daftar bahan tambahan. Kopi yang dideskripsikan memiliki karakter cokelat tidak harus mengandung cokelat; istilah itu menjelaskan kesan sensorik yang mengingatkan kita pada aroma atau rasa cokelat.</p>
     </div>
     <blockquote class="journal-tasting-quote"><span>“</span><p>Tasting notes adalah bahasa untuk menceritakan pengalaman menikmati kopi — bukan rumus yang harus dirasakan semua orang dengan cara yang sama.</p></blockquote>
    </div>

    <section class="journal-article-section" id="tasting-notes-basics">
     <div class="journal-section-heading"><span>01</span><div><span class="eyebrow">START WITH THE BASICS</span><h3>What Are Coffee Tasting Notes?</h3></div></div>
     <p><strong>Coffee tasting notes</strong> adalah deskripsi tentang aroma, rasa, dan sensasi yang muncul ketika seseorang mengevaluasi kopi. Istilah seperti berry, jasmine, almond, caramel, atau dark chocolate membantu kita menyampaikan pengalaman dengan kata-kata yang lebih mudah dipahami.</p>
     <p>Dua orang dapat mencicipi kopi yang sama dan memilih deskripsi yang berbeda. Seseorang mungkin menangkap kesan jeruk, sementara orang lain lebih mengenali teh hitam atau gula merah. Pengalaman, ingatan aroma, kondisi pencicipan, dan kepekaan indra ikut membentuk persepsi tersebut.</p>
     <div class="journal-tasting-note-grid">
      <div><b>Descriptive, not literal</b><p>“Chocolate notes” menggambarkan kemiripan karakter sensorik, bukan bukti bahwa cokelat ditambahkan ke dalam biji kopi.</p></div>
      <div><b>A guide, not a guarantee</b><p>Tasting notes pada kemasan merupakan panduan. Hasil di cangkir dapat berubah karena roasting, gilingan, air, dan metode seduh.</p></div>
     </div>
     <p>Karena itu, gunakan tasting notes sebagai titik awal untuk mengeksplorasi kopi. Kamu tidak perlu menemukan semua karakter yang tertulis pada kemasan. Mulailah dari hal yang benar-benar kamu rasakan.</p>
    </section>

    <section class="journal-article-section" id="coffee-aroma">
     <div class="journal-section-heading"><span>02</span><div><span class="eyebrow">THE FIRST IMPRESSION</span><h3>Understanding Coffee Aroma</h3></div></div>
     <p>Aroma adalah bagian besar dari pengalaman menikmati kopi. Sebelum menyesap, kita dapat mencium bubuk kering, aroma yang muncul setelah air panas dituangkan, lalu wangi yang terasa ketika kopi berada di dalam mulut. Dalam evaluasi sensorik, dua istilah yang sering digunakan adalah <em>fragrance</em> dan <em>aroma</em>.</p>
     <div class="journal-tasting-aroma-grid">
      <div class="journal-tasting-aroma-card"><span class="journal-tasting-symbol">◉</span><div><b>Fragrance</b><p>Aroma bubuk kopi ketika masih kering, sebelum diseduh. Cium perlahan setelah biji digiling.</p></div></div>
      <div class="journal-tasting-aroma-card"><span class="journal-tasting-symbol">♨</span><div><b>Aroma</b><p>Aroma kopi setelah air panas dituangkan. Perhatikan perubahan wangi saat seduhan mulai terbuka.</p></div></div>
     </div>
     <figure class="journal-inline-figure journal-tasting-photo"><img src="assets/photos/journal/coffee-cupping-process.webp" alt="Tangan mengaduk dan mengevaluasi beberapa mangkuk sampel kopi dalam sesi cupping" loading="lazy"><figcaption>Dalam cupping, aroma diamati pada beberapa tahap, termasuk ketika kopi masih kering dan setelah diseduh.</figcaption></figure>
     <p>Untuk mulai melatih penciuman, bandingkan aroma kopi dengan referensi yang akrab: kulit jeruk, kacang panggang, cokelat, bunga, atau rempah. Tidak perlu langsung menebak nama buah yang sangat spesifik. Mengenali kelompok aroma terlebih dahulu akan membuat proses belajar lebih mudah.</p>
    </section>

    <section class="journal-article-section" id="five-elements">
     <div class="journal-section-heading"><span>03</span><div><span class="eyebrow">READ THE CUP</span><h3>The Five Elements of Coffee Flavor</h3></div></div>
     <p>Untuk mendeskripsikan kopi secara lebih terstruktur, perhatikan lima aspek berikut. Ini adalah panduan praktis untuk pemula; evaluasi profesional dapat menggunakan atribut dan skala yang lebih rinci.</p>
     <div class="journal-tasting-elements-grid">
      <div><span class="journal-tasting-element-icon">◒</span><b>Acidity</b><p>Kesan cerah atau segar yang dapat mengingatkan pada citrus, apel, atau buah beri. Bukan sekadar rasa asam yang tajam.</p></div>
      <div><span class="journal-tasting-element-icon">◇</span><b>Sweetness</b><p>Persepsi manis yang dapat menyerupai madu, karamel, gula merah, atau buah matang tanpa harus ada gula tambahan.</p></div>
      <div><span class="journal-tasting-element-icon">◍</span><b>Body</b><p>Sensasi tekstur dan berat kopi di mulut: ringan, sedang, atau penuh. Filter dan metode seduh juga memengaruhinya.</p></div>
      <div><span class="journal-tasting-element-icon">✧</span><b>Flavor</b><p>Gabungan rasa dan aroma yang membentuk kesan keseluruhan, misalnya cokelat, buah, bunga, atau rempah.</p></div>
      <div><span class="journal-tasting-element-icon">〰</span><b>Aftertaste</b><p>Rasa dan aroma yang tertinggal setelah kopi ditelan. Perhatikan apakah kesannya bersih, manis, kering, atau pahit.</p></div>
     </div>
     <p>Cobalah menilai setiap aspek secara terpisah sebelum menyimpulkan karakter keseluruhan. Dengan begitu, catatanmu akan lebih jelas daripada hanya menulis “kopinya enak” atau “kopinya pahit”.</p>
    </section>

    <section class="journal-article-section" id="flavor-families">
     <div class="journal-section-heading"><span>04</span><div><span class="eyebrow">BUILD YOUR VOCABULARY</span><h3>Fruity, Floral, Nutty, and Chocolate Notes</h3></div></div>
     <div class="journal-tasting-flavor-layout">
      <div>
       <p>Kelompok aroma membantu kita menemukan kata yang paling mendekati pengalaman mencicipi. Mulailah dari keluarga rasa yang luas, lalu pilih deskripsi yang lebih spesifik jika memang terasa jelas.</p>
       <ul class="journal-tasting-flavor-list">
        <li><b>Fruity:</b> berry, apple, cherry, peach, citrus.</li>
        <li><b>Floral:</b> jasmine, rose, chamomile, lavender.</li>
        <li><b>Nutty:</b> almond, hazelnut, peanut, walnut.</li>
        <li><b>Chocolate & cocoa:</b> cocoa, milk chocolate, dark chocolate.</li>
        <li><b>Sweet:</b> honey, caramel, brown sugar, molasses.</li>
        <li><b>Spices & roasted:</b> cinnamon, clove, toasted grain, cocoa roast.</li>
       </ul>
      </div>
      <figure class="journal-inline-figure journal-tasting-flavor-image"><img src="assets/photos/journal/coffee-flavor-notes.webp" alt="Dark chocolate, citrus, berries, nuts, white flowers, and roasted coffee beans as aroma references" loading="lazy"><figcaption>Flavor references membantu menghubungkan aroma kopi dengan pengalaman yang sudah dikenal.</figcaption></figure>
     </div>
     <p>Gunakan istilah yang terasa paling dekat, bukan yang terdengar paling mewah. Jika kamu hanya mengenali “buah segar”, itu sudah menjadi catatan awal yang berguna. Seiring latihan, deskripsimu dapat berkembang menjadi lebih spesifik.</p>
    </section>

    <section class="journal-article-section" id="professional-cupping">
     <div class="journal-section-heading"><span>05</span><div><span class="eyebrow">A SIMPLE TASTING ROUTINE</span><h3>How to Taste Coffee Like a Professional</h3></div></div>
     <p>Coffee cupping adalah metode mencicipi yang digunakan untuk membandingkan karakter beberapa sampel kopi secara sistematis. Prosedurnya membantu menjaga variabel tetap konsisten agar perbedaan antar-sampel lebih mudah diamati. Kamu dapat mencoba pendekatan sederhana berikut di rumah.</p>
     <figure class="journal-inline-figure journal-tasting-session-image"><img src="assets/photos/journal/coffee-cupping-session.webp" alt="Dua pencicip kopi mengevaluasi deretan mangkuk sampel dalam sesi coffee cupping" loading="lazy"><figcaption>Sesi cupping memungkinkan beberapa sampel dibandingkan dalam kondisi yang relatif seragam.</figcaption></figure>
     <ol class="journal-tasting-steps">
      <li><b>Observe — Perhatikan sampel.</b><p>Catat identitas kopi, origin, proses, dan roast level. Siapkan alat yang bersih serta sampel dengan takaran yang konsisten.</p></li>
      <li><b>Smell dry — Cium bubuk kering.</b><p>Kenali fragrance sebelum air dituangkan. Catat kesan pertama tanpa buru-buru mencari deskripsi spesifik.</p></li>
      <li><b>Smell brewed — Kenali aroma seduhan.</b><p>Setelah air dituangkan, cium aroma pada permukaan kopi dan crust. Dalam prosedur cupping SCA, crust dibiarkan sekitar 3–5 menit, lalu dipecah dengan mengaduk kira-kira tiga kali sambil mencium uap yang terlepas; setelah itu permukaannya dibersihkan.</p></li>
      <li><b>Taste — Cicipi dengan perhatian.</b><p>Setelah suhu turun, seruput sedikit agar kopi menyebar di mulut. Dalam cupping terstruktur, penilaian rasa dilakukan berulang saat kopi mendingin; amati flavor, acidity, sweetness, mouthfeel/body, dan aftertaste.</p></li>
      <li><b>Let it cool — Cicipi kembali saat mendingin.</b><p>Perubahan suhu dapat membuat beberapa karakter lebih mudah dikenali. Bandingkan catatanmu dari kondisi panas hingga hangat.</p></li>
      <li><b>Write — Tuliskan pengamatan.</b><p>Gunakan kata yang sederhana dan jujur. Catat hal yang paling menonjol, bukan semua deskriptor yang kamu ketahui.</p></li>
     </ol>
     <figure class="journal-inline-figure journal-tasting-process-image"><img src="assets/photos/journal/coffee-tasting-journal.webp" alt="Buku catatan tasting dan sendok cupping di samping deretan mangkuk kopi" loading="lazy"><figcaption>Catatan sederhana membantu membandingkan pengalaman antar-sesi tasting.</figcaption></figure>
    </section>

    <section class="journal-article-section" id="coffee-flavor-wheel">
     <div class="journal-section-heading"><span>06</span><div><span class="eyebrow">A MAP FOR YOUR SENSES</span><h3>Understanding the Coffee Flavor Wheel</h3></div></div>
     <p><em>Coffee Taster’s Flavor Wheel</em> adalah alat bantu visual untuk mengelompokkan dan menelusuri deskripsi aroma serta rasa kopi. Cara yang mudah adalah bergerak dari kategori umum menuju istilah yang lebih spesifik, bukan langsung menebak satu rasa tertentu.</p>
     <div class="journal-flavor-wheel-guide">
      <div><b>01 · Start broad</b><p>Mulai dari kelompok besar seperti fruity, floral, sweet, nutty, roasted, spices, atau sour/fermented.</p></div>
      <div><b>02 · Narrow it down</b><p>Jika menemukan kesan fruity, tanyakan apakah lebih dekat ke berry, dried fruit, atau citrus.</p></div>
      <div><b>03 · Choose a descriptor</b><p>Pilih kata paling spesifik yang benar-benar mendekati pengalamanmu. Tidak semua kategori harus digunakan.</p></div>
     </div>
     <figure class="journal-flavor-wheel-figure">
      <img src="assets/photos/journal/coffee-flavor-wheel.png" alt="SCA Coffee Taster's Flavor Wheel diagram with nested categories of aroma and flavor descriptors" loading="lazy" onerror="this.hidden=true;this.nextElementSibling.hidden=false">
      <div class="journal-flavor-family-map" hidden aria-label="Original coffee flavor families guide">
       <div><b>FRUITY</b><span>Berry · Citrus · Dried fruit</span></div>
       <div><b>FLORAL</b><span>Jasmine · Rose · Chamomile</span></div>
       <div><b>SWEET</b><span>Honey · Caramel · Brown sugar</span></div>
       <div><b>NUTTY / COCOA</b><span>Almond · Hazelnut · Chocolate</span></div>
       <div><b>SPICES</b><span>Cinnamon · Clove · Pepper</span></div>
       <div><b>ROASTED</b><span>Toasted grain · Cocoa roast · Smoky</span></div>
       <div><b>GREEN / VEGETATIVE</b><span>Herbal · Fresh · Peapod</span></div>
       <div><b>SOUR / FERMENTED</b><span>Citrus acid · Winey · Fermented</span></div>
       <div><b>OTHER</b><span>Earthy · Papery · Chemical</span></div>
      </div>
      <figcaption>Flavor-family guide for practice. The official SCA Coffee Taster’s Flavor Wheel is an optional asset; if installed, it must remain unchanged, be credited to Specialty Coffee Association, World Coffee Research, and UC Davis Coffee Center, and receive SCA approval before public publication.</figcaption>
     </figure>
     <p>Contohnya, ketika kopi terasa seperti buah, mulai dari kategori <strong>fruity</strong>. Lalu perhatikan apakah kesannya menyerupai berry atau citrus. Jika tidak yakin apakah itu blueberry atau raspberry, tidak masalah untuk berhenti pada deskripsi “berry-like”. Tujuannya adalah komunikasi yang jelas, bukan menebak sebanyak mungkin istilah.</p>
    </section>

    <section class="journal-article-section" id="why-coffee-tastes-different">
     <div class="journal-section-heading"><span>07</span><div><span class="eyebrow">THE VARIABLES IN YOUR CUP</span><h3>Why Does the Same Coffee Taste Different?</h3></div></div>
     <p>Kopi yang sama dapat terasa berbeda ketika diseduh oleh orang atau alat yang berbeda. Beberapa variabel berikut dapat mengubah proses ekstraksi dan persepsi rasa.</p>
     <div class="journal-table-wrap" role="region" aria-label="Faktor yang memengaruhi rasa kopi" tabindex="0">
      <table class="journal-comparison-table journal-tasting-table">
       <thead><tr><th>Faktor</th><th>Peran dalam seduhan</th><th>Hal yang dapat diamati</th></tr></thead>
       <tbody>
        <tr><th>Brewing ratio</th><td>Perbandingan dosis kopi dan air memengaruhi kekuatan seduhan.</td><td>Body, konsentrasi, dan keseimbangan rasa.</td></tr>
        <tr><th>Grind size</th><td>Ukuran gilingan memengaruhi luas permukaan dan laju ekstraksi.</td><td>Seduhan dapat terasa tipis, seimbang, atau terlalu intens.</td></tr>
        <tr><th>Water temperature</th><td>Suhu memengaruhi seberapa cepat komponen larut terekstraksi.</td><td>Kejelasan aroma dan keseimbangan rasa.</td></tr>
        <tr><th>Contact time</th><td>Waktu kontak air dan kopi memengaruhi tingkat ekstraksi.</td><td>Intensitas, bitterness, dan kesan keseluruhan.</td></tr>
        <tr><th>Water quality</th><td>Mineral dan karakter air dapat memengaruhi ekstraksi serta persepsi rasa.</td><td>Kejelasan dan keseimbangan cangkir.</td></tr>
        <tr><th>Personal perception</th><td>Ingatan aroma dan kepekaan sensorik berbeda pada setiap orang.</td><td>Deskriptor yang dipilih oleh pencicip.</td></tr>
       </tbody>
      </table>
     </div>
     <p class="journal-table-note">Ubah satu variabel dalam satu waktu saat bereksperimen. Dengan begitu, kamu lebih mudah memahami faktor apa yang menyebabkan perbedaan rasa.</p>
    </section>

    <section class="journal-article-section" id="develop-coffee-palate">
     <div class="journal-section-heading"><span>08</span><div><span class="eyebrow">KEEP EXPLORING</span><h3>Developing Your Own Coffee Palate</h3></div></div>
     <p>Kemampuan mengenali tasting notes dapat berkembang melalui latihan. Kamu tidak perlu memulai dengan peralatan mahal atau kosakata yang rumit. Konsistensi dalam mencoba, membandingkan, dan mencatat justru lebih penting.</p>
     <div class="journal-tasting-practice-grid">
      <div><span>01</span><b>Explore origins</b><p>Bandingkan kopi dari daerah berbeda, lalu catat karakter yang paling terasa.</p></div>
      <div><span>02</span><b>Compare processing</b><p>Coba Natural, Washed, atau Honey dari lot yang informasinya jelas.</p></div>
      <div><span>03</span><b>Try roast levels</b><p>Perhatikan bagaimana profil sangrai mengubah aroma, acidity, body, dan aftertaste.</p></div>
      <div><span>04</span><b>Taste with friends</b><p>Bandingkan deskripsi tanpa memaksakan semua orang merasakan hal yang sama.</p></div>
     </div>
     <div class="journal-tasting-note-template">
      <span class="eyebrow">YOUR PERSONAL TASTING JOURNAL</span>
      <h4>Record what you discover.</h4>
      <div class="journal-tasting-note-fields"><span>Origin / Coffee</span><span>Processing & roast</span><span>Brewing method</span><span>Fragrance & aroma</span><span>Acidity / sweetness / body</span><span>Flavor & aftertaste</span></div>
      <p>Catat kesanmu dengan kata-kata sendiri. Setelah beberapa sesi, kamu akan mulai melihat pola yang menunjukkan karakter kopi yang paling kamu sukai. Untuk cupping formal, ikuti prosedur persiapan dan keselamatan yang ditetapkan penyelenggara atau standar yang berlaku.</p>
     </div>
    </section>

    <section class="journal-conclusion journal-tasting-conclusion">
     <span class="eyebrow">THE KENANGAN NOTE</span>
     <h3>Every Cup Has a Character Worth Discovering.</h3>
     <p>Tasting notes membantu kita bercerita tentang aroma, rasa, dan tekstur kopi dengan lebih jelas. Flavor Wheel memberi kosakata, sedangkan cupping melatih kita untuk mengamati secara terstruktur. Namun, pengalaman paling berharga tetap datang dari rasa ingin tahu dan kesediaan untuk mencoba.</p>
     <p>Di KENANGAN KOPI NUSANTARA, kami percaya setiap origin menyimpan karakter dan cerita yang layak dijelajahi. Cicipi dengan rasa ingin tahu, catat apa yang kamu temukan, dan nikmati perjalanan rasa di setiap tegukan.</p>
     <p class="journal-tasting-signoff">Taste with curiosity. Explore with intention. Discover the character behind every cup.</p>
    </section>

    <div class="journal-sources"><span class="eyebrow">RESEARCH & FURTHER READING</span>
     <a href="https://worldcoffeeresearch.org/resources/sensory-lexicon" target="_blank" rel="noopener">World Coffee Research · Sensory Lexicon ↗</a>
     <a href="https://sca.coffee/research/protocols-best-practices" target="_blank" rel="noopener">Specialty Coffee Association · Research, protocols, and best practices ↗</a>
     <a href="https://sca.coffee/research/coffee-value-assessment" target="_blank" rel="noopener">Specialty Coffee Association · Coffee Value Assessment ↗</a>
     <a href="https://specialtycoffee.my.site.com/s/article/Flavor-Wheel-Guidelines" target="_blank" rel="noopener">Specialty Coffee Association · Flavor Wheel usage guidelines and publication approval ↗</a>
    </div>

    <div class="journal-related">
     <div class="journal-related-heading"><span class="eyebrow">KEEP EXPLORING</span><h3>More from the Journal.</h3></div>
     <button type="button" class="journal-related-card" onclick="openJournal('coffee-roasting')"><img src="assets/photos/journal/roasting-hero.webp" alt="Biji kopi sedang diproses dalam mesin roasting" loading="lazy"><span><small>COFFEE KNOWLEDGE</small><b>The Art of Roasting: How Roast Level Shapes Your Coffee’s Flavor</b><em>READ STORY →</em></span></button>
     <button type="button" class="journal-related-card" onclick="openJournal('brew-guide')"><img src="assets/photos/journal/brew-guide-hero.webp" alt="Metode pour over untuk menyeduh kopi" loading="lazy"><span><small>BREWING GUIDE</small><b>Finding the Right Brew for Your Bean</b><em>READ STORY →</em></span></button>
     <button type="button" class="journal-related-card" onclick="openJournal('five-origins')"><img src="assets/photos/journal/indonesian-coffee-origins-hero.webp" alt="Lanskap perkebunan kopi Indonesia" loading="lazy"><span><small>ORIGIN STORIES</small><b>Five Indonesian Coffee Origins You Should Try</b><em>READ STORY →</em></span></button>
    </div>
   </div>
  </article>`;
}

function readJournalStore(name,fallback){
 try{const value=JSON.parse(localStorage.getItem(name)||'null');return value===null?fallback:value;}catch{return fallback;}
}
function writeJournalStore(name,value){try{localStorage.setItem(name,JSON.stringify(value));}catch(error){console.warn('Journal interaction could not be saved locally.',error);}}
function getJournalSaves(){return readJournalStore('kn_journal_saves',[]);}

function farmToCupArticleMarkup(){
 return `
  <article class="journal-article journal-farm-article">
   <figure class="journal-cover journal-farm-cover">
    <img src="assets/photos/journal/article06-farm-to-cup-hero.webp" alt="Coffee farmer in a misty Indonesian highland plantation, inspecting coffee plants at sunrise" fetchpriority="high">
    <figcaption>Behind every bean is a landscape, a livelihood, and the work of people who care for the crop.</figcaption>
   </figure>
   <h2 class="journal-article-headline">The People Behind Every Cup: From Farm to Cup</h2>
   <div class="journal-byline"><span class="journal-author-mark">K</span><strong>Kenangan Coffee Editorial</strong><span class="journal-byline-divider">·</span><time datetime="2026-11-27">27 November 2026</time><span class="journal-byline-divider">·</span><span>12 min read</span></div>
   <p class="journal-standfirst">Every cup tells a story. Discover the people, knowledge, and craftsmanship behind Indonesian coffee — from the first days in the farm to the final pour.</p>

   <div class="journal-article-copy">
    <div class="journal-farm-opening">
     <div><span class="eyebrow">EVERY CUP HAS A STORY</span><p>Pernahkah kamu membayangkan berapa banyak tangan yang terlibat sebelum secangkir kopi sampai ke meja kamu? Di balik aroma dan rasa yang kita nikmati, terdapat perjalanan panjang yang melibatkan petani, pekerja panen, pengolah, quality controller, roaster, hingga barista. Setiap tahap memiliki peran penting yang saling terhubung.</p></div>
     <blockquote class="journal-farm-quote"><span>“</span><p>Behind every bean, there are people. Behind every cup, there is a story worth remembering.</p></blockquote>
    </div>

    <div class="journal-farm-timeline" aria-label="Coffee journey from farm to cup">
     <div class="journal-farm-timeline-intro"><span class="eyebrow">THE COFFEE JOURNEY</span><h3>From Farm to Cup</h3><p>Perjalanan kopi dari perkebunan hingga tersaji dalam cangkir.</p></div>
     <div class="journal-farm-timeline-step"><span>♧</span><b>Farm</b><small>Merawat tanaman kopi</small></div>
     <div class="journal-farm-timeline-step"><span>◉</span><b>Harvest</b><small>Memanen buah matang</small></div>
     <div class="journal-farm-timeline-step"><span>◌</span><b>Processing</b><small>Mengolah dan mengeringkan</small></div>
     <div class="journal-farm-timeline-step"><span>⌕</span><b>Quality</b><small>Menjaga mutu dan konsistensi</small></div>
     <div class="journal-farm-timeline-step"><span>◆</span><b>Roasting</b><small>Mengembangkan karakter rasa</small></div>
     <div class="journal-farm-timeline-step"><span>☕</span><b>Brewing</b><small>Menyajikan kopi untuk dinikmati</small></div>
    </div>

    <section class="journal-article-section" id="farm-cup-story">
     <div class="journal-section-heading"><span>01</span><div><span class="eyebrow">THE BIGGER PICTURE</span><h3>Every Cup Has a Story</h3></div></div>
     <p>Kopi yang kita nikmati tidak langsung berasal dari mesin espresso atau alat seduh di kedai. Sebelum menjadi roasted coffee beans, kopi melewati rangkaian kegiatan mulai dari budidaya, panen, pengolahan, pengumpulan, pemeriksaan kualitas, distribusi, hingga roasting dan penyeduhan.</p>
     <p>Jalur setiap kopi dapat berbeda. Ada petani yang menjual hasil panen melalui pengumpul, kelompok tani, atau koperasi. Ada pula produsen yang bekerja sama dengan unit pengolahan, eksportir, roaster, atau pembeli secara langsung. Tidak ada satu jalur yang mewakili seluruh industri; susunannya bergantung pada wilayah, skala usaha, fasilitas, dan hubungan dagang.</p>
     <div class="journal-farm-fact"><b>One product, many contributions</b><p>Petani, pekerja pascapanen, penguji mutu, roaster, distributor, dan barista tidak selalu berada dalam satu perusahaan. Namun, keputusan dan pekerjaan mereka bersama-sama memengaruhi perjalanan kopi hingga tiba di cangkir.</p></div>
    </section>

    <section class="journal-article-section" id="farm-cup-farmers">
     <div class="journal-section-heading"><span>02</span><div><span class="eyebrow">WHERE IT BEGINS</span><h3>The Farmers Behind the Beans</h3></div></div>
     <div class="journal-farm-feature">
      <div class="journal-farm-feature-copy"><p>Perjalanan kopi dimulai dari petani. Mereka merawat tanaman, memperhatikan kesehatan pohon, mengelola lahan, dan menunggu buah berkembang hingga siap dipanen. Pekerjaan ini membutuhkan pengetahuan tentang tanaman sekaligus pemahaman terhadap kondisi kebun.</p><p>Cuaca, ketersediaan air, kesuburan tanah, gangguan hama, akses jalan, dan biaya produksi dapat memengaruhi kegiatan pertanian. Perubahan kondisi lingkungan juga dapat membuat hasil panen berbeda dari satu musim ke musim berikutnya.</p><p>Pengetahuan petani sering terbentuk dari pengalaman panjang, pembelajaran keluarga, pelatihan, dan pertukaran informasi dengan sesama produsen. Karena itu, petani bukan sekadar pemasok bahan baku, melainkan pengelola pengetahuan penting di awal rantai kopi.</p></div>
      <figure class="journal-farm-photo"><img src="assets/photos/journal/article06-farmers.webp" alt="Coffee farmer tending coffee plants in a highland plantation" loading="lazy"><figcaption>Perawatan tanaman dan pengamatan kebun menjadi bagian dari pekerjaan petani sepanjang musim.</figcaption></figure>
     </div>
     <div class="journal-farm-note"><strong>What supports farmers?</strong><p>Akses terhadap informasi budidaya, pembiayaan yang sesuai, fasilitas pascapanen, infrastruktur, kerja sama kelompok, serta hubungan pasar yang transparan dapat membantu memperkuat usaha petani.</p></div>
    </section>

    <section class="journal-article-section" id="farm-cup-harvest">
     <div class="journal-section-heading"><span>03</span><div><span class="eyebrow">THE MOMENT OF HARVEST</span><h3>The Art of Harvesting</h3></div></div>
     <div class="journal-farm-feature journal-farm-feature-reverse">
      <figure class="journal-farm-photo"><img src="assets/photos/journal/article06-harvest.webp" alt="Hands carefully selecting ripe red coffee cherries from a branch" loading="lazy"><figcaption>Pemetikan selektif membantu memisahkan buah yang telah matang dari buah yang masih berkembang.</figcaption></figure>
      <div class="journal-farm-feature-copy"><p>Ketika buah kopi mencapai tingkat kematangan yang sesuai, proses panen dapat dimulai. Pada pemetikan selektif, pekerja memilih buah matang dan membiarkan buah yang belum siap untuk dipetik pada kesempatan berikutnya.</p><p>Ketelitian pada tahap ini membantu menghasilkan bahan baku yang lebih seragam. Jika buah dengan tingkat kematangan sangat berbeda tercampur tanpa pemilahan, pengolah dapat menghadapi tantangan dalam mengatur proses pascapanen dan menjaga konsistensi hasil.</p><p>Metode panen tidak selalu sama. Kondisi lahan, kemiringan kebun, jumlah tenaga kerja, varietas, dan kebutuhan produksi dapat memengaruhi apakah panen dilakukan secara selektif atau menggunakan pendekatan lain.</p></div>
     </div>
    </section>

    <section class="journal-article-section" id="farm-cup-processing">
     <div class="journal-section-heading"><span>04</span><div><span class="eyebrow">AFTER THE PICKING</span><h3>From Harvest to Processing</h3></div></div>
     <div class="journal-farm-feature">
      <div class="journal-farm-feature-copy"><p>Setelah dipanen, buah kopi perlu diproses agar bijinya dapat dipisahkan, dikeringkan, dan dipersiapkan menjadi green coffee beans. Pekerja pascapanen menjaga kebersihan bahan, memantau kondisi pengeringan, melakukan pembalikan bila diperlukan, serta memastikan kopi terlindung dari kontaminasi.</p><p>Metode Natural mengeringkan buah kopi dalam kondisi utuh sebelum kulit keringnya dilepaskan. Metode Washed memisahkan kulit dan daging buah lebih awal, kemudian mengelola sisa mucilage sebelum pengeringan. Honey Processing mempertahankan sebagian mucilage selama biji dikeringkan. Detail proses dapat bervariasi di setiap daerah dan fasilitas.</p></div>
      <figure class="journal-farm-photo"><img src="assets/photos/journal/article06-processing.webp" alt="Coffee processing worker turning coffee on raised drying beds" loading="lazy"><figcaption>Pengeringan yang terkontrol membantu menyiapkan biji untuk tahap penyimpanan dan pengolahan berikutnya.</figcaption></figure>
     </div>
     <div class="journal-farm-method-grid">
      <div><span>01</span><b>Natural</b><p>Buah dikeringkan utuh sebelum biji dipisahkan dari lapisan buah yang telah mengering.</p></div>
      <div><span>02</span><b>Washed</b><p>Bagian buah dihilangkan lebih awal dan proses pencucian dilakukan sebelum pengeringan.</p></div>
      <div><span>03</span><b>Honey</b><p>Sebagian mucilage dipertahankan pada biji selama proses pengeringan.</p></div>
     </div>
     <p class="journal-table-note">Metode pascapanen memerlukan pengendalian proses yang berbeda. Tidak ada metode yang otomatis menghasilkan kualitas terbaik tanpa memperhatikan bahan baku dan pelaksanaannya.</p>
    </section>

    <section class="journal-article-section" id="farm-cup-quality">
     <div class="journal-section-heading"><span>05</span><div><span class="eyebrow">CONSISTENCY & CARE</span><h3>The Journey of Quality</h3></div></div>
     <div class="journal-farm-feature journal-farm-feature-reverse">
      <figure class="journal-farm-photo"><img src="assets/photos/journal/article06-quality-cupping.webp" alt="Coffee quality professional evaluating several cupping samples" loading="lazy"><figcaption>Cupping membantu tim mengevaluasi karakter aroma dan rasa dari sampel kopi.</figcaption></figure>
      <div class="journal-farm-feature-copy"><p>Setelah pengeringan dan pengolahan, green coffee beans dapat melalui proses sortasi, grading, dan pemeriksaan kualitas. Pemeriksaan fisik dapat mencakup kadar air, kebersihan, ukuran, keseragaman, serta keberadaan cacat sesuai spesifikasi yang digunakan.</p><p>Untuk memahami karakter sensorik, sampel kopi dapat disiapkan dalam sesi cupping. Peserta mengevaluasi fragrance, aroma, flavor, aftertaste, acidity, sweetness, dan mouthfeel. Hasilnya membantu pembeli, roaster, serta tim mutu memahami lot sebelum mengambil keputusan berikutnya.</p><p>Traceability juga menjadi bagian penting. Informasi mengenai wilayah, produsen atau kelompok tani, lot, metode proses, dan riwayat penanganan dapat membantu pihak dalam rantai pasok menelusuri asal kopi secara lebih transparan.</p></div>
     </div>
     <div class="journal-farm-quality-strip"><div><b>Physical checks</b><span>Kondisi biji, kadar air, kebersihan, dan cacat.</span></div><div><b>Sensory evaluation</b><span>Fragrance, aroma, flavor, acidity, sweetness, dan mouthfeel.</span></div><div><b>Traceability</b><span>Informasi asal, lot, proses, dan riwayat penanganan.</span></div></div>
    </section>

    <section class="journal-article-section" id="farm-cup-roaster">
     <div class="journal-section-heading"><span>06</span><div><span class="eyebrow">THE ROASTER'S CRAFT</span><h3>Turning Green Beans into Character</h3></div></div>
     <div class="journal-farm-feature">
      <div class="journal-farm-feature-copy"><p>Roaster menerima green coffee beans dan berusaha menemukan profil sangrai yang sesuai dengan karakter bahan baku serta tujuan rasa. Mereka mempertimbangkan origin, varietas, metode pascapanen, ukuran dan kepadatan biji, serta gaya seduh yang ingin didukung.</p><p>Selama roasting, roaster mengamati perubahan suhu, waktu, warna, aroma, suara first crack, dan perkembangan biji. Setelah batch selesai, hasilnya dapat dievaluasi melalui cupping atau penyeduhan. Jika belum sesuai tujuan, profil dapat disesuaikan pada batch berikutnya.</p><p>Keterampilan roaster bukan hanya menjalankan mesin. Mereka membaca bahan baku, membuat keputusan berdasarkan pengamatan, dan menjaga konsistensi agar potensi kopi dapat ditampilkan dengan baik.</p></div>
      <figure class="journal-farm-photo"><img src="assets/photos/journal/article06-roaster.webp" alt="Coffee roaster inspecting roasted beans beside a drum roaster" loading="lazy"><figcaption>Roaster menghubungkan karakter green coffee dengan profil rasa yang ingin dikembangkan.</figcaption></figure>
     </div>
    </section>

    <section class="journal-article-section" id="farm-cup-barista">
     <div class="journal-section-heading"><span>07</span><div><span class="eyebrow">THE FINAL PREPARATION</span><h3>From Barista to Your Cup</h3></div></div>
     <div class="journal-farm-feature journal-farm-feature-reverse">
      <figure class="journal-farm-photo"><img src="assets/photos/journal/article06-barista.webp" alt="Barista carefully pouring hot water over ground coffee in a pour-over brewer" loading="lazy"><figcaption>Barista menerjemahkan karakter biji kopi menjadi pengalaman seduh yang dinikmati pelanggan.</figcaption></figure>
      <div class="journal-farm-feature-copy"><p>Barista menjadi salah satu penghubung terakhir antara kopi dan pelanggan. Mereka perlu memahami biji yang digunakan, tingkat sangrai, metode seduh, serta preferensi orang yang akan menikmati minuman tersebut.</p><p>Ukuran gilingan, rasio kopi dan air, suhu air, waktu ekstraksi, dan teknik penyeduhan dapat memengaruhi hasil akhir. Barista mengatur variabel ini sesuai alat, jenis kopi, dan karakter rasa yang ingin ditonjolkan.</p><p>Selain keterampilan teknis, barista juga membantu pelanggan memahami origin, processing, tasting notes, serta cara menikmati kopi. Dengan komunikasi yang baik, pengalaman minum kopi dapat menjadi kesempatan untuk belajar dan menjelajah rasa.</p></div>
     </div>
    </section>

    <section class="journal-article-section" id="farm-cup-community">
     <div class="journal-section-heading"><span>08</span><div><span class="eyebrow">A SHARED RESPONSIBILITY</span><h3>More Than a Cup of Coffee</h3></div></div>
     <figure class="journal-farm-final-photo"><img src="assets/photos/journal/article06-final-cup.webp" alt="A freshly brewed cup of coffee served on a ceramic saucer beside roasted coffee beans" loading="lazy"><figcaption>Secangkir kopi adalah hasil perjalanan panjang, pengetahuan, dan kerja banyak orang.</figcaption></figure>
     <p>Setelah mengikuti perjalanan dari perkebunan hingga cangkir, kita dapat melihat bahwa setiap tahap saling berhubungan. Petani merawat tanaman, pekerja memilih buah, pengolah mengendalikan pascapanen, tim mutu mengevaluasi bahan, roaster mengembangkan karakter, dan barista menyajikan kopi kepada pelanggan.</p>
     <p>Sebagai penikmat kopi, kita dapat menghargai perjalanan ini dengan mencari informasi asal kopi, memahami prosesnya, memilih usaha yang menyampaikan informasi secara jujur, mengurangi pemborosan, serta tetap ingin belajar. Dukungan terhadap ekosistem kopi juga dapat berarti menghargai kerja produsen dan pelaku usaha di sepanjang rantai pasok.</p>
     <div class="journal-conclusion journal-farm-conclusion"><span class="eyebrow">THE KENANGAN NOTE</span><h3>Behind Every Bean, There Are People.</h3><p>Kopi bukan hanya tentang rasa, tetapi juga tentang manusia, proses, dan perjalanan yang menghubungkan kita dengan para pelakunya. Ketika kita memahami cerita di balik setiap cangkir, kita dapat menikmati kopi dengan rasa hormat dan apresiasi yang lebih dalam.</p><p><strong>Behind every bean, there are people. Behind every cup, there is a story worth remembering.</strong></p></div>
    </section>

    <div class="journal-sources"><span class="eyebrow">FURTHER READING & INDUSTRY REFERENCES</span>
     <a href="https://www.fao.org/family-farming/detail/en/c/1759948/" target="_blank" rel="noopener">FAO · Coffee farmer training and quality improvement in East Java ↗</a>
     <a href="https://www.intracen.org/resources/publications/the-coffee-guide-fourth-edition" target="_blank" rel="noopener">International Trade Centre · The Coffee Guide, Fourth Edition ↗</a>
     <a href="https://sca.coffee/value-assessment/" target="_blank" rel="noopener">Specialty Coffee Association · Coffee Value Assessment ↗</a>
    </div>
    <div class="journal-related">
     <div class="journal-related-heading"><span class="eyebrow">KEEP EXPLORING</span><h3>More from the Journal.</h3></div>
     <button type="button" class="journal-related-card" onclick="openJournal('five-origins')"><img src="assets/photos/journal/indonesian-coffee-origins-hero.webp" alt="Indonesian coffee highland landscape" loading="lazy"><span><small>ORIGIN STORIES</small><b>Five Indonesian Coffee Origins You Should Try</b><em>READ STORY →</em></span></button>
     <button type="button" class="journal-related-card" onclick="openJournal('coffee-roasting')"><img src="assets/photos/journal/roasting-hero.webp" alt="Coffee roasting beans in a roastery" loading="lazy"><span><small>COFFEE KNOWLEDGE</small><b>The Art of Roasting: How Roast Level Shapes Your Coffee’s Flavor</b><em>READ STORY →</em></span></button>
     <button type="button" class="journal-related-card" onclick="openJournal('coffee-tasting')"><img src="assets/photos/journal/coffee-tasting-hero.webp" alt="Coffee tasting cupping bowls" loading="lazy"><span><small>COFFEE EDUCATION</small><b>Understanding Coffee Tasting Notes</b><em>READ STORY →</em></span></button>
    </div>
   </div>
  </article>`;
}

// Shared Journal likes and guest comments. Save remains private in this browser.
const journalLikeCache = Object.create(null);
const journalLikeLoadState = Object.create(null);
const journalLikeTogglePending = Object.create(null);
const journalSaveCache = Object.create(null);
const journalSaveLoadState = Object.create(null);
const journalSaveTogglePending = Object.create(null);
let journalAnonymousUserPromise = null;
const journalCommentsCache = Object.create(null);
const journalCommentsLoadState = Object.create(null);

async function getJournalLikeUser(createIfMissing=false){
 const {data,error}=await supabaseClient.auth.getSession();
 if(error)throw error;
 if(data?.session?.user)return data.session.user;
 if(!createIfMissing)return null;
 if(!journalAnonymousUserPromise){
  journalAnonymousUserPromise=(async()=>{
   const {data:authData,error:authError}=await supabaseClient.auth.signInAnonymously();
   if(authError)throw authError;
   if(!authData?.user)throw new Error('Identitas pengunjung belum berhasil dibuat.');
   return authData.user;
  })().finally(()=>{journalAnonymousUserPromise=null;});
 }
 return journalAnonymousUserPromise;
}

async function loadJournalLikes(key){
 journalLikeLoadState[key]='loading';
 renderJournalSocial(key);
 try{
  const user=await getJournalLikeUser(false);
  const [countResult,likeResult]=await Promise.all([
   supabaseClient.rpc('get_article_like_count',{p_article_slug:key}),
   user
    ? supabaseClient.from('article_likes').select('article_slug').eq('user_id',user.id).eq('article_slug',key).maybeSingle()
    : Promise.resolve({data:null,error:null})
  ]);
  if(countResult.error)throw countResult.error;
  if(likeResult.error)throw likeResult.error;
  journalLikeCache[key]={
   count:Number(countResult.data||0),
   liked:Boolean(likeResult.data)
  };
  journalLikeLoadState[key]='loaded';
 }catch(error){
  console.error('Could not load Journal likes:',error);
  journalLikeLoadState[key]='error';
 }
 renderJournalSocial(key);
}

async function loadJournalSaves(key){
 journalSaveLoadState[key]='loading';
 renderJournalSocial(key);
 try{
  let user=await getJournalLikeUser(false);
  const legacySaves=getJournalSaves();
  const legacyIndex=legacySaves.indexOf(key);
  if(legacyIndex>=0){
   user=user||await getJournalLikeUser(true);
   const {error:migrateError}=await supabaseClient.from('article_saves').insert({
    user_id:user.id,
    article_slug:key
   });
   if(migrateError&&migrateError.code!=='23505')throw migrateError;
   legacySaves.splice(legacyIndex,1);
   writeJournalStore('kn_journal_saves',legacySaves);
  }
  const [countResult,saveResult]=await Promise.all([
   supabaseClient.rpc('get_article_save_count',{p_article_slug:key}),
   user
    ? supabaseClient.from('article_saves').select('article_slug').eq('user_id',user.id).eq('article_slug',key).maybeSingle()
    : Promise.resolve({data:null,error:null})
  ]);
  if(countResult.error)throw countResult.error;
  if(saveResult.error)throw saveResult.error;
  journalSaveCache[key]={
   count:Number(countResult.data||0),
   saved:Boolean(saveResult.data)
  };
  journalSaveLoadState[key]='loaded';
 }catch(error){
  console.error('Could not load Journal saves:',error);
  journalSaveLoadState[key]='error';
 }
 renderJournalSocial(key);
}

function journalEngagementMarkup(key){
 const likeState=journalLikeCache[key]||{count:0,liked:false};
 const saveState=journalSaveCache[key]||{count:0,saved:false};
 const count=Array.isArray(journalCommentsCache[key])?journalCommentsCache[key].length:0;
 const saved=saveState.saved;
 return `<section class="journal-engagement" data-journal-social="${key}" aria-label="Article actions">
  <div class="journal-engagement-actions">
   <button type="button" class="journal-social-btn ${likeState.liked?'is-active':''}" data-journal-action="like" data-journal-key="${key}" aria-pressed="${likeState.liked}"><span aria-hidden="true">${likeState.liked?'♥':'♡'}</span> Like <b data-journal-like-count="${key}">${likeState.count}</b></button>
   <button type="button" class="journal-social-btn" data-journal-action="comment" data-journal-key="${key}"><span aria-hidden="true">◯</span> Comment <b data-journal-comment-count="${key}">${count}</b></button>
   <button type="button" class="journal-social-btn ${saved?'is-active':''}" data-journal-action="save" data-journal-key="${key}" aria-pressed="${saved}"><span aria-hidden="true">${saved?'▣':'▱'}</span> ${saved?'Saved':'Save'} <b data-journal-save-count="${key}">${saveState.count}</b></button>
  </div>
  <p class="journal-social-feedback" data-journal-feedback="${key}" aria-live="polite"></p>
 </section>`;
}
function journalCommentsMarkup(key){
 return `<section class="journal-comments" id="journal-comments-${key}" data-journal-comments="${key}">
  <div class="journal-comments-heading"><span class="eyebrow">JOIN THE CONVERSATION</span><h3>Share Your Coffee Thoughts.</h3><p>Bagikan pengalaman, pertanyaan, atau origin favoritmu. Jaga percakapan tetap ramah dan relevan dengan kopi.</p></div>
  <form class="journal-comment-form" data-journal-comment-form="${key}">
   <label><span>YOUR NAME</span><input name="author" type="text" minlength="2" maxlength="60" required placeholder="Nama kamu"></label>
   <label class="journal-comment-message"><span>YOUR COMMENT</span><textarea name="comment" rows="3" maxlength="500" required placeholder="Tulis komentar hingga 500 karakter..."></textarea></label>
   <div class="journal-comment-form-footer"><small>Komentar akan ditinjau moderator sebelum ditampilkan.</small><button class="btn" type="submit" onclick="postJournalComment(this.form); return false;">POST COMMENT →</button></div>
  <p class="journal-comment-submit-feedback" data-journal-submit-feedback="${key}" aria-live="polite"></p>
  </form>
  <div class="journal-comments-list" data-journal-comments-list="${key}" aria-live="polite"></div>
  <p class="journal-storage-note">Like dan jumlah Save dibagikan kepada semua pembaca. Status Like dan Saved mengikuti browser masing-masing.</p>
 </section>`;
}
function renderJournalSocial(key){
 const likeState=journalLikeCache[key]||{count:0,liked:false};
 const saveState=journalSaveCache[key]||{count:0,saved:false};
 const saved=saveState.saved;
 const items=Array.isArray(journalCommentsCache[key])?journalCommentsCache[key]:[];
 const likeLoading=journalLikeLoadState[key]==='loading';
 const likeError=journalLikeLoadState[key]==='error';
 const saveLoading=journalSaveLoadState[key]==='loading';
 const saveError=journalSaveLoadState[key]==='error';
 document.querySelectorAll(`[data-journal-social="${key}"] [data-journal-action="like"]`).forEach(btn=>{
  btn.classList.toggle('is-active',likeState.liked);
  btn.setAttribute('aria-pressed',String(likeState.liked));
  btn.disabled=likeLoading||likeError||Boolean(journalLikeTogglePending[key]);
  const icon=btn.querySelector('span');if(icon)icon.textContent=likeState.liked?'♥':'♡';
 });
 document.querySelectorAll(`[data-journal-social="${key}"] [data-journal-action="save"]`).forEach(btn=>{
  btn.classList.toggle('is-active',saved);
  btn.setAttribute('aria-pressed',String(saved));
  btn.disabled=saveLoading||Boolean(journalSaveTogglePending[key]);
  const icon=btn.querySelector('span');if(icon)icon.textContent=saved?'▣':'▱';
  const label=Array.from(btn.childNodes).find(n=>n.nodeType===Node.TEXT_NODE);
  if(label)label.textContent=saved?' Saved':' Save';
 });
 document.querySelectorAll(`[data-journal-like-count="${key}"]`).forEach(el=>el.textContent=likeLoading?'…':likeError?'—':String(likeState.count));
 document.querySelectorAll(`[data-journal-save-count="${key}"]`).forEach(el=>el.textContent=saveLoading?'…':saveError?'—':String(saveState.count));
 document.querySelectorAll(`[data-journal-comment-count="${key}"]`).forEach(el=>el.textContent=String(items.length));
 const list=document.querySelector(`[data-journal-comments-list="${key}"]`);
 if(list){
  if(journalCommentsLoadState[key]==='loading')list.innerHTML='<p class="journal-no-comments">Memuat komentar...</p>';
  else if(journalCommentsLoadState[key]==='error')list.innerHTML='<p class="journal-no-comments">Komentar belum dapat dimuat. Silakan coba lagi nanti.</p>';
  else list.innerHTML=items.length?items.map(item=>`<article class="journal-comment"><div class="journal-comment-avatar">${esc((item.author||'P').trim().charAt(0).toUpperCase()||'P')}</div><div class="journal-comment-body"><div class="journal-comment-meta"><strong>${esc(item.author||'Pembaca')}</strong><time>${esc(item.dateLabel||'Baru saja')}</time></div><p>${esc(item.text||'')}</p></div></article>`).join(''):'<p class="journal-no-comments">Belum ada komentar yang dipublikasikan. Jadilah pembaca pertama yang memulai percakapan.</p>';
 }
}
async function loadJournalComments(key){
 journalCommentsLoadState[key]='loading';
 renderJournalSocial(key);
 try{
  const {data,error}=await supabaseClient
   .from('article_comments')
   .select('id,author_name,body,created_at')
   .eq('article_slug',key)
   .eq('status','published')
   .order('created_at',{ascending:true});
  if(error)throw error;
  journalCommentsCache[key]=(data||[]).map(row=>({
   author:row.author_name||'Pembaca',
   text:row.body||'',
   dateLabel:row.created_at?new Date(row.created_at).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'}):'Baru saja'
  }));
  journalCommentsLoadState[key]='loaded';
  renderJournalSocial(key);
 }catch(error){
  console.error('Could not load Journal comments:',error);
  journalCommentsLoadState[key]='error';
  renderJournalSocial(key);
 }
}
function attachJournalEngagement(key){
 const host=document.getElementById('journalModalContent');if(!host)return;
 const article=host.querySelector('.journal-article')||host.querySelector('.journal-short-article');if(!article)return;
 if(!article.querySelector('.journal-engagement')){
  const anchor=article.querySelector('.journal-standfirst')||article.querySelector('.journal-byline')||article.firstElementChild;
  if(anchor)anchor.insertAdjacentHTML('afterend',journalEngagementMarkup(key));
 }
 if(!article.querySelector('.journal-comments')){
  const related=article.querySelector('.journal-related');
  if(related)related.insertAdjacentHTML('beforebegin',journalCommentsMarkup(key));
  else article.insertAdjacentHTML('beforeend',journalCommentsMarkup(key));
 }
 renderJournalSocial(key);
 loadJournalLikes(key);
 loadJournalSaves(key);
 loadJournalComments(key);
}
async function toggleJournalLike(key){
 if(journalLikeTogglePending[key])return;
 journalLikeTogglePending[key]=true;
 renderJournalSocial(key);
 const feedback=document.querySelector(`[data-journal-feedback="${key}"]`);
 try{
  const user=await getJournalLikeUser(true);
  const currentlyLiked=Boolean(journalLikeCache[key]?.liked);
  if(currentlyLiked){
   const {error}=await supabaseClient.from('article_likes').delete().eq('user_id',user.id).eq('article_slug',key);
   if(error)throw error;
   if(feedback)feedback.textContent='Like dibatalkan.';
  }else{
   const {error}=await supabaseClient.from('article_likes').insert({user_id:user.id,article_slug:key});
   if(error&&error.code!=='23505')throw error;
   if(feedback)feedback.textContent='Terima kasih sudah menyukai artikel ini.';
  }
  await loadJournalLikes(key);
 }catch(error){
  console.error('Could not update Journal like:',error);
  if(feedback)feedback.textContent=`Like belum dapat disimpan: ${error?.message||'Periksa koneksi dan coba lagi.'}`;
 }finally{
  delete journalLikeTogglePending[key];
  renderJournalSocial(key);
 }
}
async function toggleJournalSave(key){
 if(journalSaveTogglePending[key])return;
 journalSaveTogglePending[key]=true;
 renderJournalSocial(key);
 const feedback=document.querySelector(`[data-journal-feedback="${key}"]`);
 try{
  const user=await getJournalLikeUser(true);
  const currentlySaved=Boolean(journalSaveCache[key]?.saved);
  if(currentlySaved){
   const {error}=await supabaseClient.from('article_saves').delete().eq('user_id',user.id).eq('article_slug',key);
   if(error)throw error;
   if(feedback)feedback.textContent='Artikel dihapus dari simpanan.';
  }else{
   const {error}=await supabaseClient.from('article_saves').insert({user_id:user.id,article_slug:key});
   if(error&&error.code!=='23505')throw error;
   if(feedback)feedback.textContent='Artikel berhasil disimpan.';
  }
  await loadJournalSaves(key);
 }catch(error){
  console.error('Could not update Journal save:',error);
  if(feedback)feedback.textContent=`Save belum dapat diperbarui: ${error?.message||'Periksa koneksi dan coba lagi.'}`;
 }finally{
  delete journalSaveTogglePending[key];
  renderJournalSocial(key);
 }
}
async function postJournalComment(form){
 const key=form.dataset.journalCommentForm;
 const data=new FormData(form);
 const text=String(data.get('comment')||'').trim();
 const author=String(data.get('author')||'').trim().slice(0,60);
 const feedback=form.querySelector('[data-journal-submit-feedback]') || document.querySelector(`[data-journal-feedback="${key}"]`);
 const button=form.querySelector('button[type="submit"]');
 if(author.length<2){
  if(feedback)feedback.textContent='Nama wajib diisi (minimal 2 karakter).';
  form.querySelector('[name="author"]')?.focus();
  return;
 }
 if(!text||text.length>500){
  if(feedback)feedback.textContent='Komentar wajib diisi dan maksimal 500 karakter.';
  form.querySelector('[name="comment"]')?.focus();
  return;
 }
 if(button)button.disabled=true;
 if(feedback)feedback.textContent='Mengirim komentar...';
 try{
  const {error}=await supabaseClient.from('article_comments').insert({
   article_slug:key,
   author_type:'guest',
   user_id:null,
   parent_comment_id:null,
   author_name:author,
   body:text,
   status:'pending'
  });
  if(error)throw error;
  form.reset();
  if(feedback)feedback.textContent='Berhasil dikirim! Komentar menunggu moderasi sebelum ditampilkan.';
 }catch(error){
  console.error('Could not submit Journal comment:',error);
  if(feedback)feedback.textContent=`Gagal mengirim komentar: ${error?.message||'Periksa koneksi dan coba lagi.'}`;
 }finally{
  if(button)button.disabled=false;
 }
}

let journalReturnFocus=null;

function sustainabilityArticleMarkup(){
 return `
  <article class="journal-article journal-sustainability-article">
   <figure class="journal-cover journal-sustainability-cover">
    <img src="assets/photos/journal/article07-sustainability-hero.webp" alt="Coffee farmer working among coffee trees in a green Indonesian highland landscape" fetchpriority="high">
    <figcaption>Sustainability in coffee is a shared journey, from the health of the land to the people and communities behind every harvest.</figcaption>
   </figure>
   <h2 class="journal-article-headline">Coffee and Sustainability: Building a Better Future, One Cup at a Time</h2>
   <div class="journal-byline"><span class="journal-author-mark">K</span><strong>Kenangan Coffee Editorial</strong><span class="journal-byline-divider">·</span><time datetime="2026-11-27">27 November 2026</time><span class="journal-byline-divider">·</span><span>11 min read</span></div>
   <p class="journal-standfirst">Understanding how coffee farming, responsible production, and conscious consumption can create a better future for people and the planet.</p>
   <div class="journal-article-copy">
    <div class="journal-sustainability-opening">
     <blockquote><span>“</span><p>Kopi yang baik bukan hanya tentang rasa, tetapi juga tentang bagaimana ia ditanam, diolah, dan dijaga agar tetap lestari.</p></blockquote>
     <p>Di balik setiap cangkir kopi, terdapat hubungan erat antara manusia, alam, dan masa depan. Tanaman kopi membutuhkan tanah yang sehat, air yang cukup, serta lingkungan yang mendukung. Pada saat yang sama, jutaan orang bekerja di sepanjang rantai nilai kopi — mulai dari petani hingga pelaku usaha yang menyiapkannya untuk dinikmati. Keberlanjutan berarti menjaga hubungan tersebut agar kegiatan hari ini tidak mengurangi kesempatan generasi berikutnya.</p>
    </div>
    <section class="journal-sustainability-pillars">
     <span class="eyebrow">FOUR PILLARS OF SUSTAINABLE COFFEE</span><h3>Empat Pilar Kopi Berkelanjutan</h3>
     <div class="journal-sustainability-pillar-grid">
      <div><span>♧</span><b>Lingkungan</b><small>Environmental</small><p>Menjaga kesuburan tanah, konservasi air, dan keanekaragaman hayati di sekitar perkebunan.</p></div>
      <div><span>♙</span><b>Kesejahteraan Petani</b><small>Farmer Livelihoods</small><p>Mendukung pendapatan yang layak, akses pengetahuan, pelatihan, dan kapasitas produsen.</p></div>
      <div><span>⚙</span><b>Produksi Bertanggung Jawab</b><small>Responsible Production</small><p>Menggunakan sumber daya secara efisien, menjaga kualitas, dan mengelola limbah dengan tepat.</p></div>
      <div><span>♧</span><b>Komunitas Tangguh</b><small>Resilient Communities</small><p>Membangun kerja sama lokal yang inklusif dan lebih siap menghadapi perubahan.</p></div>
     </div>
    </section>
    <section class="journal-article-section">
     <div class="journal-section-heading"><span>01</span><div><span class="eyebrow">WHY IT MATTERS</span><h3>Why Sustainability Matters in Coffee</h3></div></div>
     <p>Keberlanjutan bukan sekadar tren pemasaran. Dalam industri kopi, konsep ini mencakup dimensi lingkungan, sosial, dan ekonomi yang saling berkaitan. Praktik pertanian yang menjaga tanah akan sulit bertahan jika petani tidak memiliki pendapatan yang memadai. Sebaliknya, bisnis yang hanya mengejar hasil jangka pendek dapat menghadapi risiko ketika sumber daya alam dan hubungan pemasok tidak dikelola dengan baik.</p>
     <p>Karena itu, keberlanjutan perlu dipahami sebagai pendekatan jangka panjang: menjaga sumber daya, memperkuat pelaku di rantai pasok, dan membangun kegiatan usaha yang tetap layak secara ekonomi.</p>
    </section>
    <section class="journal-article-section journal-sustainability-feature">
     <figure class="journal-farm-photo"><img src="assets/photos/journal/article07-agroforestry.webp" alt="Lanskap perkebunan kopi dengan pepohonan penaung dan vegetasi hijau" loading="lazy"><figcaption>Vegetasi dan pohon penaung dapat menjadi bagian dari sistem kebun kopi yang lebih beragam.</figcaption></figure>
     <div><div class="journal-section-heading"><span>02</span><div><span class="eyebrow">COFFEE FARMING</span><h3>Coffee Farming and Environmental Protection</h3></div></div>
      <p>Perkebunan kopi bergantung pada kondisi tanah, air, iklim, dan ekosistem di sekitarnya. Salah satu pendekatan yang dapat diterapkan sesuai kondisi lokal adalah agroforestry, yaitu mengintegrasikan tanaman kopi dengan pohon atau vegetasi lain. Sistem ini dapat membantu menciptakan naungan, menjaga struktur lahan, dan mendukung habitat bagi organisme.</p>
      <p>Pengelolaan tanah juga penting. Tanaman penutup tanah, pengendalian erosi, pemanfaatan bahan organik yang matang, dan pemupukan sesuai kebutuhan dapat membantu menjaga kesuburan. Tidak ada satu pola kebun yang cocok untuk semua wilayah; jenis pohon penaung, kerapatan tanaman, dan kebutuhan air perlu disesuaikan dengan kondisi setempat.</p>
     </div>
    </section>
    <section class="journal-article-section journal-sustainability-feature journal-sustainability-feature-reverse">
     <figure class="journal-farm-photo"><img src="assets/photos/journal/article07-community.webp" alt="Petani kopi di perkebunan hijau" loading="lazy"><figcaption>Pengetahuan lokal dan kerja sama menjadi bagian dari kekuatan komunitas produsen.</figcaption></figure>
     <div><div class="journal-section-heading"><span>03</span><div><span class="eyebrow">PEOPLE & COMMUNITIES</span><h3>Supporting Coffee Farmers and Communities</h3></div></div>
      <p>Keberlanjutan harus memperhatikan orang-orang yang bekerja di balik kopi. Petani menghadapi ketidakpastian hasil panen, perubahan harga, biaya produksi, dan akses pasar yang tidak selalu mudah. Hubungan perdagangan yang transparan, informasi harga dan kualitas yang jelas, serta kesepakatan pembelian yang dapat dipahami membantu membangun kepercayaan antara produsen dan pembeli.</p>
      <p>Kelompok tani dan koperasi juga dapat memperluas akses terhadap pelatihan, fasilitas pengolahan bersama, pengetahuan pascapanen, dan jaringan pasar. Dukungan tersebut tidak otomatis menyelesaikan semua tantangan, tetapi dapat memperkuat kemampuan petani untuk mengambil keputusan dan mengembangkan usaha.</p>
     </div>
    </section>
    <section class="journal-article-section journal-sustainability-feature">
     <figure class="journal-farm-photo"><img src="assets/photos/journal/article07-processing.webp" alt="Fasilitas pengolahan kopi dengan air yang mengalir pada saluran pencucian" loading="lazy"><figcaption>Penggunaan air dalam pengolahan perlu diukur dan dikelola agar tidak membebani sumber air sekitar.</figcaption></figure>
     <div><div class="journal-section-heading"><span>04</span><div><span class="eyebrow">RESPONSIBLE PROCESSING</span><h3>Responsible Coffee Processing</h3></div></div>
      <p>Pengolahan pascapanen melibatkan air, energi, tenaga kerja, dan peralatan. Kebutuhan sumber daya berbeda antar metode dan fasilitas. Pada proses washed, misalnya, air dapat digunakan untuk pemisahan kulit, pencucian, atau pengelolaan mucilage. Oleh sebab itu, fasilitas pengolahan perlu mengukur penggunaan air dan menangani air buangan dengan benar sebelum dilepas ke lingkungan.</p>
      <p>Efisiensi juga dapat ditingkatkan melalui perawatan mesin, perencanaan alur kerja, dan pengeringan yang sesuai dengan cuaca serta karakter lot. Tujuannya bukan hanya mengurangi penggunaan sumber daya, tetapi menjaga kualitas produk selama proses berlangsung.</p>
     </div>
    </section>
    <section class="journal-article-section journal-sustainability-feature journal-sustainability-feature-reverse">
     <figure class="journal-farm-photo"><img src="assets/photos/journal/article07-compost.webp" alt="Kompos dari hasil samping pengolahan kopi untuk pemanfaatan bahan organik" loading="lazy"><figcaption>Hasil samping kopi dapat menjadi sumber daya apabila diolah dan digunakan secara tepat.</figcaption></figure>
     <div><div class="journal-section-heading"><span>05</span><div><span class="eyebrow">CIRCULAR COFFEE</span><h3>Water, Energy, and Waste Management</h3></div></div>
      <p>Kegiatan perkebunan dan pascapanen menghasilkan bahan sisa seperti kulit buah, pulp, husk, mucilage, serta ampas kopi dari proses penyeduhan. Sebagian bahan organik dapat diolah menjadi kompos atau dimanfaatkan dalam aplikasi lain setelah proses yang sesuai. Ampas kopi pun dapat menjadi bahan organik untuk pengomposan, tetapi perlu memperhatikan kadar air, pencampuran, dan kematangan kompos.</p>
      <p>Konsep circular economy mendorong pelaku usaha mengurangi limbah, menggunakan kembali sumber daya, dan mencari cara pemanfaatan hasil samping. Setiap pilihan perlu mempertimbangkan keamanan, biaya, skala fasilitas, dan manfaat lingkungannya; tidak semua limbah dapat langsung digunakan kembali tanpa pengolahan.</p>
     </div>
    </section>
    <section class="journal-article-section">
     <div class="journal-section-heading"><span>06</span><div><span class="eyebrow">CLIMATE RESILIENCE</span><h3>Climate Change and the Future of Coffee</h3></div></div>
     <p>Perubahan suhu, pola hujan, ketersediaan air, dan tekanan hama dapat memengaruhi kesesuaian wilayah budidaya serta produktivitas tanaman. Petani dapat menghadapi risiko ketika musim berbunga dan panen menjadi kurang dapat diprediksi. Dampaknya tidak seragam; setiap daerah memiliki kondisi geografis, varietas, dan kemampuan adaptasi yang berbeda.</p>
     <p>Upaya membangun ketahanan dapat mencakup diversifikasi tanaman, pengelolaan air, pemilihan varietas yang sesuai, pemeliharaan vegetasi, pemantauan hama, serta akses terhadap informasi iklim dan pendampingan teknis. Tidak ada solusi tunggal, sehingga strategi perlu dirancang bersama petani dan disesuaikan dengan kondisi kebun.</p>
    </section>
    <section class="journal-article-section">
     <div class="journal-section-heading"><span>07</span><div><span class="eyebrow">SHARED RESPONSIBILITY</span><h3>The Role of Coffee Businesses and Consumers</h3></div></div>
     <p>Roaster, kedai kopi, dan merek dapat berkontribusi melalui hubungan pemasok yang transparan, informasi asal yang dapat ditelusuri, pengukuran penggunaan energi dan air, pengelolaan kemasan, serta klaim keberlanjutan yang jujur dan dapat dibuktikan. Konsumen dapat mulai dari tindakan yang sederhana: menyimpan kopi dengan baik agar tidak terbuang, membeli sesuai kebutuhan, dan mencari informasi produk ketika tersedia.</p>
     <div class="journal-sustainability-actions"><div><b>Untuk pelaku usaha</b><p>Bangun hubungan pemasok yang jelas, ukur penggunaan sumber daya, dan kelola limbah operasional.</p></div><div><b>Untuk konsumen</b><p>Pilih produk dengan informasi yang transparan, seduh secukupnya, dan kurangi sampah sekali pakai.</p></div><div><b>Untuk komunitas</b><p>Berbagi pengetahuan, mendukung inisiatif lokal, dan mengembangkan praktik sesuai kondisi setempat.</p></div></div>
    </section>
    <section class="journal-article-section">
     <div class="journal-section-heading"><span>08</span><div><span class="eyebrow">MEASURING PROGRESS</span><h3>Building a More Sustainable Coffee Future</h3></div></div>
     <p>Komitmen akan lebih bermakna jika kemajuannya dapat diamati. Produsen dan pelaku usaha dapat menetapkan indikator sesuai prioritas, misalnya volume air yang digunakan per proses, jumlah limbah organik yang dikelola, konsumsi energi, penerapan konservasi tanah, akses pelatihan petani, atau transparansi informasi pemasok.</p>
     <p>Pengukuran membantu melihat apa yang berhasil, apa yang perlu diperbaiki, dan apakah sebuah program memberi manfaat yang nyata. Langkah kecil yang konsisten dan dievaluasi lebih kuat daripada janji besar yang tidak didukung bukti.</p>
    </section>
    <div class="journal-sustainability-timeline"><span class="eyebrow">FROM FARM TO FUTURE</span><h3>Perjalanan Menuju Kopi yang Lebih Berkelanjutan</h3><div><span>♧<b>Kebun lestari</b></span><i>→</i><span>♢<b>Pengolahan efisien</b></span><i>→</i><span>♻<b>Pemanfaatan limbah</b></span><i>→</i><span>♙<b>Petani berdaya</b></span><i>→</i><span>☕<b>Konsumsi sadar</b></span></div></div>
    <div class="journal-sustainability-conclusion"><strong>Satu cangkir, banyak dampak baik.</strong><p>Keberlanjutan kopi bukan tanggung jawab satu pihak. Ia tumbuh melalui pilihan, kerja sama, dan kepedulian dari kebun hingga cangkir.</p></div>
    <div class="journal-related"><div class="journal-related-heading"><span class="eyebrow">KEEP EXPLORING</span><h3>More from the Journal.</h3></div>
     <button type="button" class="journal-related-card" onclick="openJournal('farm-to-cup')"><img src="assets/photos/journal/article06-farm-to-cup-hero.webp" alt="Coffee farmer in an Indonesian highland plantation" loading="lazy"><span><small>BEHIND THE BEANS</small><b>The People Behind Every Cup</b><em>READ STORY →</em></span></button>
     <button type="button" class="journal-related-card" onclick="openJournal('natural-washed')"><img src="assets/photos/journal/article-natural-washed/coffee-cherries-hero.webp" alt="Coffee cherries" loading="lazy"><span><small>COFFEE 101</small><b>Natural vs Washed</b><em>READ STORY →</em></span></button>
     <button type="button" class="journal-related-card" onclick="openJournal('coffee-roasting')"><img src="assets/photos/journal/roasting-hero.webp" alt="Roasted coffee beans" loading="lazy"><span><small>COFFEE KNOWLEDGE</small><b>The Art of Roasting</b><em>READ STORY →</em></span></button>
    </div>
    <div class="journal-editorial-sources"><b>Further reading</b><a href="https://www.fao.org/family-farming/detail/en/c/1708803/" target="_blank" rel="noopener">FAO — How coffee value chains foster climate-resilient livelihoods ↗</a><a href="https://www.undp.org/vietnam/publications/handbook-circular-economy-models-coffee-production" target="_blank" rel="noopener">UNDP — Handbook on Circular Economy Models in Coffee Production ↗</a><a href="https://www.intracen.org/sites/default/files/uploadedFiles/intracenorg/Content/Publications/ITC_Coffee_4th_Report_20210930_web_pages.pdf" target="_blank" rel="noopener">ITC — The Coffee Guide, Fourth Edition ↗</a></div>
   </div>
  </article>`;
}

function arabicaRobustaArticleMarkup(){
 return `
  <article class="journal-article journal-species-article">
   <figure class="journal-cover journal-species-cover">
    <img src="assets/photos/journal/article08-arabica-robusta-hero.webp" alt="Two bowls of roasted coffee beans representing Arabica and Robusta" fetchpriority="high">
    <figcaption>Two commercially important coffee species, each with its own growing needs, chemistry, and cup possibilities.</figcaption>
   </figure>
   <h2 class="journal-article-headline">Arabica vs Robusta: What’s the Difference?</h2>
   <div class="journal-byline"><span class="journal-author-mark">K</span><strong>Kenangan Coffee Editorial</strong><span class="journal-byline-divider">·</span><time datetime="2026-11-27">27 November 2026</time><span class="journal-byline-divider">·</span><span>12 min read</span></div>
   <p class="journal-standfirst">Two coffee species, two unique characters. Discover the differences in origin, cultivation, flavor, caffeine, and brewing experience — then find the cup that suits your taste.</p>
   <div class="journal-article-copy">
    <div class="journal-species-opening"><p>Ketika memilih kopi, kita sering menemukan dua nama yang paling dikenal: Arabika dan Robusta. Keduanya berasal dari spesies tanaman yang berbeda dan memiliki kebutuhan tumbuh, komposisi biji, serta kecenderungan karakter rasa yang tidak sama. Memahami perbedaan ini membantu kita membaca informasi pada kemasan dan memilih kopi dengan lebih sadar.</p><blockquote>“Arabika dan Robusta bukan soal mana yang lebih baik, tetapi tentang karakter yang berbeda dan cara terbaik menikmatinya.”</blockquote></div>
    <section class="journal-species-glance"><span class="eyebrow">ARABICA VS ROBUSTA AT A GLANCE</span><h3>Perbandingan Singkat Arabika dan Robusta</h3>
     <div class="journal-species-table-wrap"><table class="journal-species-table"><thead><tr><th>Aspek</th><th>Arabika <em>Coffea arabica</em></th><th>Robusta <em>Coffea canephora</em></th></tr></thead><tbody>
      <tr><th>Asal</th><td>Ethiopia</td><td>Afrika Barat dan Tengah</td></tr>
      <tr><th>Ketinggian referensi</th><td>700–2.200 mdpl</td><td>0–900 mdpl; dapat tumbuh lebih tinggi pada kondisi tertentu</td></tr>
      <tr><th>Suhu ideal referensi</th><td>16–24°C</td><td>21–30°C</td></tr>
      <tr><th>Bentuk biji</th><td>Umumnya lebih oval, garis tengah melengkung</td><td>Cenderung lebih bulat, garis tengah relatif lurus</td></tr>
      <tr><th>Kafein pada green bean</th><td>0,8–1,7%</td><td>1,5–2,5%</td></tr>
      <tr><th>Kecenderungan rasa</th><td>Beragam; sering fruity, floral, dan acidity lebih terasa</td><td>Sering bold, earthy, nutty, dan body kuat</td></tr>
     </tbody></table></div>
     <p class="journal-table-note">Rentang ini adalah panduan umum dari ITC, bukan batas mutlak. Karakter aktual dipengaruhi varietas, lingkungan, pengolahan, roasting, dan metode penyeduhan. Kadar kafein di atas merujuk pada biji kopi, bukan takaran langsung dalam satu cangkir.</p>
    </section>
    <section class="journal-article-section">
     <div class="journal-section-heading"><span>01</span><div><span class="eyebrow">TWO SPECIES, ONE COFFEE WORLD</span><h3>Getting to Know Arabica and Robusta</h3></div></div>
     <p>Arabika adalah spesies <em>Coffea arabica</em>, yang asal-usulnya berkaitan dengan Ethiopia. Robusta merupakan nama dagang yang luas digunakan untuk <em>Coffea canephora</em>, spesies yang berasal dari wilayah Afrika Barat dan Tengah. Keduanya termasuk genus Coffea, tetapi memiliki perbedaan biologis yang memengaruhi pertumbuhan dan komposisi biji.</p>
     <p>Di Indonesia, Arabika banyak ditemukan di wilayah dataran tinggi seperti Gayo, Kintamani, Toraja, Flores, dan sejumlah kawasan pegunungan di Jawa. Robusta dibudidayakan di berbagai daerah, termasuk Lampung, Sumatera Selatan, Bengkulu, dan beberapa wilayah Jawa. Nama daerah saja tidak cukup untuk memprediksi rasa; varietas, pengelolaan kebun, dan pascapanen tetap berperan besar.</p>
    </section>
    <section class="journal-article-section journal-species-feature">
     <figure class="journal-farm-photo"><img src="assets/photos/journal/article08-arabica-highland.webp" alt="Lanskap perkebunan kopi di dataran tinggi yang berkabut" loading="lazy"><figcaption>Arabika sering dibudidayakan di wilayah yang lebih sejuk dan lebih tinggi.</figcaption></figure>
     <div><div class="journal-section-heading"><span>02</span><div><span class="eyebrow">ORIGIN & GROWING CONDITIONS</span><h3>Where Do They Grow?</h3></div></div>
      <p>Arabika umumnya dikaitkan dengan lingkungan lebih sejuk dan dataran yang lebih tinggi. Robusta relatif lebih toleran terhadap suhu yang lebih hangat dan dapat tumbuh pada rentang lingkungan yang lebih luas. Rentang ketinggian dan suhu pada tabel merupakan angka acuan, bukan aturan yang harus dipakai tanpa melihat lintang geografis, varietas, curah hujan, tanah, naungan, dan pengelolaan kebun.</p>
      <p>Ketahanan relatif Robusta terhadap beberapa tekanan lingkungan tidak berarti tanaman ini kebal terhadap perubahan iklim, kekeringan, hama, atau penyakit. Kedua spesies tetap membutuhkan pengelolaan yang tepat dan pemilihan lokasi yang sesuai.</p>
     </div>
    </section>
    <section class="journal-article-section journal-species-feature journal-species-feature-reverse">
     <figure class="journal-farm-photo"><img src="assets/photos/journal/article08-robusta-lowland.webp" alt="Perkebunan kopi hijau di wilayah tropis yang lebih hangat" loading="lazy"><figcaption>Robusta relatif lebih adaptif di sejumlah lingkungan yang lebih hangat dan rendah.</figcaption></figure>
     <div><div class="journal-section-heading"><span>03</span><div><span class="eyebrow">BEAN CHARACTERISTICS</span><h3>Physical Differences Between the Beans</h3></div></div>
      <p>Biji Arabika umumnya tampak lebih oval dan memanjang, dengan garis tengah yang sering melengkung seperti huruf S. Robusta cenderung lebih bulat dan garis tengahnya relatif lurus. Ciri ini dapat membantu pengamatan awal, tetapi tidak cukup untuk mengidentifikasi spesies secara pasti.</p>
      <p>Ukuran, warna, dan bentuk green beans juga dipengaruhi varietas, kondisi tumbuh, tingkat kematangan, kadar air, pengolahan, serta sortasi. Pembeli dan roaster biasanya menggabungkan inspeksi fisik dengan dokumentasi lot dan evaluasi kualitas lainnya.</p>
     </div>
    </section>
    <section class="journal-article-section">
     <div class="journal-section-heading"><span>04</span><div><span class="eyebrow">CAFFEINE CONTENT</span><h3>Why Is Robusta Usually Higher in Caffeine?</h3></div></div>
     <p>Secara umum, green coffee beans dari <em>Coffea canephora</em> memiliki kandungan kafein lebih tinggi dibandingkan <em>Coffea arabica</em>. ITC mencantumkan rentang referensi 0,8–1,7% untuk Arabika dan 1,5–2,5% untuk Robusta. Rentang tersebut dapat saling berdekatan dan variasi dapat terjadi antar varietas maupun sampel.</p>
     <div class="journal-caffeine-compare"><div><span>ARABICA</span><strong>0,8–1,7%</strong><small>kafein pada green bean</small></div><div><span>ROBUSTA</span><strong>1,5–2,5%</strong><small>kafein pada green bean</small></div></div>
     <p>Angka persentase pada biji tidak sama dengan jumlah miligram kafein dalam satu porsi minuman. Kafein yang masuk ke cangkir bergantung pada dosis kopi, rasio air, tingkat ekstraksi, ukuran porsi, dan komposisi blend. Karena itu, jangan menganggap setiap cangkir Robusta pasti lebih tinggi kafeinnya daripada setiap cangkir Arabika.</p>
    </section>
    <section class="journal-article-section journal-species-flavor">
     <div class="journal-section-heading"><span>05</span><div><span class="eyebrow">FLAVOR & AROMA</span><h3>How Do They Taste?</h3></div></div>
     <p>Arabika sering diasosiasikan dengan rentang aroma dan rasa yang luas, termasuk fruity, floral, citrus, caramel, dan chocolate. Pada beberapa lot, acidity dapat terasa lebih ekspresif. Robusta sering memiliki karakter lebih bold, earthy, woody, nutty, dan body yang terasa penuh. Ini adalah kecenderungan umum, bukan aturan bahwa semua kopi dari spesies yang sama akan memiliki rasa serupa.</p>
     <figure class="journal-species-cup-photo"><img src="assets/photos/journal/article08-cup-profiles.webp" alt="Secangkir espresso dengan crema di atas meja kayu" loading="lazy"><figcaption>Pengalaman rasa dipengaruhi spesies, varietas, origin, pengolahan, roasting, dan ekstraksi.</figcaption></figure>
     <div class="journal-species-flavor-grid"><div><b>Arabika</b><ul><li>Profil aroma sering lebih beragam</li><li>Fruity atau floral pada sebagian lot</li><li>Acidity dapat terasa lebih jelas</li></ul></div><div><b>Robusta</b><ul><li>Sering memberi kesan bold dan intens</li><li>Earthy, nutty, atau roasted pada sebagian lot</li><li>Body dapat terasa lebih penuh</li></ul></div></div>
    </section>
    <section class="journal-article-section">
     <div class="journal-section-heading"><span>06</span><div><span class="eyebrow">ROASTING & BREWING</span><h3>How Are They Used?</h3></div></div>
     <p>Arabika banyak dipakai untuk single-origin dan specialty coffee, baik dalam metode filter maupun espresso. Robusta digunakan dalam berbagai produk komersial, kopi instan, dan espresso blend. Namun, Robusta berkualitas juga dapat dinikmati sebagai single origin; hasil akhirnya bergantung pada pemilihan bahan baku dan penanganan yang baik.</p>
     <p>Dalam espresso blend, roaster dapat menggabungkan Arabika dan Robusta untuk mengejar profil tertentu. Arabika mungkin memberi kompleksitas aroma, sementara Robusta dapat menambah intensitas, body, dan karakter crema. Tidak ada rasio campuran universal; komposisi perlu diuji melalui roasting dan cupping.</p>
    </section>
    <section class="journal-article-section">
     <div class="journal-section-heading"><span>07</span><div><span class="eyebrow">FIND YOUR PREFERENCE</span><h3>Choosing the Right Coffee for Your Taste</h3></div></div>
     <p>Jika kamu menyukai eksplorasi rasa yang beragam, cobalah Arabika dari beberapa origin dan proses pascapanen. Jika kamu lebih menyukai karakter yang bold dan body yang penuh, Robusta dapat menjadi pilihan yang menarik. Jika ingin menemukan titik tengah, cobalah blend yang dirancang dengan profil rasa tertentu.</p>
     <p>Cara terbaik untuk memahami perbedaannya adalah mencicipi kedua spesies secara berdampingan. Gunakan dosis, metode, dan parameter seduh yang sebanding, lalu catat aroma, acidity, sweetness, body, flavor, dan aftertaste. Jangan mencari jawaban yang benar — cari karakter yang paling kamu nikmati.</p>
    </section>
    <section class="journal-article-section">
     <div class="journal-section-heading"><span>08</span><div><span class="eyebrow">APPRECIATING BOTH</span><h3>Two Species, One Rich Coffee Culture</h3></div></div>
     <p>Arabika dan Robusta memiliki peran berbeda namun sama-sama penting dalam industri kopi. Keduanya menyediakan pilihan bagi petani, roaster, bisnis, dan konsumen dengan kebutuhan yang beragam. Memahami perbedaan bukan berarti harus mengunggulkan satu spesies, melainkan menghargai karakter dan potensi masing-masing.</p>
     <p>Di Indonesia, keberadaan kedua spesies turut memperkaya keragaman kopi Nusantara. Setiap wilayah, varietas, dan metode pengolahan dapat menghadirkan pengalaman yang berbeda. Semakin kita mengenal karakter bahan baku, semakin mudah kita memilih kopi yang sesuai dengan selera dan cara seduh yang kita sukai.</p>
    </section>
    <div class="journal-species-choice"><span class="eyebrow">THE RIGHT COFFEE FOR YOU</span><h3>Temukan Karakter Kopi yang Kamu Suka</h3><p>Tidak ada pemenang mutlak antara Arabika dan Robusta. Pilih berdasarkan preferensi rasa, pengalaman seduh, dan karakter yang ingin kamu nikmati.</p></div>
    <div class="journal-related"><div class="journal-related-heading"><span class="eyebrow">KEEP EXPLORING</span><h3>More from the Journal.</h3></div>
     <button type="button" class="journal-related-card" onclick="openJournal('coffee-tasting')"><img src="assets/photos/journal/coffee-tasting-hero.webp" alt="Coffee tasting setup" loading="lazy"><span><small>COFFEE EDUCATION</small><b>Understanding Coffee Tasting Notes</b><em>READ STORY →</em></span></button>
     <button type="button" class="journal-related-card" onclick="openJournal('coffee-roasting')"><img src="assets/photos/journal/roasting-hero.webp" alt="Coffee roasting" loading="lazy"><span><small>COFFEE KNOWLEDGE</small><b>The Art of Coffee Roasting</b><em>READ STORY →</em></span></button>
     <button type="button" class="journal-related-card" onclick="openJournal('brew-guide')"><img src="assets/photos/journal/brew-guide-hero.webp" alt="Coffee brewing" loading="lazy"><span><small>BREWING GUIDE</small><b>Finding the Right Brew</b><em>READ STORY →</em></span></button>
    </div>
    <div class="journal-editorial-sources"><b>Further reading</b><a href="https://www.intracen.org/sites/default/files/uploadedFiles/intracenorg/Content/Publications/ITC_Coffee_4th_Report_20210930_web_pages.pdf" target="_blank" rel="noopener">ITC — The Coffee Guide, Fourth Edition ↗</a><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC7353486/" target="_blank" rel="noopener">Foods (2020) — Discrimination of Green Coffee Bean Species ↗</a><a href="https://doi.org/10.3390/beverages5020037" target="_blank" rel="noopener">Beverages (2019) — Caffeine Consumption through Coffee ↗</a></div>
   </div>
  </article>`;
}


function coffeeExtractionArticleMarkup(){
 return `
  <article class="journal-article journal-extraction-article">
   <figure class="journal-cover journal-extraction-cover">
    <img src="assets/photos/journal/article09-extraction-hero.webp" alt="Air panas dituangkan dari kettle ke dalam dripper pour-over saat proses ekstraksi kopi" fetchpriority="high">
    <figcaption>Water meets coffee: extraction is the process that carries soluble compounds from the grounds into the cup.</figcaption>
   </figure>
   <h2 class="journal-article-headline">The Science of Coffee Extraction: How Water Unlocks Flavor</h2>
   <div class="journal-byline"><span class="journal-author-mark">K</span><strong>Kenangan Coffee Editorial</strong><span class="journal-byline-divider">·</span><time datetime="2026-11-27">27 November 2026</time><span class="journal-byline-divider">·</span><span>12–14 min read</span></div>
   <p class="journal-standfirst">Discover how grind size, water temperature, brewing ratio, and time shape every cup. Understand the process behind a balanced brew — one variable at a time.</p>

   <div class="journal-article-copy">
    <div class="journal-extraction-intro">
     <blockquote class="journal-extraction-quote"><span>“</span><p>Ekstraksi adalah jembatan antara biji kopi dan secangkir rasa. Di sinilah air, waktu, dan teknik bertemu untuk membuka karakter terbaik kopi.</p></blockquote>
     <p>Pernahkah kamu menyeduh kopi menggunakan biji yang sama, tetapi mendapatkan rasa yang berbeda pada dua kesempatan? Kadang jawabannya tidak terletak pada kualitas biji, melainkan pada bagaimana kita menyeduhnya. Di balik proses yang terlihat sederhana, air sedang berinteraksi dengan bubuk kopi dan membawa berbagai komponen yang membentuk aroma, rasa, warna, serta tekstur minuman.</p>
    </div>

    <section class="journal-extraction-variable-panel" aria-label="The key brewing variables">
     <span class="eyebrow">THE KEY BREWING VARIABLES</span>
     <div class="journal-extraction-variable-grid">
      <div><span class="journal-extraction-icon">⚙</span><b>Grind Size</b><small>Ukuran partikel: halus, sedang, atau kasar.</small></div>
      <div><span class="journal-extraction-icon">♨</span><b>Water Temperature</b><small>Suhu air memengaruhi perpindahan senyawa.</small></div>
      <div><span class="journal-extraction-icon">⚖</span><b>Brew Ratio</b><small>Perbandingan jumlah kopi dan air.</small></div>
      <div><span class="journal-extraction-icon">◷</span><b>Brew Time</b><small>Durasi kontak air dengan bubuk kopi.</small></div>
     </div>
    </section>

    <section class="journal-article-section" id="extraction-what-is">
     <div class="journal-section-heading"><span>01</span><div><span class="eyebrow">THE FOUNDATION</span><h3>What Is Coffee Extraction?</h3></div></div>
     <p><strong>Coffee extraction</strong> merupakan proses perpindahan komponen yang dapat larut dari bubuk kopi ke dalam air selama penyeduhan. Ketika air bersentuhan dengan partikel kopi, air membasahi permukaan dan memasuki struktur berpori. Sejumlah senyawa kemudian larut dan berpindah ke dalam minuman.</p>
     <p>Komponen yang ikut membentuk karakter seduhan antara lain asam organik, kafein, senyawa hasil reaksi selama roasting, serta berbagai senyawa aromatik. Kombinasi dan konsentrasinya berkontribusi terhadap aroma, flavor, acidity, bitterness, body, dan aftertaste.</p>
     <div class="journal-extraction-compound-grid">
      <div><span>01</span><b>Organic Acids</b><p>Berkontribusi pada persepsi acidity dan keseimbangan rasa.</p></div>
      <div><span>02</span><b>Caffeine</b><p>Senyawa alami kopi yang dapat larut dan berpindah ke minuman.</p></div>
      <div><span>03</span><b>Carbohydrate-derived Compounds</b><p>Berperan dalam pembentukan karakter rasa dan mouthfeel.</p></div>
      <div><span>04</span><b>Volatile Aromatics</b><p>Senyawa volatil berkontribusi terhadap aroma khas kopi.</p></div>
     </div>
     <p>Tujuan ekstraksi bukan sekadar melarutkan sebanyak mungkin komponen. Yang kita cari adalah hasil seduhan dengan karakter yang seimbang dan sesuai dengan bahan baku, metode, serta preferensi penikmatnya.</p>
    </section>

    <section class="journal-article-section" id="extraction-how-it-works">
     <div class="journal-section-heading"><span>02</span><div><span class="eyebrow">FROM GROUNDS TO BREW</span><h3>How Extraction Actually Works</h3></div></div>
     <p>Proses ekstraksi melibatkan beberapa mekanisme yang saling berkaitan. Berikut gambaran sederhana tentang apa yang terjadi ketika air bertemu bubuk kopi.</p>
     <div class="journal-extraction-process" aria-label="Coffee extraction stages">
      <div><span class="journal-process-number">01</span><span class="journal-process-symbol">💧</span><b>Wetting</b><p>Air membasahi permukaan partikel dan memasuki pori-pori bubuk kopi.</p></div>
      <i aria-hidden="true">→</i>
      <div><span class="journal-process-number">02</span><span class="journal-process-symbol">◉</span><b>Dissolution</b><p>Senyawa yang dapat larut mulai berpindah ke dalam air.</p></div>
      <i aria-hidden="true">→</i>
      <div><span class="journal-process-number">03</span><span class="journal-process-symbol">⇢</span><b>Mass Transfer</b><p>Komponen bergerak dari bagian dalam partikel menuju cairan.</p></div>
      <i aria-hidden="true">→</i>
      <div><span class="journal-process-number">04</span><span class="journal-process-symbol">☕</span><b>Separation</b><p>Pada metode filter, cairan terpisah dari sebagian besar ampas kopi.</p></div>
     </div>
     <figure class="journal-extraction-photo journal-extraction-photo-wide"><img src="assets/photos/journal/article09-brewed-coffee.webp" alt="Server kaca berisi kopi hasil seduhan pour-over" loading="lazy"><figcaption>Hasil seduhan adalah gabungan dari banyak interaksi selama air dan bubuk kopi bersentuhan.</figcaption></figure>
     <p>Urutan dan dinamika tersebut berbeda menurut metode penyeduhan. Pada pour over, air mengalir melewati lapisan bubuk kopi. Pada immersion brewing, kopi dan air berada dalam kontak selama periode tertentu sebelum dipisahkan. Pada espresso, air bertekanan melewati coffee bed yang dipadatkan.</p>
    </section>

    <section class="journal-article-section" id="extraction-grind-size">
     <div class="journal-section-heading"><span>03</span><div><span class="eyebrow">PARTICLE SIZE & CONTACT</span><h3>Grind Size: The Foundation of Extraction</h3></div></div>
     <p>Ukuran gilingan menentukan luas permukaan partikel yang bersentuhan dengan air. Dalam kondisi lain yang sebanding, partikel lebih kecil biasanya menyediakan luas permukaan total yang lebih besar sehingga komponen dapat berpindah lebih cepat. Namun, gilingan yang terlalu halus juga dapat memperlambat aliran dan meningkatkan risiko penyumbatan, khususnya pada metode percolation.</p>
     <figure class="journal-extraction-photo journal-extraction-grind-photo"><img src="assets/photos/journal/article09-grind-size.webp" alt="Perbandingan visual bubuk kopi coarse, medium, dan fine" loading="lazy"><figcaption>Coarse, medium, and fine: ukuran gilingan perlu disesuaikan dengan metode dan alat seduh.</figcaption></figure>
     <div class="journal-extraction-grind-grid">
      <div><b>Coarse</b><p>Partikel lebih besar. Sering menjadi titik awal untuk French Press dan sejumlah metode immersion.</p></div>
      <div><b>Medium</b><p>Ukuran menengah. Dapat digunakan pada drip coffee dan beberapa resep pour over.</p></div>
      <div><b>Fine</b><p>Partikel lebih kecil. Umum digunakan untuk espresso, dengan distribusi dan kepadatan gilingan yang perlu dikendalikan.</p></div>
     </div>
     <p>Selain ukuran rata-rata, konsistensi distribusi partikel juga penting. Grinder yang menghasilkan banyak fines dapat memengaruhi aliran air dan membuat ekstraksi lebih sulit diprediksi. Karena itu, gunakan rekomendasi ukuran sebagai titik awal, lalu sesuaikan berdasarkan rasa dan perilaku aliran.</p>
    </section>

    <section class="journal-article-section journal-extraction-feature" id="extraction-water">
     <figure class="journal-extraction-photo"><img src="assets/photos/journal/article09-water-temperature.webp" alt="Kettle gooseneck menuangkan air panas ke dripper kopi dengan indikator suhu" loading="lazy"><figcaption>Suhu air adalah salah satu variabel yang perlu dijaga konsisten selama eksperimen seduh.</figcaption></figure>
     <div><div class="journal-section-heading"><span>04</span><div><span class="eyebrow">HEAT & MINERALS</span><h3>Water Temperature and Water Quality</h3></div></div>
      <p>Temperatur memengaruhi kecepatan pelarutan dan perpindahan berbagai komponen dari kopi ke air. Banyak resep manual brew dimulai pada kisaran sekitar 90–96°C, tetapi angka ini bukan aturan universal. Jenis kopi, tingkat sangrai, ukuran gilingan, metode, dan preferensi rasa dapat memerlukan penyesuaian.</p>
      <p>Kualitas air juga penting. Mineral seperti magnesium dan kalsium, serta alkalinitas air, dapat memengaruhi ekstraksi dan bagaimana acidity dirasakan. Air sebaiknya bersih, aman diminum, tidak memiliki aroma mengganggu, dan mempunyai komposisi mineral yang sesuai.</p>
      <p>Ketika bereksperimen, pertahankan jenis air yang sama agar perubahan rasa lebih mudah dikaitkan dengan variabel yang sedang diuji.</p>
     </div>
    </section>

    <section class="journal-article-section" id="extraction-ratio-time">
     <div class="journal-section-heading"><span>05</span><div><span class="eyebrow">RECIPE CONTROL</span><h3>Brewing Ratio and Extraction Time</h3></div></div>
     <p><strong>Brew ratio</strong> adalah perbandingan berat kopi dan air. Rasio 1:15 berarti setiap 1 gram kopi digunakan bersama 15 gram air. Rasio yang lebih kecil umumnya menghasilkan minuman lebih pekat, sedangkan rasio lebih besar cenderung menghasilkan minuman lebih encer. Ini terutama mengubah strength atau konsentrasi; bukan ukuran langsung dari extraction yield.</p>
     <p><strong>Extraction time</strong> menggambarkan durasi kontak air dengan bubuk kopi. Waktu yang terlalu singkat atau terlalu lama dapat mengubah hasil, tetapi waktu tidak boleh dibaca sendirian. Ukuran gilingan, laju aliran, suhu, dan distribusi air ikut menentukan proses.</p>
     <div class="journal-extraction-ratio-cards">
      <div><span class="journal-extraction-icon">⚖</span><b>Starting brew ratio</b><strong>1 : 15</strong><small>Contoh: 15 g kopi dengan 225 g air.</small></div>
      <div><span class="journal-extraction-icon">◷</span><b>Starting brew time</b><strong>2:30–3:00</strong><small>Contoh rentang untuk satu resep pour over; sesuaikan dengan alat dan gilingan.</small></div>
     </div>
    </section>

    <section class="journal-article-section" id="extraction-tds-yield">
     <div class="journal-section-heading"><span>06</span><div><span class="eyebrow">MEASURE THE BREW</span><h3>Understanding TDS and Extraction Yield</h3></div></div>
     <p>Dalam evaluasi kopi, dua istilah yang sering digunakan adalah <strong>Total Dissolved Solids (TDS)</strong> dan <strong>extraction yield</strong>. Keduanya berhubungan, tetapi menjelaskan hal yang berbeda.</p>
     <div class="journal-extraction-metric-grid">
      <div><span class="eyebrow">TDS</span><h4>Strength of the Brew</h4><p>TDS menunjukkan persentase padatan terlarut di dalam minuman. Nilai yang lebih tinggi umumnya berarti seduhan lebih pekat.</p></div>
      <div><span class="eyebrow">EXTRACTION YIELD</span><h4>How Much Was Extracted</h4><p>Extraction yield memperkirakan persentase massa kopi kering yang berpindah ke dalam hasil seduhan.</p></div>
     </div>
     <figure class="journal-extraction-photo journal-extraction-refractometer"><img src="assets/photos/journal/article09-refractometer.webp" alt="Coffee refractometer digunakan untuk mengukur konsentrasi seduhan" loading="lazy"><figcaption>Refractometer membantu mengukur TDS; hasilnya dapat digunakan untuk memperkirakan extraction yield bersama data massa.</figcaption></figure>
     <h4>A simple extraction yield calculation</h4>
     <p>Salah satu pendekatan perhitungan menggunakan massa minuman dan TDS:</p>
     <div class="journal-extraction-formula"><strong>Extraction Yield (%) = (Brew Mass × TDS as decimal) ÷ Coffee Dose × 100</strong></div>
     <p>Contoh: dosis kopi 15 g, massa minuman 225 g, dan TDS 1,25% (0,0125).</p>
     <div class="journal-extraction-calculation"><span>(225 × 0,0125) ÷ 15 × 100</span><strong>= 18,75%</strong></div>
     <p>TDS dan extraction yield membantu membandingkan resep secara lebih terukur. Namun, angka tidak menggantikan penilaian rasa. Rentang yang sering dikutip dalam materi klasik Coffee Brewing Control Chart dapat menjadi referensi pembelajaran, bukan target wajib untuk semua kopi dan metode.</p>
    </section>

    <section class="journal-article-section" id="extraction-balance">
     <div class="journal-section-heading"><span>07</span><div><span class="eyebrow">TASTE & TROUBLESHOOT</span><h3>Under-Extraction vs Over-Extraction</h3></div></div>
     <p>Under-extraction dan over-extraction merupakan istilah praktis untuk menggambarkan hasil ekstraksi yang terlalu rendah atau terlalu tinggi dibandingkan target dan konteks seduhan. Karakter rasa dapat memberi petunjuk, tetapi diagnosis tidak dapat didasarkan pada satu sensasi saja.</p>
     <figure class="journal-extraction-photo journal-extraction-cups"><img src="assets/photos/journal/article09-under-over-cups.webp" alt="Dua cangkir kopi dengan hasil seduhan yang berbeda sebagai ilustrasi perbandingan ekstraksi" loading="lazy"><figcaption>Perbandingan visual untuk diskusi rasa; warna saja tidak dapat memastikan tingkat ekstraksi.</figcaption></figure>
     <div class="journal-extraction-compare-grid">
      <div class="is-under"><span class="eyebrow">UNDER-EXTRACTION</span><h4>Ekstraksi kurang berkembang</h4><ul><li>Rasa dapat terasa tajam atau kurang seimbang.</li><li>Body mungkin terasa tipis.</li><li>Sweetness dan aftertaste dapat kurang berkembang.</li></ul><b>What to try</b><p>Giling sedikit lebih halus, tambah kontak secara terukur, atau periksa distribusi air.</p></div>
      <div class="is-over"><span class="eyebrow">OVER-EXTRACTION</span><h4>Ekstraksi melewati target</h4><ul><li>Bitterness atau sensasi kering dapat terasa dominan.</li><li>Rasa dapat kehilangan keseimbangan.</li><li>Aliran yang lambat bisa menjadi salah satu petunjuk, bukan bukti tunggal.</li></ul><b>What to try</b><p>Giling sedikit lebih kasar, kurangi waktu kontak, atau periksa aliran dan fines.</p></div>
     </div>
     <p>Bitterness, acidity, dan astringency juga dipengaruhi origin, varietas, roasting, air, dan teknik penyeduhan. Pada sebagian metode, distribusi air yang tidak merata bahkan dapat membuat sebagian coffee bed terekstraksi berbeda dari bagian lainnya.</p>
    </section>

    <section class="journal-article-section" id="extraction-dialing-in">
     <div class="journal-section-heading"><span>08</span><div><span class="eyebrow">PRACTICE & REFINE</span><h3>Finding the Perfect Balance: The Art of Dialing In</h3></div></div>
     <p><em>Dialing in</em> adalah proses menyesuaikan resep agar cocok dengan biji kopi, alat, dan rasa yang ingin dicapai. Mulailah dengan resep dasar yang dapat diulang, cicipi hasilnya, lalu ubah satu variabel pada satu waktu.</p>
     <div class="journal-extraction-recipe-grid">
      <div><span class="eyebrow">A STARTING RECIPE · POUR OVER</span><h4>Build a Baseline</h4><table><tbody><tr><th>Coffee dose</th><td>15 g</td></tr><tr><th>Water</th><td>225 g (1:15)</td></tr><tr><th>Temperature</th><td>92–94°C</td></tr><tr><th>Grind</th><td>Medium-fine</td></tr><tr><th>Target time</th><td>2:30–3:00</td></tr></tbody></table><p>Ini contoh titik awal, bukan standar universal. Sesuaikan berdasarkan dripper, filter, grinder, biji, dan preferensi.</p></div>
      <div><span class="eyebrow">A SIMPLE DIAL-IN METHOD</span><h4>Change One Variable</h4><ol><li>Catat resep awal dan waktu seduh.</li><li>Rasakan acidity, sweetness, body, dan aftertaste.</li><li>Ubah satu hal, misalnya grind size.</li><li>Seduh kembali dengan faktor lain tetap.</li><li>Bandingkan dan catat hasilnya.</li></ol></div>
     </div>
     <p>Catatan penyeduhan membantu melihat pola dari waktu ke waktu. Kamu dapat mencatat origin, processing, roast level, ukuran gilingan, air, rasio, waktu, serta hasil rasa. Dengan begitu, eksperimen menjadi proses belajar yang lebih konsisten.</p>
     <div class="journal-extraction-conclusion"><span class="eyebrow">THE KENANGAN NOTE</span><h3>Understand the Process. Discover the Flavor.</h3><p>Tidak ada satu resep yang selalu benar untuk semua kopi. Pahami prosesnya, kenali karakter bijinya, dan biarkan setiap variabel bekerja bersama untuk menemukan rasa terbaik.</p></div>
    </section>

    <div class="journal-editorial-sources"><b>Further reading & scientific references</b>
     <a href="https://www.sciencedirect.com/science/article/pii/S0924224419305692" target="_blank" rel="noopener">Córdoba et al. (2020) — Coffee extraction: parameters and influence on brew characteristics ↗</a>
     <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC10418593/" target="_blank" rel="noopener">Schmieder et al. (2023) — Flow rate, particle size, temperature and espresso extraction kinetics ↗</a>
     <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC7536440/" target="_blank" rel="noopener">Brew temperature at fixed strength and extraction — sensory profile of drip coffee ↗</a>
     <a href="https://sca.coffee/research/protocols-best-practices" target="_blank" rel="noopener">Specialty Coffee Association — Coffee brewing resources and protocols ↗</a>
    </div>
    <div class="journal-related"><div class="journal-related-heading"><span class="eyebrow">KEEP EXPLORING</span><h3>More from the Journal.</h3></div>
     <button type="button" class="journal-related-card" onclick="openJournal('brew-guide')"><img src="assets/photos/journal/brew-guide-hero.webp" alt="Coffee brewing equipment" loading="lazy"><span><small>BREWING GUIDE</small><b>Finding the Right Brew for Your Bean</b><em>READ STORY →</em></span></button>
     <button type="button" class="journal-related-card" onclick="openJournal('coffee-tasting')"><img src="assets/photos/journal/coffee-tasting-hero.webp" alt="Coffee tasting session" loading="lazy"><span><small>COFFEE EDUCATION</small><b>Understanding Coffee Tasting Notes</b><em>READ STORY →</em></span></button>
     <button type="button" class="journal-related-card" onclick="openJournal('coffee-roasting')"><img src="assets/photos/journal/roasting-hero.webp" alt="Coffee beans inside a roaster" loading="lazy"><span><small>COFFEE KNOWLEDGE</small><b>The Art of Roasting</b><em>READ STORY →</em></span></button>
    </div>
   </div>
  </article>`;
}

const JOURNAL_SERIES_ARTICLES = {"specialty-coffee":{"num":10,"key":"specialty-coffee","eyebrow":"SPECIALTY COFFEE","title":"Specialty Coffee Explained: What Makes a Coffee Special?","readtime":"11 MIN READ","tagline":"Beyond a score or a label, discover the people, qualities, and choices that give a coffee its distinctive value.","quote":"Kopi spesial bukan hanya tentang angka di atas kertas. Nilainya tumbuh dari kualitas, cerita, transparansi, dan pengalaman yang bermakna.","intro":"Istilah specialty coffee sering muncul pada kemasan, menu kedai, dan percakapan para pencinta kopi. Namun, apa sebenarnya yang membuat sebuah kopi disebut specialty? Apakah jawabannya hanya skor cupping, harga yang tinggi, atau asal yang terkenal? Dalam pendekatan modern, kopi spesial lebih luas daripada satu angka. Karakter sensorik, kondisi fisik, informasi asal-usul, cara produksi, dan pengalaman yang dirasakan pasar dapat bersama-sama membentuk nilai sebuah kopi. Artikel ini mengajak pembaca memahami specialty coffee tanpa menganggapnya sebagai label eksklusif yang otomatis menjamin setiap cangkir terasa sempurna.","sections":[["01","What Does Specialty Coffee Mean?","SPECIALTY, DEFINED","Specialty coffee adalah kopi atau pengalaman kopi yang dikenali karena atribut khasnya dan memiliki nilai tambah yang berarti di pasar. Definisi ini menempatkan perhatian pada apa yang membuat suatu kopi berbeda dan bermakna bagi orang yang menghasilkannya maupun menikmatinya. Karena selera dan pasar dapat berbeda, “special” tidak selalu berarti satu profil rasa yang sama untuk semua orang.","SCA menjelaskan specialty sebagai pengakuan atas atribut yang khas, bukan sekadar angka tunggal. Karena itu, asal, produksi, relasi dengan roaster, keberlanjutan, dan pengalaman konsumen dapat ikut membentuk cara sebuah kopi dinilai.","Jangan menyamakan specialty dengan harga mahal, kemasan mewah, atau rasa yang harus fruity. Mulailah dengan menanyakan atribut apa yang membuat lot tersebut menarik dan apakah informasi pendukungnya jelas."],["02","The Journey of Quality","FROM FARM TO GREEN BEAN","Kualitas mulai dibangun sejak tanaman dirawat dan buah dipanen. Kematangan buah, kebersihan pemetikan, proses pascapanen, pengeringan, penyimpanan, dan transportasi dapat memengaruhi kondisi green coffee. Setiap tahap memberi kesempatan untuk menjaga mutu atau justru memperkenalkan cacat.","Setelah panen, kopi perlu diproses sesuai metode yang dipilih, dikeringkan secara terkendali, lalu disortir dan disimpan dengan baik. Ketelitian di hulu membantu roaster menerima bahan baku yang lebih konsisten dan dapat dievaluasi.","Ketika membaca deskripsi kopi, perhatikan apakah informasi proses dan lot dijelaskan dengan konkret. Informasi yang jelas lebih berguna daripada klaim “premium” tanpa konteks."],["03","Origin and Traceability","KNOW WHERE IT COMES FROM","Origin dapat merujuk pada negara, pulau, wilayah, koperasi, stasiun pengolahan, kebun, atau lot tertentu. Semakin spesifik informasi asal yang dapat diverifikasi, semakin mudah pembeli memahami konteks produksi. Namun, nama daerah tidak menjamin satu rasa yang seragam: iklim, varietas, proses, panen, dan roasting tetap berperan.","Traceability membantu menghubungkan kopi dengan pihak serta tahap yang dilalui. Informasi seperti nama produsen atau kelompok, wilayah, varietas, metode proses, dan identitas lot dapat memperjelas cerita produk.","Gunakan origin sebagai titik awal eksplorasi, bukan stereotip rasa. Bandingkan beberapa lot dari wilayah sama untuk melihat variasi yang sebenarnya."],["04","Sensory Quality Beyond One Score","TASTE WITH CONTEXT","Penilaian sensorik membantu menggambarkan aroma, flavor, tekstur, acidity, sweetness, dan aftertaste. Namun, persepsi kualitas juga dipengaruhi tujuan penggunaan serta preferensi pasar. Kopi yang disukai untuk espresso susu belum tentu dinilai sama dengan kopi yang dicari untuk filter ringan.","Kerangka Coffee Value Assessment SCA memisahkan penilaian fisik, deskriptif, afektif, dan ekstrinsik. Pendekatan ini memberi gambaran yang lebih lengkap daripada hanya mengandalkan satu skor cupping.","Saat mencicipi, tulis apa yang benar-benar dirasakan. Pisahkan deskripsi sensorik dari penilaian pribadi seperti “saya suka” atau “bukan gaya saya”."],["05","Processing and Roasting Choices","CRAFTING THE CUP","Natural, Washed, Honey, dan berbagai proses lain memengaruhi bagaimana buah dan biji ditangani setelah panen. Roasting kemudian mengembangkan aroma dan rasa melalui perubahan kimia selama pemanasan. Keduanya berkontribusi pada identitas kopi, tetapi tidak bekerja sendiri.","Roaster perlu memahami kondisi green bean sebelum menentukan profil sangrai. Profil yang baik adalah hasil percobaan, pencatatan, dan cupping, bukan resep universal untuk semua origin.","Cobalah membandingkan kopi dari origin serupa dengan proses berbeda, lalu bandingkan pula tingkat roasting. Cara ini membantu melihat bagaimana keputusan produksi mengubah pengalaman cangkir."],["06","How Coffee Is Evaluated","A MORE COMPLETE PICTURE","Evaluasi kopi dapat mencakup pemeriksaan ukuran, warna, kadar air, serta defect pada biji hijau. Setelah itu, cupping digunakan untuk mengamati fragrance, aroma, flavor, aftertaste, acidity, sweetness, dan mouthfeel. Informasi seperti sertifikasi, proses, serta traceability dapat melengkapi penilaian.","Tidak semua evaluasi harus dilakukan oleh konsumen. Namun, memahami bahwa kualitas mempunyai beberapa dimensi membantu pembaca menafsirkan informasi produk secara lebih bijak.","Cari roaster yang menjelaskan informasi kopi secara transparan dan tidak menyederhanakan mutu menjadi satu klaim yang tidak dapat diperiksa."],["07","Choosing a Specialty Coffee","BUY FOR YOUR OWN TASTE","Memilih specialty coffee sebaiknya dimulai dari selera dan cara minum. Apakah kamu menyukai kopi yang cerah dan ringan, karakter cokelat yang nyaman, atau kopi yang cocok dipadukan dengan susu? Informasi proses, roast level, dan rekomendasi seduh dapat membantu mempersempit pilihan.","Mulailah dengan satu kemasan kecil, catat resep yang digunakan, lalu simpan kesan rasa. Pengalaman tersebut akan lebih berguna daripada membeli hanya karena suatu origin sedang populer.","Perhatikan roast date, informasi lot, deskripsi rasa, dan petunjuk penyimpanan. Jika tersedia, tanyakan kepada roaster mengenai metode seduh yang disarankan."],["08","Specialty Coffee as a Shared Experience","VALUE BEYOND THE CUP","Nilai specialty coffee juga dapat muncul dari hubungan jangka panjang antara petani, koperasi, roaster, barista, dan konsumen. Informasi yang jujur membuat cerita produk lebih mudah dipahami, sementara umpan balik pelanggan dapat membantu pelaku usaha belajar.","Pada akhirnya, specialty bukan klub tertutup atau daftar istilah rumit. Ia adalah cara untuk memberi perhatian pada karakter kopi, orang yang memproduksinya, dan proses yang membuatnya berbeda.","Stay curious. Taste carefully. Ask better questions. Dengan cara itu, setiap pembelian bisa menjadi kesempatan untuk belajar lebih banyak tentang kopi."]],"sources":[["Specialty Coffee Association — What Is Specialty Coffee?","https://sca.coffee/what-is-specialty-coffee"],["Specialty Coffee Association — Coffee Value Assessment","https://sca.coffee/value-assessment/"],["International Trade Centre — The Coffee Guide, Fourth Edition","https://www.intracen.org/sites/default/files/uploadedFiles/intracenorg/Content/Publications/ITC_Coffee_4th_Report_20210930_web_pages.pdf"]]},"espresso-101":{"num":11,"key":"espresso-101","eyebrow":"ESPRESSO GUIDE","title":"Espresso 101: Understanding the Foundation of Modern Coffee","readtime":"12 MIN READ","tagline":"From the coffee puck to the final shot, learn the variables, technique, and sensory cues behind espresso.","quote":"Espresso adalah percakapan singkat antara kopi, air, tekanan, dan ketelitian barista.","intro":"Espresso sering menjadi dasar banyak minuman di kedai kopi: diminum langsung, dipadukan dengan susu, atau digunakan sebagai fondasi minuman lain. Di balik porsinya yang kecil terdapat proses ekstraksi yang padat dan sensitif terhadap perubahan. Dosis, ukuran gilingan, distribusi bubuk, rasio hasil, temperatur, tekanan, dan waktu saling memengaruhi. Memahami fondasi espresso membantu barista bekerja lebih konsisten dan membantu penikmat kopi mengerti mengapa shot yang sama dapat terasa berbeda dari hari ke hari.","sections":[["01","What Is Espresso?","A CONCENTRATED BREW","Espresso adalah minuman kopi yang dibuat dengan mengalirkan air panas melalui bubuk kopi yang dipadatkan dalam portafilter menggunakan mesin bertekanan. Hasilnya berupa minuman dengan konsentrasi relatif tinggi, tekstur khas, dan lapisan crema yang terbentuk dari gas serta komponen kopi.","Espresso bukan sekadar kopi yang lebih pahit atau lebih kuat. Ia adalah metode penyeduhan dengan karakter aliran, waktu, dan rasio yang berbeda dari filter coffee.","Kenali espresso melalui berat kopi masuk (dose) dan berat minuman keluar (yield), bukan hanya ukuran volume crema."],["02","The Espresso Variables","CONTROL THE RECIPE","Parameter utama meliputi dose, yield, grind size, waktu, temperatur, tekanan, dan distribusi air pada coffee puck. Mengubah satu parameter dapat memengaruhi parameter lain. Karena itu, espresso perlu diatur melalui percobaan terukur.","Rasio brew membantu menjelaskan hubungan massa kopi dan hasil minuman. Misalnya, 18 gram kopi menghasilkan 36 gram espresso berarti rasio 1:2. Ini contoh titik awal, bukan aturan untuk semua biji.","Catat dose dan yield dengan timbangan. Setelah itu amati waktu serta rasa agar perubahan resep dapat dibandingkan secara konsisten."],["03","Grind, Dose, and Distribution","PREPARING THE PUCK","Ukuran gilingan memengaruhi hambatan aliran air dan kecepatan ekstraksi. Distribusi bubuk yang tidak merata atau gumpalan dapat menciptakan jalur aliran yang tidak seimbang. Dosis harus sesuai kapasitas basket agar coffee bed dapat dipersiapkan secara tepat.","Teknik seperti meratakan bubuk, memecah gumpalan, dan tamping yang rata membantu mengurangi variasi. Tujuannya bukan menekan sekuat mungkin, melainkan membuat permukaan puck rata dan konsisten.","Jika shot mengalir tidak stabil, periksa grinder, distribusi, basket, kebersihan shower screen, dan kondisi kopi sebelum mengubah semua parameter."],["04","Pressure, Flow, and Extraction","WHAT THE MACHINE DOES","Pompa mesin menyediakan tekanan untuk mendorong air melewati coffee puck. Tekanan bukan satu-satunya penentu kualitas: flow rate, resistansi puck, temperatur, dan ukuran partikel ikut memengaruhi proses.","Mesin espresso modern dapat memiliki fitur pre-infusion atau pengaturan tekanan. Fitur tersebut memberi peluang mengatur pembasahan awal dan profil aliran, tetapi tidak otomatis memperbaiki resep yang tidak seimbang.","Pahami kemampuan mesin yang digunakan dan ikuti panduan pabrikan. Gunakan perubahan tekanan sebagai variabel lanjutan setelah resep dasar konsisten."],["05","Reading an Espresso Shot","TIME, YIELD, AND TASTE","Waktu shot dapat menjadi petunjuk untuk membaca aliran, tetapi angka waktu tidak cukup untuk menilai rasa. Catat berapa gram kopi digunakan, berapa gram minuman dihasilkan, dan berapa lama proses berlangsung.","Amati juga warna aliran, kestabilan, aroma, serta rasa. Dua shot dengan waktu sama dapat memiliki hasil berbeda karena distribusi air, biji, dan grind distribution tidak identik.","Gunakan catatan seperti “18 g in, 36 g out, 28 s” lalu tulis hasil sensorik: sweetness, acidity, bitterness, body, dan aftertaste."],["06","Tasting and Troubleshooting","LEARN FROM THE CUP","Shot yang terasa terlalu tajam, tipis, pahit, atau kering perlu dievaluasi secara menyeluruh. Karakter tersebut dapat berasal dari ekstraksi, roasting, origin, air, atau kondisi alat. Jangan langsung menganggap satu rasa membuktikan under- atau over-extraction.","Cobalah perubahan kecil dan satu per satu. Jika yield terlalu besar untuk preferensi, sesuaikan rasio. Jika aliran terlalu cepat, periksa grind size dan distribusi. Jika aliran tersendat, periksa grind terlalu halus dan kondisi puck.","Buat satu perubahan, seduh ulang, dan bandingkan. Proses ini lebih informatif daripada mengganti banyak variabel sekaligus."],["07","Espresso Beyond the Straight Shot","THE BASE OF COFFEE DRINKS","Espresso dapat dinikmati sendiri atau menjadi dasar minuman seperti Americano, cappuccino, latte, dan flat white. Perbandingan espresso, air, dan susu menghasilkan pengalaman rasa serta tekstur yang berbeda.","Minuman berbasis espresso membutuhkan keseimbangan. Shot yang terlalu dominan atau terlalu ringan dapat mengubah hasil akhir ketika dicampur susu atau air.","Pilih resep espresso yang sesuai dengan minuman tujuan. Shot untuk diminum langsung belum tentu menjadi pilihan terbaik untuk latte."],["08","Dialing In with Consistency","A BARISTA’S DAILY PRACTICE","Dialing in adalah rutinitas menyesuaikan resep terhadap kopi, grinder, mesin, dan kondisi kerja hari itu. Perubahan suhu ruang, kelembapan, usia kopi setelah roasting, dan pergantian lot dapat memengaruhi hasil.","Mulailah dari baseline, timbang dose dan yield, catat waktu, lalu cicipi. Ubah grind sedikit demi sedikit dan dokumentasikan hasilnya agar seluruh tim dapat mengikuti pendekatan yang sama.","Espresso yang baik bukan satu angka sakti. Ia adalah hasil observasi, konsistensi, dan penyesuaian berdasarkan rasa."]],"sources":[["SCA — Defining the Ever-Changing Espresso","https://sca.coffee/sca-news/25-magazine/issue-3/defining-ever-changing-espresso-25-magazine-issue-3-zyx36"],["Characterization of the Aroma Profile and Main Key Odorants of Espresso Coffee","https://pmc.ncbi.nlm.nih.gov/articles/PMC8270317/"],["Schmieder et al. — Flow Rate, Particle Size, Temperature and Espresso Extraction Kinetics","https://pmc.ncbi.nlm.nih.gov/articles/PMC10418593/"]]},"milk-latte-art":{"num":12,"key":"milk-latte-art","eyebrow":"MILK & LATTE ART","title":"Milk and Latte Art: The Craft Behind a Silky Cup","readtime":"11 MIN READ","tagline":"From steamed milk to flowing patterns, explore texture, temperature, technique, and the art of presentation.","quote":"Latte art dimulai jauh sebelum pola terbentuk: semuanya berawal dari tekstur susu yang tepat.","intro":"Latte art sering menjadi detail yang paling mudah dikenali pada cappuccino atau latte. Sebuah rosetta, tulip, atau heart terlihat seperti hasil gerakan tangan yang indah, tetapi dasar utamanya adalah tekstur susu. Barista perlu menciptakan microfoam yang halus, mengatur temperatur, menyatukan foam dengan cairan, lalu menuangkannya dengan kontrol. Artikel ini membahas hubungan susu dan kopi, dasar pembentukan foam, teknik steaming, serta langkah awal membuat latte art tanpa menganggap pola sebagai satu-satunya ukuran minuman yang baik.","sections":[["01","Milk Meets Espresso","BALANCING TWO INGREDIENTS","Susu menambahkan sweetness, body, dan tekstur pada espresso. Ketika dipadukan, susu dapat melembutkan persepsi bitterness dan acidity, sementara espresso memberi struktur rasa agar minuman tidak terasa seperti susu biasa.","Proporsi susu, ukuran cangkir, dan karakter shot memengaruhi hasil akhir. Susu yang terlalu dominan dapat menutupi karakter espresso, sedangkan shot yang terlalu kuat bisa mendominasi minuman.","Mulai dengan espresso yang seimbang dan pilih volume susu sesuai ukuran minuman yang ingin dibuat."],["02","The Science of Milk Foam","PROTEINS AND AIR","Foam susu terbentuk ketika udara dimasukkan dan gelembung distabilkan oleh komponen susu, terutama protein. Lemak, protein, mineral, perlakuan panas, dan suhu dapat memengaruhi kemampuan susu membentuk serta mempertahankan foam.","Susu yang terlalu banyak gelembung besar akan menghasilkan tekstur kering dan mudah terpisah. Microfoam yang baik memiliki gelembung sangat kecil dan tampak mengilap seperti cat basah.","Perhatikan tekstur dan aliran susu, bukan hanya tinggi busa. Tujuannya adalah foam yang menyatu dengan cairan."],["03","Steaming: Introduce and Texture","TWO PHASES","Pada awal steaming, ujung steam wand memasukkan udara secara terkendali. Setelah volume dan tekstur awal terbentuk, posisi wand membantu menciptakan pusaran untuk memecah gelembung besar dan menyatukan foam.","Posisi wand, kedalaman ujung, sudut pitcher, dan jumlah susu memengaruhi hasil. Teknik perlu disesuaikan dengan kekuatan mesin serta bentuk pitcher.","Gunakan susu dingin dan pitcher yang bersih. Hindari memasukkan udara terlalu lama karena foam dapat menjadi terlalu tebal."],["04","Temperature and Texture","HEAT WITH CONTROL","Pemanasan mengubah sifat susu dan memengaruhi rasa serta kestabilan foam. Suhu terlalu tinggi dapat menghasilkan rasa matang berlebihan dan membuat tekstur kurang nyaman. Rekomendasi suhu bergantung pada jenis susu, minuman, dan preferensi.","Barista dapat menggunakan termometer saat belajar agar memiliki referensi. Seiring pengalaman, sentuhan tangan pada pitcher dapat menjadi pelengkap, bukan satu-satunya ukuran.","Latih proses dengan target temperatur yang konsisten dan ikuti rekomendasi keamanan serta penyimpanan susu."],["05","Pouring Fundamentals","THE FLOW OF MILK","Setelah steaming, putar pitcher secara perlahan untuk menjaga foam dan cairan tetap tercampur. Saat menuang dari ketinggian, susu masuk ke dalam espresso; ketika pitcher didekatkan ke permukaan, foam lebih mudah membentuk pola.","Kecepatan aliran, sudut cangkir, posisi pitcher, serta ketebalan crema memengaruhi kontras pola. Gerakan yang terlalu cepat atau pitcher yang terlalu jauh dapat membuat bentuk sulit dikendalikan.","Mulai dengan heart sederhana. Kuasai aliran dan posisi sebelum mencoba pola yang lebih kompleks."],["06","From Heart to Rosetta","BUILDING PATTERNS","Heart biasanya dibuat dengan menuangkan aliran stabil ke tengah cangkir lalu menarik pitcher ke depan melalui pusat pola. Rosetta membutuhkan gerakan goyang kecil sambil menggeser pitcher, kemudian ditutup dengan tarikan garis.","Tulip dibuat dari beberapa lapisan pour yang ditumpuk. Setiap pola mengandalkan tekstur foam yang seragam dan gerakan yang terkontrol.","Latih satu pola selama beberapa sesi. Catat apa yang berubah ketika pitcher lebih dekat, aliran lebih cepat, atau sudut cangkir berbeda."],["07","Alternative Milks","DIFFERENT COMPOSITIONS, DIFFERENT BEHAVIOUR","Minuman oat, soy, almond, dan alternatif nabati lainnya memiliki komposisi yang berbeda. Protein, lemak, gula, stabilizer, serta formulasi produk memengaruhi kemampuan steaming dan rasa.","Produk yang diformulasikan khusus untuk barista sering dirancang agar lebih mudah menghasilkan foam, tetapi hasilnya tetap berbeda antar-merek dan jenis minuman.","Gunakan produk yang sesuai untuk kopi dan uji temperatur serta teknik secara terpisah. Jangan menganggap satu teknik berlaku untuk semua susu."],["08","A Better Latte Starts Before the Pour","CRAFT AND CARE","Latte art yang konsisten membutuhkan espresso yang baik, susu segar yang ditangani dengan aman, pitcher bersih, dan steam wand yang dirawat. Kebersihan peralatan sangat penting karena susu mudah meninggalkan residu.","Susu yang sudah dipanaskan tidak sebaiknya dipanaskan ulang berkali-kali. Buang sisa sesuai prosedur kedai, bersihkan wand segera, dan jaga rantai dingin bahan baku.","Prioritaskan rasa dan tekstur. Pola yang cantik merupakan bonus dari proses yang rapi dan konsisten."]],"sources":[["PubMed — Functionality of bovine milk proteins and factors in foaming properties of milk: a review","https://pubmed.ncbi.nlm.nih.gov/33527840/"],["Wiley — Foaming properties of milk: influence of composition and processing","https://onlinelibrary.wiley.com/doi/10.1111/j.1471-0307.2010.00629.x"]]},"coffee-fermentation":{"num":13,"key":"coffee-fermentation","eyebrow":"PROCESSING SCIENCE","title":"Coffee Fermentation: The Science Behind Experimental Processing","readtime":"12 MIN READ","tagline":"Explore microorganisms, oxygen, time, and careful process control behind distinctive coffee profiles.","quote":"Fermentasi bukan sekadar membiarkan kopi berubah. Ia adalah proses biologis yang perlu dipahami dan dikendalikan.","intro":"Fermentasi telah lama menjadi bagian dari pascapanen kopi, meskipun sering baru mendapat perhatian besar ketika muncul istilah anaerobic, carbonic maceration, atau inoculated fermentation pada kemasan. Di dalam proses pascapanen, mikroorganisme dan enzim berinteraksi dengan buah serta mucilage, sementara suhu, waktu, oksigen, dan kebersihan memengaruhi jalannya proses. Memahami fermentasi membantu pembaca melihat perbedaan antara tradisi pengolahan, eksperimen terkontrol, dan klaim pemasaran yang belum tentu didukung bukti.","sections":[["01","Why Fermentation Matters","A NATURAL PART OF PROCESSING","Fermentasi dapat terjadi selama pengolahan kopi ketika mikroorganisme memanfaatkan komponen pada buah dan mucilage. Proses ini dapat membantu menguraikan lapisan mucilage pada metode tertentu dan memengaruhi prekursor senyawa yang berkontribusi pada karakter setelah roasting.","Fermentasi bukan tahapan yang selalu sama di setiap metode. Pada Natural, buah mengering utuh; pada Washed, mucilage dapat difermentasi atau dihilangkan secara mekanis; pada proses eksperimental, kondisi tertentu sengaja dikendalikan.","Pahami metode proses secara spesifik. Istilah fermentasi saja belum menjelaskan seluruh langkah yang dilakukan produsen."],["02","Microorganisms at Work","YEASTS AND BACTERIA","Ragi, bakteri asam laktat, dan mikroorganisme lain dapat hadir selama pascapanen. Aktivitasnya dipengaruhi ketersediaan gula, pH, suhu, oksigen, kebersihan, dan kondisi bahan. Komunitas mikroba dapat berubah seiring proses berlangsung.","Sebagian penelitian mengevaluasi inokulasi mikroba terpilih untuk meningkatkan konsistensi atau mengarahkan karakter tertentu. Namun, hubungan antara mikroba, metabolit, roasting, dan rasa akhir tidak selalu sederhana.","Hindari klaim bahwa satu mikroorganisme selalu menghasilkan satu rasa. Hasil bergantung pada keseluruhan kondisi proses."],["03","Aerobic and Anaerobic Conditions","OXYGEN CHANGES THE PROCESS","Istilah aerobic mengacu pada kondisi dengan oksigen tersedia, sedangkan anaerobic menggambarkan kondisi dengan oksigen sangat terbatas. Dalam praktik kopi, tangki tertutup dapat mengubah komposisi gas dan lingkungan fermentasi, tetapi wadah tertutup tidak otomatis berarti seluruh proses benar-benar anaerob.","Carbonic maceration dan proses berbasis gas memiliki protokol serta tujuan tertentu. Produsen dapat memantau tekanan, suhu, waktu, dan karakter buah selama proses berlangsung.","Periksa deskripsi produsen. Istilah proses eksperimental sebaiknya disertai informasi tentang metode, kondisi, dan bahan yang digunakan."],["04","Time, Temperature, and Hygiene","CONTROL THE CONDITIONS","Durasi fermentasi, temperatur, rasio bahan terhadap wadah, kematangan cherry, dan kebersihan dapat memengaruhi hasil. Memperpanjang fermentasi tidak otomatis meningkatkan kualitas. Kondisi yang tidak terkendali dapat mendorong aroma tidak diinginkan atau ketidakstabilan lot.","Produsen perlu mencatat waktu, kondisi bahan, suhu, serta indikator proses yang relevan. Keputusan menghentikan fermentasi perlu berdasarkan protokol, bukan hanya mengikuti angka jam yang populer.","Anggap resep fermentasi sebagai protokol spesifik untuk lot dan fasilitas, bukan resep universal."],["05","Fermentation and Sensory Outcomes","WHAT CAN CHANGE IN THE CUP?","Fermentasi dapat berkontribusi terhadap perubahan komposisi kimia dan prekursor aroma. Beberapa lot menunjukkan karakter fruity, floral, wine-like, atau intensitas tertentu, tetapi tidak ada profil rasa yang dijamin oleh satu nama proses.","Rasa akhir juga dipengaruhi varietas, kematangan cherry, pengeringan, penyimpanan, roasting, dan brewing. Karena itu, evaluasi sensori perlu dilakukan setelah seluruh rantai pengolahan selesai.","Cicipi lot yang diproses dengan metode berbeda secara berdampingan. Gunakan resep yang sama untuk mengurangi variabel pembanding."],["06","Quality, Safety, and Consistency","EXPERIMENT WITH DISCIPLINE","Proses eksperimental memerlukan sanitasi, pencatatan, kontrol bahan, dan pengeringan yang tepat. Fermentasi yang tidak dikelola dapat menyebabkan cacat, kontaminasi, atau ketidakseragaman. Pengeringan setelah fermentasi tetap penting untuk menstabilkan green coffee.","Skala laboratorium dan skala kebun tidak selalu menghasilkan hasil yang sama. Kondisi cuaca, ukuran batch, desain tangki, dan kemampuan pemantauan dapat membatasi replikasi.","Cari informasi mengenai pengendalian mutu dan keamanan proses, bukan hanya nama fermentasi yang menarik."],["07","How to Read Experimental Process Labels","LOOK BEYOND THE BUZZWORDS","Label seperti anaerobic, carbonic maceration, yeast inoculation, atau extended fermentation memberi petunjuk awal, tetapi tidak menjelaskan semuanya. Detail tentang jenis wadah, substrat, durasi, temperatur, dan langkah pengeringan membuat informasi lebih bermakna.","Produsen yang transparan dapat menjelaskan apa yang dilakukan, alasan memilih proses tersebut, serta bagaimana lot dievaluasi. Informasi itu membantu pembeli memahami nilai dan risiko eksperimen.","Tanyakan pertanyaan sederhana: apa yang difermentasi, dalam kondisi seperti apa, berapa lama, dan bagaimana kualitasnya dijaga?"],["08","Tradition and Innovation Together","PROCESS WITH PURPOSE","Inovasi fermentasi dapat membuka peluang diferensiasi dan pembelajaran. Namun, metode baru tidak harus menggantikan proses tradisional. Natural, Washed, Honey, dan teknik setempat tetap memiliki tempat sesuai kondisi wilayah, sumber daya, dan tujuan produsen.","Eksperimen yang baik menghormati pengetahuan petani sekaligus menggunakan pengukuran untuk menjaga konsistensi. Tujuannya bukan membuat rasa paling ekstrem, melainkan menghasilkan kopi yang bersih, aman, dan menarik.","The best process is the one that fits the coffee, the people, and the place behind it."]],"sources":[["Coffee Fermentation Process: A Review — Food Research International (2023)","https://pubmed.ncbi.nlm.nih.gov/37254380/"],["Impact of different fermentation times on coffee profile — 2024 study","https://pmc.ncbi.nlm.nih.gov/articles/PMC11405557/"],["Challenges in coffee fermentation technologies — 2024 review","https://link.springer.com/content/pdf/10.1007/s13197-024-06054-5.pdf"]]},"read-coffee-bag":{"num":14,"key":"read-coffee-bag","eyebrow":"BUYING GUIDE","title":"How to Read a Coffee Bag: Decode Origin, Variety, Process, and Roast Date","readtime":"10 MIN READ","tagline":"Turn a coffee label into useful clues about the beans, the producer, and the cup you can expect.","quote":"Label yang baik bukan janji rasa yang pasti. Ia adalah peta informasi untuk membantu kita memilih dengan lebih sadar.","intro":"Kemasan kopi specialty sering dipenuhi informasi: origin, varietas, ketinggian, processing, tasting notes, roast level, dan roast date. Bagi pembeli baru, deretan istilah ini dapat terasa seperti kode. Padahal setiap informasi punya fungsi berbeda. Ada yang membantu menelusuri asal, ada yang menjelaskan cara biji diproses, dan ada yang memberi petunjuk mengenai kesegaran serta cara seduh. Artikel ini membimbing pembaca membaca label tanpa menganggap satu detail sebagai jaminan mutu atau rasa.","sections":[["01","Start with the Basics","WHAT IS THE COFFEE?","Mulailah dari nama produk, spesies atau varietas jika dicantumkan, berat bersih, bentuk produk, dan apakah biji dijual utuh atau sudah digiling. Informasi dasar ini membantu memastikan produk sesuai kebutuhan dan peralatan yang dimiliki.","Label yang informatif sebaiknya membedakan fakta produk dari bahasa promosi. Kata “premium” atau “special” tidak menggantikan informasi tentang asal, proses, atau tanggal sangrai.","Baca bagian depan dan belakang kemasan. Cari detail faktual sebelum memperhatikan klaim pemasaran."],["02","Origin and Producer","WHERE DID IT COME FROM?","Origin dapat menunjukkan negara, pulau, wilayah, kabupaten, kebun, koperasi, atau lot. Semakin spesifik informasi yang tersedia, semakin jelas jejak sumbernya—selama informasi tersebut dapat ditelusuri.","Nama wilayah tidak menjamin satu profil rasa. Bahkan dua kebun di wilayah sama dapat menghasilkan kopi berbeda karena varietas, ketinggian, panen, proses, dan roasting.","Gunakan origin untuk memperluas eksplorasi. Catat wilayah yang pernah kamu sukai, tetapi tetap terbuka terhadap variasi lot."],["03","Variety or Cultivar","WHICH COFFEE PLANT?","Varietas atau kultivar adalah identitas bahan tanam, misalnya Typica, Bourbon, Caturra, atau Gesha. Informasi ini dapat membantu memahami materi genetik dan konteks budidaya, tetapi tidak menentukan rasa secara tunggal.","Ekspresi suatu varietas dipengaruhi lingkungan, pengelolaan kebun, panen, pengolahan, dan roasting. Nama varietas yang terkenal bukan jaminan bahwa setiap lot akan memiliki kualitas yang sama.","Perlakukan variety sebagai salah satu petunjuk, bukan skor kualitas."],["04","Processing Method","HOW WAS IT PREPARED?","Washed, Natural, Honey, dan proses lain menjelaskan cara buah kopi ditangani setelah panen. Informasi ini membantu memahami apakah kulit dan pulp dihilangkan lebih awal, apakah mucilage dipertahankan, atau apakah proses fermentasi tertentu diterapkan.","Metode proses memberi arah kemungkinan karakter, bukan janji rasa. Pengeringan, sanitasi, dan kondisi lot menentukan apakah karakter tersebut bersih dan seimbang.","Baca deskripsi proses secara utuh jika tersedia. Nama proses saja mungkin belum cukup menjelaskan langkah yang dilakukan."],["05","Altitude and Harvest","CONTEXT, NOT A SCORE","Ketinggian, musim panen, dan tanggal panen dapat memberikan konteks pertumbuhan dan kesegaran lot. Namun, angka ketinggian tidak bisa digunakan sebagai ukuran kualitas yang berdiri sendiri.","Lingkungan tumbuh juga mencakup suhu, curah hujan, tanah, naungan, serta pengelolaan kebun. Dua kopi pada ketinggian serupa dapat memiliki karakter sangat berbeda.","Gunakan informasi ini untuk memahami kondisi produksi, bukan membandingkan kopi hanya berdasarkan angka mdpl."],["06","Roast Level and Roast Date","WHEN AND HOW WAS IT ROASTED?","Roast level menggambarkan tingkat perkembangan sangrai menurut deskripsi roaster. Istilah light, medium, atau dark tidak selalu terstandar sama antar-merek, sehingga sebaiknya dibaca bersama deskripsi rasa dan rekomendasi seduh.","Roast date menunjukkan kapan batch disangrai. Setelah roasting, kopi melepaskan gas dan aromanya berubah selama penyimpanan. Waktu istirahat yang sesuai dapat berbeda menurut jenis kopi, roast, dan metode seduh.","Pilih kemasan yang mencantumkan roast date dengan jelas dan beli jumlah yang realistis untuk dikonsumsi saat masih segar."],["07","Tasting Notes and Brew Advice","A GUIDE, NOT A GUARANTEE","Tasting notes seperti citrus, chocolate, caramel, berry, atau floral merupakan asosiasi sensorik, bukan daftar bahan tambahan. Setiap orang mungkin mengenali deskripsi berbeda karena pengalaman penciuman dan preferensi.","Rekomendasi brew method memberi titik awal. Rasio, grind size, temperatur, dan waktu tetap dapat diubah sesuai alat dan hasil rasa.","Gunakan tasting notes sebagai arah eksplorasi, lalu buat catatan rasa sendiri setelah menyeduh."],["08","A Simple Buying Checklist","READ WITH CONFIDENCE","Sebelum membeli, periksa asal, varietas bila diketahui, metode proses, roast date, berat bersih, kondisi kemasan, dan petunjuk penyimpanan. Informasi yang tidak tercantum tidak otomatis berarti produk buruk, tetapi transparansi membantu keputusan.","Simpan foto label dan catatan seduh. Jika suatu kopi disukai, informasi kemasan membantu mengulang pembelian atau membandingkan lot berikutnya.","Buy what fits your taste, ask when information is unclear, and let the cup confirm the label."]],"sources":[["International Trade Centre — The Coffee Guide, Fourth Edition","https://www.intracen.org/sites/default/files/uploadedFiles/intracenorg/Content/Publications/ITC_Coffee_4th_Report_20210930_web_pages.pdf"],["World Coffee Research — Coffee Varieties Catalog","https://varieties.worldcoffeeresearch.org/about-the-catalog"],["SCA — Coffee Value Assessment","https://sca.coffee/value-assessment/"]]},"indonesian-coffee-heritage":{"num":15,"key":"indonesian-coffee-heritage","eyebrow":"COFFEE CULTURE","title":"Indonesian Coffee Heritage: From Java to the Archipelago","readtime":"12 MIN READ","tagline":"Explore the layered history, local traditions, and regional identities that shaped Indonesia’s coffee culture.","quote":"Kopi Nusantara bukan satu cerita tunggal. Ia adalah kumpulan sejarah, lanskap, dan kebiasaan yang tumbuh di berbagai pulau.","intro":"Kopi Indonesia memiliki sejarah panjang yang berkaitan dengan perdagangan, kolonialisme, pertanian, migrasi, dan kebiasaan minum masyarakat. Dari Java yang pernah menjadi nama dagang penting di pasar dunia, hingga tradisi kopi lokal yang berkembang di Sumatera, Sulawesi, Bali, Nusa Tenggara, dan Papua, setiap wilayah menghadirkan cerita yang berbeda. Memahami warisan kopi bukan hanya menghafal tanggal, melainkan melihat bagaimana tanaman, ekonomi, dan budaya saling membentuk.","sections":[["01","Coffee Arrives in the Archipelago","A COLONIAL BEGINNING","Catatan sejarah Indonesia mengaitkan masuknya kopi dengan masa kolonial pada akhir abad ke-17. Upaya awal penanaman dilakukan melalui Batavia dan wilayah Jawa, lalu budidaya meluas seiring meningkatnya permintaan perdagangan.","Sejarah ini perlu dibaca secara kritis: perluasan perkebunan kopi pada masa kolonial berkaitan dengan kekuasaan, kerja, dan kepentingan ekonomi kolonial. Komoditas yang kemudian dikenal dunia memiliki sejarah manusia yang kompleks.","Saat membahas sejarah kopi, jangan hanya menonjolkan volume ekspor. Ingat pula masyarakat dan pekerja yang membentuk sistem produksi."],["02","The Story of Java Coffee","A NAME THAT TRAVELLED","Java menjadi salah satu nama yang melekat kuat pada perdagangan kopi. Kopi dari Jawa dipasarkan ke Eropa dan membantu membangun reputasi nama Java dalam dunia perdagangan. Dalam sejarah global, nama tempat bahkan pernah digunakan sebagai istilah umum untuk kopi.","Pengaruh Java bukan hanya cerita tentang pasar. Ia juga memperlihatkan bagaimana nama geografis, sistem perkebunan, dan jaringan perdagangan dapat membentuk identitas produk.","Kenali perbedaan antara nama historis Java, wilayah asal yang spesifik, dan klaim asal pada kemasan kopi modern."],["03","Coffee Moves Across Islands","A DIVERSE ARCHIPELAGO","Budidaya kopi kemudian berkembang ke berbagai wilayah di Indonesia. Lingkungan, ketinggian, tanah, iklim, dan varietas berbeda membentuk sistem pertanian yang beragam. Pulau dan wilayah penghasil kopi tidak dapat disederhanakan menjadi satu karakter rasa.","Sumatera, Jawa, Sulawesi, Bali, Nusa Tenggara, dan Papua memiliki sejarah serta konteks produksi yang berbeda. Di setiap wilayah, petani dan komunitas lokal mengadaptasi praktik sesuai kondisi kebun.","Lihat origin sebagai konteks, bukan label rasa mutlak. Cari tahu apakah informasi menyebut daerah, kelompok, kebun, atau lot tertentu."],["04","Local Coffee Traditions","COFFEE AS A SOCIAL RITUAL","Budaya minum kopi berkembang melalui rumah, warung, pasar, kedai, dan ruang pertemuan. Setiap komunitas memiliki cara sendiri untuk menyeduh, menyajikan, dan menikmati kopi. Sebagian tradisi menekankan kopi hitam sederhana, sebagian menggunakan susu, rempah, atau teknik penyajian khas.","Warung kopi dan kedai menjadi tempat bertukar kabar, berdiskusi, bekerja, serta menjaga hubungan sosial. Budaya kopi tidak hanya berada di cangkir, tetapi juga dalam ruang dan kebiasaan yang dibangun bersama.","Hargai tradisi setempat dan hindari menganggap satu cara minum sebagai representasi seluruh Indonesia."],["05","Regional Origins and Identity","A MAP OF DISTINCT EXPERIENCES","Nama seperti Gayo, Mandheling, Java, Toraja, Kintamani, Flores, dan Papua sering muncul dalam percakapan kopi. Masing-masing merujuk pada konteks wilayah atau nama dagang yang memiliki sejarah tersendiri. Kualitas lot tetap ditentukan oleh bahan baku, proses, dan penanganan.","Beberapa wilayah dikenal melalui pengolahan wet-hulled, sebagian melalui washed atau natural, dan sebagian lain melalui variasi fermentasi. Namun, metode tidak selalu seragam untuk seluruh produsen di wilayah yang sama.","Jelajahi kopi berdasarkan produsen dan lot jika informasinya tersedia, bukan hanya nama wilayah."],["06","People and Communities","THE CULTURE BEHIND THE BEAN","Petani, pedagang, pengolah, pemilik kedai, roaster, dan barista ikut membentuk budaya kopi Indonesia. Pengetahuan lokal tentang kebun, cuaca, pemanenan, dan cara menyajikan kopi berkembang dari pengalaman serta diwariskan antar-generasi.","Komunitas kopi juga terus berubah. Kelompok tani, koperasi, sekolah lapang, festival, dan kedai menjadi ruang belajar serta inovasi. Cerita tersebut layak diberi tempat yang sama pentingnya dengan nama origin.","Ketika menikmati kopi lokal, cari tahu siapa produsen atau komunitas yang berada di balik lot tersebut."],["07","From Traditional Trade to Specialty Coffee","A CHANGING INDUSTRY","Industri kopi Indonesia berkembang melalui perubahan pasar, teknologi, dan minat konsumen. Specialty coffee membawa perhatian lebih besar pada asal, varietas, proses, kualitas sensori, dan hubungan langsung antara produsen dengan pembeli.","Perubahan ini membuka peluang, tetapi juga menghadirkan tantangan: akses pelatihan, konsistensi mutu, pembagian nilai, infrastruktur, dan ketahanan terhadap perubahan iklim.","Lihat perkembangan specialty coffee sebagai bagian dari perjalanan panjang, bukan pengganti seluruh tradisi yang telah ada."],["08","Keeping Heritage Alive","HONOUR THE PAST, SUPPORT THE FUTURE","Warisan kopi dapat dijaga dengan mendokumentasikan cerita produsen, menghargai teknik lokal, melindungi lanskap, dan memberi ruang bagi generasi muda. Sejarah menjadi lebih bermakna ketika dihubungkan dengan praktik hari ini.","Setiap cangkir dari Nusantara dapat menjadi undangan untuk belajar tentang tempat dan manusia yang membentuknya. Cerita yang baik harus tetap menghormati sumber dan menghindari klaim yang tidak dapat diverifikasi.","Discover the origin, listen to the people, and keep Indonesia’s coffee stories moving forward."]],"sources":[["Indonesia Travel — Indonesia’s Bountiful Invigorating Coffee","https://www.indonesia.travel/id/en/travel-ideas/gastronomy/indonesia-s-bountiful-invigorating-coffee2"],["Ministry of Foreign Affairs — Coffee: A Cup of Greatness (history)","https://kemlu.go.id/files/repositori/72883/Kopi%20-%20A%20Cup%20of%20Greatness.pdf"],["Museum Nasional Indonesia — Timeline of Milestones","https://www.museumnasional.or.id/wp-content/uploads/2022/11/4-Timeline-of-Milestone_ENG.docx.pdf"]]},"home-coffee-corner":{"num":16,"key":"home-coffee-corner","eyebrow":"HOME BREWING","title":"Build Your Home Coffee Corner: Essential Tools and Brewing Setup","readtime":"10 MIN READ","tagline":"Create a practical coffee space at home with the right tools, a repeatable workflow, and room to explore.","quote":"Home brewing yang baik tidak dimulai dari alat paling mahal, tetapi dari kebiasaan yang bisa diulang.","intro":"Menyeduh kopi di rumah dapat menjadi ritual sederhana sekaligus cara memahami karakter biji dengan lebih dekat. Banyak orang mengira perlu memiliki mesin mahal dan perlengkapan lengkap sebelum bisa membuat kopi yang enak. Padahal, setup yang tepat bergantung pada minuman yang disukai, ruang yang tersedia, dan anggaran. Grinder, alat seduh, timbangan, air yang sesuai, serta kebersihan sering lebih penting daripada menambah banyak aksesori. Artikel ini membantu pembaca membangun coffee corner secara bertahap.","sections":[["01","Start with Your Coffee Habit","CHOOSE THE PURPOSE","Sebelum membeli alat, tentukan minuman yang paling sering dibuat. Apakah kamu menyukai pour over, French Press, AeroPress, moka pot, atau espresso? Setiap metode memiliki kebutuhan alat, tingkat keterampilan, dan perawatan yang berbeda.","Penggunaan harian juga menentukan ukuran alat dan jumlah kopi yang perlu disimpan. Setup untuk satu cangkir setiap pagi akan berbeda dari setup untuk beberapa orang.","Tulis metode favorit dan anggaran terlebih dahulu. Belilah alat yang mendukung kebiasaan nyata, bukan sekadar tampilan meja."],["02","A Reliable Grinder","THE MOST USEFUL UPGRADE","Grinder memengaruhi ukuran partikel dan konsistensi gilingan. Ukuran yang sesuai membantu air berinteraksi dengan bubuk secara lebih terarah. Grinder burr biasanya lebih mudah menghasilkan distribusi partikel yang konsisten daripada grinder blade sederhana.","Pilihan manual atau elektrik bergantung pada volume, kenyamanan, dan anggaran. Grinder yang mudah dibersihkan dan memiliki pengaturan yang dapat diulang lebih berguna daripada banyak fitur yang jarang dipakai.","Jika baru mulai, prioritaskan grinder yang konsisten dan cocok dengan metode seduh yang digunakan."],["03","Choose a Brewer","MATCH THE METHOD TO YOU","Pour over memberi kontrol pada aliran air dan cocok untuk bereksperimen dengan resep. French Press menggunakan immersion, AeroPress menawarkan fleksibilitas, moka pot menghasilkan minuman pekat, sedangkan espresso memerlukan mesin dan grinder yang lebih presisi.","Tidak ada alat yang otomatis menghasilkan kopi terbaik. Setiap metode memberi tekstur, konsentrasi, serta tingkat kontrol yang berbeda.","Mulailah dengan satu alat. Pelajari resep dan tekniknya sebelum membeli beberapa dripper sekaligus."],["04","Scale, Kettle, and Small Tools","MEASURE WITH CONSISTENCY","Timbangan membantu mengukur dosis dan air secara konsisten. Kettle dengan spout yang sesuai dapat mempermudah pouring, sementara timer membantu mengamati durasi. Filter, server, sendok, dan wadah penyimpanan melengkapi workflow.","Alat ukur tidak menjamin rasa enak, tetapi membuat eksperimen lebih mudah diulang. Jika hasil seduh berubah, catatan dosis dan air membantu mencari penyebabnya.","Pilih timbangan yang stabil dan cukup sensitif untuk kebutuhan seduh. Tidak perlu membeli aksesori yang tidak membantu proses."],["05","Water and Storage","PROTECT THE CUP","Gunakan air minum yang bersih dan rasanya netral. Kandungan mineral dapat memengaruhi ekstraksi, sedangkan kualitas air yang buruk dapat mengganggu rasa dan peralatan. Ikuti petunjuk pabrikan jika menggunakan mesin.","Simpan biji dalam wadah bersih, kering, tertutup, dan jauh dari panas, cahaya langsung, serta kelembapan berlebih. Beli jumlah yang realistis agar kopi tidak terlalu lama terbuka.","Catat tanggal sangrai dan gunakan wadah yang sesuai. Hindari menyimpan kopi di dekat bumbu beraroma kuat."],["06","Create a Simple Brewing Workflow","MAKE IT REPEATABLE","Workflow yang rapi membantu mengurangi kesalahan. Siapkan alat, bilas filter jika sesuai, timbang kopi dan air, giling mendekati waktu seduh, lalu ikuti resep. Setelah selesai, bersihkan alat dan simpan bahan dengan benar.","Letakkan alat yang sering dipakai dalam jangkauan. Pisahkan area bahan kering dari area basah agar coffee corner mudah dirawat.","Gunakan tray kecil untuk timbangan, sendok, dan alat ukur. Meja tidak perlu besar; yang penting alurnya nyaman."],["07","A Starter Recipe","ONE CUP, ONE BASELINE","Untuk manual brew, resep awal sederhana dapat menggunakan 15 gram kopi dan 225 gram air sebagai rasio 1:15. Temperatur, grind size, dan waktu perlu disesuaikan dengan biji serta dripper. Gunakan angka sebagai titik awal, bukan aturan universal.","Catat dosis, air, suhu, ukuran gilingan, waktu, dan hasil rasa. Ubah satu variabel pada satu waktu agar kamu mengetahui dampaknya.","Jangan mengejar resep orang lain secara persis. Grinder, air, filter, dan kopi dapat berbeda."],["08","Clean, Maintain, and Keep Learning","CARE FOR YOUR EQUIPMENT","Ampas dan minyak kopi dapat menumpuk pada grinder, dripper, server, dan mesin. Pembersihan berkala membantu menjaga rasa serta umur alat. Ikuti petunjuk produsen untuk descaling dan perawatan khusus.","Coffee corner akan berkembang seiring pengalaman. Setelah satu metode dikuasai, kamu dapat menambah alat atau mencoba resep baru secara bertahap.","Build slowly, brew often, clean well, and enjoy the process."]],"sources":[["Specialty Coffee Association — Certified Home Brewer Program","https://sca.coffee/certified-home-brewer-1"],["Home Coffee — Water for Coffee Guide","https://homecoffee.org/pages/water-for-coffee-guide"],["International Trade Centre — The Coffee Guide","https://www.intracen.org/sites/default/files/uploadedFiles/intracenorg/Content/Publications/ITC_Coffee_4th_Report_20210930_web_pages.pdf"]]},"single-origin-blend":{"num":17,"key":"single-origin-blend","eyebrow":"COFFEE KNOWLEDGE","title":"Single Origin vs Coffee Blends: Two Ways to Experience Coffee","readtime":"10 MIN READ","tagline":"Understand the difference between exploring one source and crafting a balanced combination of coffees.","quote":"Single origin memperlihatkan satu sisi cerita. Blend menyusun beberapa sisi menjadi satu komposisi.","intro":"Pada kemasan kopi, istilah single origin dan blend sering digunakan untuk menjelaskan sumber bahan baku. Keduanya bukan tingkatan kualitas, melainkan pendekatan berbeda dalam memilih dan menyusun kopi. Single origin membantu penikmat mengeksplorasi karakter suatu sumber, sementara blend memungkinkan roaster merancang profil yang konsisten dan sesuai tujuan. Memahami keduanya membantu pembeli memilih kopi untuk filter, espresso, minuman susu, atau konsumsi sehari-hari.","sections":[["01","What Is Single Origin?","ONE IDENTIFIABLE SOURCE","Single origin umumnya merujuk pada kopi dari satu sumber yang dapat diidentifikasi. Tingkat spesifikasinya bervariasi: bisa negara, wilayah, koperasi, kebun, atau lot. Karena istilah ini tidak selalu memiliki satu definisi sempit di semua pasar, label sebaiknya dibaca bersama detail traceability.","Kopi dari satu origin dapat memperlihatkan karakter yang dikaitkan dengan varietas, lingkungan, dan prosesnya. Namun, dua lot dari daerah yang sama tetap dapat berbeda.","Cari informasi sumber yang tersedia dan tanyakan seberapa spesifik arti “single origin” pada produk tersebut."],["02","What Is a Blend?","MORE THAN ONE COMPONENT","Blend menggabungkan dua atau lebih kopi untuk mencapai profil yang dirancang. Komponen dapat dipilih berdasarkan aroma, acidity, sweetness, body, tekstur, harga, ketersediaan, serta perilaku saat diseduh.","Blend tidak selalu dibuat untuk menutupi kopi yang lemah. Roaster dapat menggunakannya untuk menciptakan keseimbangan, kontinuitas, atau karakter minuman tertentu.","Lihat blend sebagai resep komposisi, bukan kategori kualitas yang lebih rendah."],["03","Flavor Expression","DISCOVERY VS DESIGN","Single origin dapat membantu pembaca mengeksplorasi variasi asal, panen, dan proses. Blend memberi roaster ruang untuk menyusun beberapa karakter agar hasil akhir sesuai target. Keduanya dapat memiliki kompleksitas dan kebersihan rasa yang baik.","Persepsi rasa tetap dipengaruhi roasting dan brewing. Single origin bukan otomatis fruity, dan blend bukan otomatis cokelat atau pahit.","Bandingkan dua kopi dengan metode seduh yang sama dan tulis karakter yang benar-benar muncul."],["04","Consistency and Availability","WHAT CHANGES OVER TIME?","Single origin sering mengikuti musim panen dan ketersediaan lot. Profilnya dapat berubah ketika batch baru datang. Blend dapat dirancang agar rasa produk lebih konsisten dengan menyesuaikan komponen yang tersedia.","Konsistensi blend membutuhkan evaluasi, pengujian, dan penyesuaian. Penggantian komponen perlu menjaga karakter yang menjadi tujuan produk.","Jika membutuhkan kopi harian dengan profil relatif tetap, blend dapat menjadi pilihan. Jika ingin mengeksplorasi variasi, single origin memberi ruang belajar."],["05","How Roasters Build a Blend","A DELIBERATE RECIPE","Roaster dapat memilih komponen yang saling melengkapi. Satu kopi mungkin memberi aroma dan acidity, kopi lain menambah body atau sweetness, sementara komponen lain memperkuat karakter espresso. Proporsi diuji melalui roasting dan cupping.","Urutan roasting, tingkat sangrai, rasio komponen, dan kapan kopi dicampur dapat memengaruhi hasil. Tidak ada rasio universal untuk semua blend.","Blend yang baik mempunyai tujuan sensorik yang jelas dan dapat dijelaskan secara jujur."],["06","Which Works for Which Brew?","MATCH THE USE","Single origin sering menarik untuk pour over atau filter karena perbedaan asal dapat mudah diamati. Blend sering digunakan untuk espresso atau minuman susu ketika roaster menginginkan keseimbangan dan konsistensi tertentu. Namun, keduanya dapat digunakan pada berbagai metode.","Kopi single origin dapat menjadi espresso yang menarik, dan blend dapat menghasilkan filter coffee yang bersih. Pemilihan bergantung pada profil serta resep.","Pilih berdasarkan rasa dan metode, bukan aturan kaku."],["07","A Side-by-Side Tasting","LEARN BY COMPARISON","Siapkan satu single origin dan satu blend. Gunakan dosis, rasio, air, dan metode yang sama sebagai titik awal. Cicipi aroma, acidity, sweetness, body, flavor, dan aftertaste.","Catat apakah salah satu terasa lebih ekspresif, seimbang, atau cocok dengan susu. Jangan mencari pemenang mutlak; cari perbedaan yang bermakna bagi selera.","Ulangi dengan origin dan blend berbeda agar preferensi terbentuk dari beberapa pengalaman."],["08","Choose the Coffee That Fits Your Moment","BOTH HAVE A PLACE","Single origin dan blend memiliki tujuan yang berbeda. Single origin dapat memperkenalkan tempat serta lot, sedangkan blend memberi roaster ruang untuk membangun profil yang terencana. Kualitas keduanya bergantung pada bahan baku dan penanganan.","Pembeli dapat menggunakan single origin untuk belajar dan blend untuk rutinitas, atau sebaliknya. Dunia kopi menyediakan ruang untuk keduanya.","Explore one source. Enjoy a thoughtful blend. Let your own cup decide."]],"sources":[["Monmouth Coffee Roasters — Single Origin vs Blend","https://www.monmouthcoffeeroasters.com/brew-guides/single-origin-vs-blend"],["Specialty Coffee Association — Coffee Value Assessment","https://sca.coffee/value-assessment/"],["International Trade Centre — The Coffee Guide","https://www.intracen.org/sites/default/files/uploadedFiles/intracenorg/Content/Publications/ITC_Coffee_4th_Report_20210930_web_pages.pdf"]]},"coffee-food-pairing":{"num":18,"key":"coffee-food-pairing","eyebrow":"FLAVOR & PAIRING","title":"Coffee and Food Pairing: Discovering Flavor Harmony","readtime":"10 MIN READ","tagline":"Learn how sweetness, bitterness, acidity, aroma, and texture interact when coffee meets food.","quote":"Pairing yang menyenangkan bukan tentang aturan mutlak, melainkan menemukan keseimbangan yang cocok di lidahmu.","intro":"Kopi sering dinikmati bersama pastry, cokelat, roti, buah, atau hidangan gurih. Namun, makanan dapat mengubah cara kita mempersepsikan rasa kopi. Sensasi manis, pahit, asam, asin, dan umami berinteraksi dengan aroma serta tekstur minuman. Karena itu, pairing yang cocok tidak selalu mengikuti aturan “kopi cokelat dengan cokelat” atau “kopi fruity dengan buah”. Eksperimen sederhana dapat membantu menemukan kombinasi yang saling melengkapi tanpa menutupi karakter masing-masing.","sections":[["01","How Pairing Works","TASTE IS AN INTERACTION","Ketika makanan dan kopi dikonsumsi berdekatan, pengalaman sensorik dapat berubah. Rasa dasar, aroma, suhu, tekstur, dan sisa rasa makanan memengaruhi persepsi terhadap minuman berikutnya. Hasilnya dapat terasa harmonis, lebih intens, atau justru saling menutupi.","Penelitian pairing menunjukkan bahwa makanan tertentu dapat mengubah intensitas atribut kopi dan tingkat kesukaan konsumen. Respons setiap orang juga dapat berbeda.","Lakukan pairing dalam porsi kecil dan cicipi kopi sebelum serta sesudah makanan."],["02","Start with the Coffee Profile","KNOW THE CUP FIRST","Sebelum memilih makanan, kenali karakter kopi. Apakah acidity menonjol? Apakah body ringan atau penuh? Apakah ada kesan cokelat, kacang, buah, karamel, atau floral? Informasi ini memberi arah awal.","Kopi yang ringan dan cerah dapat terasa berbeda ketika dipadukan dengan dessert yang sangat manis. Kopi yang lebih pekat mungkin lebih tahan berdampingan dengan makanan kaya rasa.","Gunakan tasting notes sebagai petunjuk, bukan jaminan bahwa pasangan tertentu pasti cocok."],["03","Coffee and Chocolate","A CLASSIC MATCH","Cokelat memiliki variasi rasa dari cocoa yang pahit hingga milk chocolate yang manis dan creamy. Kopi dengan karakter nutty atau cokelat dapat terasa saling melengkapi, tetapi perbedaan tingkat manis dan bitterness tetap perlu diperhatikan.","Dark chocolate dapat menonjolkan kesan pahit atau roasted pada kopi, sedangkan cokelat susu dapat memberi kontras yang lebih lembut.","Coba sedikit dark chocolate dengan kopi medium body, lalu bandingkan dengan milk chocolate."],["04","Coffee and Pastries","SWEETNESS AND TEXTURE","Croissant, butter cookies, cake, dan pastry menghadirkan lemak, gula, serta tekstur yang dapat berinteraksi dengan body dan acidity kopi. Pastry buttery dapat terasa nyaman bersama kopi yang memiliki acidity cukup jelas untuk memberi kontras.","Dessert yang sangat manis dapat membuat kopi terasa lebih pahit atau kurang manis bagi sebagian orang. Porsi kecil membantu menjaga keseimbangan.","Mulailah dari pastry sederhana dan kopi yang bersih, lalu coba kombinasi yang lebih kaya."],["05","Coffee with Fruit and Savory Food","EXPLORE CONTRAST","Buah dapat memberi kesan segar dan asam, sedangkan makanan gurih dapat membawa garam dan umami. Interaksi ini dapat mengubah persepsi rasa kopi. Tidak semua kopi fruity cocok dengan semua buah, dan tidak semua hidangan gurih menjadi pasangan yang baik.","Perhatikan intensitas aroma serta sisa rasa. Makanan dengan bumbu kuat dapat mendominasi kopi yang halus, sedangkan kopi yang sangat intens dapat menutupi hidangan ringan.","Pilih pasangan dengan intensitas sebanding dan hindari kombinasi terlalu banyak rasa dominan."],["06","Pairing with Milk-Based Coffee","CREAMINESS AND BALANCE","Latte dan cappuccino memiliki tekstur susu yang dapat membuat pairing terasa lebih lembut. Roti, pastry, dan dessert tertentu cocok dengan minuman susu karena keduanya membawa body dan sweetness.","Susu juga dapat mengubah persepsi aroma dan bitterness espresso. Karena itu, pairing untuk latte tidak selalu sama dengan pairing untuk espresso hitam.","Bandingkan satu dessert dengan espresso dan latte untuk melihat bagaimana susu mengubah pengalaman."],["07","A Simple Home Pairing Exercise","TASTE, RESET, COMPARE","Siapkan dua kopi atau dua makanan dalam porsi kecil. Cicipi kopi terlebih dahulu, ambil sedikit makanan, lalu cicipi kopi kembali. Beri jeda air putih agar sisa rasa berkurang sebelum mencoba kombinasi berikutnya.","Catat apakah acidity terasa lebih tajam, sweetness lebih menonjol, body terasa berubah, atau aroma menjadi lebih mudah dikenali. Jangan memaksakan satu jawaban yang sama untuk semua orang.","Gunakan teman sebagai partner tasting. Perbedaan persepsi dapat menjadi bagian yang menyenangkan."],["08","Create a Pairing Menu","FROM EXPERIMENT TO EXPERIENCE","Kedai kopi dapat mengembangkan menu pairing dengan menjelaskan alasan di balik kombinasi. Informasi sederhana seperti “bright citrus coffee with buttery pastry” memberi pelanggan gambaran, tetapi pengalaman akhir tetap dipengaruhi selera pribadi.","Uji kombinasi secara berkala dan pertimbangkan porsi, suhu penyajian, alergen, serta konsistensi bahan. Pairing yang baik harus tetap nyaman dinikmati.","Taste openly, pair thoughtfully, and let curiosity guide your next coffee break."]],"sources":[["International Journal of Gastronomy and Food Science (2022) — Pairing coffee with basic tastes and real foods","https://www.sciencedirect.com/science/article/pii/S1878450X22001263"],["World Coffee Research — Sensory Lexicon","https://worldcoffeeresearch.org/resources/sensory-lexicon"]]},"decaf-coffee":{"num":19,"key":"decaf-coffee","eyebrow":"COFFEE KNOWLEDGE","title":"Decaf Coffee: How Caffeine Is Removed and What Remains in the Cup","readtime":"11 MIN READ","tagline":"Explore the main decaffeination methods, how they work, and how to choose a decaf coffee you enjoy.","quote":"Decaf bukan berarti tanpa karakter. Ia adalah kopi yang melalui proses khusus untuk mengurangi kafein.","intro":"Decaffeinated coffee atau decaf sering disalahpahami sebagai kopi tanpa rasa atau kopi yang benar-benar bebas kafein. Padahal, decaf tetap berasal dari biji kopi dan tetap memiliki aroma serta karakter yang dipengaruhi origin, proses, dan roasting. Perbedaannya terletak pada proses pengurangan kafein yang biasanya dilakukan pada green coffee sebelum roasting. Artikel ini memperkenalkan metode utama decaffeination, apa yang terjadi pada biji, dan bagaimana memilih decaf yang sesuai dengan selera.","sections":[["01","What Does Decaf Mean?","REDUCED, NOT ALWAYS ZERO","Decaf adalah kopi yang telah diproses untuk mengurangi kandungan kafein secara signifikan. Namun, decaf tidak selalu berarti nol kafein. Sejumlah kecil kafein dapat tetap tersisa karena proses industri bertujuan mengurangi, bukan selalu menghilangkan seluruh molekul.","Kandungan akhir dapat berbeda menurut metode, bahan baku, dan standar yang digunakan. Karena itu, klaim “caffeine-free” tidak boleh disamakan otomatis dengan decaf.","Jika perlu membatasi kafein, periksa informasi produsen dan ingat bahwa porsi serta resep seduh juga berpengaruh."],["02","Why Choose Decaf?","COFFEE WITH LESS CAFFEINE","Sebagian orang memilih decaf karena ingin menikmati rasa dan ritual kopi dengan asupan kafein yang lebih rendah. Pilihan ini dapat berguna pada waktu tertentu atau bagi orang yang sensitif terhadap kafein.","Kebutuhan individu berbeda. Decaf bukan pengganti nasihat medis, dan orang dengan kondisi kesehatan tertentu sebaiknya mengikuti rekomendasi tenaga kesehatan.","Pilih decaf karena preferensi dan kebutuhan pribadi, bukan karena anggapan bahwa semua orang harus menghindari kafein."],["03","Water-Based Decaffeination","USING WATER AND SELECTIVE FILTRATION","Proses berbasis air menggunakan air untuk memindahkan komponen larut dari biji. Sistem tertentu kemudian menggunakan media penyaring untuk memisahkan kafein sambil berupaya mempertahankan komponen pembentuk rasa.","Tahapan teknis dapat berbeda antarprodusen. Pengendalian suhu, waktu, komposisi ekstrak, dan pengeringan kembali berperan dalam kualitas bahan baku setelah decaffeination.","Nama dagang metode air dapat berbeda. Baca penjelasan produsen untuk memahami proses spesifik yang digunakan."],["04","Ethyl Acetate Process","A SOLVENT-BASED METHOD","Ethyl acetate merupakan salah satu pelarut yang dapat digunakan dalam proses decaffeination. Biji biasanya dipersiapkan dengan kelembapan tertentu, kemudian diproses agar kafein dapat berpindah ke medium pelarut. Setelah itu, tahapan penghilangan residu dan pengeringan dilakukan sesuai protokol.","Ethyl acetate dapat berasal dari sumber yang berbeda, tetapi nama pelarut tidak cukup untuk menjelaskan seluruh proses. Keamanan dan standar residu dikendalikan melalui ketentuan industri serta prosedur produksi.","Jangan menganggap istilah “sugarcane process” menjelaskan seluruh karakter rasa atau otomatis menentukan kualitas. Periksa keterangan roaster atau produsen."],["05","Carbon Dioxide Decaffeination","SELECTIVE EXTRACTION","Karbon dioksida pada kondisi khusus, termasuk supercritical CO₂, dapat digunakan untuk mengekstraksi kafein. Dalam kondisi terkontrol, CO₂ dapat bertindak sebagai medium ekstraksi dan kemudian dipisahkan dari biji.","Proses ini memerlukan peralatan dan kontrol teknis khusus. Tekanan, temperatur, kelembapan, dan desain proses memengaruhi efisiensi ekstraksi.","Anggap CO₂ sebagai salah satu pendekatan industri, bukan label yang otomatis menjamin rasa lebih baik."],["06","How Decaf Affects Flavor","PROTECTING THE COFFEE CHARACTER","Decaffeination dapat memengaruhi kondisi fisik green bean dan berpotensi memengaruhi aroma setelah roasting. Produsen berupaya menjaga komponen penting yang berkontribusi pada cita rasa, tetapi hasilnya dapat berbeda antar-lot dan proses.","Kualitas decaf juga bergantung pada mutu kopi awal, proses decaffeination, pengeringan, penyimpanan, roasting, dan penyeduhan. Decaf yang ditangani baik tetap dapat memberikan cangkir yang bersih dan menyenangkan.","Nilai decaf berdasarkan rasa yang benar-benar ada di cangkir, bukan hanya metode yang tertulis pada kemasan."],["07","Reading a Decaf Label","ASK THE RIGHT QUESTIONS","Label dapat menyebutkan metode decaffeination, origin, variety, processing, roast date, dan tasting notes. Informasi ini membantu pembeli memahami bahan baku serta proses yang dilalui.","Jika kadar kafein penting bagi keputusan, cari informasi kuantitatif atau tanyakan kepada produsen. Jangan mengasumsikan semua decaf memiliki kadar sisa yang sama.","Periksa tanggal sangrai, simpan dengan baik, dan pilih produk yang transparan mengenai prosesnya."],["08","Brewing and Enjoying Decaf","GIVE IT THE SAME CARE","Decaf dapat diseduh menggunakan pour over, French Press, espresso, atau metode lain. Parameter perlu disesuaikan berdasarkan biji, roast, dan karakter yang diinginkan. Tidak ada satu resep yang berlaku untuk seluruh decaf.","Mulailah dengan resep dasar, cicipi, lalu sesuaikan grind size, rasio, dan waktu. Jangan menganggap decaf harus disangrai sangat gelap atau diseduh dengan cara khusus.","Decaf deserves the same curiosity and care as any other coffee."]],"sources":[["The Craft and Science of Coffee — Decaffeination: Process and Quality","https://www.sciencedirect.com/science/chapter/edited-volume/pii/B9780128035207000104"],["European Commission JRC — Best Available Techniques, Decaffeinated Coffee","https://bureau-industrial-transformation.jrc.ec.europa.eu/sites/default/files/2020-01/JRC118627_FDM_Bref_2019_published.pdf"],["NCBI Bookshelf — Coffee: Decaffeination","https://www.ncbi.nlm.nih.gov/books/NBK507020/"]]},"future-indonesian-coffee":{"num":20,"key":"future-indonesian-coffee","eyebrow":"THE FUTURE OF COFFEE","title":"The Future of Indonesian Coffee: Innovation, Adaptation, and New Generations","readtime":"13 MIN READ","tagline":"Explore the opportunities and challenges shaping the next chapter of coffee in Indonesia.","quote":"Masa depan kopi Indonesia dibangun dari pengetahuan, ketahanan, inovasi, dan generasi yang terus belajar.","intro":"Kopi Indonesia memiliki kekuatan pada keberagaman origin, pengalaman petani, serta budaya minum yang terus berkembang. Namun, industri ini juga menghadapi tantangan: perubahan iklim, penyakit tanaman, ketidakpastian pasar, kebutuhan infrastruktur, dan regenerasi pelaku usaha. Masa depan kopi tidak akan ditentukan oleh satu teknologi atau tren. Ia dibentuk oleh keputusan yang saling terhubung—dari kebun, pengolahan, perdagangan, roasting, kedai, hingga pilihan konsumen.","sections":[["01","A Changing Coffee Landscape","OPPORTUNITY AND PRESSURE","Permintaan kopi dan preferensi konsumen terus berkembang. Pasar specialty mendorong perhatian pada kualitas, asal, pengalaman, dan traceability, sementara pasar yang lebih luas tetap membutuhkan volume, konsistensi, serta harga yang dapat diakses.","Produsen dan pelaku usaha perlu memahami segmen yang dilayani tanpa mengabaikan kondisi kebun dan rantai pasok. Perubahan selera dapat membuka peluang, tetapi juga membutuhkan adaptasi.","Bangun strategi dari kekuatan lokal: origin, kemampuan produsen, akses pasar, dan kualitas yang dapat dijaga."],["02","Climate Resilience in Coffee Farming","PREPARE FOR CHANGING CONDITIONS","Perubahan suhu, pola hujan, kekeringan, banjir, dan tekanan hama dapat memengaruhi produktivitas serta kesehatan tanaman. Dampaknya berbeda menurut wilayah, ketinggian, varietas, dan pengelolaan kebun.","Pendekatan adaptasi dapat mencakup agroforestry, konservasi tanah dan air, pemantauan iklim, diversifikasi, serta pelatihan petani. Tidak ada satu paket solusi yang cocok untuk seluruh lokasi.","Strategi adaptasi perlu disusun bersama petani dan mempertimbangkan pengetahuan ekologis lokal."],["03","Research and Better Varieties","GENETICS MEETS PLACE","Pemuliaan varietas dapat membantu mengembangkan ketahanan penyakit, produktivitas, dan karakter kualitas. Namun, performa varietas dipengaruhi interaksi genotipe dan lingkungan. Varietas yang berhasil di satu lokasi belum tentu memberikan hasil yang sama di lokasi lain.","World Coffee Research menekankan pentingnya memilih varietas berdasarkan kondisi spesifik seperti altitude, tanah, paparan matahari, suhu, curah hujan, dan tekanan penyakit.","Keputusan penanaman membutuhkan data, uji lokal, serta pendampingan teknis. Jangan memilih varietas hanya berdasarkan popularitas."],["04","Digital Traceability and Data","MAKE INFORMATION USEFUL","Teknologi digital dapat membantu menyimpan informasi lot, asal, panen, proses, penyimpanan, dan transaksi. Data yang tersusun dapat mempermudah komunikasi antara produsen, eksportir, roaster, dan pelanggan.","Namun, teknologi hanya berguna jika data akurat, dapat diperbarui, dan mudah digunakan oleh pihak yang terlibat. Sistem yang terlalu kompleks dapat membebani petani kecil.","Mulailah dengan pencatatan sederhana dan standar informasi yang dipahami bersama sebelum mengadopsi sistem yang lebih rumit."],["05","Processing Innovation","QUALITY WITH RESPONSIBILITY","Inovasi fermentasi, pengeringan, kontrol kualitas, dan pemanfaatan limbah dapat menciptakan pilihan baru. Tetapi setiap inovasi perlu diuji untuk kualitas, keamanan, biaya, skalabilitas, dan dampak terhadap pekerja serta lingkungan.","Teknik eksperimental tidak otomatis lebih unggul daripada metode tradisional. Inovasi yang berhasil adalah yang dapat direplikasi, dijelaskan, dan memberi manfaat yang nyata.","Uji batch kecil, catat kondisi, lakukan evaluasi sensorik, dan perhitungkan kemampuan produsen sebelum memperluas skala."],["06","The Next Generation of Coffee People","SKILLS AND OPPORTUNITY","Generasi muda dapat terlibat dalam budidaya, pengolahan, quality control, roasting, pemasaran digital, teknologi, dan hospitality. Regenerasi membutuhkan kesempatan belajar, akses modal, jalur karier, serta ruang untuk mencoba ide baru.","Pendidikan dan pendampingan dapat menghubungkan pengetahuan agronomi dengan keterampilan bisnis. Pengalaman petani senior dan perspektif generasi baru dapat saling melengkapi.","Dukung pelatihan, kemitraan, dan kepemimpinan lokal yang membuka kesempatan bagi generasi penerus."],["07","Responsible Business and Shared Value","VALUE ACROSS THE CHAIN","Rantai kopi yang tangguh membutuhkan hubungan perdagangan yang transparan dan pembagian nilai yang lebih baik. Produsen, koperasi, roaster, kafe, dan konsumen mempunyai kepentingan yang saling berkaitan.","Bisnis perlu mengukur kualitas, biaya, risiko, dan dampak—bukan hanya mengandalkan klaim sustainability. Informasi pemasok dan praktik kerja yang baik membantu membangun kepercayaan.","Tumbuhkan hubungan jangka panjang melalui komunikasi terbuka, spesifikasi yang jelas, dan komitmen yang realistis."],["08","A Future Worth Brewing","BUILD IT TOGETHER","Masa depan kopi Indonesia membutuhkan kombinasi tradisi dan inovasi. Lanskap produksi yang beragam dapat menjadi kekuatan jika didukung pengetahuan, konservasi, kualitas, akses pasar, dan generasi yang memiliki kesempatan berkembang.","Tidak semua masalah dapat diselesaikan oleh petani atau konsumen secara sendiri-sendiri. Kolaborasi antara komunitas, peneliti, pemerintah, pelaku usaha, dan pembeli membantu membangun strategi yang sesuai dengan konteks lokal.","The next chapter of Indonesian coffee is a shared responsibility—and every better decision helps write it."]],"sources":[["Stockholm Environment Institute — Brewing Resilience: Indonesia’s Coffee Sector (2025)","https://www.sei.org/publications/indonesia-ecosystem-based-adaptation-coffee/"],["Stockholm Environment Institute — Ecosystem-based Adaptation in Flores (2025)","https://www.sei.org/publications/ecosystem-based-adaptation-coffee-indonesia/"],["World Coffee Research — Why Breeding?","https://worldcoffeeresearch.org/programs/why-breeding"],["World Coffee Research — Variety Catalog","https://varieties.worldcoffeeresearch.org/about-the-catalog"]]}};


function seriesJournalVisualMarkup(a){
 const wrap=(eyebrow,title,body)=>`<section class="journal-series-visual"><span class="eyebrow">${eyebrow}</span><h3>${title}</h3>${body}</section>`;
 switch(Number(a.num)){
  case 10:return wrap('THE SPECIALTY VALUE LENS','Four Ways to Understand Coffee Value',`<div class="journal-series-tiles"><div><b>01 · PHYSICAL</b><span>Condition, moisture, size, and defects.</span></div><div><b>02 · DESCRIPTIVE</b><span>Aroma, flavor, texture, and aftertaste.</span></div><div><b>03 · AFFECTIVE</b><span>Quality impressions and market preference.</span></div><div><b>04 · EXTRINSIC</b><span>Origin, traceability, and production information.</span></div></div>`);
  case 11:return wrap('ESPRESSO STARTING POINT','A Shot Is More Than a Timer',`<div class="journal-series-metrics"><div><b>DOSE</b><strong>18 g</strong><small>coffee in</small></div><div><b>YIELD</b><strong>36 g</strong><small>beverage out</small></div><div><b>RATIO</b><strong>1:2</strong><small>starting point</small></div><div><b>TIME</b><strong>25–30 s</strong><small>observe, then taste</small></div></div><p class="journal-series-visual-note">Illustrative baseline only. Basket, coffee, machine, and preference determine the final recipe.</p>`);
  case 12:return wrap('MICROFOAM WORKFLOW','From Air to a Silky Pour',`<div class="journal-series-steps"><div><b>01</b><strong>Introduce air</strong><span>Start with controlled aeration.</span></div><i>→</i><div><b>02</b><strong>Create a whirlpool</strong><span>Roll the milk to refine bubbles.</span></div><i>→</i><div><b>03</b><strong>Polish texture</strong><span>Look for a glossy, even surface.</span></div><i>→</i><div><b>04</b><strong>Pour with control</strong><span>Bring the pitcher close to the cup.</span></div></div>`);
  case 13:return wrap('POST-HARVEST PROCESS','A Fermentation Process Needs Control',`<div class="journal-series-steps"><div><b>01</b><strong>Select fruit</strong><span>Start with sound, ripe cherries.</span></div><i>→</i><div><b>02</b><strong>Prepare the lot</strong><span>Choose the process and vessel.</span></div><i>→</i><div><b>03</b><strong>Monitor conditions</strong><span>Track time, temperature, and hygiene.</span></div><i>→</i><div><b>04</b><strong>Dry and evaluate</strong><span>Stabilise, then cup the result.</span></div></div>`);
  case 14:return wrap('COFFEE BAG DECODER','Read the Label from Top to Bottom',`<div class="journal-series-label-grid"><div><b>ORIGIN</b><span>Where the coffee was sourced.</span></div><div><b>VARIETY</b><span>Which cultivated type is identified.</span></div><div><b>PROCESS</b><span>How fruit and seed were handled.</span></div><div><b>ROAST DATE</b><span>When this batch was roasted.</span></div><div><b>TASTING NOTES</b><span>What the roaster associated with the cup.</span></div><div><b>BREW ADVICE</b><span>A suggested place to begin.</span></div></div>`);
  case 15:return wrap('A SHORT HISTORY','Coffee’s Journey Across the Archipelago',`<div class="journal-series-timeline"><div><b>Late 17th century</b><span>Early coffee introductions and planting efforts in Java.</span></div><div><b>Early 18th century</b><span>Java coffee enters wider international trade.</span></div><div><b>19th century onward</b><span>Cultivation and trade extend across more islands.</span></div><div><b>Today</b><span>Regional traditions, producers, and specialty communities keep evolving.</span></div></div>`);
  case 16:return wrap('THE HOME COFFEE CORNER','Build a Setup Around Your Routine',`<div class="journal-series-tiles"><div><b>GRINDER</b><span>Consistent particle size.</span></div><div><b>BREWER</b><span>A method you enjoy using.</span></div><div><b>SCALE & TIMER</b><span>Repeatable measurements.</span></div><div><b>WATER & STORAGE</b><span>Clean water and fresh beans.</span></div></div>`);
  case 17:return wrap('AT A GLANCE','Single Origin and Blend Serve Different Purposes',`<div class="journal-series-compare"><div><b>SINGLE ORIGIN</b><span>One identifiable source</span><p>Explore a place, lot, or harvest and its particular character.</p></div><div><b>BLEND</b><span>Two or more components</span><p>Build a planned profile for balance, use, or consistency.</p></div></div>`);
  case 18:return wrap('PAIRING STARTER IDEAS','Try Contrasts and Complements',`<div class="journal-series-tiles"><div><b>CHOCOLATE</b><span>Compare cocoa-like notes with dark or milk chocolate.</span></div><div><b>PASTRY</b><span>Explore buttery texture with a bright, clean cup.</span></div><div><b>FRUIT</b><span>Notice how sweetness and acidity interact.</span></div><div><b>SAVOURY</b><span>Watch how salt and umami change perception.</span></div></div>`);
  case 19:return wrap('DECAFFEINATION METHODS','Different Routes to Reduce Caffeine',`<div class="journal-series-tiles"><div><b>WATER-BASED</b><span>Water and selective filtration.</span></div><div><b>ETHYL ACETATE</b><span>A solvent-based extraction route.</span></div><div><b>SUPERCRITICAL CO₂</b><span>Carbon dioxide under controlled conditions.</span></div><div><b>THE CUP</b><span>Quality still depends on bean, process, roast, and brew.</span></div></div>`);
  case 20:return wrap('FUTURE-READY COFFEE','Four Priorities for the Next Generation',`<div class="journal-series-tiles"><div><b>RESILIENCE</b><span>Adapt farms to local climate pressures.</span></div><div><b>RESEARCH</b><span>Use evidence to guide varieties and practices.</span></div><div><b>TRACEABILITY</b><span>Make origin and lot information useful.</span></div><div><b>PEOPLE</b><span>Create room for learning and new leadership.</span></div></div>`);
  default:return '';
 }
}

function seriesJournalArticleMarkup(key){
 const a=JOURNAL_SERIES_ARTICLES[key];
 if(!a)return '<article class="journal-short-article"><p>Artikel belum tersedia.</p></article>';
 const image=`assets/photos/journal/article${String(a.num).padStart(2,'0')}-hero.webp`;
 const sections=a.sections.map(([num,title,kicker,p1,p2,takeaway])=>`
  <section class="journal-article-section journal-series-section" id="journal-${a.key}-${num}">
   <div class="journal-section-heading"><span>${num}</span><div><span class="eyebrow">${esc(kicker)}</span><h3>${esc(title)}</h3></div></div>
   <p>${esc(p1)}</p><p>${esc(p2)}</p>
   <div class="journal-series-takeaway"><span class="eyebrow">KENANGAN NOTE</span><p>${esc(takeaway)}</p></div>
  </section>`).join('');
 const sources=a.sources.map(([label,url])=>`<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)} ↗</a>`).join('');
 const related=['coffee-sustainability','arabica-robusta','coffee-extraction'].filter(k=>k!==key).slice(0,2);
 const relatedCards=related.map(k=>{const x=JOURNAL_CONTENT[k];const img=k==='coffee-sustainability'?'article07-sustainability-hero.webp':k==='arabica-robusta'?'article08-arabica-robusta-hero.webp':'article09-extraction-hero.webp';return `<button type="button" class="journal-related-card" onclick="openJournal('${k}')"><img src="assets/photos/journal/${img}" alt="${esc(x.title)}" loading="lazy"><span><small>${esc(x.eyebrow)}</small><b>${esc(x.title)}</b><em>READ STORY →</em></span></button>`;}).join('');
 return `<article class="journal-article journal-series-article journal-series-${a.num}">
  <figure class="journal-cover journal-series-cover"><img src="${image}" alt="${esc(a.title)} — Kenangan Coffee Journal article image" fetchpriority="high"><figcaption>Kenangan Coffee Editorial · Article ${String(a.num).padStart(2,'0')}</figcaption></figure>
  <h2 class="journal-article-headline">${esc(a.title)}</h2>
  <div class="journal-byline"><span class="journal-author-mark">K</span><strong>Kenangan Coffee Editorial</strong><span class="journal-byline-divider">·</span><time datetime="2026-11-27">27 November 2026</time><span class="journal-byline-divider">·</span><span>${esc(a.readtime)}</span></div>
  <p class="journal-standfirst">${esc(a.tagline)}</p>
  <div class="journal-article-copy">
   <blockquote class="journal-series-quote"><span>“</span><p>${esc(a.quote)}</p></blockquote>
   <p>${esc(a.intro)}</p>
   ${seriesJournalVisualMarkup(a)}
   <div class="journal-series-overview"><span class="eyebrow">IN THIS JOURNAL</span><div>${a.sections.map((s,i)=>`<a href="#journal-${a.key}-${s[0]}"><b>${s[0]}</b><span>${esc(s[1])}</span></a>`).join('')}</div></div>
   ${sections}
   <div class="journal-series-conclusion"><span class="eyebrow">THE KENANGAN NOTE</span><h3>Keep Exploring. Keep Discovering.</h3><p>${esc(a.tagline)} Every cup is an invitation to learn something new about coffee, its people, and the world behind it.</p></div>
   <div class="journal-editorial-sources"><b>Further reading & references</b>${sources}</div>
   <div class="journal-related"><div class="journal-related-heading"><span class="eyebrow">KEEP EXPLORING</span><h3>More from the Journal.</h3></div>${relatedCards}</div>
  </div>
 </article>`;
}

function openJournal(key){
 const j=JOURNAL_CONTENT[key]||JOURNAL_CONTENT['natural-washed'];
 const modal=document.getElementById('journalModal');
 if(!modal)return;
 if(!modal.classList.contains('open'))journalReturnFocus=document.activeElement;
 document.getElementById('journalModalEyebrow').textContent=j.eyebrow;
 document.getElementById('journalModalTitle').textContent=j.title;
 const readtime=document.getElementById('journalModalReadtime');
 if(readtime)readtime.textContent=j.readtime||'4 MIN READ';
 const content=document.getElementById('journalModalContent');
 if(j.type==='long')content.innerHTML=naturalWashedArticleMarkup();
 else if(j.type==='origins')content.innerHTML=fiveOriginsArticleMarkup();
 else if(j.type==='brew')content.innerHTML=brewGuideArticleMarkup();
 else if(j.type==='roast')content.innerHTML=roastArticleMarkup();
 else if(j.type==='tasting')content.innerHTML=coffeeTastingArticleMarkup();
 else if(j.type==='farm')content.innerHTML=farmToCupArticleMarkup();
 else if(j.type==='sustainability')content.innerHTML=sustainabilityArticleMarkup();
 else if(j.type==='species')content.innerHTML=arabicaRobustaArticleMarkup();
 else if(j.type==='extraction')content.innerHTML=coffeeExtractionArticleMarkup();
 else if(j.type==='series')content.innerHTML=seriesJournalArticleMarkup(key);
 else content.innerHTML=`<div class="journal-short-article"><h2 class="journal-article-headline">${esc(j.title)}</h2><p>${esc(j.body||'')}</p><p>Setiap biji kopi membawa cerita dari kebun, proses pascapanen, roasting, hingga cara kita menyeduhnya. Teruslah bereksplorasi, catat rasa yang kamu temukan, dan pilih metode yang paling sesuai dengan karakter kopi pilihanmu.</p></div>`;
 document.body.classList.toggle('journal-long-open',j.type==='long'||j.type==='origins'||j.type==='brew'||j.type==='roast'||j.type==='tasting'||j.type==='farm'||j.type==='sustainability'||j.type==='species'||j.type==='extraction'||j.type==='series');
 attachJournalEngagement(key);
 modal.classList.add('open');
 modal.setAttribute('aria-hidden','false');
 const box=modal.querySelector('.journal-modal-box');
 if(box)box.scrollTop=0;
 const closeButton=modal.querySelector('.journal-modal-close');
 if(closeButton)closeButton.focus({preventScroll:true});
}
function closeJournal(){
 document.body.classList.remove('journal-long-open');
 const modal=document.getElementById('journalModal');
 if(!modal)return;
 modal.classList.remove('open');
 modal.setAttribute('aria-hidden','true');
 if(journalReturnFocus&&typeof journalReturnFocus.focus==='function')journalReturnFocus.focus({preventScroll:true});
 journalReturnFocus=null;
}
const journalModalElement=document.getElementById('journalModal');
journalModalElement?.addEventListener('click',event=>{if(event.target===journalModalElement)closeJournal();});

// V26 — direct cart interaction layer. Buttons are generated dynamically, so bind at document level.
document.addEventListener("click",function(e){
 const btn=e.target.closest("[data-cart-action]");
 if(!btn)return;
 e.preventDefault();e.stopPropagation();
 const action=btn.dataset.cartAction;
 const i=Number(btn.dataset.cartIndex);
 if(action==="qty-down")changeQty(i,-1);
 else if(action==="qty-up")changeQty(i,1);
 else if(action==="remove")removeFromCart(i);
 else if(action==="continue"){closeCart();location.hash="shop";}
});


// Journal social interactions — Likes are shared through Supabase; Saves remain private locally.
document.addEventListener('click',async function(e){
 const btn=e.target.closest('[data-journal-action]');if(!btn)return;
 e.preventDefault();e.stopPropagation();
 const key=btn.dataset.journalKey;if(!key)return;
 const action=btn.dataset.journalAction;
 if(action==='like'){await toggleJournalLike(key);return;}
 if(action==='save'){await toggleJournalSave(key);return;}
 if(action==='comment'){
  const section=document.getElementById(`journal-comments-${key}`);
  if(section){section.scrollIntoView({behavior:'smooth',block:'start'});section.querySelector('textarea')?.focus({preventScroll:true});}
 }
});
document.addEventListener('submit',async function(e){
 const form=e.target.closest('[data-journal-comment-form]');if(!form)return;
 e.preventDefault();e.stopPropagation();await postJournalComment(form);
});

// Robust interaction layer for dynamically rendered controls.
document.addEventListener("click",function(e){
 const el=e.target.closest("[data-action]");
 if(!el)return;
 e.preventDefault();
 e.stopPropagation();
 const action=el.dataset.action;
 if(action==="select-region"){selectRegion(el.dataset.region);return;}
 if(action==="open-product"){openProduct(el.dataset.product);return;}
 if(action==="add-cart"){addToCart(el.dataset.product);return;}
 if(action==="close-product"){closeProduct();return;}
 if(action==="open-journal"){openJournal(el.dataset.journal);return;}
});
document.addEventListener("keydown",function(e){
 if((e.key==="Enter"||e.key===" ") && e.target.matches("[data-action=select-region]")){e.preventDefault();selectRegion(e.target.dataset.region);}
});
