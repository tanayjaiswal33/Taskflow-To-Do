// ==========================================================================
// Notifications & Reminders Page Controller (notifications.html)
// ==========================================================================

import { requireAuth } from "../auth.js";
import {
  subscribeWorkspaceData,
  updatePrivateTask,
  updateSharedTask
} from "../db.js";
import {
  processWorkspaceAlerts,
  dismissAlert,
  clearDismissedAlerts,
  formatDueDate,
  isBrowserNotificationSupported,
  requestBrowserNotificationPermission,
  sendTestBrowserNotification
} from "../alerts.js";
import {
  renderAppShell,
  hideAuthLoader,
  setQuickAddSharedLists,
  escapeHtml,
  showToast
} from "../ui.js";

let currentUser = null;
let latestAllTasks = [];
let currentFilter = "all";

const browserPermText = document.getElementById("browser-perm-text");
const enableBrowserBtn = document.getElementById("enable-browser-notif-btn");
const testBrowserBtn = document.getElementById("test-browser-notif-btn");
const restoreDismissedBtn = document.getElementById("restore-dismissed-btn");
const alertsFeedEl = document.getElementById("alerts-feed");

requireAuth((user) => {
  currentUser = user;

  renderAppShell({
    user,
    activePage: "notifications",
    title: "Notifications & Alerts",
    subtitle: "Reminders for overdue, due today, and upcoming task deadlines"
  });

  hideAuthLoader();
  updateBrowserPermissionUI();

  subscribeWorkspaceData(
    user.uid,
    (data) => {
      latestAllTasks = data.allTasks;
      setQuickAddSharedLists(data.sharedLists);
      renderAlerts();
    },
    (err) => {
      showToast(err.message || "Failed to load alerts.", "error");
    }
  );

  // Filter tabs
  document.getElementById("alert-filter-tabs")?.addEventListener("click", (e) => {
    const tab = e.target.closest("[data-filter]");
    if (!tab) return;
    currentFilter = tab.dataset.filter;
    document.querySelectorAll("#alert-filter-tabs .tab-btn").forEach((b) => {
      b.classList.toggle("active", b === tab);
    });
    renderAlerts();
  });

  // Restore dismissed alerts
  restoreDismissedBtn?.addEventListener("click", () => {
    clearDismissedAlerts();
    renderAlerts();
    showToast("Dismissed alerts restored.", "info");
  });

  // Browser notification permission request
  enableBrowserBtn?.addEventListener("click", async () => {
    const perm = await requestBrowserNotificationPermission();
    updateBrowserPermissionUI();
    if (perm === "granted") {
      showToast("Browser notifications enabled!", "success");
      renderAlerts();
    } else if (perm === "denied") {
      showToast("Browser notifications were blocked. Enable them in browser site settings.", "error");
    }
  });

  // Test browser notification
  testBrowserBtn?.addEventListener("click", () => {
    try {
      sendTestBrowserNotification();
      showToast("Test reminder sent!", "success");
    } catch (err) {
      showToast(err.message || "Could not send browser notification.", "error");
    }
  });

  // Alert Card Actions (Complete or Dismiss)
  alertsFeedEl?.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-alert-action]");
    if (!btn) return;

    const action = btn.dataset.alertAction;
    const key = btn.dataset.alertKey;
    const taskId = btn.dataset.taskId;
    const listId = btn.dataset.listId || "";

    if (action === "dismiss") {
      dismissAlert(key);
      renderAlerts();
      showToast("Alert dismissed.", "info");
      return;
    }

    if (action === "complete") {
      try {
        if (listId) {
          await updateSharedTask(listId, taskId, { completed: true });
        } else {
          await updatePrivateTask(taskId, { completed: true });
        }
        showToast("Task marked as completed!", "success");
      } catch (err) {
        showToast(err.message || "Failed to complete task.", "error");
      }
    }
  });
});

