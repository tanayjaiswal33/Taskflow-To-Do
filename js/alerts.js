// ==========================================================================
// Task & List Alert System (Overdue, Due Today, Upcoming + Browser Alerts)
// ==========================================================================

const DISMISSED_KEY = "taskflow_dismissed_alerts";
const NOTIFIED_KEY = "taskflow_browser_notified";
const BROWSER_ALERTS_PREF_KEY = "taskflow_browser_alerts_enabled";

/**
 * Returns local YYYY-MM-DD date string for a Date object (avoids UTC offset bugs).
 */
export function getLocalDateString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Adds N days to today and returns local YYYY-MM-DD string.
 */
export function addDaysLocalString(days) {
  const dt = new Date();
  dt.setDate(dt.getDate() + days);
  return getLocalDateString(dt);
}

/**
 * Formats YYYY-MM-DD into a readable short label like "Dec 05, 2026".
 */
export function formatDueDate(dateStr) {
  if (!dateStr) return "No due date";
  const parts = dateStr.split("-").map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return dateStr;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

/**
 * Determines deadline status for an incomplete task with a dueDate.
 * Returns null if completed, missing dueDate, or more than 3 days away.
 */
export function getDeadlineStatus(task) {
  if (!task || task.completed || !task.dueDate) return null;

  const todayStr = getLocalDateString();
  const soonStr = addDaysLocalString(3);

  if (task.dueDate < todayStr) {
    return {
      severity: "overdue",
      label: "Overdue",
      badgeClass: "status-overdue"
    };
  }
  if (task.dueDate === todayStr) {
    return {
      severity: "today",
      label: "Due Today",
      badgeClass: "status-today"
    };
  }
  if (task.dueDate <= soonStr) {
    return {
      severity: "upcoming",
      label: "Upcoming",
      badgeClass: "status-pending"
    };
  }
  return null;
}

/**
 * Builds a unique alert key so dismissing or notifying is tied to task + dueDate.
 */
export function getAlertKey(task) {
  return `${task.sourceType || "personal"}:${task.id}:${task.dueDate}`;
}

function getDismissedSet() {
  try {
    const raw = localStorage.getItem(DISMISSED_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

export function dismissAlert(alertKey) {
  const set = getDismissedSet();
  set.add(alertKey);
  localStorage.setItem(DISMISSED_KEY, JSON.stringify([...set]));
}

export function clearDismissedAlerts() {
  localStorage.removeItem(DISMISSED_KEY);
}

/**
 * Computes active (non-dismissed) and all alerts from combined tasks.
 */
export function buildAlerts(allTasks) {
  const dismissed = getDismissedSet();
  const severityRank = { overdue: 0, today: 1, upcoming: 2 };

  const allAlerts = [];
  for (const task of allTasks) {
    const status = getDeadlineStatus(task);
    if (!status) continue;

    const alertKey = getAlertKey(task);
    allAlerts.push({
      key: alertKey,
      task,
      severity: status.severity,
      label: status.label,
      badgeClass: status.badgeClass,
      dismissed: dismissed.has(alertKey)
    });
  }

  allAlerts.sort((a, b) => {
    const rankDiff = severityRank[a.severity] - severityRank[b.severity];
    if (rankDiff !== 0) return rankDiff;
    return (a.task.dueDate || "").localeCompare(b.task.dueDate || "");
  });

  const activeAlerts = allAlerts.filter((a) => !a.dismissed);
  return { allAlerts, activeAlerts };
}

/**
 * Updates all notification badge counters across sidebar & topbar.
 */
export function updateNotificationBadges(activeCount) {
  document.querySelectorAll("[data-alert-badge]").forEach((badge) => {
    if (activeCount > 0) {
      badge.textContent = activeCount > 99 ? "99+" : String(activeCount);
      badge.classList.remove("hidden");
    } else {
      badge.textContent = "0";
      badge.classList.add("hidden");
    }
  });
}

// ==========================================================================
// Browser Notification API Integration
// ==========================================================================

export function isBrowserNotificationSupported() {
  return typeof window !== "undefined" && "Notification" in window;
}

export function isBrowserAlertsEnabled() {
  return localStorage.getItem(BROWSER_ALERTS_PREF_KEY) !== "false";
}

export function setBrowserAlertsEnabled(enabled) {
  localStorage.setItem(BROWSER_ALERTS_PREF_KEY, enabled ? "true" : "false");
}

export async function requestBrowserNotificationPermission() {
  if (!isBrowserNotificationSupported()) {
    return "unsupported";
  }
  const permission = await Notification.requestPermission();
  return permission;
}

/**
 * Sends a browser notification once per day per overdue / due-today task
 * when permission is granted and preference is enabled.
 */
export function triggerDueBrowserNotifications(activeAlerts) {
  if (!isBrowserNotificationSupported()) return;
  if (Notification.permission !== "granted") return;
  if (!isBrowserAlertsEnabled()) return;

  const todayStr = getLocalDateString();
  let sentToday = {};
  try {
    sentToday = JSON.parse(localStorage.getItem(NOTIFIED_KEY) || "{}");
  } catch {
    sentToday = {};
  }

  // Only keep today's log
  const updatedLog = {};
  if (sentToday._date === todayStr) {
    Object.assign(updatedLog, sentToday);
  }
  updatedLog._date = todayStr;

  const urgentAlerts = activeAlerts.filter(
    (a) => a.severity === "overdue" || a.severity === "today"
  );

  for (const alert of urgentAlerts.slice(0, 3)) {
    if (updatedLog[alert.key]) continue;

    const prefix = alert.severity === "overdue" ? "Overdue Task" : "Task Due Today";
    const body = `${alert.task.title} (${alert.task.sourceName || "My Tasks"}) — Due ${formatDueDate(alert.task.dueDate)}`;

    try {
      new Notification(`TaskFlow: ${prefix}`, {
        body,
        tag: alert.key
      });
      updatedLog[alert.key] = true;
    } catch (err) {
      console.warn("Browser notification failed:", err);
    }
  }

  localStorage.setItem(NOTIFIED_KEY, JSON.stringify(updatedLog));
}

export function sendTestBrowserNotification() {
  if (!isBrowserNotificationSupported()) {
    throw new Error("This browser does not support desktop notifications.");
  }
  if (Notification.permission !== "granted") {
    throw new Error("Browser notification permission has not been granted yet.");
  }
  new Notification("TaskFlow Reminder Active", {
    body: "You will receive browser reminders for tasks due today and overdue deadlines."
  });
}

/**
 * Builds alerts, updates navigation badges, and triggers due browser reminders.
 */
export function processWorkspaceAlerts(allTasks) {
  const result = buildAlerts(allTasks);
  updateNotificationBadges(result.activeAlerts.length);
  triggerDueBrowserNotifications(result.activeAlerts);
  return result;
}

