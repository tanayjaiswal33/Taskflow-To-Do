// ==========================================================================
// Shared UI Components, App Shell, Modals, Validation & Toasts
// ==========================================================================

import { signOutUser } from "./auth.js";
import { toggleTheme, updateThemeButtons } from "./theme.js";
import { addPrivateTask, addSharedTask } from "./db.js";
import { formatDueDate, getDeadlineStatus } from "./alerts.js";

/**
 * Safely escapes HTML characters to prevent XSS in dynamic templates.
 */
export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Returns user initials (up to 2 characters) as an avatar fallback.
 */
export function getInitials(nameOrEmail) {
  const str = (nameOrEmail || "U").trim();
  const parts = str.split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return str.slice(0, 2).toUpperCase();
}

/**
 * Renders an avatar element with photoURL and automatic initials fallback.
 */
export function renderAvatarHtml(user, extraClass = "") {
  const name = user?.displayName || user?.name || user?.email || "User";
  const initials = escapeHtml(getInitials(name));
  const photo = user?.photoURL || "";

  if (photo) {
    return `<img class="avatar ${extraClass}" src="${escapeHtml(photo)}" alt="${escapeHtml(name)}" referrerpolicy="no-referrer" onerror="this.outerHTML='<span class=\\'avatar ${extraClass}\\'>${initials}</span>'">`;
  }
  return `<span class="avatar ${extraClass}">${initials}</span>`;
}

/**
 * Displays a non-blocking toast message at the bottom-right corner.
 */
export function showToast(message, type = "info") {
  let container = document.getElementById("toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "toast-container";
    container.className = "toast-container";
    document.body.appendChild(container);
  }

  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  const iconMap = {
    success: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M20 6 9 17l-5-5"/></svg>`,
    error: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/></svg>`,
    info: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>`
  };

  toast.innerHTML = `${iconMap[type] || iconMap.info}<span>${escapeHtml(message)}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(8px)";
    toast.style.transition = "all 0.2s ease";
    setTimeout(() => toast.remove(), 220);
  }, 3600);
}

/**
 * Hides the full-page authentication loading overlay.
 */
export function hideAuthLoader() {
  const loader = document.getElementById("auth-loading");
  if (loader) loader.classList.add("hidden");
  const shell = document.getElementById("app-shell");
  if (shell) shell.classList.remove("hidden");
}

/**
 * Sets button loading state cleanly.
 */
export function setButtonLoading(btn, isLoading, loadingText = "Saving...") {
  if (!btn) return;
  if (isLoading) {
    btn.dataset.originalHtml = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner spinner-sm"></span><span>${escapeHtml(loadingText)}</span>`;
  } else {
    btn.disabled = false;
    if (btn.dataset.originalHtml) {
      btn.innerHTML = btn.dataset.originalHtml;
    }
  }
}

/**
 * Renders the consistent Sidebar & Topbar shell across all authenticated pages.
 */
