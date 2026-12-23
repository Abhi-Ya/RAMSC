/**
 * RAMSC Announcement Request Form (GitHub Pages)
 * Google sign-in (ID token) → validate → POST to Apps Script web app.
 */
"use strict";

// ── CONFIG: paste your two values here ────────────────────────────────────
const GOOGLE_CLIENT_ID = "571502076243-p9bp52t9k5cm3i8ifocn2rpadr8mhvnk.apps.googleusercontent.com";
const APPS_SCRIPT_URL  = "https://script.google.com/macros/s/AKfycbx2m9-JPl3wgAwDxYzo7nMa6amePbpmuNiMSHDoBJ_sqts01lpHzpyqQuQBvl1S2ODZIA/exec";
// ──────────────────────────────────────────────────────────────────────────

const ALLOWED_DOMAINS = ["@mahidol.ac.th", "@student.mahidol.ac.th", "@student.mahidol.edu"];

let idToken = null;      // Google-signed token, kept in memory only
let tokenExp = 0;        // expiry (unix seconds), used for UX only; server re-verifies

const $ = function (id) { return document.getElementById(id); };

// ── Sign-in ───────────────────────────────────────────────────────────────
function parseJwt(token) {
  const b64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  const json = decodeURIComponent(
    atob(b64).split("").map(function (c) {
      return "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2);
    }).join("")
  );
  return JSON.parse(json);
}

function isAllowedEmail(email) {
  email = (email || "").toLowerCase();
  return ALLOWED_DOMAINS.some(function (d) { return email.endsWith(d); });
}

function showSignedOut(msg) {
  idToken = null;
  tokenExp = 0;
  $("announcementForm").classList.add("hidden");
  $("signinView").classList.remove("hidden");
  $("signinError").textContent = msg || "";
}

function handleCredential(response) {
  let payload;
  try { payload = parseJwt(response.credential); }
  catch (e) { showSignedOut("Sign-in failed. Please try again."); return; }

  if (!payload.email_verified || !isAllowedEmail(payload.email)) {
    showSignedOut("Access denied: please use a valid @mahidol.ac.th, @student.mahidol.ac.th or @student.mahidol.edu account.");
    return;
  }

  idToken = response.credential;
  tokenExp = payload.exp || 0;
  $("userName").textContent = payload.name || payload.email;
  $("userEmail").textContent = payload.email;
  $("signinError").textContent = "";
  $("signinView").classList.add("hidden");
  $("announcementForm").classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// ── Conditional IG fields ─────────────────────────────────────────────────
function syncConditionalFields() {
  const collabChk  = $("chk_ig_collab");
  const shareChk   = $("chk_share_story");
  const collabWrap = $("igCollabWrap");
  const shareWrap  = $("shareStoryWrap");

  if (collabChk && collabWrap) {
    collabWrap.classList.toggle("hidden", !collabChk.checked);
    collabWrap.style.display = collabChk.checked ? "block" : "none";
    if (!collabChk.checked) {
      $("ig_collab").value = "";
      setError("ig_collab", "");
    }
  }

  if (shareChk && shareWrap) {
    shareWrap.classList.toggle("hidden", !shareChk.checked);
    shareWrap.style.display = shareChk.checked ? "block" : "none";
    if (!shareChk.checked) {
      $("organizer_ig").value = "";
      setError("organizer_ig", "");
    }
  }
}

document.addEventListener("change", function (e) {
  if (e.target && (e.target.id === "chk_ig_collab" || e.target.id === "chk_share_story")) {
    syncConditionalFields();
  }
});

// Run once on load to match current checkbox states
syncConditionalFields();

function initGoogle() {
  if (!window.google || !google.accounts || !google.accounts.id) {
    setTimeout(initGoogle, 150);   // the GSI script loads async
    return;
  }
  google.accounts.id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    callback: handleCredential,
    auto_select: false,
    cancel_on_tap_outside: true
  });
  google.accounts.id.renderButton($("googleBtn"), {
    theme: "outline", size: "large", text: "signin_with", shape: "rectangular"
  });
}
initGoogle();

$("signOutBtn").addEventListener("click", function () {
  if (window.google && google.accounts && google.accounts.id) {
    google.accounts.id.disableAutoSelect();
  }
  showSignedOut("");
});

// ── CSV / Formula injection guard (mirrors server-side) ───────────────────
const FORMULA_CHARS       = new Set(["=", "+", "-", "@"]);
const FORMULA_CHARS_NO_AT = new Set(["=", "+", "-"]);

function sanitisePreview(value, allowAt) {
  let v = value.trim();
  const blocked = allowAt ? FORMULA_CHARS_NO_AT : FORMULA_CHARS;
  while (v.length > 0 && blocked.has(v[0])) { v = v.slice(1).trim(); }
  return v;
}

function stripLeadingFormulaChars(value, allowAt) {
  const blocked = allowAt ? FORMULA_CHARS_NO_AT : FORMULA_CHARS;
  let i = 0;
  while (i < value.length && blocked.has(value[i])) i++;
  return value.slice(i);
}

document.querySelectorAll("input[type=text], input[type=url], textarea")
  .forEach(function (el) {
    el.addEventListener("input", function () {
      const allowAt = el.dataset.allowAt === "true";
      const clean = stripLeadingFormulaChars(el.value, allowAt);
      if (clean !== el.value) el.value = clean;
    });
  });

