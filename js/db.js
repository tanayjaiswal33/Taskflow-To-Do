// ==========================================================================
// Local Database Operations (localStorage with Real-Time Reactive Sync)
// ==========================================================================

import {
  KEYS,
  ensureLocalSeedData,
  readJson,
  writeJson,
  onLocalDataChange,
  generateId
} from "./local-store.js";

ensureLocalSeedData();

/**
 * Helper to convert timestamp or Date to milliseconds for sorting.
 */
export function toMillis(ts) {
  if (!ts) return 0;
  if (typeof ts === "number") return ts;
  if (typeof ts.toMillis === "function") return ts.toMillis();
  if (ts.seconds) return ts.seconds * 1000;
  return new Date(ts).getTime() || 0;
}

// ==========================================================================
// 1. Private Tasks (Single User Mode)
// ==========================================================================

function getPrivateTasksForUser(uid) {
  const all = readJson(KEYS.PRIVATE_TASKS, []);
  return all
    .filter((t) => t.userId === uid)
    .map((t) => ({
      ...t,
      category: t.category || "Personal",
      sourceType: "personal",
      sourceName: "My Tasks"
    }))
    .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
}

/**
 * Subscribes in real time to the logged-in user's private tasks.
 */
export function subscribePrivateTasks(uid, onData) {
  onData(getPrivateTasksForUser(uid));
  return onLocalDataChange(() => {
    onData(getPrivateTasksForUser(uid));
  });
}

/**
 * Creates a new private task for the user.
 */
export async function addPrivateTask(uid, taskData) {
  const all = readJson(KEYS.PRIVATE_TASKS, []);
  const now = Date.now();
  const newTask = {
    id: generateId("pt"),
    userId: uid,
    title: taskData.title.trim(),
    description: (taskData.description || "").trim(),
    priority: taskData.priority || "Medium",
    category: taskData.category || "Personal",
    dueDate: taskData.dueDate || "",
    completed: false,
    createdAt: now,
    updatedAt: now,
    completedAt: null
  };
  all.push(newTask);
  writeJson(KEYS.PRIVATE_TASKS, all);
  return newTask.id;
}

/**
 * Updates an existing private task (edit details or toggle completed).
 */
export async function updatePrivateTask(taskId, updates) {
  const all = readJson(KEYS.PRIVATE_TASKS, []);
  const now = Date.now();
  const idx = all.findIndex((t) => t.id === taskId);
  if (idx === -1) throw new Error("Task not found.");

  const next = {
    ...all[idx],
    ...updates,
    updatedAt: now
  };
  if (typeof updates.completed === "boolean") {
    next.completedAt = updates.completed ? now : null;
  }

  all[idx] = next;
  writeJson(KEYS.PRIVATE_TASKS, all);
}

/**
 * Deletes a private task.
 */
export async function deletePrivateTask(taskId) {
  const all = readJson(KEYS.PRIVATE_TASKS, []);
  const filtered = all.filter((t) => t.id !== taskId);
  writeJson(KEYS.PRIVATE_TASKS, filtered);
}

/**
 * Removes all completed private tasks for a given user.
 */
export async function clearCompletedPrivateTasks(uid) {
  const all = readJson(KEYS.PRIVATE_TASKS, []);
  const filtered = all.filter((t) => !(t.userId === uid && t.completed));
  writeJson(KEYS.PRIVATE_TASKS, filtered);
}

// ==========================================================================
// 2. User Lookup & Shared Lists (Multiple User Mode)
// ==========================================================================

/**
 * Finds a registered user by email (case-insensitive).
 */
export async function findRegisteredUserByEmail(email) {
  const normalized = email.trim().toLowerCase();
  const users = readJson(KEYS.USERS, []);
  return users.find((u) => u.emailLower === normalized) || null;
}

function getSharedListsForUser(uid) {
  const all = readJson(KEYS.SHARED_LISTS, []);
  return all
    .filter((l) => Array.isArray(l.memberIds) && l.memberIds.includes(uid))
    .sort((a, b) => toMillis(b.updatedAt || b.createdAt) - toMillis(a.updatedAt || a.createdAt));
}

