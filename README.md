# TaskFlow — To Do List with User Auth

A modern, responsive **To Do List with User Authentication** web application built with HTML, CSS, and modular JavaScript using browser `localStorage` for instant local sign-in and persistent data storage (no external Firebase setup required).

## Features

- **Google-Style Account Sign-In**: Passwordless local account chooser with preloaded demo accounts (`Aarav Sharma`, `Priya Patel`, `Rohan Verma`) plus the ability to sign in with any Name & Gmail address, protected routes, and Sign Out.
- **Single User Mode (My Tasks)**: Private personal task management with title, description, priority (`Low`, `Medium`, `High`), due dates, separate Pending & Completed views, live search, filtering, and sorting.
- **Multiple User Mode (Shared Lists)**: Create shared task lists, invite registered local users by email, manage list members, and collaborate on shared tasks across accounts.
- **Task & List Alert System**: Highlights overdue tasks, tasks due today, and upcoming deadlines (within 3 days), with live notification badges and optional Browser Notifications.
- **Light & Dark Mode**: Electric-blue & white glassmorphism Light Mode and Navy Dark Mode, persisted in `localStorage`.
- **Responsive Design**: Works across desktop, tablet, and mobile viewports.

## Pages

1. `index.html` — Login / Sign Up Page
2. `dashboard.html` — Main Dashboard
3. `tasks.html` — My Tasks Page (Private personal tasks)
4. `shared.html` — Shared Lists Page (Collaborative team lists)
5. `notifications.html` — Notifications & Reminders Page
6. `profile.html` — Profile & Settings Page

## Quick Start

Start any local HTTP server in this folder:
```bash
python -m http.server 5500
```
Then open `http://localhost:5500` in your browser and click **Continue with Google** to sign in.
