// ==========================================================================
// Shared Lists Page Controller (shared.html — Multiple User Mode)
// ==========================================================================

import { requireAuth } from "../auth.js";
import {
  subscribeWorkspaceData,
  createSharedList,
  inviteUserToSharedList,
  removeMemberFromSharedList,
  deleteSharedList,
  addSharedTask,
  updateSharedTask,
  deleteSharedTask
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
  confirmDialog,
  renderAvatarHtml,
  escapeHtml,
  setButtonLoading,
  showToast
} from "../ui.js";

let currentUser = null;
let sharedLists = [];
let sharedTasks = [];
let activeListId = new URLSearchParams(window.location.search).get("list") || "";

const listsNavEl = document.getElementById("shared-lists-nav");
const emptyWorkspaceEl = document.getElementById("shared-empty-workspace");
const activeWorkspaceEl = document.getElementById("shared-active-workspace");

const createListModal = document.getElementById("create-list-modal");
const createListForm = document.getElementById("create-list-form");
const newListNameInput = document.getElementById("new-list-name");
const newListDescInput = document.getElementById("new-list-desc");
const newListNameError = document.getElementById("new-list-name-error");

const inviteForm = document.getElementById("invite-member-form");
const inviteEmailInput = document.getElementById("invite-email-input");
const inviteEmailError = document.getElementById("invite-email-error");

const searchInput = document.getElementById("shared-search-input");
const priorityFilter = document.getElementById("shared-priority-filter");
const categoryFilter = document.getElementById("shared-category-filter");