export function renderAppShell({ user, activePage, title, subtitle = "" }) {
  const sidebarEl = document.getElementById("sidebar");
  const topbarEl = document.getElementById("topbar");

  const navLinks = [
    {
      id: "dashboard",
      href: "dashboard.html",
      label: "Dashboard",
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect width="7" height="9" x="3" y="3" rx="1.5"/><rect width="7" height="5" x="14" y="3" rx="1.5"/><rect width="7" height="9" x="14" y="12" rx="1.5"/><rect width="7" height="5" x="3" y="16" rx="1.5"/></svg>`
    },
    {
      id: "tasks",
      href: "tasks.html",
      label: "My Tasks",
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>`
    },
    {
      id: "shared",
      href: "shared.html",
      label: "Shared Lists",
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`
    },
    {
      id: "notifications",
      href: "notifications.html",
      label: "Notifications",
      hasBadge: true,
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>`
    },
    {
      id: "profile",
      href: "profile.html",
      label: "Profile & Settings",
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 0 0-16 0"/></svg>`
    }
  ];

  if (sidebarEl) {
    sidebarEl.innerHTML = `
      <div class="sidebar-header">
        <a href="dashboard.html" class="brand-mark">
          <span class="brand-logo-box blue">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
          </span>
          <span>TaskFlow</span>
        </a>
        <button id="sidebar-close-btn" class="icon-btn sidebar-close-btn" aria-label="Close menu">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </div>

      <nav class="sidebar-nav" aria-label="Primary Navigation">
        ${navLinks
          .map(
            (link) => `
          <a href="${link.href}" class="nav-item ${activePage === link.id ? "active" : ""}">
            <span class="nav-item-left">
              ${link.icon}
              <span>${link.label}</span>
            </span>
            ${link.hasBadge ? `<span class="nav-badge hidden" data-alert-badge>0</span>` : ""}
          </a>`
          )
          .join("")}
      </nav>

      <div class="sidebar-footer">
        <a href="profile.html" class="user-mini-card" title="View Profile & Settings">
          ${renderAvatarHtml(user)}
          <div class="user-mini-info">
            <div class="user-mini-name">${escapeHtml(user.displayName || "User")}</div>
            <div class="user-mini-email">${escapeHtml(user.email || "")}</div>
          </div>
        </a>
        <button id="sidebar-signout-btn" class="btn btn-secondary btn-sm" style="width: 100%;">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
          <span>Sign Out</span>
        </button>
      </div>
    `;
  }

  if (topbarEl) {
    topbarEl.innerHTML = `
      <div class="topbar-left">
        <button id="mobile-menu-btn" class="icon-btn menu-toggle-btn" aria-label="Open menu">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>
        </button>
        <div class="topbar-title-group">
          <h1>${escapeHtml(title)}</h1>
          ${subtitle ? `<p class="topbar-subtitle">${escapeHtml(subtitle)}</p>` : ""}
        </div>
      </div>

      <div class="topbar-actions">
        <button id="topbar-quick-add-btn" class="btn btn-primary btn-sm">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M12 5v14M5 12h14"/></svg>
          <span class="quick-add-label">Quick Add</span>
        </button>

        <a href="notifications.html" class="icon-btn" title="Notifications" aria-label="Notifications">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>
          <span class="nav-badge hidden" data-alert-badge>0</span>
        </a>

        <button class="icon-btn" data-theme-toggle aria-label="Toggle Light or Dark Mode"></button>

        <a href="profile.html" title="Profile & Settings" aria-label="Profile & Settings">
          ${renderAvatarHtml(user)}
        </a>
      </div>
    `;
  }

  updateThemeButtons();

  // Wire mobile sidebar drawer
  const backdrop = document.getElementById("sidebar-backdrop");
  const openMenu = () => {
    sidebarEl?.classList.add("open");
    backdrop?.classList.add("show");
  };
  const closeMenu = () => {
    sidebarEl?.classList.remove("open");
    backdrop?.classList.remove("show");
  };

  document.getElementById("mobile-menu-btn")?.addEventListener("click", openMenu);
  document.getElementById("sidebar-close-btn")?.addEventListener("click", closeMenu);
  backdrop?.addEventListener("click", closeMenu);

  // Wire theme toggle
  document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => toggleTheme());
  });

  // Wire sign out
  document.getElementById("sidebar-signout-btn")?.addEventListener("click", async () => {
    try {
      await signOutUser();
    } catch (err) {
      showToast(err.message || "Failed to sign out.", "error");
    }
  });

  // Wire Quick Add modal trigger
  document.getElementById("topbar-quick-add-btn")?.addEventListener("click", () => {
    openQuickTaskModal({ user });
  });

  // Render thumb-friendly Mobile Bottom Navigation Bar
  document.getElementById("mobile-bottom-nav")?.remove();
  const bottomNav = document.createElement("nav");
  bottomNav.id = "mobile-bottom-nav";
  bottomNav.className = "mobile-bottom-nav";
  bottomNav.setAttribute("aria-label", "Mobile Navigation");
  bottomNav.innerHTML = `
    <a href="dashboard.html" class="mobile-nav-link ${activePage === "dashboard" ? "active" : ""}">
      ${navLinks[0].icon}
      <span>Home</span>
    </a>
    <a href="tasks.html" class="mobile-nav-link ${activePage === "tasks" ? "active" : ""}">
      ${navLinks[1].icon}
      <span>Tasks</span>
    </a>
    <button type="button" id="mobile-bottom-add-btn" class="mobile-nav-link mobile-nav-add" aria-label="Quick Add Task">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 5v14M5 12h14"/></svg>
      <span>Add</span>
    </button>
    <a href="shared.html" class="mobile-nav-link ${activePage === "shared" ? "active" : ""}">
      ${navLinks[2].icon}
      <span>Shared</span>
    </a>
    <a href="notifications.html" class="mobile-nav-link ${activePage === "notifications" ? "active" : ""}">
      ${navLinks[3].icon}
      <span>Alerts</span>
      <span class="nav-badge hidden" data-alert-badge>0</span>
    </a>
  `;
  document.body.appendChild(bottomNav);
  document.getElementById("mobile-bottom-add-btn")?.addEventListener("click", () => {
    openQuickTaskModal({ user });
  });

  // Global Escape key comfort for closing modals or mobile sidebar drawer
  if (!window.__taskflowEscapeBound) {
    window.__taskflowEscapeBound = true;
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      document.getElementById("global-task-modal")?.remove();
      document.getElementById("global-confirm-modal")?.remove();
      document.getElementById("sidebar")?.classList.remove("open");
      document.getElementById("sidebar-backdrop")?.classList.remove("show");
    });
  }
}