/**
 * Subscribes in real time to all shared lists where the user is a member.
 */
export function subscribeSharedLists(uid, onData) {
  onData(getSharedListsForUser(uid));
  return onLocalDataChange(() => {
    onData(getSharedListsForUser(uid));
  });
}

/**
 * Creates a new shared task list with the current user as owner & initial member.
 */
export async function createSharedList(user, { name, description }) {
  const all = readJson(KEYS.SHARED_LISTS, []);
  const now = Date.now();

  const ownerMember = {
    uid: user.uid,
    name: user.displayName || "Owner",
    email: user.email || "",
    photoURL: user.photoURL || "",
    role: "owner"
  };

  const newList = {
    id: generateId("sl"),
    name: name.trim(),
    description: (description || "").trim(),
    ownerId: user.uid,
    ownerName: ownerMember.name,
    ownerEmail: ownerMember.email,
    memberIds: [user.uid],
    members: [ownerMember],
    createdAt: now,
    updatedAt: now
  };

  all.push(newList);
  writeJson(KEYS.SHARED_LISTS, all);
  return newList.id;
}

/**
 * Invites another registered user to a shared list using their email.
 */
export async function inviteUserToSharedList(listId, currentUser, email) {
  const normalizedEmail = email.trim().toLowerCase();
  if (normalizedEmail === (currentUser.email || "").trim().toLowerCase()) {
    throw new Error("You are already a member of this shared list.");
  }

  const targetUser = await findRegisteredUserByEmail(normalizedEmail);
  if (!targetUser) {
    throw new Error(
      "No registered user found with that email. Sign in once with that email on the login screen first (or try priya.patel@gmail.com / rohan.verma@gmail.com)."
    );
  }

  const lists = readJson(KEYS.SHARED_LISTS, []);
  const idx = lists.findIndex((l) => l.id === listId);
  if (idx === -1) {
    throw new Error("Shared list not found.");
  }

  const listData = lists[idx];
  if ((listData.memberIds || []).includes(targetUser.uid)) {
    throw new Error(`${targetUser.name || targetUser.email} is already in this list.`);
  }

  const newMember = {
    uid: targetUser.uid,
    name: targetUser.name || targetUser.email,
    email: targetUser.email || normalizedEmail,
    photoURL: targetUser.photoURL || "",
    role: "member"
  };

  lists[idx] = {
    ...listData,
    memberIds: [...(listData.memberIds || []), targetUser.uid],
    members: [...(listData.members || []), newMember],
    updatedAt: Date.now()
  };

  writeJson(KEYS.SHARED_LISTS, lists);
  return newMember;
}

/**
 * Removes a member from a shared list (or allows a member to leave).
 */
export async function removeMemberFromSharedList(listId, memberUid) {
  const lists = readJson(KEYS.SHARED_LISTS, []);
  const idx = lists.findIndex((l) => l.id === listId);
  if (idx === -1) return;

  const listData = lists[idx];
  if (listData.ownerId === memberUid) {
    throw new Error("The list owner cannot be removed. Delete the list instead.");
  }

  lists[idx] = {
    ...listData,
    memberIds: (listData.memberIds || []).filter((id) => id !== memberUid),
    members: (listData.members || []).filter((m) => m.uid !== memberUid),
    updatedAt: Date.now()
  };

  writeJson(KEYS.SHARED_LISTS, lists);
}

/**
 * Deletes a shared list and its tasks.
 */
export async function deleteSharedList(listId) {
  const lists = readJson(KEYS.SHARED_LISTS, []).filter((l) => l.id !== listId);
  const tasks = readJson(KEYS.SHARED_TASKS, []).filter((t) => t.listId !== listId);
  localStorage.setItem(KEYS.SHARED_TASKS, JSON.stringify(tasks));
  writeJson(KEYS.SHARED_LISTS, lists);
}

// ==========================================================================
// 3. Shared List Tasks
// ==========================================================================

