// ==========================================================================
// Profile & Settings Page Controller (profile.html)
// ==========================================================================

import { requireAuth, signOutUser } from "../auth.js";
import { subscribeWorkspaceData } from "../db.js";
import { getTheme, setTheme } from "../theme.js";
import {
  processWorkspaceAlerts,
  isBrowserNotificationSupported,
  isBrowserAlertsEnabled,
  setBrowserAlertsEnabled,
  requestBrowserNotificationPermission
} from "../alerts.js";
import {
  renderAppShell,
  hideAuthLoader,
  setQuickAddSharedLists,
  renderAvatarHtml,
  showToast
} from "../ui.js";

const lightBtn = document.getElementById("choose-light-theme");
const darkBtn = document.getElementById("choose-dark-theme");
const notifCheckbox = document.getElementById("browser-alerts-checkbox");
const grantNotifBtn = document.getElementById("profile-grant-notif-btn");
const notifStatusText = document.getElementById("profile-notif-status");

requireAuth((user) => {
  renderAppShell({
    user,
    activePage: "profile",
    title: "Profile & Settings",
    subtitle: "Manage your account, appearance, and notification preferences"
  });

  hideAuthLoader();

  // Populate profile details
  document.getElementById("profile-avatar-wrap").innerHTML = renderAvatarHtml(user, "avatar-lg");
  document.getElementById("profile-name").textContent = user.displayName || "TaskFlow User";
  document.getElementById("profile-email").textContent = user.email || "";

  document.getElementById("profile-signout-btn")?.addEventListener("click", async () => {
    try {
      await signOutUser();
    } catch (err) {
      showToast(err.message || "Sign out failed.", "error");
    }
  });

  // Theme cards sync
  syncThemeCards();
  lightBtn?.addEventListener("click", () => {
    setTheme("light");
    syncThemeCards();
    showToast("Switched to Light Mode.", "info");
  });
  darkBtn?.addEventListener("click", () => {
    setTheme("dark");
    syncThemeCards();
    showToast("Switched to Dark Mode.", "info");
  });
  window.addEventListener("themechange", syncThemeCards);

  // Notification preferences
  notifCheckbox.checked = isBrowserAlertsEnabled();
  notifCheckbox?.addEventListener("change", () => {
    setBrowserAlertsEnabled(notifCheckbox.checked);
    showToast(
      notifCheckbox.checked ? "Browser deadline reminders enabled." : "Browser deadline reminders paused.",
      "info"
    );
  });

  syncNotificationStatus();
  grantNotifBtn?.addEventListener("click", async () => {
    const perm = await requestBrowserNotificationPermission();
    syncNotificationStatus();
    if (perm === "granted") {
      showToast("Browser notifications granted!", "success");
    } else if (perm === "denied") {
      showToast("Notifications were blocked by the browser.", "error");
    }
  });

  // Live workspace summary stats
  subscribeWorkspaceData(
    user.uid,
    ({ personalTasks, sharedLists, allTasks }) => {
      setQuickAddSharedLists(sharedLists);
      const { activeAlerts } = processWorkspaceAlerts(allTasks);

      document.getElementById("profile-personal-count").textContent = String(personalTasks.length);
      document.getElementById("profile-completed-count").textContent = String(
        allTasks.filter((t) => t.completed).length
      );
      document.getElementById("profile-shared-count").textContent = String(sharedLists.length);
      document.getElementById("profile-alerts-count").textContent = String(activeAlerts.length);
    },
    (err) => {
      showToast(err.message || "Could not load account summary.", "error");
    }
  );
});

function syncThemeCards() {
  const active = getTheme();
  lightBtn?.classList.toggle("active", active === "light");
  darkBtn?.classList.toggle("active", active === "dark");
}

function syncNotificationStatus() {
  if (!isBrowserNotificationSupported()) {
    notifStatusText.textContent = "Desktop notifications are not supported in this browser.";
    grantNotifBtn.classList.add("hidden");
    return;
  }

  const perm = Notification.permission;
  if (perm === "granted") {
    notifStatusText.textContent = "Permission status: Granted — desktop reminders are ready.";
    grantNotifBtn.classList.add("hidden");
  } else if (perm === "denied") {
    notifStatusText.textContent =
      "Permission status: Blocked — update your browser site permissions to allow notifications.";
    grantNotifBtn.classList.add("hidden");
  } else {
    notifStatusText.textContent =
      "Permission status: Not requested yet — click below to enable browser notifications.";
    grantNotifBtn.classList.remove("hidden");
  }
}
