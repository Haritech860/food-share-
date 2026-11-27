// FOODSHARE - Supabase-backed application
const $ = id => document.getElementById(id);
let currentUser = null, currentProfile = null, authBusy = false;

function showMessage(message, type="info") { const el=$("loginMsg"); if(el){el.textContent=message;el.className=type;} }
function showRegister(){ $("loginView").style.display="none";$("registerView").style.display="block";showMessage(""); }
function showLogin(){ $("registerView").style.display="none";$("loginView").style.display="block";showMessage(""); }
function openLogin(){ $("loginModal").style.display="grid";showLogin(); }
function closeLogin(){ $("loginModal").style.display="none"; }
function resetUserUI(){
  currentUser=null;currentProfile=null;
  if($("navLoginBtn"))$("navLoginBtn").style.display="block";
  if($("navUserProfile"))$("navUserProfile").style.display="none";
  if($("dashboard"))$("dashboard").style.display="none";
  if($("activityDashboard"))$("activityDashboard").style.display="none";
}
function explainAuthError(message){
  const m=(message||"").toLowerCase();
  if(m.includes("invalid login credentials")) return "Invalid email or password. Check both, or use Forgot password to reset it.";
  if(m.includes("email not confirmed")) return "Please verify your email using the confirmation link, then log in.";
  if(m.includes("user not found")) return "No account exists for this email. Register first or check the email address.";
  if(m.includes("too many requests")) return "Too many attempts. Wait a few minutes and try again.";
  return message || "Login failed. Please try again.";
}
async function updateUserUI(user){
  if(!user)return;
  currentUser=user;
  const {data:profile,error}=await supabaseClient.from("profiles").select("id,full_name,role,email,created_at").eq("id",user.id).maybeSingle();
  if(error){console.error("Profile lookup:",error);showMessage("Login worked, but your profile could not be loaded. Ask the administrator to run the latest supabase-setup.sql.","error");return;}
  if(!profile){showMessage("Your account exists but its FoodShare profile is missing. Ask the administrator to run the profile repair SQL in README.","error");return;}
  currentProfile=profile;
  if($("navLoginBtn"))$("navLoginBtn").style.display="none";
  if($("navUserProfile"))$("navUserProfile").style.display="flex";
  if($("userEmailDisplay"))$("userEmailDisplay").textContent=user.email||"";
  if($("userRoleDisplay"))$("userRoleDisplay").textContent=(profile.role||"user").toUpperCase();
  if($("activityDashboard"))$("activityDashboard").style.display="block";
  if($("dashboard"))$("dashboard").style.display=profile.role==="admin"?"block":"none";
  await loadDonations();
  await loadMyActivity();
  if(profile.role==="admin")await loadAdminDashboard();
}
async function loadUserSession(){
  const {data,error}=await supabaseClient.auth.getSession();
  if(error){console.error(error);return;}
  if(data.session)await updateUserUI(data.session.user);else{resetUserUI();await loadDonations();}
}

$("registerForm")?.addEventListener("submit",async function(e){
  e.preventDefault();
  const name=$("registerName").value.trim(),email=$("registerEmail").value.trim(),password=$("registerPassword").value,role=$("registerRole").value;
  showMessage("Creating account...");
  const {data,error}=await supabaseClient.auth.signUp({email,password,options:{data:{full_name:name,role}}});
  if(error){showMessage(explainAuthError(error.message),"error");return;}
  this.reset();
  if(data.session&&data.user){await updateUserUI(data.user);showMessage("Account created successfully!","success");setTimeout(closeLogin,900);}
  else{showMessage("Registration received. Check your email for the verification link, then log in.","success");showLogin();}
});
$("loginForm")?.addEventListener("submit",async function(e){
  e.preventDefault();if(authBusy)return;authBusy=true;
  const btn=$("loginSubmitBtn");btn.disabled=true;btn.textContent="Signing in...";showMessage("Verifying credentials...");
  try{
    const {data,error}=await supabaseClient.auth.signInWithPassword({email:$("loginEmail").value.trim(),password:$("loginPassword").value});
    if(error){showMessage(explainAuthError(error.message),"error");return;}
    await updateUserUI(data.user);this.reset();if(currentProfile){showMessage("Login successful!","success");setTimeout(closeLogin,900);}
  }catch(err){console.error(err);showMessage("Could not connect to the login service. Check your internet connection and Supabase configuration.","error");}
  finally{authBusy=false;btn.disabled=false;btn.textContent="Login →";}
});
async function forgotPassword(){
  const email=$("loginEmail").value.trim();if(!email)return showMessage("Enter your registered email first.","error");
  const {error}=await supabaseClient.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});
  showMessage(error?"Could not send reset email: "+error.message:"Password reset email sent. Check your inbox and spam folder.",error?"error":"success");
}
async function logoutUser(){const {error}=await supabaseClient.auth.signOut();if(error)return alert(error.message);resetUserUI();await loadDonations();alert("Logged out.");}
Object.assign(window,{openLogin,closeLogin,showLogin,showRegister,forgotPassword,logoutUser});

