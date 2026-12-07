// ==========================================================================
// Login / Landing Page Controller (index.html — Local Google Demo Auth)
// ==========================================================================

import {
  redirectIfAuthenticated,
  getRegisteredUsers,
  signInWithLocalAccount
} from "../auth.js";
import { KEYS, ensureLocalSeedData } from "../local-store.js";
import { toggleTheme, updateThemeButtons } from "../theme.js";
import { renderAvatarHtml, escapeHtml, setButtonLoading, showToast } from "../ui.js";

const loadingOverlay = document.getElementById("auth-loading");
const errorBox = document.getElementById("auth-error-box");
const googleBtn = document.getElementById("google-signin-btn");
const navSigninBtn = document.getElementById("nav-signin-btn");

const accountModal = document.getElementById("google-account-modal");
const demoAccountsList = document.getElementById("demo-accounts-list");
const customAccountForm = document.getElementById("custom-account-form");
const customNameInput = document.getElementById("custom-account-name");
const customEmailInput = document.getElementById("custom-account-email");
const customErrorEl = document.getElementById("custom-account-error");

const setupModal = document.getElementById("setup-modal");
const openSetupBtns = [
  document.getElementById("open-setup-btn"),
  document.getElementById("nav-setup-link")
];
const closeSetupBtns = [
  document.getElementById("close-setup-modal"),
  document.getElementById("done-setup-modal")
];

// Theme setup
updateThemeButtons();
document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
  btn.addEventListener("click", () => toggleTheme());
});

// Redirect if already signed in
redirectIfAuthenticated(() => {
  loadingOverlay?.classList.add("hidden");
});

// Demo Guide Modal Controls
function openSetupModal(e) {
  if (e) e.preventDefault();
  setupModal?.classList.remove("hidden");
}
function closeSetupModal() {
  setupModal?.classList.add("hidden");
}

openSetupBtns.forEach((btn) => btn?.addEventListener("click", openSetupModal));
closeSetupBtns.forEach((btn) => btn?.addEventListener("click", closeSetupModal));
setupModal?.addEventListener("click", (e) => {
  if (e.target === setupModal) closeSetupModal();
});

document.getElementById("reset-demo-data-btn")?.addEventListener("click", () => {
  Object.values(KEYS).forEach((key) => localStorage.removeItem(key));
  ensureLocalSeedData();
  renderDemoAccounts();
  closeSetupModal();
  showToast("Sample demo accounts, tasks, and shared lists have been reset.", "success");
});

// Google Account Chooser Modal Controls
function renderDemoAccounts() {
  const users = getRegisteredUsers();
  if (!demoAccountsList) return;

  demoAccountsList.innerHTML = users
    .map(
      (u) => `
      <button type="button" class="shared-list-card flex-between" data-pick-uid="${escapeHtml(u.uid)}">
        <span class="flex-center" style="min-width: 0;">
          ${renderAvatarHtml({ displayName: u.name, email: u.email, photoURL: u.photoURL })}
          <span style="min-width: 0; text-align: left;">
            <strong style="display:block; font-size:0.94rem;">${escapeHtml(u.name)}</strong>
            <span class="text-muted" style="font-size:0.8rem;">${escapeHtml(u.email)}</span>
          </span>
        </span>
        <span class="pill-badge status-pending">Sign in</span>
      </button>
    `
    )
    .join("");
}

function openAccountModal() {
  errorBox?.classList.add("hidden");
  customErrorEl?.classList.add("hidden");
  customAccountForm?.reset();
  renderDemoAccounts();
  accountModal?.classList.remove("hidden");
}

function closeAccountModal() {
  accountModal?.classList.add("hidden");
}

googleBtn?.addEventListener("click", openAccountModal);
navSigninBtn?.addEventListener("click", openAccountModal);

document.getElementById("close-account-modal")?.addEventListener("click", closeAccountModal);
document.getElementById("cancel-account-modal")?.addEventListener("click", closeAccountModal);
accountModal?.addEventListener("click", (e) => {
  if (e.target === accountModal) closeAccountModal();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeAccountModal();
    closeSetupModal();
  }
});

// 1-Click Sign In on any existing demo Google account
demoAccountsList?.addEventListener("click", async (e) => {
  const card = e.target.closest("[data-pick-uid]");
  if (!card) return;

  const uid = card.dataset.pickUid;
  try {
    await signInWithLocalAccount({ uid });
    window.location.replace("dashboard.html");
  } catch (err) {
    if (errorBox) {
      errorBox.textContent = err.message || "Unable to sign in.";
      errorBox.classList.remove("hidden");
    }
  }
});

// Sign In with Custom Name + Gmail Email
customAccountForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  customErrorEl?.classList.add("hidden");

  const name = customNameInput.value.trim();
  const email = customEmailInput.value.trim();
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!name || name.length < 2) {
    customErrorEl.textContent = "Please enter your full name (at least 2 characters).";
    customErrorEl.classList.remove("hidden");
    customNameInput.focus();
    return;
  }

  if (!email || !emailPattern.test(email)) {
    customErrorEl.textContent = "Please enter a valid email address.";
    customErrorEl.classList.remove("hidden");
    customEmailInput.focus();
    return;
  }

  const submitBtn = document.getElementById("custom-account-submit");
  setButtonLoading(submitBtn, true, "Signing in...");

  try {
    await signInWithLocalAccount({ name, email });
    window.location.replace("dashboard.html");
  } catch (err) {
    customErrorEl.textContent = err.message || "Could not sign in.";
    customErrorEl.classList.remove("hidden");
    setButtonLoading(submitBtn, false);
  }
});