// ==========================================================================
// Reusable Quick Add / Edit Task Modal
// ==========================================================================

let sharedListsForQuickAdd = [];

/**
 * Keeps Quick Add aware of the user's shared lists so they can optionally
 * quick-add directly into a shared list from anywhere.
 */
export function setQuickAddSharedLists(lists) {
  sharedListsForQuickAdd = lists || [];
}

/**
 * Opens the Quick Add / Edit Task modal.
 * If `onSave` is provided, calls `onSave(formValues)`. Otherwise saves directly
 * as a Personal task or Shared List task based on target selection.
 */
export function openQuickTaskModal({
  user,
  task = null,
  defaultListId = "",
  lockDestination = false,
  onSave = null
}) {
  // Remove any existing modal
  document.getElementById("global-task-modal")?.remove();

  const isEdit = Boolean(task);
  const modal = document.createElement("div");
  modal.id = "global-task-modal";
  modal.className = "modal-backdrop";

  const listOptions = sharedListsForQuickAdd
    .map(
      (list) =>
        `<option value="${escapeHtml(list.id)}" ${defaultListId === list.id ? "selected" : ""}>Shared: ${escapeHtml(list.name)}</option>`
    )
    .join("");

  const showDestinationPicker = !isEdit && !lockDestination && sharedListsForQuickAdd.length > 0;

  modal.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="task-modal-title">
      <div class="modal-header">
        <h2 id="task-modal-title" class="modal-title">${isEdit ? "Edit Task" : "Add New Task"}</h2>
        <button type="button" class="icon-btn" id="close-task-modal-btn" aria-label="Close modal">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </div>

      <form id="global-task-form" novalidate>
        ${
          showDestinationPicker
            ? `<div class="form-group">
                <label class="form-label" for="task-destination">Save To</label>
                <select id="task-destination" class="form-control" style="width:100%;">
                  <option value="">Personal (My Tasks)</option>
                  ${listOptions}
                </select>
              </div>`
            : ""
        }

        <div class="form-group">
          <label class="form-label" for="task-title-input">Task Title *</label>
          <input id="task-title-input" type="text" class="form-control" maxlength="120" placeholder="e.g., Prepare DBMS presentation slides" value="${escapeHtml(task?.title || "")}" required>
          <div id="task-title-error" class="form-error hidden"></div>
        </div>

        <div class="form-group">
          <label class="form-label" for="task-desc-input">Description</label>
          <textarea id="task-desc-input" class="form-control" rows="3" maxlength="500" placeholder="Add notes, links, or checklist details...">${escapeHtml(task?.description || "")}</textarea>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="task-priority-input">Priority</label>
            <select id="task-priority-input" class="form-control" style="width:100%;">
              <option value="Low" ${task?.priority === "Low" ? "selected" : ""}>Low</option>
              <option value="Medium" ${!task || task?.priority === "Medium" ? "selected" : ""}>Medium</option>
              <option value="High" ${task?.priority === "High" ? "selected" : ""}>High</option>
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="task-category-input">Category</label>
            <select id="task-category-input" class="form-control" style="width:100%;">
              <option value="Personal" ${!task || task?.category === "Personal" ? "selected" : ""}>Personal</option>
              <option value="Study" ${task?.category === "Study" ? "selected" : ""}>Study</option>
              <option value="Work" ${task?.category === "Work" ? "selected" : ""}>Work</option>
              <option value="Project" ${task?.category === "Project" ? "selected" : ""}>Project</option>
              <option value="Health" ${task?.category === "Health" ? "selected" : ""}>Health</option>
            </select>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label" for="task-due-input">Due Date</label>
          <input id="task-due-input" type="date" class="form-control" value="${escapeHtml(task?.dueDate || "")}">
          <div id="task-due-error" class="form-error hidden"></div>
        </div>

        <div id="task-form-general-error" class="form-error hidden"></div>

        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" id="cancel-task-modal-btn">Cancel</button>
          <button type="submit" class="btn btn-primary" id="save-task-submit-btn">
            ${isEdit ? "Save Changes" : "Create Task"}
          </button>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(modal);

  const closeModal = () => modal.remove();
  document.getElementById("close-task-modal-btn")?.addEventListener("click", closeModal);
  document.getElementById("cancel-task-modal-btn")?.addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  const titleInput = document.getElementById("task-title-input");
  titleInput?.focus();

  const form = document.getElementById("global-task-form");
  form?.addEventListener("submit", async (e) => {
    e.preventDefault();

    const titleErrorEl = document.getElementById("task-title-error");
    const dueErrorEl = document.getElementById("task-due-error");
    const generalErrorEl = document.getElementById("task-form-general-error");
    titleErrorEl.classList.add("hidden");
    dueErrorEl.classList.add("hidden");
    generalErrorEl.classList.add("hidden");

    const title = titleInput.value.trim();
    const description = document.getElementById("task-desc-input").value.trim();
    const priority = document.getElementById("task-priority-input").value;
    const category = document.getElementById("task-category-input").value;
    const dueDate = document.getElementById("task-due-input").value;
    const selectedListId =
      document.getElementById("task-destination")?.value ?? defaultListId;

    if (!title) {
      titleErrorEl.textContent = "Please enter a task title.";
      titleErrorEl.classList.remove("hidden");
      titleInput.focus();
      return;
    }

    if (title.length < 2) {
      titleErrorEl.textContent = "Task title must be at least 2 characters.";
      titleErrorEl.classList.remove("hidden");
      titleInput.focus();
      return;
    }

    if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      dueErrorEl.textContent = "Please enter a valid due date.";
      dueErrorEl.classList.remove("hidden");
      return;
    }

    const submitBtn = document.getElementById("save-task-submit-btn");
    setButtonLoading(submitBtn, true, isEdit ? "Updating..." : "Saving...");

    try {
      const formValues = { title, description, priority, category, dueDate };
      if (typeof onSave === "function") {
        await onSave(formValues);
      } else if (selectedListId) {
        await addSharedTask(selectedListId, user, formValues);
        showToast("Shared task added!", "success");
      } else {
        await addPrivateTask(user.uid, formValues);
        showToast("Task added to My Tasks!", "success");
      }
      closeModal();
    } catch (err) {
      console.error("Save task failed:", err);
      generalErrorEl.textContent = err.message || "Failed to save task. Please try again.";
      generalErrorEl.classList.remove("hidden");
      setButtonLoading(submitBtn, false);
    }
  });
}

