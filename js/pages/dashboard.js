// ==========================================================================
// Main Dashboard Controller (dashboard.html)
// ==========================================================================

import { requireAuth } from "../auth.js";
import {
  subscribeWorkspaceData,
  updatePrivateTask,
  deletePrivateTask,
  updateSharedTask,
  deleteSharedTask
} from "../db.js";
import { processWorkspaceAlerts, getDeadlineStatus } from "../alerts.js";
import {
  renderAppShell,
  hideAuthLoader,
  setQuickAddSharedLists,
  openQuickTaskModal,
  buildTaskItemHtml,
  attachTaskListHandlers,
  exportTasksToCsv,
  confirmDialog,
  showToast
} from "../ui.js";

let currentUser = null;
let workspaceState = {
  personalTasks: [],
  sharedLists: [],
  sharedTasks: [],
  allTasks: []
};

requireAuth((user) => {
  currentUser = user;
  const firstName = (user.displayName || "there").split(" ")[0];

  renderAppShell({
    user,
    activePage: "dashboard",
    title: "Dashboard",
    subtitle: new Date().toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric"
    })
  });

  document.getElementById("welcome-heading").textContent = `Welcome back, ${firstName}!`;
  document.getElementById("banner-add-task-btn")?.addEventListener("click", () => {
    openQuickTaskModal({ user });
  });
  document.getElementById("banner-export-csv-btn")?.addEventListener("click", () => {
    if (workspaceState.allTasks.length === 0) {
      showToast("No tasks available to export yet.", "info");
      return;
    }
    exportTasksToCsv(workspaceState.allTasks, "taskflow-workspace-tasks.csv");
    showToast("Exported workspace tasks as CSV!", "success");
  });

  hideAuthLoader();

  subscribeWorkspaceData(
    user.uid,
    (data) => {
      workspaceState = data;
      setQuickAddSharedLists(data.sharedLists);
      const { allAlerts } = processWorkspaceAlerts(data.allTasks);
      renderDashboard(data, allAlerts);
    },
    (err) => {
      showToast(err.message || "Error loading dashboard data.", "error");
    }
  );

  const findTask = (taskId, listId) =>
    workspaceState.allTasks.find(
      (t) => t.id === taskId && (t.listId || "") === (listId || "")
    );

  const taskHandlers = {
    onToggle: async (task) => {
      try {
        if (task.sourceType === "shared" && task.listId) {
          await updateSharedTask(task.listId, task.id, { completed: !task.completed });
        } else {
          await updatePrivateTask(task.id, { completed: !task.completed });
        }
        showToast(
          !task.completed ? "Task marked as completed!" : "Task moved back to pending.",
          "success"
        );
      } catch (err) {
        showToast(err.message || "Could not update task.", "error");
      }
    },
    onEdit: (task) => {
      openQuickTaskModal({
        user: currentUser,
        task,
        lockDestination: true,
        onSave: async (values) => {
          if (task.sourceType === "shared" && task.listId) {
            await updateSharedTask(task.listId, task.id, values);
          } else {
            await updatePrivateTask(task.id, values);
          }
          showToast("Task updated!", "success");
        }
      });
    },
    onDelete: async (task) => {
      const ok = await confirmDialog({
        title: "Delete Task",
        message: `Are you sure you want to delete "${task.title}"? This action cannot be undone.`
      });
      if (!ok) return;
      try {
        if (task.sourceType === "shared" && task.listId) {
          await deleteSharedTask(task.listId, task.id);
        } else {
          await deletePrivateTask(task.id);
        }
        showToast("Task deleted.", "info");
      } catch (err) {
        showToast(err.message || "Could not delete task.", "error");
      }
    }
  };

  attachTaskListHandlers(document.getElementById("upcoming-deadlines-list"), findTask, taskHandlers);
  attachTaskListHandlers(document.getElementById("recent-tasks-list"), findTask, taskHandlers);
});

function renderDashboard({ personalTasks, sharedLists, sharedTasks, allTasks }, allAlerts) {
  const total = allTasks.length;
  const completed = allTasks.filter((t) => t.completed).length;
  const pending = total - completed;
  const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;

  const overdueCount = allAlerts.filter((a) => a.severity === "overdue").length;
  const deadlinesCount = allAlerts.length;

  document.getElementById("stat-total").textContent = String(total);
  document.getElementById("stat-total-meta").textContent =
    `${personalTasks.length} personal · ${sharedTasks.length} in ${sharedLists.length} shared list(s)`;

  document.getElementById("stat-pending").textContent = String(pending);
  document.getElementById("stat-completed").textContent = String(completed);
  document.getElementById("stat-rate-pill").textContent = `${completionPct}% Done`;
  document.getElementById("stat-deadlines").textContent = String(deadlinesCount);
  document.getElementById("stat-overdue-pill").textContent = `${overdueCount} Overdue`;

  // Segmented breakdown bar
  const onTrackPending = Math.max(0, pending - overdueCount);
  const completedPct = total > 0 ? Math.round((completed / total) * 100) : 0;
  const pendingPct = total > 0 ? Math.round((onTrackPending / total) * 100) : 0;
  const overduePct = total > 0 ? Math.max(0, 100 - completedPct - pendingPct) : 0;

  document.getElementById("breakdown-summary-text").textContent = `${completed} of ${total} completed`;
  document.getElementById("bar-completed").style.width = `${completedPct}%`;
  document.getElementById("bar-pending").style.width = `${pendingPct}%`;
  document.getElementById("bar-overdue").style.width = `${overduePct}%`;

  document.getElementById("legend-completed").textContent = `${completedPct}% Completed (${completed})`;
  document.getElementById("legend-pending").textContent = `${pendingPct}% Pending (${onTrackPending})`;
  document.getElementById("legend-overdue").textContent = `${overduePct}% Overdue (${overdueCount})`;

  // Upcoming Deadlines List
  const upcomingContainer = document.getElementById("upcoming-deadlines-list");
  const deadlineTasks = allTasks
    .filter((t) => getDeadlineStatus(t) !== null)
    .sort((a, b) => (a.dueDate || "").localeCompare(b.dueDate || ""))
    .slice(0, 5);

  if (deadlineTasks.length === 0) {
    upcomingContainer.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
        </div>
        <h3>No urgent deadlines</h3>
        <p style="font-size:0.86rem;">You have no overdue or upcoming tasks in the next 3 days.</p>
      </div>
    `;
  } else {
    upcomingContainer.innerHTML = deadlineTasks
      .map((t) => buildTaskItemHtml(t, { showSource: true }))
      .join("");
  }

  // Recent Tasks List
  const recentContainer = document.getElementById("recent-tasks-list");
  const recentTasks = allTasks.slice(0, 5);

  if (recentTasks.length === 0) {
    recentContainer.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
        </div>
        <h3>No tasks yet</h3>
        <p style="font-size:0.86rem;">Click "Quick Add Task" above to create your first to-do.</p>
      </div>
    `;
  } else {
    recentContainer.innerHTML = recentTasks
      .map((t) => buildTaskItemHtml(t, { showSource: true }))
      .join("");
  }
}
