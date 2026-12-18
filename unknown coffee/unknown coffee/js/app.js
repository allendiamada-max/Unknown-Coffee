import { auth, db, firebaseConfigured } from "./firebase.js";
import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import {
  collection, doc, getDoc, getDocs, addDoc, updateDoc, deleteDoc,
  onSnapshot, query, where, orderBy, serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

const $ = id => document.getElementById(id);
const peso = n => "₱" + Number(n || 0).toFixed(2);
const defaultProducts = [
  {name:"Classic Latte",description:"Smooth espresso with steamed milk.",price:120,category:"Coffee",emoji:"☕",active:true},
  {name:"Caramel Macchiato",description:"Espresso, creamy milk, and caramel.",price:145,category:"Coffee",emoji:"🥤",active:true},
  {name:"Americano",description:"A clean, bold espresso with hot water.",price:100,category:"Coffee",emoji:"🫖",active:true},
  {name:"Mocha",description:"Espresso and chocolate with silky milk.",price:135,category:"Coffee",emoji:"🍫",active:true},
  {name:"Iced Spanish Latte",description:"Chilled espresso with sweet creamy milk.",price:150,category:"Cold",emoji:"🧋",active:true},
  {name:"Matcha Latte",description:"Earthy matcha blended with milk.",price:140,category:"Non-coffee",emoji:"🍵",active:true}
];
let products=[], cart={}, category="All", currentUser=null, userRole="customer";
let productUnsub=null, ordersUnsub=null, adminUnsub=null, authMode="signin", adminTab="orders";

function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2600)}
function showOverlay(id){$(id).classList.add("show");$(id).setAttribute("aria-hidden","false")}
function hideOverlay(id){$(id).classList.remove("show");$(id).setAttribute("aria-hidden","true")}
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>hideOverlay(b.dataset.close)));
document.querySelectorAll(".overlay").forEach(o=>o.addEventListener("click",e=>{if(e.target===o)hideOverlay(o.id)}));
$("year").textContent=new Date().getFullYear();

