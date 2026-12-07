// ==========================================================================
// Local Authentication Module (Google-style Account Picker + localStorage)
// ==========================================================================

import { KEYS, ensureLocalSeedData, readJson, writeJson, generateId } from "./local-store.js";

ensureLocalSeedData();

function toAuthUser(record) {
  if (!record) return null;
  return {
    uid: record.uid,
    displayName: record.name || "TaskFlow User",
    email: record.email || "",
    photoURL: record.photoURL || ""
  };
}

/**
 * Returns all registered local demo accounts for quick Google-style sign-in.
 */
export function getRegisteredUsers() {
  ensureLocalSeedData();
  return readJson(KEYS.USERS, []);
}

/**
 * Returns the currently signed-in local user, or null if signed out.
 */
export function getCurrentUser() {
  ensureLocalSeedData();
  const currentUid = localStorage.getItem(KEYS.CURRENT_UID);
  if (!currentUid) return null;
  const users = readJson(KEYS.USERS, []);
  const found = users.find((u) => u.uid === currentUid);
  return toAuthUser(found);
}

/**
 * Signs in with an existing local demo account or creates a new local profile
 * using Name + Gmail email (passwordless).
 */
export async function signInWithLocalAccount({ uid = "", name = "", email = "" } = {}) {
  ensureLocalSeedData();
  const users = readJson(KEYS.USERS, []);
  const now = Date.now();

  let target = null;

  if (uid) {
    target = users.find((u) => u.uid === uid) || null;
  } else if (email) {
    const emailLower = email.trim().toLowerCase();
    target = users.find((u) => u.emailLower === emailLower) || null;

    if (!target) {
      const cleanName = (name || email.split("@")[0] || "TaskFlow User").trim();
      target = {
        uid: generateId("user"),
        name: cleanName,
        email: email.trim(),
        emailLower,
        photoURL: "",
        createdAt: now,
        lastLoginAt: now
      };
      users.push(target);
    } else if (name.trim()) {
      target.name = name.trim();
    }
  }

  if (!target) {
    throw new Error("Please select an account or enter a valid name and email.");
  }

  target.lastLoginAt = now;
  writeJson(KEYS.USERS, users);
  localStorage.setItem(KEYS.CURRENT_UID, target.uid);

  return toAuthUser(target);
}

/**
 * Default Google Sign-In helper (signs into the primary demo account).
 */
export async function signInWithGoogle() {
  const users = getRegisteredUsers();
  if (users.length === 0) {
    throw new Error("No local demo accounts available.");
  }
  return signInWithLocalAccount({ uid: users[0].uid });
}

/**
 * Signs out the current user and redirects to the login page.
 */
export async function signOutUser() {
  localStorage.removeItem(KEYS.CURRENT_UID);
  window.location.href = "index.html";
}

/**
 * Protects authenticated pages.
 * Redirects to index.html if no user is currently signed in.
 */
export function requireAuth(onAuthenticated) {
  const user = getCurrentUser();
  if (!user) {
    window.location.replace("index.html");
    return () => {};
  }

  onAuthenticated(user);
  return () => {};
}

/**
 * Redirects already-authenticated users on the login page directly to the dashboard.
 */
export function redirectIfAuthenticated(onUnauthenticated) {
  const user = getCurrentUser();
  if (user) {
    window.location.replace("dashboard.html");
    return () => {};
  }

  if (typeof onUnauthenticated === "function") {
    onUnauthenticated();
  }
  return () => {};
}