requireAuth((user) => {
  currentUser = user;

  renderAppShell({
    user,
    activePage: "shared",
    title: "Shared Lists",
    subtitle: "Collaborate with teammates on shared task lists"
  });

  hideAuthLoader();

  subscribeWorkspaceData(
    user.uid,
    (data) => {
      sharedLists = data.sharedLists;
      sharedTasks = data.sharedTasks;
      setQuickAddSharedLists(sharedLists);
      processWorkspaceAlerts(data.allTasks);

      // Keep activeListId valid or auto-select first list
      if (!sharedLists.some((l) => l.id === activeListId)) {
        activeListId = sharedLists[0]?.id || "";
      }

      renderSharedPage();
    },
    (err) => {
      showToast(err.message || "Failed to load shared lists.", "error");
    }
  );

  // Create List Modal Controls
  const openCreateModal = () => {
    newListNameError.classList.add("hidden");
    createListForm.reset();
    createListModal.classList.remove("hidden");
    newListNameInput.focus();
  };
  const closeCreateModal = () => createListModal.classList.add("hidden");

  document.getElementById("create-list-btn")?.addEventListener("click", openCreateModal);
  document.getElementById("empty-create-list-btn")?.addEventListener("click", openCreateModal);
  document.getElementById("close-create-list-modal")?.addEventListener("click", closeCreateModal);
  document.getElementById("cancel-create-list-btn")?.addEventListener("click", closeCreateModal);
  createListModal?.addEventListener("click", (e) => {
    if (e.target === createListModal) closeCreateModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeCreateModal();
  });

  createListForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    newListNameError.classList.add("hidden");

    const name = newListNameInput.value.trim();
    const description = newListDescInput.value.trim();

    if (!name || name.length < 2) {
      newListNameError.textContent = "Please enter a list name (at least 2 characters).";
      newListNameError.classList.remove("hidden");
      newListNameInput.focus();
      return;
    }

    const submitBtn = document.getElementById("submit-create-list-btn");
    setButtonLoading(submitBtn, true, "Creating...");

    try {
      const newId = await createSharedList(currentUser, { name, description });
      activeListId = newId;
      closeCreateModal();
      showToast(`Shared list "${name}" created!`, "success");
    } catch (err) {
      newListNameError.textContent = err.message || "Could not create shared list.";
      newListNameError.classList.remove("hidden");
    } finally {
      setButtonLoading(submitBtn, false);
    }
  });

  // Invite Member Form
  inviteForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    inviteEmailError.classList.add("hidden");

    const list = getActiveList();
    if (!list) return;

    const email = inviteEmailInput.value.trim();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!email || !emailPattern.test(email)) {
      inviteEmailError.textContent = "Please enter a valid registered email address.";
      inviteEmailError.classList.remove("hidden");
      inviteEmailInput.focus();
      return;
    }

    const submitBtn = document.getElementById("invite-submit-btn");
    setButtonLoading(submitBtn, true, "Inviting...");

    try {
      const member = await inviteUserToSharedList(list.id, currentUser, email);
      inviteEmailInput.value = "";
      showToast(`${member.name || member.email} added to "${list.name}"!`, "success");
    } catch (err) {
      inviteEmailError.textContent = err.message || "Could not invite user.";
      inviteEmailError.classList.remove("hidden");
    } finally {
      setButtonLoading(submitBtn, false);
    }
  });

  // Add Task to Active Shared List
  document.getElementById("add-shared-task-btn")?.addEventListener("click", () => {
    const list = getActiveList();
    if (!list) return;

    openQuickTaskModal({
      user: currentUser,
      defaultListId: list.id,
      lockDestination: true,
      onSave: async (values) => {
        await addSharedTask(list.id, currentUser, values);
        showToast(`Task added to "${list.name}"!`, "success");
      }
    });
  });

  // Delete or Leave List
  document.getElementById("delete-or-leave-list-btn")?.addEventListener("click", async () => {
    const list = getActiveList();
    if (!list) return;

    const isOwner = list.ownerId === currentUser.uid;
    const confirmed = await confirmDialog({
      title: isOwner ? "Delete Shared List" : "Leave Shared List",
      message: isOwner
        ? `Are you sure you want to delete "${list.name}" and all its tasks for all members?`
        : `Are you sure you want to leave "${list.name}"?`,
      confirmText: isOwner ? "Delete List" : "Leave List"
    });
    if (!confirmed) return;

    try {
      if (isOwner) {
        await deleteSharedList(list.id);
        showToast("Shared list deleted.", "info");
      } else {
        await removeMemberFromSharedList(list.id, currentUser.uid);
        showToast("You left the shared list.", "info");
      }
    } catch (err) {
      showToast(err.message || "Action failed.", "error");
    }
  });

  // Search, Priority & Category Filter
  [searchInput, priorityFilter, categoryFilter].forEach((el) => {
    el?.addEventListener("input", renderActiveListTasks);
    el?.addEventListener("change", renderActiveListTasks);
  });

  // Shared List Navigation Selection
  listsNavEl?.addEventListener("click", (e) => {
    const card = e.target.closest("[data-list-select]");
    if (!card) return;
    activeListId = card.dataset.listSelect;
    inviteEmailError.classList.add("hidden");
    renderSharedPage();
  });

  // Remove Member Button (Owner only)
  document.getElementById("active-list-members")?.addEventListener("click", async (e) => {
    const removeBtn = e.target.closest("[data-remove-member]");
    if (!removeBtn) return;

    const list = getActiveList();
    if (!list || list.ownerId !== currentUser.uid) return;

    const memberUid = removeBtn.dataset.removeMember;
    const memberName = removeBtn.dataset.memberName || "this member";
    const ok = await confirmDialog({
      title: "Remove Member",
      message: `Remove ${memberName} from "${list.name}"?`,
      confirmText: "Remove"
    });
    if (!ok) return;

    try {
      await removeMemberFromSharedList(list.id, memberUid);
      showToast(`${memberName} removed from the list.`, "info");
    } catch (err) {
      showToast(err.message || "Could not remove member.", "error");
    }
  });

  // Shared Task Actions (Toggle / Edit / Delete)
  const findSharedTask = (taskId) =>
    sharedTasks.find((t) => t.id === taskId && t.listId === activeListId);

  const handlers = {
    onToggle: async (task) => {
      try {
        await updateSharedTask(task.listId, task.id, { completed: !task.completed });
        showToast(
          !task.completed ? "Shared task completed!" : "Shared task moved to pending.",
          "success"
        );
      } catch (err) {
        showToast(err.message || "Failed to update task.", "error");
      }
    },
    onEdit: (task) => {
      openQuickTaskModal({
        user: currentUser,
        task,
        lockDestination: true,
        onSave: async (values) => {
          await updateSharedTask(task.listId, task.id, values);
          showToast("Shared task updated!", "success");
        }
      });
    },
    onDelete: async (task) => {
      const ok = await confirmDialog({
        title: "Delete Shared Task",
        message: `Delete "${task.title}" from this shared list?`
      });
      if (!ok) return;
      try {
        await deleteSharedTask(task.listId, task.id);
        showToast("Shared task deleted.", "info");
      } catch (err) {
        showToast(err.message || "Failed to delete shared task.", "error");
      }
    }
  };

  attachTaskListHandlers(document.getElementById("shared-pending-list"), findSharedTask, handlers);
  attachTaskListHandlers(document.getElementById("shared-completed-list"), findSharedTask, handlers);
});

function getActiveList() {
  return sharedLists.find((l) => l.id === activeListId) || null;
}