function renderMenu(){
 const list=products.filter(p=>p.active!==false && (category==="All"||p.category===category));
 $("menu-grid").innerHTML=list.length?list.map(p=>`<article class="product-card"><div class="product-art">${escapeHtml(p.emoji||"☕")}</div><div class="product-info"><div class="product-top"><h3>${escapeHtml(p.name)}</h3><span class="price">${peso(p.price)}</span></div><p>${escapeHtml(p.description||"Freshly prepared for you.")}</p><button class="add-button" data-add="${p.id}">＋ Add to order</button></div></article>`).join(""):'<p class="muted">No drinks in this category yet.</p>';
 document.querySelectorAll("[data-add]").forEach(b=>b.addEventListener("click",()=>addToCart(b.dataset.add)));
}
function escapeHtml(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function addToCart(id){const p=products.find(x=>x.id===id);if(!p)return;cart[id]=(cart[id]||0)+1;renderCartCount();toast(p.name+" added to your order")}
function renderCartCount(){$("cart-count").textContent=Object.values(cart).reduce((a,b)=>a+b,0)}
function cartRows(){return products.filter(p=>cart[p.id]).map(p=>({...p,qty:cart[p.id]}))}
function renderCart(){
 const items=cartRows(), el=$("cart-content");
 if(!items.length){el.innerHTML='<div class="empty">Your order is empty. Choose a drink from the menu to get started.</div>';return}
 const total=items.reduce((s,p)=>s+Number(p.price)*p.qty,0);
 el.innerHTML=items.map(p=>`<div class="cart-line"><div><b>${escapeHtml(p.name)}</b><div class="muted">${peso(p.price)} each</div></div><div class="qty"><button data-minus="${p.id}">−</button><b>${p.qty}</b><button data-plus="${p.id}">+</button><b>${peso(p.price*p.qty)}</b></div></div>`).join("")+
 `<div class="total"><span>Total</span><span>${peso(total)}</span></div>
 <label class="field">Order notes (optional)<textarea id="order-notes" rows="2" placeholder="Any preferences or instructions?"></textarea></label>
 <button id="checkout" class="button button-dark full">${currentUser?"Submit order":"Sign in to continue"}</button>
 <p class="muted small center">Payment is handled at the shop. No online payment is collected.</p>`;
 el.querySelectorAll("[data-minus]").forEach(b=>b.onclick=()=>changeQty(b.dataset.minus,-1));
 el.querySelectorAll("[data-plus]").forEach(b=>b.onclick=()=>changeQty(b.dataset.plus,1));
 $("checkout").onclick=()=>currentUser?submitOrder():openAuth();
}
function changeQty(id,delta){cart[id]=(cart[id]||0)+delta;if(cart[id]<=0)delete cart[id];renderCartCount();renderCart()}
$("open-cart").onclick=()=>{renderCart();showOverlay("cart-overlay")};

function openAuth(){authMode="signin";$("account-title").textContent="Sign in";$("auth-submit").textContent="Sign in";$("auth-toggle").innerHTML='New here? <button class="text-button" id="switch-auth">Create an account</button>';wireAuthSwitch();showOverlay("account-overlay")}
function wireAuthSwitch(){const b=$("switch-auth");if(b)b.onclick=()=>{authMode=authMode==="signin"?"signup":"signin";$("account-title").textContent=authMode==="signin"?"Sign in":"Create account";$("auth-submit").textContent=authMode==="signin"?"Sign in":"Create account";$("auth-toggle").innerHTML=authMode==="signin"?'New here? <button class="text-button" id="switch-auth">Create an account</button>':'Already registered? <button class="text-button" id="switch-auth">Sign in</button>';wireAuthSwitch()}}
$("auth-form").addEventListener("submit",async e=>{
 e.preventDefault();$("auth-message").textContent="";
 try{
  const email=$("auth-email").value.trim(),password=$("auth-password").value;
  if(authMode==="signup")await createUserWithEmailAndPassword(auth,email,password);
  else await signInWithEmailAndPassword(auth,email,password);
  hideOverlay("account-overlay");toast("Signed in successfully");
  if($("cart-overlay").classList.contains("show"))renderCart();
 }catch(err){$("auth-message").textContent=friendlyError(err)}
});
function friendlyError(e){const map={"auth/email-already-in-use":"That email is already registered.","auth/invalid-email":"Enter a valid email address.","auth/weak-password":"Password must be at least 6 characters.","auth/invalid-credential":"Email or password is incorrect.","auth/network-request-failed":"Network error. Check your connection."};return map[e.code]||e.message||"Something went wrong."}

async function submitOrder(){
 const items=cartRows();if(!items.length)return;
 const button=$("checkout");button.disabled=true;button.textContent="Submitting…";
 try{
  const total=items.reduce((s,p)=>s+Number(p.price)*p.qty,0);
  await addDoc(collection(db,"orders"),{
   customerUid:currentUser.uid,customerEmail:currentUser.email||"",
   items:items.map(p=>({productId:p.id,name:p.name,price:Number(p.price),quantity:p.qty,subtotal:Number(p.price)*p.qty})),
   total,notes:$("order-notes")?.value.trim()||"",status:"pending",
   createdAt:serverTimestamp(),updatedAt:serverTimestamp()
  });
  cart={};renderCartCount();renderCart();toast("Your order has been submitted!");
 }catch(err){toast("Could not submit order: "+err.message);button.disabled=false;button.textContent="Submit order"}
}

function watchProducts(){
 if(productUnsub)productUnsub();
 productUnsub=onSnapshot(collection(db,"products"),snap=>{
  products=snap.docs.map(d=>({id:d.id,...d.data()}));
  if(!products.length){$("menu-grid").innerHTML='<p class="muted">The menu is being prepared. Staff can add products from the dashboard.</p>';return}
  renderMenu();
 },err=>{$("menu-grid").innerHTML='<p class="danger">Could not load menu. Check Firestore rules and configuration.</p>';console.error(err)});
}

async function seedMenu(){
 const snap=await getDocs(collection(db,"products"));
 if(!snap.empty){toast("Products already exist.");return}
 for(const p of defaultProducts)await addDoc(collection(db,"products"),p);
 toast("Sample menu added.");
}

function watchMyOrders(){
 if(ordersUnsub)ordersUnsub();
 const q=query(collection(db,"orders"),where("customerUid","==",currentUser.uid),orderBy("createdAt","desc"));
 ordersUnsub=onSnapshot(q,snap=>{
  const rows=snap.docs.map(d=>({id:d.id,...d.data()}));
  $("my-orders").innerHTML=rows.length?rows.map(orderCard).join(""):'<div class="empty">You have not placed an order yet.</div>';
 },err=>{$("my-orders").innerHTML=`<p class="danger small">${escapeHtml(err.message)}</p>`});
}
function orderCard(o){
 const date=o.createdAt?.toDate?o.createdAt.toDate().toLocaleString():"Just now";
 return `<article class="order-card"><div class="order-card-head"><b>Order ${escapeHtml(o.id.slice(0,8).toUpperCase())}</b><span class="status ${escapeHtml(o.status)}">${escapeHtml(o.status)}</span></div><p class="muted small">${date}</p><div class="small">${(o.items||[]).map(i=>`${escapeHtml(i.name)} × ${i.quantity}`).join("<br>")}</div><div class="total"><span>Total</span><span>${peso(o.total)}</span></div>${o.notes?`<p class="muted small">Note: ${escapeHtml(o.notes)}</p>`:""}</article>`;
}
$("account-toggle")?.addEventListener("click",()=>{if(currentUser){signOut(auth)}else openAuth()});

async function loadRole(user){
 userRole="customer";
 try{const snap=await getDoc(doc(db,"users",user.uid));if(snap.exists())userRole=snap.data().role||"customer"}catch(e){console.warn("Could not read role",e)}
 updateAccountUI();
}
function updateAccountUI(){
 const nav=document.querySelector(".topbar nav");
 let controls=$("user-controls");if(!controls){controls=document.createElement("span");controls.id="user-controls";controls.style.display="contents";nav.insertBefore(controls,$("open-cart"))}
 if(currentUser){
  controls.innerHTML=`<button class="text-button" id="my-orders-button">My orders</button>${userRole==="admin"?'<button class="text-button" id="admin-button">Staff</button>':""}<button class="text-button" id="signout-button">Sign out</button>`;
  $("my-orders-button").onclick=()=>{watchMyOrders();showOverlay("orders-overlay")};
  $("signout-button").onclick=()=>signOut(auth);
  if(userRole==="admin")$("admin-button").onclick=()=>openAdmin();
 }else{controls.innerHTML='<button class="text-button" id="signin-button">Sign in</button>';$("signin-button").onclick=openAuth}
}
function openAdmin(){adminTab="orders";document.querySelectorAll("[data-admin-tab]").forEach(b=>b.classList.toggle("active",b.dataset.adminTab===adminTab));renderAdmin();showOverlay("admin-overlay")}
document.querySelectorAll("[data-admin-tab]").forEach(b=>b.onclick=()=>{adminTab=b.dataset.adminTab;document.querySelectorAll("[data-admin-tab]").forEach(x=>x.classList.toggle("active",x===b));renderAdmin()});
function renderAdmin(){
 if(userRole!=="admin"){$("admin-content").innerHTML='<p class="danger">Administrator access required.</p>';return}
 if(adminTab==="products"){renderAdminProducts();return}
 $("admin-content").innerHTML='<p class="muted small">Live incoming orders. Change the status as the order moves through preparation.</p><div id="admin-orders-list" class="muted small">Loading orders…</div>';
 if(adminUnsub)adminUnsub();
 const q=query(collection(db,"orders"),orderBy("createdAt","desc"));
 adminUnsub=onSnapshot(q,snap=>{
  const orders=snap.docs.map(d=>({id:d.id,...d.data()}));
  $("admin-orders-list").innerHTML=orders.length?`<div class="table-wrap"><table class="admin-table"><thead><tr><th>Order / customer</th><th>Items</th><th>Total</th><th>Placed</th><th>Status</th></tr></thead><tbody>${orders.map(o=>`<tr><td><b>${escapeHtml(o.id.slice(0,8).toUpperCase())}</b><br>${escapeHtml(o.customerEmail||"Customer")}</td><td>${(o.items||[]).map(i=>`${escapeHtml(i.name)} × ${i.quantity}`).join("<br>")}</td><td>${peso(o.total)}</td><td>${o.createdAt?.toDate?o.createdAt.toDate().toLocaleString():"Just now"}</td><td><select data-status="${o.id}">${["pending","accepted","preparing","ready","completed","cancelled"].map(s=>`<option ${o.status===s?"selected":""} value="${s}">${s}</option>`).join("")}</select></td></tr>`).join("")}</tbody></table></div>`:'<div class="empty">No orders yet.</div>';
  document.querySelectorAll("[data-status]").forEach(sel=>sel.onchange=async()=>{try{await updateDoc(doc(db,"orders",sel.dataset.status),{status:sel.value,updatedAt:serverTimestamp()});toast("Order status updated")}catch(e){toast("Update failed: "+e.message)}});
 },err=>{$("admin-orders-list").innerHTML=`<p class="danger">${escapeHtml(err.message)}</p>`});
}
function renderAdminProducts(){
 $("admin-content").innerHTML=`<p class="muted small">Add products or update/remove existing menu items.</p>
 <form id="new-product" class="inline-form">
 <label>Name<input name="name" required placeholder="Drink name"></label>
 <label>Description<input name="description" placeholder="Short description"></label>
 <label>Price<input name="price" type="number" min="1" step=".01" required placeholder="120"></label>
 <label>Category<select name="category"><option>Coffee</option><option>Non-coffee</option><option>Cold</option></select></label>
 <button>Add item</button></form>
 <div id="product-admin-list"></div>`;
 $("new-product").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await addDoc(collection(db,"products"),{name:f.get("name").trim(),description:f.get("description").trim(),price:Number(f.get("price")),category:f.get("category"),emoji:"☕",active:true});e.currentTarget.reset();toast("Product added")}catch(err){toast("Could not add product: "+err.message)}};
 const draw=()=>{$("product-admin-list").innerHTML=products.map(p=>`<div class="cart-line"><div><b>${escapeHtml(p.name)}</b><div class="muted">${peso(p.price)} · ${escapeHtml(p.category)}</div></div><div class="admin-actions"><button class="text-button" data-toggle="${p.id}">${p.active===false?"Enable":"Disable"}</button><button class="text-button danger" data-delete="${p.id}">Delete</button></div></div>`).join("")||'<p class="empty">No products found.</p>';
 document.querySelectorAll("[data-toggle]").forEach(b=>b.onclick=async()=>{const p=products.find(x=>x.id===b.dataset.toggle);try{await updateDoc(doc(db,"products",p.id),{active:p.active===false});toast("Product updated")}catch(e){toast(e.message)}});
 document.querySelectorAll("[data-delete]").forEach(b=>b.onclick=async()=>{if(!confirm("Delete this product from the menu?"))return;try{await deleteDoc(doc(db,"products",b.dataset.delete));toast("Product deleted")}catch(e){toast(e.message)}})};
 draw();
}

$("open-cart").addEventListener("click",()=>{renderCart();showOverlay("cart-overlay")});
onAuthStateChanged(auth,async user=>{
 currentUser=user;
 if(user){await loadRole(user);if(userRole==="admin"){} }
 else{userRole="customer";if(ordersUnsub)ordersUnsub();updateAccountUI()}
 if($("cart-overlay").classList.contains("show"))renderCart();
});

if(!firebaseConfigured){
 $("menu-grid").innerHTML='<div class="setup-notice"><b>Firebase setup required</b><p>Open <code>js/firebase.js</code> and replace the sample config with your Firebase Web app configuration. Then enable Email/Password Authentication and create Firestore.</p></div>';
 updateAccountUI();
}else{
 watchProducts();
document.addEventListener("click", (e) => {
  const button = e.target.closest("[data-category]");
  if (!button) return;

  document.querySelectorAll("[data-category]").forEach(btn => {
    btn.classList.remove("active");
  });

  button.classList.add("active");

  const category = button.dataset.category;

  // Update the menu using your existing filter function
  filterProducts(category);
});
}
