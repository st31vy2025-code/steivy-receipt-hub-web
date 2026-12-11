/* Steivy Hub — applicant onboarding
   Apply → admin approves → training + exam → admin passes → requirements → admin approves → contract e-sign → admin activates.
   Loaded on demand by app.js (like training.js). Free-plan friendly: no Storage, no Cloud Functions, no listeners
   (applicants read their own doc on demand; the admin already listens to /users).
   Setup steps are in docs/ONBOARDING.md. */

/* ---- Admin e-mail alerts through EmailJS (free: 200 e-mails/month). Leave empty to turn e-mails off. ---- */
const EMAILJS = { serviceId: "", templateId: "", publicKey: "" };

const ID_TYPES = ["Philippine passport", "Driver's license", "UMID", "PhilSys National ID", "Postal ID", "PRC ID", "Voter's ID", "Other government ID"];
const STEPS = ["Applied", "Approved", "Training & exam", "Requirements", "Contract", "Active"];
const STEP_OF = { applied: 0, training: 2, requirements: 3, req_review: 3, contract: 4, signed: 4, active: 5 };
const STAGE_LABEL = {
  applied: "New application", training: "In training", requirements: "Sending requirements", req_review: "Requirements to review",
  contract: "Signing contract", signed: "Ready to activate", active: "Active", rejected: "Rejected"
};
const NEEDS_ACTION = ["applied", "req_review", "signed"];

const when = ts => {
  try { const d = ts && ts.toDate ? ts.toDate() : ts instanceof Date ? ts : ts ? new Date(ts) : null; return d && !isNaN(d) ? d.toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" }) : "—" }
  catch { return "—" }
};
const stageOf = u => (u && u.stage) || (u && u.status === "approved" ? "training" : "applied");
const $id = id => document.getElementById(id);
const errMsg = e => e && e.code === "permission-denied" ? "Permission denied. Publish the Firestore rules from docs/ONBOARDING.md, then try again." : e && e.code === "unavailable" ? "No internet connection." : "Something went wrong. Please try again.";

/* ---------- e-mail to the admin (never throws) ---------- */
async function notifyAdmin(kind, d) {
  if (!EMAILJS.serviceId || !EMAILJS.templateId || !EMAILJS.publicKey) return false;
  const subject = kind === "new_application" ? "New applicant: " + d.name
    : kind === "requirements" ? "Applicant sent requirements: " + d.name
    : "Applicant signed the contract: " + d.name;
  const note = kind === "new_application" ? "A new person applied. Open the Applicants page to approve or reject."
    : kind === "requirements" ? "All requirements are in (verified email, ID, billing address). Open the Applicants page to review them."
    : "The contract was signed online. Open the Applicants page to activate the worker.";
  try {
    const r = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        service_id: EMAILJS.serviceId, template_id: EMAILJS.templateId, user_id: EMAILJS.publicKey,
        template_params: {
          subject, message: note, applicant_name: d.name, applicant_email: d.email, applicant_address: d.address || "",
          id_type: d.idType || "", billing_address: d.billing || "", admin_link: location.origin + "/?page=applicants"
        }
      })
    });
    return r.ok;
  } catch (e) { console.warn("admin e-mail failed", e); return false }
}

/* ---------- compress an ID photo so it fits in one Firestore document (free plan, no Storage) ---------- */
async function compressImage(file) {
  const img = await new Promise((res, rej) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => { URL.revokeObjectURL(url); res(im) };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error("bad image")) };
    im.src = url;
  });
  let max = 1400, q = 0.75;
  for (let i = 0; i < 6; i++) {
    const r = Math.min(1, max / Math.max(img.width, img.height)), cv = document.createElement("canvas");
    cv.width = Math.max(1, Math.round(img.width * r)); cv.height = Math.max(1, Math.round(img.height * r));
    cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
    const out = cv.toDataURL("image/jpeg", q);
    if (out.length <= 700000) return out;
    q -= 0.1; max = Math.round(max * 0.85);
  }
  throw new Error("too big");
}