// ── Helpers ───────────────────────────────────────────────────────────────
function setError(id, msg) {
  const el = $("err-" + id);
  if (!el) return;
  el.textContent = msg || "";
  const input = $(id) || document.querySelector('[name="' + id + '"]');
  if (input) {
    if (msg) input.classList.add("ann-invalid");
    else     input.classList.remove("ann-invalid");
  }
}

function clearErrors() {
  document.querySelectorAll(".ann-error").forEach(function (el) {
    if (el.id !== "signinError") el.textContent = "";
  });
  document.querySelectorAll(".ann-invalid").forEach(function (el) { el.classList.remove("ann-invalid"); });
}

function showBanner(msg, type) {
  const b = $("statusBanner");
  b.textContent = msg;
  b.className = "ann-banner is-" + type;
  b.style.display = "block";
  b.scrollIntoView({ behavior: "smooth", block: "center" });
}

function hideBanner() {
  const b = $("statusBanner");
  b.className = "ann-banner hidden";
  b.style.display = "none";
  b.textContent = "";
}

function setLoading(on) {
  $("submitBtn").disabled = on;
  $("btnText").textContent = on ? "Submitting…" : "Submit Request";
  $("btnSpinner").classList.toggle("hidden", !on);
}

function isValidUrl(value) {
  if (!value) return true;
  try { new URL(value.startsWith("http") ? value : "https://" + value); return true; }
  catch (e) { return false; }
}

const TIME_PERIOD_RE = /^([01]\d|2[0-3]):[0-5]\d\s*-\s*([01]\d|2[0-3]):[0-5]\d$/;

// ── Submit ────────────────────────────────────────────────────────────────
$("announcementForm").addEventListener("submit", function (e) {
  e.preventDefault();
  clearErrors();
  hideBanner();

  if (!idToken || Date.now() / 1000 > tokenExp - 30) {
    showSignedOut("Your sign-in expired. Please sign in again (your form was not sent).");
    return;
  }

  const form          = e.target;
  const title         = sanitisePreview($("title").value, false);
  const eventDate     = $("event_date").value.trim();
  const timePeriod    = sanitisePreview($("time_period").value, false);
  const detail        = sanitisePreview($("detail").value, false);
  const imagesUrl     = $("images").value.trim();
  const broadcastDate = $("broadcast_date").value.trim();
  const igCollab      = sanitisePreview($("ig_collab").value, true);
  const organizerIg   = sanitisePreview($("organizer_ig").value, true);
  const lineId        = sanitisePreview($("line_id").value, false);
  const note          = sanitisePreview($("note").value, false);

  const platforms  = Array.from(form.querySelectorAll("input[name=platforms]:checked"))
                          .map(function (cb) { return cb.value; });
  const categories = Array.from(form.querySelectorAll("input[name=categories]:checked"))
                          .map(function (cb) { return cb.value; });

  let hasError = false;
  if (!title)         { setError("title", "Title is required."); hasError = true; }
  if (!eventDate)     { setError("event_date", "Date is required."); hasError = true; }

  if (!timePeriod) {
    setError("time_period", "Time is required."); hasError = true;
  } else if (!TIME_PERIOD_RE.test(timePeriod)) {
    setError("time_period", 'Use 24-hour format, e.g. "09:00 - 12:00".'); hasError = true;
  }

  // Image link is OPTIONAL — only validate if non-empty
  if (imagesUrl) {
    const firstLink = imagesUrl.split(",")[0].trim();
    if (!isValidUrl(firstLink)) {
      setError("images", "Please enter a valid URL for the first image."); hasError = true;
    }
  }

  if (!broadcastDate) { setError("broadcast_date", "Broadcast date is required."); hasError = true; }
  if (!lineId)        { setError("line_id", "Contact Line ID is required."); hasError = true; }

  if (platforms.length === 0)  { setError("platforms", "Select at least one platform."); hasError = true; }
  if (categories.length === 0) { setError("categories", "Select at least one tag."); hasError = true; }

  if (hasError) {
    showBanner("Please fix the errors highlighted above and try again.", "error");
    return;
  }

  setLoading(true);

  const payload = {
    idToken:        idToken,
    title:          title,
    event_date:     eventDate,
    time_period:    timePeriod,
    detail:         detail,
    images:         imagesUrl,
    broadcast_date: broadcastDate,
    platforms:      platforms,
    ig_collab:      igCollab,
    organizer_ig:   organizerIg,
    categories:     categories,
    line_id:        lineId,
    note:           note
  };

  fetch(APPS_SCRIPT_URL, { method: "POST", body: JSON.stringify(payload) })
    .then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then(function (data) {
      setLoading(false);
      if (data && data.ok) {
        form.reset();
        syncConditionalFields();
        clearErrors();
        showBanner("✅ " + (data.message || "Your request was submitted. The form has been reset and is ready for a new entry."), "success");
      } else if (data && data.errors) {
        Object.keys(data.errors).forEach(function (f) { setError(f, data.errors[f]); });
        showBanner("Please fix the errors above and try again.", "error");
      } else if (data && data.code === "auth") {
        showSignedOut("Please sign in again: " + (data.error || "authentication failed."));
      } else {
        showBanner("❌ " + ((data && data.error) || "Submission failed. Please try again."), "error");
      }
    })
    .catch(function (err) {
      console.error("Announcement submit failed:", err);
      setLoading(false);
      showBanner("❌ We couldn't confirm that your request was received. Please check your connection and try again. If this keeps happening, contact the RAMSC IT team before resubmitting so the request isn't sent twice.", "error");
    });
});