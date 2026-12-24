<div align="center">
  <img src="./thinke/public/thinke-logo.webp" alt="Thinke Mascot Logo" width="110" />
  <h1>Thinke</h1>
  <p><strong>Your personal study buddy for tasks, deadlines, and folder-based notes.</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js" alt="Next.js" />
    <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=flat-square&logo=tailwind-css&logoColor=white" alt="Tailwind CSS" />
    <img src="https://img.shields.io/badge/Supabase-Postgres-3ECF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" />
    <img src="https://img.shields.io/badge/Deployed_on-Vercel-000000?style=flat-square&logo=vercel" alt="Vercel" />
  </p>

  <p>
    <a href="#-features">Features</a> •
    <a href="#-tech-stack">Tech Stack</a> •
    <a href="#-getting-started">Getting Started</a> •
    <a href="#-api-endpoints">API Endpoints</a> •
    <a href="#-project-structure">Project Structure</a>
  </p>
</div>

---

## Overview

**Thinke** is a personal productivity web app designed to keep coursework, deadlines, and quick notes organized in one place. Tasks are grouped automatically by subject folder with live status tracking (**Pending**, **Overdue**, **Finished**), while notes live alongside them in collapsible, course-linked folders. Deleted folders are safely routed to a **Recently Deleted** trash view with a 15-day recovery window.

---

## ✨ Features

- **Subject-Based Task Folders** — Automatically groups assignments by course code with per-folder counts for overdue, pending, and finished items.
- **Live Status Tracking** — Filter between `Dashboard`, `Pending`, `Overdue`, and `Finished` views with status-aware mascot states.
- **Calendar & Sync Support** — Works alongside external `.ics` calendar feeds and Google sync routes for importing upcoming deadlines.
- **Notes Folders** — Create, maximize, minimize, and organize course notes (including a `GENERAL` folder) with instant local persistence.
- **Persistent Archive** — Tuck completed course folders away into **Archived** without losing their tasks (`localStorage` backed).
- **15-Day Recently Deleted Recovery** — Moving a task or note folder to **Recently Deleted** keeps it recoverable for 15 days before permanent deletion, with manual **Restore** and **Delete Forever** controls.
- **Responsive Drawer Navigation** — Clean sidebar navigation across desktop and mobile viewports.

---

## 🛠 Tech Stack

- **Framework:** [Next.js](https://nextjs.org/) (App Router, Turbopack)
- **Language:** TypeScript & React
- **Styling:** Tailwind CSS
- **Database:** [Supabase](https://supabase.com/) (PostgreSQL)
- **Client Persistence:** `localStorage` (archives, note entries, 15-day trash)
- **Hosting:** [Vercel](https://vercel.com/)

---

## 🚀 Getting Started

### Prerequisites
- Node.js (LTS recommended)
- A Supabase project with the `public.assignments` table

### 1. Clone the Repository
```bash
git clone [https://github.com/Christian-Olano/Thinke.git](https://github.com/Christian-Olano/Thinke.git)
cd Thinke