/* =====================================================================
   1) APPLY FORM (login page)
   ===================================================================== */
export function openApply(c) {
  if (!c.configured || !c.auth) { c.toast("Applications need Firebase to be set up."); return }
  $id("onbApply")?.remove();
  const w = document.createElement("div");
  w.id = "onbApply"; w.className = "sh-modal"; w.style.zIndex = "1500";
  w.innerHTML = `<div class="sh-modal-card onb-card" role="dialog" aria-modal="true" aria-labelledby="onbT">
    <h3 id="onbT">Apply to work with us</h3>
    <p class="muted" style="margin:0 0 14px">Use your <b>real full name</b>, your real address and an email you can open. Your admin reviews every application.</p>
    <form id="onbForm" novalidate>
      <div class="field"><label for="onbName">FULL NAME</label><input id="onbName" maxlength="80" autocomplete="name" placeholder="First and last name" required></div>
      <div class="field"><label for="onbAddr">HOME ADDRESS</label><textarea id="onbAddr" rows="2" maxlength="300" autocomplete="street-address" placeholder="House no., street, barangay, city, province" required></textarea></div>
      <div class="field"><label for="onbEmail">EMAIL ADDRESS</label><input id="onbEmail" type="email" inputmode="email" autocapitalize="off" spellcheck="false" autocomplete="email" placeholder="you@example.com" required></div>
      <div class="field"><label for="onbPw">CREATE A PASSWORD</label><input id="onbPw" type="password" minlength="8" autocomplete="new-password" placeholder="At least 8 characters" required></div>
      <div class="field"><label for="onbPw2">CONFIRM PASSWORD</label><input id="onbPw2" type="password" autocomplete="new-password" placeholder="Type it again" required></div>
      <label class="sh-check"><input type="checkbox" id="onbConsent"><span>I am 18 or older and I agree to the <a href="privacy.html" target="_blank" rel="noopener">Privacy Policy</a> and <a href="terms.html" target="_blank" rel="noopener">Terms</a>. I understand my name, address and ID are used only to review my application.</span></label>
      <div class="notice warn" id="onbErr" role="alert" hidden style="margin-top:12px"></div>
      <div class="sh-modal-actions"><button type="button" class="btn btn-ghost" id="onbCancel">Cancel</button><button type="submit" class="btn btn-primary" id="onbGo">Submit application</button></div>
    </form></div>`;
  document.body.appendChild(w);
  $id("onbName").focus();
  const close = () => w.remove(), err = $id("onbErr");
  const show = m => { err.textContent = m; err.hidden = false };
  $id("onbCancel").addEventListener("click", close);
  $id("onbForm").addEventListener("input", () => { err.hidden = true });
  $id("onbForm").addEventListener("submit", async e => {
    e.preventDefault(); err.hidden = true;
    const name = $id("onbName").value.trim().replace(/\s+/g, " "), address = $id("onbAddr").value.trim(),
      email = $id("onbEmail").value.trim().toLowerCase(), pw = $id("onbPw").value, pw2 = $id("onbPw2").value;
    if (name.length < 5 || !name.includes(" ")) return show("Please type your full real name (first and last name).");
    if (address.length < 8) return show("Please type your complete home address.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return show("Please type a valid email address.");
    if (pw.length < 8) return show("Your password needs at least 8 characters.");
    if (pw !== pw2) return show("The two passwords are not the same.");
    if (!$id("onbConsent").checked) return show("Please tick the box to confirm you agree.");
    const btn = $id("onbGo"); btn.disabled = true; btn.textContent = "Submitting…";
    c.setApplying(true);
    let cred = null;
    try {
      cred = await c.fb.createUserWithEmailAndPassword(c.auth, email, pw);
      await c.fb.setDoc(c.fb.doc(c.db, "users", cred.user.uid), {
        displayName: name, email, address, role: "applicant", status: "pending", stage: "applied", isActive: true,
        assignedAccountIds: [], privacyConsent: true, createdAt: c.fb.serverTimestamp(), updatedAt: c.fb.serverTimestamp()
      });
      try { await c.fb.sendEmailVerification(cred.user) } catch (x) { console.warn("verification e-mail failed", x) }
      notifyAdmin("new_application", { name, email, address });
      try { await c.fb.signOut(c.auth) } catch { }
      w.querySelector(".onb-card").innerHTML = `<div class="onb-done"><div class="onb-check">✓</div><h3>Application received</h3>
        <p>Thank you, <b>${c.esc(name)}</b>. We sent a verification link to <b>${c.esc(email)}</b> — please open it (check spam too).</p>
        <p class="muted">Your admin will review your application. You can sign in after you are approved.</p>
        <button type="button" class="btn btn-primary btn-block" id="onbBack">Back to sign in</button></div>`;
      $id("onbBack").addEventListener("click", () => { close(); c.renderLogin() });
    } catch (x) {
      console.error("apply failed", x);
      if (cred && cred.user) { try { await cred.user.delete() } catch { } }
      const code = x && x.code;
      show(code === "auth/email-already-in-use" ? "That email already has an account. Sign in instead, or use “Forgot password?”."
        : code === "auth/invalid-email" ? "That email address is not valid."
        : code === "auth/weak-password" ? "Please choose a stronger password."
        : code === "auth/network-request-failed" ? "No connection. Check your internet and try again."
        : code === "auth/too-many-requests" ? "Too many attempts. Please wait a few minutes."
        : errMsg(x));
      btn.disabled = false; btn.textContent = "Submit application";
    } finally { setTimeout(() => c.setApplying(false), 2500) }
  });
}

/* =====================================================================
   2) APPLICANT PORTAL (“My application” page)
   ===================================================================== */
function stepper(stage) {
  const cur = STEP_OF[stage] ?? 2, waiting = stage === "req_review" || stage === "signed";
  return `<ol class="onb-steps" aria-label="Application progress">${STEPS.map((s, i) => {
    const st = i < cur ? "done" : i === cur ? (waiting ? "wait" : "now") : "todo";
    return `<li class="onb-step ${st}"><span class="onb-dot">${st === "done" ? "✓" : i + 1}</span><span class="onb-lbl">${s}</span></li>`;
  }).join("")}</ol>`;
}

export function applicationHtml(c) {
  const p = c.profile, stage = stageOf(p), verified = !!(c.auth && c.auth.currentUser && c.auth.currentUser.emailVerified);
  let body = "";
  if (stage === "training") {
    body = `<h3>Step 1 — Training and exam</h3>
      <p>Read the lessons, practise in the simulator, then take the final exam. When you finish, your admin checks your result and tells you if you passed.</p>
      <button type="button" class="btn btn-primary" data-onb="open-training">Open Training →</button>`;
  } else if (stage === "requirements") {
    body = `<h3>Step 2 — Your requirements</h3>
      <p class="muted">Your admin approved your exam. Please send the 3 items below.</p>
      <div class="onb-req"><b>1. Email</b><span>${c.esc(p.email || "")}
        <i class="onb-chip ${verified ? "ok" : "warn"}">${verified ? "Verified" : "Not verified yet"}</i></span>
        ${verified ? "" : `<div class="onb-inline"><button type="button" class="btn btn-light" data-onb="resend">Send verification email</button><button type="button" class="btn btn-ghost" data-onb="verified">I verified it</button></div>`}</div>
      <div class="onb-req"><b>2. Government ID</b>
        <div class="field"><label for="onbIdType">ID TYPE</label><select id="onbIdType">${ID_TYPES.map(t => `<option>${c.esc(t)}</option>`).join("")}</select></div>
        <div class="field"><label for="onbIdFile">PHOTO OF THE ID (clear, all corners visible)</label><input id="onbIdFile" type="file" accept="image/*"></div>
        <img id="onbIdPrev" class="onb-prev" alt="" hidden></div>
      <div class="onb-req"><b>3. Billing address</b>
        <div class="field"><label for="onbBill">ADDRESS FOR PAYMENTS / BILLING</label><textarea id="onbBill" rows="2" maxlength="300" placeholder="House no., street, barangay, city, province">${c.esc(p.address || "")}</textarea></div></div>
      <label class="sh-check"><input type="checkbox" id="onbIdOk"><span>I confirm these are my own real documents. My ID is used only to verify me and is deleted after the admin checks it.</span></label>
      <div class="notice warn" id="onbReqErr" role="alert" hidden style="margin-top:12px"></div>
      <button type="button" class="btn btn-primary" id="onbSendReq" data-onb="send-req" style="margin-top:12px">Send requirements</button>`;
  } else if (stage === "req_review") {
    body = `<h3>Requirements received</h3><p>Your admin is checking your email, ID and billing address. Tap <b>Refresh</b> later — your contract appears here as soon as you are approved.</p>`;
  } else if (stage === "contract") {
    body = `<h3>Step 3 — Sign your contract</h3>
      <div class="onb-who"><div><small>NAME</small><b>${c.esc(p.displayName || "")}</b></div><div><small>ADDRESS</small><b>${c.esc(p.address || "")}</b></div><div><small>EMAIL</small><b>${c.esc(p.email || "")}</b></div></div>
      <div id="agrBox" class="onb-contract" tabindex="0">${c.agreementBodyHtml()}</div>
      <div class="notice warn" id="onbScrollHint" style="margin-top:12px">Scroll to the bottom to continue.</div>
      <label class="sh-check" id="onbCkWrap" style="opacity:.5"><input type="checkbox" id="onbCk" disabled><span>I have read, understood, and agree to this contract.</span></label>
      <div class="field"><label for="onbSign">TYPE YOUR FULL NAME AS YOUR SIGNATURE</label><input id="onbSign" maxlength="80" autocomplete="name" value="${c.esc(p.displayName || "")}"></div>
      <div class="notice warn" id="onbSignErr" role="alert" hidden style="margin-bottom:12px"></div>
      <button type="button" class="btn btn-primary" id="onbSignBtn" data-onb="sign" disabled>Sign contract</button>`;
  } else if (stage === "signed") {
    const a = p.agreement || {};
    body = `<h3>Contract signed ✓</h3><p>Thank you, <b>${c.esc(a.signedName || p.displayName || "")}</b>. Signed on ${c.esc(when(a.acceptedAt))}. Your admin will activate your worker account soon. Tap <b>Refresh</b> to check.</p>`;
  } else {
    body = `<h3>Your application</h3><p>Status: ${c.esc(STAGE_LABEL[stage] || stage)}.</p>`;
  }
  return `<div class="onb-page"><div class="welcome"><div><h2>Welcome, ${c.esc((p.displayName || "").split(" ")[0] || "applicant")}</h2>
    <p>Follow the steps below. Your admin reviews each step before the next one opens.</p></div></div>
    ${stepper(stage)}<div class="onb-panel card">${body}</div>
    <div class="onb-foot"><button type="button" class="btn btn-ghost" data-onb="refresh">↻ Refresh status</button></div></div>`;
}

async function refresh(c, quiet) {
  try {
    const s = await c.fb.getDoc(c.fb.doc(c.db, "users", c.currentUser.uid));
    if (!s.exists()) { await c.fb.signOut(c.auth); return }
    const d = s.data();
    if (d.role && d.role !== "applicant") { c.toast("Approved! Opening your workspace…"); setTimeout(() => location.reload(), 900); return }
    if (d.status !== "approved") { c.toast(d.status === "rejected" ? "Your application was not approved." : "Your account is no longer active."); await c.fb.signOut(c.auth); return }
    const before = stageOf(c.profile);
    Object.assign(c.profile, d);
    if (stageOf(c.profile) !== before || !quiet) c.render();
    if (!quiet) c.toast(stageOf(c.profile) === before ? "No changes yet." : "Updated.");
  } catch (e) { console.warn("refresh failed", e); quiet || c.toast("Could not refresh. Check your internet.") }
}

let visBound = false;
async function sendRequirements(c) {
  const err = $id("onbReqErr"), show = m => { err.textContent = m; err.hidden = false; err.scrollIntoView({ block: "center" }) };
  err.hidden = true;
  const file = $id("onbIdFile").files[0], bill = $id("onbBill").value.trim(), idType = $id("onbIdType").value;
  try { await c.auth.currentUser.reload(); await c.auth.currentUser.getIdToken(true) } catch { }
  if (!c.auth.currentUser.emailVerified) return show("Please verify your email first (open the link we sent you), then tap “I verified it”.");
  if (!file) return show("Please add a photo of your ID.");
  if (bill.length < 8) return show("Please type your complete billing address.");
  if (!$id("onbIdOk").checked) return show("Please tick the confirmation box.");
  const btn = $id("onbSendReq"); btn.disabled = true; btn.textContent = "Sending…";
  try {
    let img; try { img = await compressImage(file) } catch { btn.disabled = false; btn.textContent = "Send requirements"; return show("Could not read that photo. Please use a JPG or PNG picture.") }
    const uid = c.currentUser.uid, ts = c.fb.serverTimestamp();
    await c.fb.setDoc(c.fb.doc(c.db, "applicantFiles", uid), { idImage: img, idType, updatedAt: ts });
    await c.fb.updateDoc(c.fb.doc(c.db, "users", uid), { stage: "req_review", requirements: { billingAddress: bill, idType, idSubmittedAt: ts }, updatedAt: ts });
    notifyAdmin("requirements", { name: c.profile.displayName, email: c.profile.email, address: c.profile.address, idType, billing: bill });
    c.profile.stage = "req_review"; c.toast("Requirements sent. Your admin will review them."); c.render();
  } catch (e) { console.error("send requirements failed", e); show(errMsg(e)); btn.disabled = false; btn.textContent = "Send requirements" }
}

async function signContract(c) {
  const err = $id("onbSignErr"), name = $id("onbSign").value.trim();
  err.hidden = true;
  const btn = $id("onbSignBtn"); btn.disabled = true;
  try {
    const uid = c.currentUser.uid, ts = c.fb.serverTimestamp();
    await c.fb.updateDoc(c.fb.doc(c.db, "users", uid), { stage: "signed", agreement: { version: c.AGREEMENT_VERSION, signedName: name, acceptedAt: ts }, updatedAt: ts });
    notifyAdmin("signed", { name: c.profile.displayName, email: c.profile.email, address: c.profile.address });
    await refresh(c, true); c.toast("Contract signed. Thank you!");
  } catch (e) { console.error("sign failed", e); err.textContent = errMsg(e); err.hidden = false; btn.disabled = false }
}

function wireApplication(c) {
  const root = $id("pageContent"); if (!root) return;
  root.querySelectorAll("[data-onb]").forEach(b => b.addEventListener("click", async () => {
    const a = b.dataset.onb;
    if (a === "open-training") c.go("training");
    else if (a === "refresh") { b.disabled = true; await refresh(c, false); b.disabled = false }
    else if (a === "resend") { try { await c.fb.sendEmailVerification(c.auth.currentUser); c.toast("Verification email sent. Check your inbox and spam.") } catch (e) { c.toast(e && e.code === "auth/too-many-requests" ? "Too many requests. Please wait a few minutes." : "Could not send the email. Try again.") } }
    else if (a === "verified") { try { await c.auth.currentUser.reload(); await c.auth.currentUser.getIdToken(true) } catch { } c.toast(c.auth.currentUser.emailVerified ? "Email verified ✓" : "Not verified yet. Open the link in the email first."); c.render() }
    else if (a === "send-req") sendRequirements(c);
    else if (a === "sign") signContract(c);
  }));
  const file = $id("onbIdFile"), prev = $id("onbIdPrev");
  file && file.addEventListener("change", () => {
    const f = file.files[0]; if (!f) { prev.hidden = true; return }
    prev.src = URL.createObjectURL(f); prev.hidden = false;
  });
  const box = $id("agrBox"), ck = $id("onbCk"), nm = $id("onbSign"), go = $id("onbSignBtn");
  if (box && ck && go) {
    const upd = () => { go.disabled = !(ck.checked && nm.value.trim().length >= 2) };
    const chk = () => { if (box.scrollTop + box.clientHeight >= box.scrollHeight - 8) { ck.disabled = false; $id("onbCkWrap").style.opacity = "1"; $id("onbScrollHint")?.remove(); box.removeEventListener("scroll", chk) } };
    box.addEventListener("scroll", chk); chk(); ck.addEventListener("change", upd); nm.addEventListener("input", upd);
  }
  if (!visBound) {
    visBound = true; let last = 0;
    document.addEventListener("visibilitychange", () => {
      if (document.hidden || Date.now() - last < 60000) return;
      const cc = c.getCtx && c.getCtx();
      if (cc && cc.profile && cc.profile.role === "applicant" && ["training", "req_review", "signed"].includes(stageOf(cc.profile))) { last = Date.now(); refresh(cc, true) }
    });
  }
}

/* =====================================================================
   3) ADMIN › APPLICANTS
   ===================================================================== */
const rank = s => ({ applied: 0, req_review: 1, signed: 2, training: 3, requirements: 4, contract: 5, active: 6, rejected: 7 }[s] ?? 8);

function actionsFor(u, stage) {
  const b = (a, t, cls = "btn-light") => `<button type="button" class="btn ${cls} onb-btn" data-act="${a}" data-id="${u.id}">${t}</button>`;
  if (u.status === "rejected") return b("delete", "Delete", "btn-ghost");
  if (stage === "applied") return b("approve", "Approve", "btn-primary") + b("reject", "Reject");
  if (stage === "training") return b("exam", "Check exam", "btn-primary") + b("reject", "Reject");
  if (stage === "req_review") return b("reqs", "Review requirements", "btn-primary") + b("reject", "Reject");
  if (stage === "signed") return b("contract", "View contract & activate", "btn-primary");
  if (stage === "contract" || stage === "requirements") return b("reject", "Reject");
  return "";
}

export function applicantsHtml(c) {
  const list = c.data.users.filter(u => u.role === "applicant" && u.status !== "deleted")
    .sort((a, b) => rank(a.status === "rejected" ? "rejected" : stageOf(a)) - rank(b.status === "rejected" ? "rejected" : stageOf(b)) || (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  const need = list.filter(u => u.status !== "rejected" && NEEDS_ACTION.includes(stageOf(u))).length;
  const card = u => {
    const st = u.status === "rejected" ? "rejected" : stageOf(u), tone = st === "rejected" ? "bad" : NEEDS_ACTION.includes(st) ? "warn" : "ok";
    return `<article class="onb-app" data-id="${c.esc(u.id)}"><div class="onb-app-head"><div><strong>${c.esc(u.displayName || "Applicant")}</strong><small>${c.esc(u.email || "")}</small></div><span class="onb-chip ${tone}">${c.esc(STAGE_LABEL[st] || st)}</span></div>
      <p class="onb-addr">${c.esc(u.address || "No address")}</p><small class="muted">Applied ${c.esc(when(u.createdAt))}</small>
      <div class="onb-actions">${actionsFor(u, st)}</div></article>`;
  };
  return `<div class="welcome"><div><h2>Applicants</h2><p>${need ? `<b>${need}</b> need your action.` : "Nothing waiting for you."} People apply from the login page (“Apply to work with us”).</p></div></div>
    <div id="onbList" class="onb-list">${list.length ? list.map(card).join("") : `<div class="empty"><b>No applicants yet</b>Share your website link and tell people to tap “Apply to work with us”.</div>`}</div>`;
}

async function adminAct(c, act, id) {
  if (!c.configured) return;
  const u = c.data.users.find(x => x.id === id); if (!u) return;
  const name = u.displayName || u.email || "Applicant", ref = c.fb.doc(c.db, "users", id), ts = c.fb.serverTimestamp(), me = c.currentUser.uid;
  const upd = async (d, msg, log) => {
    try { await c.fb.updateDoc(ref, { ...d, updatedAt: ts }); c.logAudit(log, name + " · " + (u.email || "")); c.toast(msg); return true }
    catch (e) { console.error(e); c.toast("Could not save. " + errMsg(e)); return false }
  };
  const batch = async (userData, deleteFile, msg, log) => {
    try {
      const b = c.fb.writeBatch(c.db);
      b.update(ref, { ...userData, updatedAt: ts });
      if (deleteFile) b.delete(c.fb.doc(c.db, "applicantFiles", id));
      await b.commit(); c.logAudit(log, name + " · " + (u.email || "")); c.toast(msg); return true;
    } catch (e) { console.error(e); c.toast("Could not save. " + errMsg(e)); return false }
  };
  if (act === "approve") {
    if (await c.confirmBox("Approve this application?", name + " will be able to sign in and take the training and exam.", "Approve"))
      await upd({ status: "approved", stage: "training", isActive: true, approvedAt: ts, approvedBy: me }, "Approved. They can sign in now.", "Approved applicant");
  } else if (act === "reject") {
    if (await c.confirmBox("Reject this applicant?", name + " will not be able to sign in.", "Reject", true))
      await upd({ status: "rejected", stage: "rejected" }, "Applicant rejected.", "Rejected applicant");
  } else if (act === "delete") {
    if (await c.confirmBox("Delete this application?", "The record is removed and the login is cleared the next time that person opens the app.", "Yes, delete", true))
      await batch({ status: "deleted" }, true, "Application deleted.", "Deleted applicant");
  } else if (act === "exam") examModal(c, u, name, upd);
  else if (act === "reqs") reqsModal(c, u, name, batch);
  else if (act === "contract") contractModal(c, u, name, upd);
}

async function examModal(c, u, name, upd) {
  let prog = null, pm = 80;
  try { const s = await c.fb.getDoc(c.fb.doc(c.db, "trainingProgress", u.id)); prog = s.exists() ? s.data() : null } catch (e) { console.warn(e) }
  try { const r = await fetch("training-data.json"); pm = (await r.json()).passMark || 80 } catch { }
  const ex = (prog && prog.exam) || {}, best = Number(ex.best), has = Number.isFinite(best) && ex.best !== undefined && ex.best !== null;
  const lessons = prog && prog.lessons ? Object.keys(prog.lessons).length : 0;
  c.openModal("Exam result — " + name, `<div class="onb-exam"><div class="onb-score ${has && best >= pm ? "ok" : "warn"}"><b>${has ? best + "%" : "—"}</b><small>best score · pass mark ${pm}%</small></div>
    <p class="muted">${has ? (best >= pm ? "This applicant reached the pass mark." : "This applicant has not reached the pass mark yet.") : "No exam taken yet."} Lessons opened: ${lessons}.</p>
    <div class="onb-actions"><button type="button" class="btn btn-primary" data-m="pass">Mark exam passed</button><button type="button" class="btn btn-ghost" data-m="close">Close</button></div></div>`, null);
  const m = $id("shModal"); if (!m) return;
  m.querySelector('[data-m="close"]').addEventListener("click", c.closeModal);
  m.querySelector('[data-m="pass"]').addEventListener("click", async () => {
    c.closeModal();
    if (await c.confirmBox("Mark exam as passed?", name + " will move on to the requirements step.", "Mark passed")) await upd({ stage: "requirements" }, "Exam marked as passed.", "Applicant exam passed");
  });
}

async function reqsModal(c, u, name, batch) {
  let f = null;
  try { const s = await c.fb.getDoc(c.fb.doc(c.db, "applicantFiles", u.id)); f = s.exists() ? s.data() : null } catch (e) { console.warn(e); c.toast("Could not load the ID. " + errMsg(e)) }
  const r = u.requirements || {};
  c.openModal("Requirements — " + name, `<div class="onb-reqs"><dl>
    <dt>Email</dt><dd>${c.esc(u.email || "")}</dd><dt>Billing address</dt><dd>${c.esc(r.billingAddress || "—")}</dd>
    <dt>ID type</dt><dd>${c.esc(r.idType || (f && f.idType) || "—")}</dd><dt>Sent</dt><dd>${c.esc(when(r.idSubmittedAt))}</dd></dl>
    ${f && f.idImage ? `<img class="onb-id" alt="ID photo" src="${c.esc(f.idImage)}">` : `<div class="notice warn">No ID photo found.</div>`}
    <p class="muted" style="font-size:12px">Approving deletes the ID photo from the database. Only “verified” stays on record.</p>
    <div class="onb-actions"><button type="button" class="btn btn-primary" data-m="ok">Approve requirements</button><button type="button" class="btn btn-light" data-m="redo">Ask to resend</button><button type="button" class="btn btn-ghost" data-m="close">Close</button></div></div>`, null);
  const m = $id("shModal"); if (!m) return;
  m.querySelector('[data-m="close"]').addEventListener("click", c.closeModal);
  m.querySelector('[data-m="ok"]').addEventListener("click", async () => {
    c.closeModal();
    if (await c.confirmBox("Approve the requirements?", "The contract will appear for " + name + " to sign, and the ID photo is deleted.", "Approve"))
      await batch({ stage: "contract", "requirements.idVerified": true, "requirements.idVerifiedAt": c.fb.serverTimestamp(), "requirements.idVerifiedBy": c.currentUser.uid }, true, "Requirements approved. Contract opened.", "Approved applicant requirements");
  });
  m.querySelector('[data-m="redo"]').addEventListener("click", async () => {
    c.closeModal();
    if (await c.confirmBox("Ask to resend?", name + " will have to send the ID and billing address again.", "Ask to resend"))
      await batch({ stage: "requirements" }, true, "They were asked to resend.", "Applicant asked to resend requirements");
  });
}

function contractModal(c, u, name, upd) {
  const a = u.agreement || {};
  c.openModal("Signed contract — " + name, `<div class="onb-reqs"><dl><dt>Signed name</dt><dd>${c.esc(a.signedName || "—")}</dd><dt>Signed on</dt><dd>${c.esc(when(a.acceptedAt))}</dd>
    <dt>Contract version</dt><dd>${c.esc(a.version || "—")}</dd><dt>Address</dt><dd>${c.esc(u.address || "—")}</dd><dt>Email</dt><dd>${c.esc(u.email || "")}</dd></dl>
    <p class="muted" style="font-size:12px">Activating turns this applicant into a worker. Then assign accounts in the Accounts page.</p>
    <div class="onb-actions"><button type="button" class="btn btn-primary" data-m="go">Activate as worker</button><button type="button" class="btn btn-ghost" data-m="close">Close</button></div></div>`, null);
  const m = $id("shModal"); if (!m) return;
  m.querySelector('[data-m="close"]').addEventListener("click", c.closeModal);
  m.querySelector('[data-m="go"]').addEventListener("click", async () => {
    c.closeModal();
    if (await c.confirmBox("Activate this worker?", name + " becomes a worker and can sign in to the full workspace.", "Activate"))
      await upd({ role: "worker", status: "approved", isActive: true, stage: "active", activatedAt: c.fb.serverTimestamp(), activatedBy: c.currentUser.uid, assignedAccountIds: [] }, "Activated. Assign accounts in the Accounts page.", "Activated applicant as worker");
  });
}

function wireApplicants(c) {
  const list = $id("onbList"); if (!list) return;
  list.addEventListener("click", e => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    b.disabled = true; adminAct(c, b.dataset.act, b.dataset.id).finally(() => { b.disabled = false });
  });
}

/* ---- called by app.js after every render of these two pages ---- */
export function wire(c, page) { page === "application" ? wireApplication(c) : wireApplicants(c) }
export const stageLabels = STAGE_LABEL;