function updateBrowserPermissionUI() {
  if (!isBrowserNotificationSupported()) {
    browserPermText.textContent = "Your current browser does not support desktop notifications.";
    enableBrowserBtn.classList.add("hidden");
    testBrowserBtn.classList.add("hidden");
    return;
  }

  const perm = Notification.permission;
  if (perm === "granted") {
    browserPermText.textContent =
      "Browser notifications are enabled. You will receive desktop reminders when tasks are due today or overdue.";
    enableBrowserBtn.classList.add("hidden");
    testBrowserBtn.classList.remove("hidden");
  } else if (perm === "denied") {
    browserPermText.textContent =
      "Notifications are blocked by your browser. Allow notifications in your browser's site settings to receive desktop alerts.";
    enableBrowserBtn.classList.add("hidden");
    testBrowserBtn.classList.add("hidden");
  } else {
    browserPermText.textContent =
      "Allow browser notifications to get a reminder whenever you have overdue tasks or tasks due today.";
    enableBrowserBtn.classList.remove("hidden");
    testBrowserBtn.classList.add("hidden");
  }
}

function renderAlerts() {
  const { allAlerts, activeAlerts } = processWorkspaceAlerts(latestAllTasks);

  const overdueCount = activeAlerts.filter((a) => a.severity === "overdue").length;
  const todayCount = activeAlerts.filter((a) => a.severity === "today").length;
  const upcomingCount = activeAlerts.filter((a) => a.severity === "upcoming").length;

  document.getElementById("alert-overdue-count").textContent = String(overdueCount);
  document.getElementById("alert-today-count").textContent = String(todayCount);
  document.getElementById("alert-upcoming-count").textContent = String(upcomingCount);

  const hasDismissed = allAlerts.length > activeAlerts.length;
  restoreDismissedBtn.classList.toggle("hidden", !hasDismissed);

  const visibleAlerts =
    currentFilter === "all"
      ? activeAlerts
      : activeAlerts.filter((a) => a.severity === currentFilter);

  if (visibleAlerts.length === 0) {
    alertsFeedEl.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
        </div>
        <h3>No pending alerts</h3>
        <p style="font-size: 0.88rem;">Tasks that are overdue or due within the next 3 days will appear here.</p>
      </div>
    `;
    return;
  }

  alertsFeedEl.innerHTML = visibleAlerts
    .map((alert) => {
      const t = alert.task;
      const targetHref =
        t.sourceType === "shared" && t.listId
          ? `shared.html?list=${encodeURIComponent(t.listId)}`
          : "tasks.html";

      const priorityClass =
        t.priority === "High"
          ? "priority-high"
          : t.priority === "Low"
          ? "priority-low"
          : "priority-medium";

      return `
        <div class="alert-card severity-${alert.severity}">
          <div style="flex: 1; min-width: 220px;">
            <div class="flex-center" style="flex-wrap: wrap; margin-bottom: 6px;">
              <span class="pill-badge ${alert.badgeClass}">${escapeHtml(alert.label)}</span>
              <span class="pill-badge ${priorityClass}">${escapeHtml(t.priority || "Medium")}</span>
              <span class="pill-badge status-pending">${escapeHtml(t.sourceName || "My Tasks")}</span>
            </div>
            <div style="font-weight: 700; font-size: 0.98rem; margin-bottom: 3px;">
              ${escapeHtml(t.title)}
            </div>
            <div class="text-muted" style="font-size: 0.84rem;">
              Due: ${escapeHtml(formatDueDate(t.dueDate))}${t.description ? ` — ${escapeHtml(t.description)}` : ""}
            </div>
          </div>

          <div class="flex-center" style="flex-wrap: wrap;">
            <button type="button" class="btn btn-soft btn-sm" data-alert-action="complete" data-task-id="${escapeHtml(t.id)}" data-list-id="${escapeHtml(t.listId || "")}">
              Mark Complete
            </button>
            <a href="${targetHref}" class="btn btn-secondary btn-sm">Open</a>
            <button type="button" class="btn btn-ghost btn-sm" data-alert-action="dismiss" data-alert-key="${escapeHtml(alert.key)}">
              Dismiss
            </button>
          </div>
        </div>
      `;
    })
    .join("");
}