supabaseClient.auth.onAuthStateChange((event,session)=>{
  if(event==="SIGNED_OUT"){resetUserUI();loadDonations();}
  else if(event==="SIGNED_IN"&&session)setTimeout(()=>{if(currentUser?.id!==session.user.id)updateUserUI(session.user);},0);
});
function safe(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));}
function foodEmoji(type){const t=String(type||"").toLowerCase();if(t.includes("fruit")||t.includes("vegetable"))return "🥦";if(t.includes("bakery"))return "🥖";if(t.includes("packaged"))return "🥫";return "🍱";}
function renderDonationCards(rows){
  const box=$("donationCards");if(!box)return;
  if(!rows.length){box.innerHTML='<p class="success">No available donations right now. Please check again soon.</p>';return;}
  box.innerHTML=rows.map(r=>{const canClaim=currentUser&&currentProfile?.role==="receiver"&&r.donor_id!==currentUser.id;
    return `<article class="food-card" data-id="${safe(r.id)}"><div class="food-image meal">${foodEmoji(r.food_type)}<span class="available-badge">● Available</span></div><div class="food-body"><div class="food-meta">${safe(r.quantity)} SERVINGS · AVAILABLE</div><h3>${safe(r.food_type)}</h3><p>📍 ${safe(r.location)}</p><p>Donated by ${safe(r.donor_name)}</p><p>Available until: ${safe(r.available_until||"Not specified")}</p>${r.notes?`<small>${safe(r.notes)}</small>`:""}${canClaim?`<button type="button" onclick="claimDonation('${safe(r.id)}',this)">Claim Donation →</button>`:""}</div></article>`;
  }).join("");
}
async function loadDonations(){
  const {data,error}=await supabaseClient.from("donations").select("id,donor_id,donor_name,food_type,quantity,location,available_until,notes,status").eq("status","available").order("created_at",{ascending:false});
  if(error){console.error("Donation load:",error);if($("donationCards"))$("donationCards").innerHTML='<p class="success">Unable to load donations. Check database setup and Row Level Security policies.</p>';return;}
  renderDonationCards(data||[]);
}
$("donationForm")?.addEventListener("submit",async function(e){
  e.preventDefault();if(!currentUser){$("success").textContent="Please log in as a donor to submit a donation.";openLogin();return;}
  if(!["donor","admin"].includes(currentProfile?.role)){$("success").textContent="Only donor accounts can submit donations.";return;}
  const btn=this.querySelector('button[type="submit"]');btn.disabled=true;btn.textContent="Saving...";
  const payload={donor_id:currentUser.id,donor_name:$("donor").value.trim(),food_type:$("foodType").value,quantity:Number($("quantity").value),location:$("location").value.trim(),available_until:$("until").value||null,contact:$("contact").value.trim(),notes:$("notes").value.trim(),status:"available"};
  const {error}=await supabaseClient.from("donations").insert(payload);btn.disabled=false;btn.textContent="Submit Donation →";
  if(error){console.error(error);$("success").textContent="Save failed: "+error.message;return;}
  $("success").textContent="✓ Donation saved successfully!";this.reset();await loadDonations();await loadMyActivity();if(currentProfile.role==="admin")await loadAdminDashboard();
});
async function claimDonation(id,button){
  if(!currentUser||currentProfile?.role!=="receiver"){alert("Log in with an NGO / Receiver account to claim donations.");if(!currentUser)openLogin();return;}
  button.disabled=true;
  const {data,error}=await supabaseClient.from("donations").update({status:"claimed",claimed_by:currentUser.id,claimed_at:new Date().toISOString()}).eq("id",id).eq("status","available").select("id").maybeSingle();
  if(error||!data){button.disabled=false;alert(error?.message||"Already claimed. Refresh and try again.");return;}
  await loadDonations();await loadMyActivity();
}
async function completeDonation(id,button){
  if(!currentUser||!currentProfile)return;button.disabled=true;
  const {data,error}=await supabaseClient.from("donations").update({status:"completed"}).eq("id",id).eq("status","claimed").eq("claimed_by",currentUser.id).select("id").maybeSingle();
  if(error||!data){button.disabled=false;alert(error?.message||"Could not complete this record. Refresh and try again.");return;}
  await loadMyActivity();if(currentProfile.role==="admin")await loadAdminDashboard();
}
Object.assign(window,{claimDonation,completeDonation});
async function loadMyActivity(){
  if(!currentUser||!currentProfile)return;
  const {data,error}=await supabaseClient.from("donations").select("id,donor_id,donor_name,food_type,quantity,location,status,created_at,claimed_by,claimed_at").or(`donor_id.eq.${currentUser.id},claimed_by.eq.${currentUser.id}`).order("created_at",{ascending:false});
  if(error){console.error("Activity load:",error);if($("myActivityBody"))$("myActivityBody").innerHTML='<tr><td colspan="7">Could not load activity. Check donations SELECT policy.</td></tr>';return;}
  const rows=data||[],donated=rows.filter(r=>r.donor_id===currentUser.id),received=rows.filter(r=>r.claimed_by===currentUser.id);
  $("myDonated").textContent=donated.length;$("myReceived").textContent=received.length;$("myActive").textContent=rows.filter(r=>r.status==="available"||r.status==="claimed").length;$("myCompleted").textContent=rows.filter(r=>r.status==="completed").length;
  const body=$("myActivityBody");if(!body)return;
  if(!rows.length){body.innerHTML='<tr><td colspan="7" style="text-align:center;padding:22px;">No donation activity yet.</td></tr>';return;}
  body.innerHTML=rows.map(r=>{const role=r.donor_id===currentUser.id?"Donated":"Received";const action=r.status==="claimed"&&r.claimed_by===currentUser.id?`<button type="button" onclick="completeDonation('${safe(r.id)}',this)">Mark completed</button>`:"—";
    return `<tr><td>${safe(r.food_type)}</td><td>${safe(r.quantity)}</td><td>${safe(r.location)}</td><td>${role}</td><td>${safe(r.status.toUpperCase())}</td><td>${safe(r.created_at?new Date(r.created_at).toLocaleDateString():"—")}</td><td>${action}</td></tr>`;
  }).join("");
}
function renderUserTable(users){const tbody=$("userTableBody");if(!tbody)return;if(!users.length){tbody.innerHTML='<tr><td colspan="5" style="text-align:center;padding:24px;">No registered users found.</td></tr>';return;}
  tbody.innerHTML=users.map((u,i)=>{const cls=u.role==="admin"?"admin":u.role==="receiver"?"ngo":"donor";const role=u.role==="receiver"?"NGO / Receiver":u.role[0].toUpperCase()+u.role.slice(1);return `<tr><td>#${i+1}</td><td class="user-email">👤 ${safe(u.email||"")}</td><td><span class="role-badge ${cls}">${safe(role)}</span></td><td>${safe(u.created_at?new Date(u.created_at).toLocaleString():"—")}</td><td><span class="status-badge synced">● Supabase</span></td></tr>`;}).join("");
}
async function loadAdminDashboard(){
  const [{data:profiles,error:pe},{data:donations,error:de}]=await Promise.all([supabaseClient.from("profiles").select("id,full_name,role,created_at,email").order("created_at",{ascending:false}),supabaseClient.from("donations").select("id,status")]);
  if(pe)console.error("Admin profiles:",pe);if(de)console.error("Admin donations:",de);renderUserTable(pe?[]:(profiles||[]));const rows=donations||[];
  if($("total"))$("total").textContent=String(rows.length);if($("pending"))$("pending").textContent=String(rows.filter(x=>x.status==="available").length);if($("completed"))$("completed").textContent=String(rows.filter(x=>x.status==="completed").length);if($("ngoCount"))$("ngoCount").textContent=String((profiles||[]).filter(x=>x.role==="receiver").length);
}
function toggleMenu(){const n=document.querySelector(".nav-links");if(!n)return;n.style.display=n.style.display==="flex"?"none":"flex";n.style.position="absolute";n.style.top="108px";n.style.left="15px";n.style.right="15px";n.style.padding="18px";n.style.background="white";n.style.flexDirection="column";n.style.borderRadius="14px";n.style.boxShadow="0 15px 30px rgba(0,0,0,.1)";}
function exportUsersToCSV(){const rows=[...document.querySelectorAll("#userTableBody tr")].map(tr=>[...tr.children].map(td=>'"'+td.innerText.replace(/"/g,'""')+'"').join(","));if(!rows.length||rows[0].includes("No registered users"))return alert("No user data to export.");const url=URL.createObjectURL(new Blob([["S.No,Email,Role,Created At,Source",...rows].join("\r\n")],{type:"text/csv;charset=utf-8;"}));const a=document.createElement("a");a.href=url;a.download="FoodShare_Users.csv";a.click();URL.revokeObjectURL(url);}
function openGoogleSheet(){const url=localStorage.getItem("foodshare_sheet_view_url");if(url)window.open(url,"_blank","noopener");else alert("Records are stored in Supabase. Google Sheets sync is not configured; use Supabase Table Editor to view records.");}
function setGoogleSheetLink(){const v=prompt("Optional Google Sheets URL:");if(v&&/^https:\/\/docs\.google\.com\/spreadsheets\//.test(v.trim())){localStorage.setItem("foodshare_sheet_view_url",v.trim());alert("Link saved.");}else if(v)alert("Enter a valid Google Sheets URL.");}
function clearUserLogs(){alert("For safety, user records cannot be deleted from this dashboard. Manage accounts in Supabase Authentication.");}
Object.assign(window,{toggleMenu,exportUsersToCSV,openGoogleSheet,setGoogleSheetLink,clearUserLogs});
document.addEventListener("DOMContentLoaded",loadUserSession);
window.addEventListener("click",e=>{if(e.target?.id==="loginModal")closeLogin();});
