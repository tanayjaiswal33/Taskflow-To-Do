// ==========================================================================
// My Tasks Page Controller (tasks.html — Private Single-User Tasks)
// ==========================================================================

import { requireAuth } from "../auth.js";
import {
  subscribeWorkspaceData,
  addPrivateTask,
  updatePrivateTask,
  deletePrivateTask,
  clearCompletedPrivateTasks
} from "../db.js";
import { processWorkspaceAlerts } from "../alerts.js";
import {
  renderAppShell,
  hideAuthLoader,
  setQuickAddSharedLists,
  openQuickTaskModal,
  buildTaskItemHtml,
  attachTaskListHandlers,
  filterAndSortTasks,
  exportTasksToCsv,
  confirmDialog,
  showToast
} from "../ui.js";

let currentUser = null;
let personalTasks = [];

const searchInput = document.getElementById("tasks-search-input");
const priorityFilter = document.getElementById("tasks-priority-filter");
const categoryFilter = document.getElementById("tasks-category-filter");
const statusFilter = document.getElementById("tasks-status-filter");
const sortSelect = document.getElementById("tasks-sort-select");
const clearCompletedBtn = document.getElementById("clear-completed-btn");

requireAuth((user) => {
  currentUser = user;

  renderAppShell({
    user,
    activePage: "tasks",
    title: "My Tasks",
    subtitle: "Private personal tasks visible only to you"
  });

  hideAuthLoader();

  document.getElementById("add-personal-task-btn")?.addEventListener("click", () => {
    openQuickTaskModal({
      user,
      lockDestination: true,
      onSave: async (values) => {
        await addPrivateTask(user.uid, values);
        showToast("Task added to My Tasks!", "success");
      }
    });
  });

  subscribeWorkspaceData(
    user.uid,
    (data) => {
      personalTasks = data.personalTasks;
      setQuickAddSharedLists(data.sharedLists);
      processWorkspaceAlerts(data.allTasks);
      renderMyTasks();
    },
    (err) => {
      showToast(err.message || "Failed to load your tasks.", "error");
    }
  );

  // Export CSV & Clear Completed
  document.getElementById("export-tasks-btn")?.addEventListener("click", () => {
    if (personalTasks.length === 0) {
      showToast("No personal tasks to export.", "info");
      return;
    }
    exportTasksToCsv(personalTasks, "taskflow-my-tasks.csv");
    showToast("Exported personal tasks as CSV!", "success");
  });

  clearCompletedBtn?.addEventListener("click", async () => {
    const completedCount = personalTasks.filter((t) => t.completed).length;
    if (completedCount === 0) return;

    const ok = await confirmDialog({
      title: "Clear Completed Tasks",
      message: `Remove all ${completedCount} completed personal task${completedCount === 1 ? "" : "s"}?`,
      confirmText: "Clear All"
    });
    if (!ok) return;

    try {
      await clearCompletedPrivateTasks(user.uid);
      showToast("Completed tasks cleared.", "info");
    } catch (err) {
      showToast(err.message || "Could not clear completed tasks.", "error");
    }
  });

  // Filter & Search events
  [searchInput, priorityFilter, categoryFilter, statusFilter, sortSelect].forEach((el) => {
    el?.addEventListener("input", renderMyTasks);
    el?.addEventListener("change", renderMyTasks);
  });

  const findTask = (taskId) => personalTasks.find((t) => t.id === taskId);

  const handlers = {
    onToggle: async (task) => {
      try {
        await updatePrivateTask(task.id, { completed: !task.completed });
        showToast(
          !task.completed ? "Task completed!" : "Task moved to Pending.",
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
          await updatePrivateTask(task.id, values);
          showToast("Task updated!", "success");
        }
      });
    },
    onDelete: async (task) => {
      const ok = await confirmDialog({
        title: "Delete Personal Task",
        message: `Are you sure you want to delete "${task.title}"?`
      });
      if (!ok) return;
      try {
        await deletePrivateTask(task.id);
        showToast("Task deleted.", "info");
      } catch (err) {
        showToast(err.message || "Could not delete task.", "error");
      }
    }
  };

  attachTaskListHandlers(document.getElementById("pending-tasks-list"), findTask, handlers);
  attachTaskListHandlers(document.getElementById("completed-tasks-list"), findTask, handlers);
});

function renderMyTasks() {
  const total = personalTasks.length;
  const completedAll = personalTasks.filter((t) => t.completed);
  const pendingAll = personalTasks.filter((t) => !t.completed);

  document.getElementById("my-total-count").textContent = String(total);
  document.getElementById("my-pending-count").textContent = String(pendingAll.length);
  document.getElementById("my-completed-count").textContent = String(completedAll.length);

  const filterOpts = {
    search: searchInput?.value || "",
    priority: priorityFilter?.value || "all",
    category: categoryFilter?.value || "all",
    sortBy: sortSelect?.value || "newest"
  };

  const filteredPending = filterAndSortTasks(pendingAll, filterOpts);
  const filteredCompleted = filterAndSortTasks(completedAll, filterOpts);

  clearCompletedBtn?.classList.toggle("hidden", completedAll.length === 0);

  const statusMode = statusFilter?.value || "all";
  const pendingSection = document.getElementById("pending-section");
  const completedSection = document.getElementById("completed-section");
  const splitContainer = document.getElementById("tasks-split-container");

  pendingSection.classList.toggle("hidden", statusMode === "completed");
  completedSection.classList.toggle("hidden", statusMode === "pending");
  splitContainer.style.gridTemplateColumns = statusMode === "all" ? "" : "1fr";

  document.getElementById("pending-section-badge").textContent = String(filteredPending.length);
  document.getElementById("completed-section-badge").textContent = String(filteredCompleted.length);

  const pendingListEl = document.getElementById("pending-tasks-list");
  if (filteredPending.length === 0) {
    pendingListEl.innerHTML = `
      <div class="empty-state">
        <h3>${pendingAll.length === 0 ? "All caught up!" : "No matching pending tasks"}</h3>
        <p style="font-size:0.86rem;">${
          pendingAll.length === 0
            ? 'Click "Add Task" to create a new personal task.'
            : "Try adjusting your search or priority filter."
        }</p>
      </div>
    `;
  } else {
    pendingListEl.innerHTML = filteredPending.map((t) => buildTaskItemHtml(t)).join("");
  }

  const completedListEl = document.getElementById("completed-tasks-list");
  if (filteredCompleted.length === 0) {
    completedListEl.innerHTML = `
      <div class="empty-state">
        <h3>${completedAll.length === 0 ? "No completed tasks yet" : "No matching completed tasks"}</h3>
        <p style="font-size:0.86rem;">Completed tasks will appear here once checked off.</p>
      </div>
    `;
  } else {
    completedListEl.innerHTML = filteredCompleted.map((t) => buildTaskItemHtml(t)).join("");
  }
}