/**
 * Generates HTML for a single task card row.
 */
export function buildTaskItemHtml(task, { showSource = false } = {}) {
  const priorityClass =
    task.priority === "High"
      ? "priority-high"
      : task.priority === "Low"
      ? "priority-low"
      : "priority-medium";

  const deadline = getDeadlineStatus(task);
  const dueBadge = deadline
    ? `<span class="pill-badge ${deadline.badgeClass}">${deadline.label} · ${escapeHtml(formatDueDate(task.dueDate))}</span>`
    : task.dueDate
    ? `<span class="task-due">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
        ${escapeHtml(formatDueDate(task.dueDate))}
      </span>`
    : `<span class="task-due">No due date</span>`;

  const categoryBadge = task.category
    ? `<span class="pill-badge category-pill">${escapeHtml(task.category)}</span>`
    : "";

  const sourceBadge =
    showSource && task.sourceName
      ? `<span class="pill-badge status-pending">${escapeHtml(task.sourceName)}</span>`
      : "";

  const creatorInfo =
    task.sourceType === "shared" && task.createdByName
      ? `<span class="task-due">By ${escapeHtml(task.createdByName)}</span>`
      : "";

  return `
    <div class="task-item ${task.completed ? "completed" : ""}" data-task-id="${escapeHtml(task.id)}" data-list-id="${escapeHtml(task.listId || "")}">
      <button type="button" class="task-checkbox ${task.completed ? "checked" : ""}" data-action="toggle" title="${task.completed ? "Mark as Pending" : "Mark as Completed"}" aria-label="${task.completed ? "Mark as Pending" : "Mark as Completed"}">
        ${
          task.completed
            ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M20 6 9 17l-5-5"/></svg>`
            : ""
        }
      </button>

      <div class="task-body">
        <div class="task-title">${escapeHtml(task.title)}</div>
        ${task.description ? `<div class="task-desc">${escapeHtml(task.description)}</div>` : ""}
        <div class="task-meta">
          <span class="pill-badge ${priorityClass}">${escapeHtml(task.priority || "Medium")}</span>
          ${categoryBadge}
          ${dueBadge}
          ${sourceBadge}
          ${creatorInfo}
        </div>
      </div>

      <div class="task-actions">
        <button type="button" class="action-icon-btn" data-action="edit" title="Edit task" aria-label="Edit task">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
        </button>
        <button type="button" class="action-icon-btn delete" data-action="delete" title="Delete task" aria-label="Delete task">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
        </button>
      </div>
    </div>
  `;
}

/**
 * Displays a styled confirmation dialog and resolves to true/false.
 */
export function confirmDialog({ title = "Confirm Action", message, confirmText = "Delete", isDanger = true }) {
  return new Promise((resolve) => {
    document.getElementById("global-confirm-modal")?.remove();
    const modal = document.createElement("div");
    modal.id = "global-confirm-modal";
    modal.className = "modal-backdrop";

    modal.innerHTML = `
      <div class="modal-card" style="max-width: 420px;" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h2 class="modal-title">${escapeHtml(title)}</h2>
        </div>
        <p class="text-secondary" style="font-size: 0.93rem;">${escapeHtml(message)}</p>
        <div class="modal-footer">
          <button type="button" id="confirm-cancel-btn" class="btn btn-secondary">Cancel</button>
          <button type="button" id="confirm-ok-btn" class="btn ${isDanger ? "btn-danger" : "btn-primary"}">${escapeHtml(confirmText)}</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
    const finish = (result) => {
      modal.remove();
      resolve(result);
    };

    document.getElementById("confirm-cancel-btn")?.addEventListener("click", () => finish(false));
    document.getElementById("confirm-ok-btn")?.addEventListener("click", () => finish(true));
    modal.addEventListener("click", (e) => {
      if (e.target === modal) finish(false);
    });
  });
}

