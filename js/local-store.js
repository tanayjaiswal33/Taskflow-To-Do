// ==========================================================================
// Local Storage Data Store & Demo Seeder (Replaces Firebase Backend)
// ==========================================================================

import { getLocalDateString, addDaysLocalString } from "./alerts.js";

export const KEYS = {
  SEEDED: "taskflow_local_seeded_v1",
  USERS: "taskflow_users",
  CURRENT_UID: "taskflow_current_user_uid",
  PRIVATE_TASKS: "taskflow_private_tasks",
  SHARED_LISTS: "taskflow_shared_lists",
  SHARED_TASKS: "taskflow_shared_tasks"
};

const DATA_EVENT = "taskflow-local-data-changed";

export function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new CustomEvent(DATA_EVENT, { detail: { key } }));
}

export function onLocalDataChange(callback) {
  const handler = () => callback();
  const storageHandler = (e) => {
    if (!e.key || Object.values(KEYS).includes(e.key)) {
      callback();
    }
  };
  window.addEventListener(DATA_EVENT, handler);
  window.addEventListener("storage", storageHandler);
  return () => {
    window.removeEventListener(DATA_EVENT, handler);
    window.removeEventListener("storage", storageHandler);
  };
}

export function generateId(prefix = "id") {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Seeds realistic sample accounts, private tasks, and a shared list once.
 */
export function ensureLocalSeedData() {
  if (localStorage.getItem(KEYS.SEEDED)) return;

  const now = Date.now();
  const yesterday = addDaysLocalString(-1);
  const today = getLocalDateString();
  const plus1 = addDaysLocalString(1);
  const plus2 = addDaysLocalString(2);
  const plus3 = addDaysLocalString(3);
  const plus4 = addDaysLocalString(4);

  const demoUsers = [
    {
      uid: "demo-aarav",
      name: "Aarav Sharma",
      email: "aarav.sharma@gmail.com",
      emailLower: "aarav.sharma@gmail.com",
      photoURL: "",
      createdAt: now - 86400000 * 7,
      lastLoginAt: now
    },
    {
      uid: "demo-priya",
      name: "Priya Patel",
      email: "priya.patel@gmail.com",
      emailLower: "priya.patel@gmail.com",
      photoURL: "",
      createdAt: now - 86400000 * 6,
      lastLoginAt: now - 3600000
    },
    {
      uid: "demo-rohan",
      name: "Rohan Verma",
      email: "rohan.verma@gmail.com",
      emailLower: "rohan.verma@gmail.com",
      photoURL: "",
      createdAt: now - 86400000 * 5,
      lastLoginAt: now - 7200000
    }
  ];

  const demoPrivateTasks = [
    {
      id: "pt_1",
      userId: "demo-aarav",
      title: "Submit DBMS Normalization Assignment",
      description: "Complete ER diagram and 3NF schema PDF for lab submission.",
      priority: "High",
      category: "Study",
      dueDate: yesterday,
      completed: false,
      createdAt: now - 86400000 * 3,
      updatedAt: now - 86400000 * 2,
      completedAt: null
    },
    {
      id: "pt_2",
      userId: "demo-aarav",
      title: "Prepare Mini Project Viva Slides",
      description: "Include architecture overview, dashboard flow, and live demo notes.",
      priority: "High",
      category: "Project",
      dueDate: today,
      completed: false,
      createdAt: now - 86400000 * 2,
      updatedAt: now - 86400000,
      completedAt: null
    },
    {
      id: "pt_3",
      userId: "demo-aarav",
      title: "Revise Operating Systems Deadlocks",
      description: "Practice Banker's algorithm numerical problems.",
      priority: "Medium",
      category: "Study",
      dueDate: plus2,
      completed: false,
      createdAt: now - 86400000,
      updatedAt: now - 86400000,
      completedAt: null
    },
    {
      id: "pt_4",
      userId: "demo-aarav",
      title: "Create Project Folder & Wireframe",
      description: "Initial HTML/CSS layout and responsive grid setup.",
      priority: "Low",
      category: "Project",
      dueDate: yesterday,
      completed: true,
      createdAt: now - 86400000 * 5,
      updatedAt: now - 86400000 * 2,
      completedAt: now - 86400000 * 2
    },
    {
      id: "pt_5",
      userId: "demo-priya",
      title: "Design ER Diagram for Library System",
      description: "Private study task for Priya's database course.",
      priority: "High",
      category: "Project",
      dueDate: today,
      completed: false,
      createdAt: now - 86400000 * 2,
      updatedAt: now - 86400000,
      completedAt: null
    },
    {
      id: "pt_6",
      userId: "demo-priya",
      title: "Review Computer Networks Notes",
      description: "TCP congestion control summary.",
      priority: "Medium",
      dueDate: plus4,
      completed: true,
      createdAt: now - 86400000 * 4,
      updatedAt: now - 86400000,
      completedAt: now - 86400000
    }
  ];

  const demoSharedLists = [
    {
      id: "sl_1",
      name: "B.Tech Mini Project Team",
      description: "Shared sprint tasks for our final mini project presentation.",
      ownerId: "demo-aarav",
      ownerName: "Aarav Sharma",
      ownerEmail: "aarav.sharma@gmail.com",
      memberIds: ["demo-aarav", "demo-priya"],
      members: [
        {
          uid: "demo-aarav",
          name: "Aarav Sharma",
          email: "aarav.sharma@gmail.com",
          photoURL: "",
          role: "owner"
        },
        {
          uid: "demo-priya",
          name: "Priya Patel",
          email: "priya.patel@gmail.com",
          photoURL: "",
          role: "member"
        }
      ],
      createdAt: now - 86400000 * 4,
      updatedAt: now - 3600000
    }
  ];

  const demoSharedTasks = [
    {
      id: "st_1",
      listId: "sl_1",
      title: "Finalize UI Dashboard Screens",
      description: "Check responsive spacing on mobile and tablet views.",
      priority: "High",
      category: "Project",
      dueDate: plus1,
      completed: false,
      createdByUid: "demo-aarav",
      createdByName: "Aarav Sharma",
      createdAt: now - 86400000 * 2,
      updatedAt: now - 86400000,
      completedAt: null
    },
    {
      id: "st_2",
      listId: "sl_1",
      title: "Write Test Cases & Documentation",
      description: "Document test scenarios for single-user and shared-list workflows.",
      priority: "Medium",
      category: "Work",
      dueDate: plus3,
      completed: false,
      createdByUid: "demo-priya",
      createdByName: "Priya Patel",
      createdAt: now - 86400000,
      updatedAt: now - 3600000,
      completedAt: null
    },
    {
      id: "st_3",
      listId: "sl_1",
      title: "Submit Project Proposal PDF",
      description: "Approved by faculty mentor.",
      priority: "Low",
      category: "Project",
      dueDate: yesterday,
      completed: true,
      createdByUid: "demo-aarav",
      createdByName: "Aarav Sharma",
      createdAt: now - 86400000 * 4,
      updatedAt: now - 86400000 * 2,
      completedAt: now - 86400000 * 2
    }
  ];

  localStorage.setItem(KEYS.USERS, JSON.stringify(demoUsers));
  localStorage.setItem(KEYS.PRIVATE_TASKS, JSON.stringify(demoPrivateTasks));
  localStorage.setItem(KEYS.SHARED_LISTS, JSON.stringify(demoSharedLists));
  localStorage.setItem(KEYS.SHARED_TASKS, JSON.stringify(demoSharedTasks));
  localStorage.setItem(KEYS.SEEDED, "true");
}
