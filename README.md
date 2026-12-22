# NovaSkill Academy — Hybrid Training Center & Course Portal

> Full-stack web platform for managing certification programs, campus events, encrypted PDF courses, and an offline payment validation workflow.

<p>
  <a href="https://YOUR-LIVE-DEMO-URL.com" target="_blank"><strong>🌐 Visit Live Demo</strong></a>
  &nbsp;&middot;&nbsp;
  <a href="https://github.com/sshaymaag/trainning" target="_blank"><strong>💻 View Source on GitHub</strong></a>
  &nbsp;&middot;&nbsp;
  <a href="#screenshots"><strong>🖼️ Screenshots</strong></a>
  &nbsp;&middot;&nbsp;
  <a href="#getting-started"><strong>🚀 Quick Start</strong></a>
</p>

![Node.js](https://img.shields.io/badge/Node.js-20+-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.x-000000?logo=express&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8.0+-4479A1?logo=mysql&logoColor=white)
![Bootstrap](https://img.shields.io/badge/Bootstrap-4.6-7952B3?logo=bootstrap&logoColor=white)

---

## Live Links

| Resource | Link |
| :--- | :--- |
| **Live Website** | [Visit NovaSkill Academy](https://YOUR-LIVE-DEMO-URL.com) *(replace with your deployed URL)* |
| **GitHub Repository** | [github.com/sshaymaag/trainning](https://github.com/sshaymaag/trainning) |

---

## Screenshots

> Add your screenshots to `docs/screenshots/` using the filenames below and they will render automatically on GitHub and in your portfolio.

### 1. Landing Page & Searchable Navigation
Responsive hero section with live campus metrics, searchable **Formations** & **Cours** dropdowns, global autocomplete search, and featured programs.

![Landing Page](docs/screenshots/01-home.png)

### 2. Course Catalog & Searchable Filters
Filterable catalog of free and paid PDF courses with instant accent-insensitive search and enrollment status badges.

![Course Catalog](docs/screenshots/02-catalog.png)

### 3. Course Details & Payment Request Flow
Interactive 3-step stepper (`Demande → Validation → Accès PDF`), radio-card payment method selector (`Sur place`, `Virement`, `Chèque`), copyable reference, and request cancellation.

![Course Details & Payment](docs/screenshots/03-course-payment.png)

### 4. Student Portal (`Mes cours`)
Personal dashboard with quick stats (`Débloqués`, `En attente`, `Gratuits`), pending/rejected request tracking, live filtering, and one-click access to the PDF viewer.

![Student Dashboard](docs/screenshots/04-student-dashboard.png)

### 5. Instructor Dashboard (`Formateur`)
Strictly scoped dashboard displaying **only the instructor's own courses**, with KPI cards (total courses, enrolled students, pending requests, validated revenue) and ownership-protected actions.

![Instructor Dashboard](docs/screenshots/05-formateur-dashboard.png)

### 6. Admin Payment Validation (`Secrétaire`)
KPI summary row, searchable validation queue with bulk approval, approve/reject modals with receipt notes, searchable direct-access dropdowns, printable receipts, and UTF-8 CSV export.

![Payment Validation](docs/screenshots/06-admin-payments.png)

---

## Detailed Features

### Public Experience
- **Modern Campus Showcase:** Hero banner, campus KPIs, certification tracks (`1 jour` and `longue durée`), events carousel, and featured courses.
- **Searchable Dropdowns:** Sticky accent-insensitive search inside header navigation dropdowns showing **all** formations and courses.
- **Live Autocomplete & Full Search:** Instant suggestions via `/api/cours` and combined search across courses, formations, and events on `/search`.
- **Responsive Design:** Mobile-first layouts, horizontally scrollable admin pills on narrow screens, and clean print styles for receipts.

### Hybrid Payment & Validation Workflow
1. **Request Submission:** Students choose `Sur place` (cash/card), `Virement bancaire`, or `Chèque`, add an optional note, and receive a unique reference (`REQ-...`).
2. **Admin Review (`/manageAcces`):** Secretaries filter pending requests, copy references, approve individually (with optional receipt number), reject with a visible reason, or **approve in bulk** (`POST /manageAcces/approve-bulk`).
3. **Direct Walk-In Access:** Searchable student & course dropdowns auto-sync course prices and record immediate payments with generated receipt IDs (`RECU-...`).
4. **History, Receipts & Export:** Searchable history with status pills, one-click re-validation, **printable receipt modal**, and **CSV export** (`/manageAcces/export.csv`).

### Role-Based Access Control (RBAC)
- **Secrétaire (Admin):** Full CRUD for Events, Formations, Formateurs, Courses, and Payment/Access Validation.
- **Formateur (Instructor):** Sees and manages **only their own courses**, with server-side `403` protection against editing/deleting other instructors' courses.
- **Étudiant (Student):** Registers/verifies account, submits or cancels payment requests, and reads unlocked PDF courses.

### Security & Media
- Session & cookie-based authentication with route-level `requireAuth` and `requireRole` middlewares.
- Automatic password encryption of uploaded PDFs using `@muhammara/native`.
- Parameterized SQL queries via `mysql2/promise` to prevent SQL injection.
- Multi-image upload previews (`multer`) for events and certification programs.

---

## Tech Stack

- **Backend:** Node.js, Express 4, `express-session`, `cookie-parser`, `multer`, `morgan`
- **Database:** MySQL 8.0+ (`mysql2/promise`)
- **Frontend:** EJS, `express-ejs-layouts`, Bootstrap 4.6, Font Awesome 5, Custom CSS Design System, Vanilla JS
- **PDF & Email:** `@muhammara/native`, `pdf-lib`, `nodemailer` (optional SMTP)

---

## Project Structure

```text
├── controllers/     # Request handlers (access, courses, students, events, formations, users)
├── models/          # MySQL data access layer (parameterized queries)
├── public/          # Static assets, CSS design system, JS components, uploaded media
├── utilities/       # Auth/role middlewares, media helpers, request logger
├── views/           # EJS templates, layouts, and shared partials
├── db.sql           # Full database schema & demo seed data
└── index.js         # Express app entrypoint & route definitions
```

---

## Getting Started

### 1. Prerequisites
- **Node.js** v20+
- **MySQL** 8.0+

### 2. Install & Configure
```bash
git clone https://github.com/sshaymaag/trainning.git
cd trainning
npm install
cp .env.example .env
```

Import `db.sql` into MySQL (`SOURCE db.sql;`), then start the app:
```bash
# Development (auto-reload with nodemon)
npm run dev

# Production
npm start
```

Open [http://localhost:8000](http://localhost:8000).

---

## Demo Accounts (Password: `1234`)

| Role | Email |
| :--- | :--- |
| **Secrétaire (Admin)** | `admin@novaskill.demo` |
| **Formateur (Instructor)** | `thomas.mercier@novaskill.demo` |
| **Étudiant (Student)** | `lucas.bernard@novaskill.demo` |

All three accounts can be pre-filled in one click on `/login`.