function renderSharedPage() {
  // Render Left Sidebar Lists
  if (sharedLists.length === 0) {
    listsNavEl.innerHTML = `
      <div class="empty-state" style="padding: 20px 10px;">
        <p style="font-size: 0.88rem;">You have not created or joined any shared lists yet.</p>
      </div>
    `;
  } else {
    listsNavEl.innerHTML = sharedLists
      .map((list) => {
        const isOwner = list.ownerId === currentUser.uid;
        const memberCount = (list.members || list.memberIds || []).length;
        const listTaskCount = sharedTasks.filter((t) => t.listId === list.id && !t.completed).length;

        return `
          <button type="button" class="shared-list-card ${list.id === activeListId ? "active" : ""}" data-list-select="${escapeHtml(list.id)}">
            <div class="flex-between" style="margin-bottom: 4px;">
              <strong style="font-size: 0.95rem;">${escapeHtml(list.name)}</strong>
              <span class="pill-badge ${isOwner ? "status-pending" : "priority-low"}">${isOwner ? "Owner" : "Member"}</span>
            </div>
            <div class="text-muted" style="font-size: 0.8rem;">
              ${memberCount} member${memberCount === 1 ? "" : "s"} · ${listTaskCount} pending task${listTaskCount === 1 ? "" : "s"}
            </div>
          </button>
        `;
      })
      .join("");
  }

  const activeList = getActiveList();
  if (!activeList) {
    emptyWorkspaceEl.classList.remove("hidden");
    activeWorkspaceEl.classList.add("hidden");
    return;
  }

  emptyWorkspaceEl.classList.add("hidden");
  activeWorkspaceEl.classList.remove("hidden");

  const isOwner = activeList.ownerId === currentUser.uid;
  document.getElementById("active-list-name").textContent = activeList.name;
  document.getElementById("active-list-desc").textContent =
    activeList.description || "Shared task list — all members can add, edit, complete, and delete tasks.";
  document.getElementById("active-list-role-badge").textContent = isOwner ? "Owner" : "Shared Member";

  const deleteOrLeaveBtn = document.getElementById("delete-or-leave-list-btn");
  deleteOrLeaveBtn.textContent = isOwner ? "Delete List" : "Leave List";

  // Render Members
  const membersEl = document.getElementById("active-list-members");
  const members = activeList.members || [];
  membersEl.innerHTML = members
    .map((member) => {
      const memberIsOwner = member.uid === activeList.ownerId;
      return `
        <div class="member-chip">
          ${renderAvatarHtml(member, "avatar-sm")}
          <span>
            <strong>${escapeHtml(member.name || member.email)}</strong>
            <span class="text-muted" style="font-size: 0.76rem;"> (${memberIsOwner ? "Owner" : escapeHtml(member.email)})</span>
          </span>
          ${
            isOwner && !memberIsOwner
              ? `<button type="button" class="member-remove-btn" data-remove-member="${escapeHtml(member.uid)}" data-member-name="${escapeHtml(member.name || member.email)}" title="Remove member" aria-label="Remove member">&times;</button>`
              : ""
          }
        </div>
      `;
    })
    .join("");

  renderActiveListTasks();
}

function renderActiveListTasks() {
  if (!activeListId) return;

  const listTasks = sharedTasks.filter((t) => t.listId === activeListId);
  const pendingAll = listTasks.filter((t) => !t.completed);
  const completedAll = listTasks.filter((t) => t.completed);

  document.getElementById("shared-pending-pill").textContent = `${pendingAll.length} Pending`;
  document.getElementById("shared-completed-pill").textContent = `${completedAll.length} Completed`;

  const filterOpts = {
    search: searchInput?.value || "",
    priority: priorityFilter?.value || "all",
    category: categoryFilter?.value || "all",
    sortBy: "newest"
  };

  const pending = filterAndSortTasks(pendingAll, filterOpts);
  const completed = filterAndSortTasks(completedAll, filterOpts);

  document.getElementById("shared-pending-badge").textContent = String(pending.length);
  document.getElementById("shared-completed-badge").textContent = String(completed.length);

  const pendingEl = document.getElementById("shared-pending-list");
  pendingEl.innerHTML =
    pending.length === 0
      ? `<div class="empty-state"><h3>No pending shared tasks</h3><p style="font-size:0.86rem;">Click "Add Task" above to assign work in this list.</p></div>`
      : pending.map((t) => buildTaskItemHtml(t)).join("");

  const completedEl = document.getElementById("shared-completed-list");
  completedEl.innerHTML =
    completed.length === 0
      ? `<div class="empty-state"><h3>No completed shared tasks</h3><p style="font-size:0.86rem;">Checked-off shared tasks will appear here.</p></div>`
      : completed.map((t) => buildTaskItemHtml(t)).join("");
}