/**
 * Delegates click events (toggle, edit, delete) inside a task list container.
 */
export function attachTaskListHandlers(container, getTaskById, { onToggle, onEdit, onDelete }) {
  if (!container) return;
  container.addEventListener("click", async (e) => {
    const actionBtn = e.target.closest("[data-action]");
    if (!actionBtn) return;

    const itemEl = actionBtn.closest("[data-task-id]");
    if (!itemEl) return;

    const taskId = itemEl.dataset.taskId;
    const listId = itemEl.dataset.listId || "";
    const task = getTaskById(taskId, listId);
    if (!task) return;

    const action = actionBtn.dataset.action;
    if (action === "toggle" && onToggle) {
      await onToggle(task);
    } else if (action === "edit" && onEdit) {
      onEdit(task);
    } else if (action === "delete" && onDelete) {
      await onDelete(task);
    }
  });
}

/**
 * Filters and sorts a task array by search query, priority, category, and sort mode.
 */
export function filterAndSortTasks(
  tasks,
  { search = "", priority = "all", category = "all", sortBy = "newest" } = {}
) {
  const q = search.trim().toLowerCase();
  const priorityOrder = { High: 0, Medium: 1, Low: 2 };

  const filtered = tasks.filter((t) => {
    if (priority !== "all" && (t.priority || "Medium") !== priority) {
      return false;
    }
    if (category !== "all" && (t.category || "Personal") !== category) {
      return false;
    }
    if (q) {
      const haystack = `${t.title || ""} ${t.description || ""} ${t.category || ""}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  if (sortBy === "dueDate") {
    filtered.sort((a, b) => {
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    });
  } else if (sortBy === "priority") {
    filtered.sort(
      (a, b) => (priorityOrder[a.priority] ?? 1) - (priorityOrder[b.priority] ?? 1)
    );
  }

  return filtered;
}

/**
 * Downloads an array of tasks as a clean CSV file.
 */
export function exportTasksToCsv(tasks, filename = "taskflow-tasks.csv") {
  const headers = ["Title", "Description", "Priority", "Category", "Due Date", "Status", "Source"];
  const escapeCell = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;

  const rows = tasks.map((t) => [
    escapeCell(t.title),
    escapeCell(t.description),
    escapeCell(t.priority || "Medium"),
    escapeCell(t.category || "Personal"),
    escapeCell(t.dueDate || ""),
    escapeCell(t.completed ? "Completed" : "Pending"),
    escapeCell(t.sourceName || "My Tasks")
  ].join(","));

  const csvContent = [headers.join(","), ...rows].join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}