function getSharedTasksForUser(uid) {
  const lists = getSharedListsForUser(uid);
  const listMap = new Map(lists.map((l) => [l.id, l.name]));
  const allTasks = readJson(KEYS.SHARED_TASKS, []);

  return {
    lists,
    tasks: allTasks
      .filter((t) => listMap.has(t.listId))
      .map((t) => ({
        ...t,
        category: t.category || "Project",
        sourceType: "shared",
        sourceName: listMap.get(t.listId) || "Shared List"
      }))
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt))
  };
}

/**
 * Subscribes in real time to tasks inside a specific shared list.
 */
export function subscribeSharedListTasks(listId, listName, onData) {
  const emit = () => {
    const allTasks = readJson(KEYS.SHARED_TASKS, []);
    const listTasks = allTasks
      .filter((t) => t.listId === listId)
      .map((t) => ({
        ...t,
        category: t.category || "Project",
        sourceType: "shared",
        sourceName: listName || "Shared List"
      }))
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    onData(listTasks);
  };

  emit();
  return onLocalDataChange(emit);
}

/**
 * Subscribes to all shared lists and shared tasks for a user.
 */
export function subscribeAllSharedTasks(uid, onAllTasks, onListsUpdate) {
  const emit = () => {
    const { lists, tasks } = getSharedTasksForUser(uid);
    if (onListsUpdate) onListsUpdate(lists);
    onAllTasks(tasks);
  };

  emit();
  return onLocalDataChange(emit);
}

/**
 * Adds a task to a shared list.
 */
export async function addSharedTask(listId, user, taskData) {
  const tasks = readJson(KEYS.SHARED_TASKS, []);
  const lists = readJson(KEYS.SHARED_LISTS, []);
  const now = Date.now();

  const newTask = {
    id: generateId("st"),
    listId,
    title: taskData.title.trim(),
    description: (taskData.description || "").trim(),
    priority: taskData.priority || "Medium",
    category: taskData.category || "Personal",
    dueDate: taskData.dueDate || "",
    completed: false,
    createdByUid: user.uid,
    createdByName: user.displayName || user.email || "Member",
    createdAt: now,
    updatedAt: now,
    completedAt: null
  };

  tasks.push(newTask);
  const listIdx = lists.findIndex((l) => l.id === listId);
  if (listIdx !== -1) {
    lists[listIdx] = { ...lists[listIdx], updatedAt: now };
    localStorage.setItem(KEYS.SHARED_LISTS, JSON.stringify(lists));
  }

  writeJson(KEYS.SHARED_TASKS, tasks);
  return newTask.id;
}

/**
 * Updates a task inside a shared list.
 */
export async function updateSharedTask(listId, taskId, updates) {
  const tasks = readJson(KEYS.SHARED_TASKS, []);
  const now = Date.now();
  const idx = tasks.findIndex((t) => t.id === taskId && t.listId === listId);
  if (idx === -1) throw new Error("Shared task not found.");

  const next = {
    ...tasks[idx],
    ...updates,
    updatedAt: now
  };
  if (typeof updates.completed === "boolean") {
    next.completedAt = updates.completed ? now : null;
  }

  tasks[idx] = next;
  writeJson(KEYS.SHARED_TASKS, tasks);
}

/**
 * Deletes a task from a shared list.
 */
export async function deleteSharedTask(listId, taskId) {
  const tasks = readJson(KEYS.SHARED_TASKS, []).filter(
    (t) => !(t.id === taskId && t.listId === listId)
  );
  writeJson(KEYS.SHARED_TASKS, tasks);
}

/**
 * Subscribes to both private tasks and all shared lists/tasks for a user,
 * invoking `onChange({ personalTasks, sharedLists, sharedTasks, allTasks })`.
 */
export function subscribeWorkspaceData(uid, onChange) {
  const emit = () => {
    const personalTasks = getPrivateTasksForUser(uid);
    const { lists: sharedLists, tasks: sharedTasks } = getSharedTasksForUser(uid);
    onChange({
      personalTasks,
      sharedLists,
      sharedTasks,
      allTasks: [...personalTasks, ...sharedTasks]
    });
  };

  emit();
  return onLocalDataChange(emit);
}
