# VisionX ERP — Education & Internship ERP

A modern, production-grade Education and Internship Enterprise Resource Planning (ERP) platform built for **VisionX**. Built with Next.js 14 App Router, TypeScript, Tailwind CSS, Prisma ORM, and Neon Serverless PostgreSQL.

![VisionX ERP Logo](public/logo.png)

---

## 🌟 Key Features

### 1. Multi-Role RBAC Security
- **Strict Role-Based Access Control**: `SUPER_ADMIN`, `ADMIN`, `TEACHER`, `STUDENT`.
- **Zero Plaintext Passwords**: Password hashing via `bcryptjs` with salt rounds 10. Passwords and hashes are strictly stripped from all API outputs.
- **Admin Password Reset**: Admins can issue secure temporary passwords with forced `mustChangePassword` flags.
- **IDOR Protection**: Backend permission validation ensures students cannot view other students' records and teachers only access their assigned cohorts.
- **Immutable Audit Logging**: Key administrative events (logins, password resets, role updates, student edits) are recorded with timestamp and IP.

### 2. Student Self-Registration & Management
- Dynamic cascading dropdowns: Selecting a **College** filters the available **College Subjects**.
- Dynamic **Internship Subject** track selection.
- Duration selection supporting both **Hours** (e.g. 24, 36, 48, 72, 120 hrs) and **Days** (e.g. 5, 10, 15, 20, 30 days) with admin-configurable presets.
- Full Admin data table with pagination, multi-field filters, search, and student profile inspection.

### 3. Assignment & Submission Review Workflow
- Mentors assign tasks to individual students, multiple students, or entire subject batches.
- Students upload PDF submissions with extension and magic byte (`%PDF-`) validation.
- **Version Control**: Every revision creates a new version (`v1`, `v2`, `v3`) preserving the previous files and history.
- **File Storage**: Submissions are stored on disk / object storage abstraction (`storage/submissions/`), **never directly inside PostgreSQL**.
- **Teacher Review Suite**: Split-pane PDF preview, mark allocation, feedback comments, and approval/rejection/revision-required statuses.

### 4. Interactive Attendance Register
- Spreadsheet-like daily attendance grid with status flags: `PRESENT`, `ABSENT`, `LEAVE`, `HOLIDAY`, `HALF_DAY`.
- Fast bulk actions: "Mark All Present", "Mark All Absent", and automated hour/day calculations.

### 5. Evaluation & Rubric System
- 7-point evaluation rubric (Technical Competence, Problem Solving, Code Quality, Documentation, Punctuality, Communication, Independence).
- Real-time grade preview (`A+`, `A`, `B`, `C`, `F`) and weighted score computation.

### 6. PDF Report Center (VisionX Branded)
- **Attendance Report**: Detailed attendance logs with present percentage and compliance metrics.
- **Evaluation Report**: Comprehensive rubric breakdown and mentor observations.
- **Internship Completion Certificate**: Formal verifiable certificate with official VisionX styling and completion validation.

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ (tested on Node v24.15.0)
- npm or pnpm

### Environment Configuration
The database connection has already been pre-configured with a live Neon PostgreSQL database:

```env
DATABASE_URL="postgresql://neondb_owner:npg_snw2IhSmgt8y@ep-raspy-glade-bdjcuy2h-pooler.c-8.us-east-2.aws.neon.tech/edqoo_erp?sslmode=require"
DIRECT_URL="postgresql://neondb_owner:npg_snw2IhSmgt8y@ep-raspy-glade-bdjcuy2h.c-8.us-east-2.aws.neon.tech/edqoo_erp?sslmode=require"
JWT_SECRET="edqoo-erp-super-secret-production-jwt-key-2026"
NEXT_PUBLIC_APP_NAME="VisionX ERP"
UPLOAD_DIR="./storage/submissions"
MAX_FILE_SIZE_MB="25"
```

### Running Locally
To launch the development server:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

To run the optimized production build:
```bash
npm run build
npm run start
```

---

## 🔑 Pre-Seeded Test Credentials

| Role | Email / University ID | Password | Access Level |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `superadmin@edqoo.com` | `Password@123` | Full access across system, settings, logs |
| **Admin** | `admin@edqoo.com` | `Password@123` | Student, college, subject & mentor management |
| **Teacher** | `teacher@edqoo.com` | `Password@123` | Assigned students, review queue, attendance |
| **Student 1** | `KTU123456` or `aarav.sharma@ktu.edu` | `Password@123` | Personal profile, submissions, scorecard |
| **Student 2** | `KTU654321` or `diya.menon@ktu.edu` | `Password@123` | Personal profile, submissions, scorecard |

*(Clickable 1-click login buttons are also provided on the `/login` page for fast testing).*

---

## 🧪 Testing & Code Quality

```bash
# Run unit & security test suite (14 tests)
npm run test

# Run TypeScript strict type verification
npm run typecheck

# Run Next.js linting
npm run lint

# Compile production bundle
npm run build
```

---

## 📁 Project Architecture

```text
├── prisma/
│   ├── schema.prisma       # 24 relational models for complete ERP operations
│   └── seed.ts             # Database seed script for initial datasets
├── public/
│   └── logo.png            # Official 3D Edqoo logo
├── storage/
│   └── submissions/        # Dedicated object file storage for student PDFs
├── src/
│   ├── app/
│   │   ├── (dashboard)/    # Responsive pages (students, attendance, reviews, etc.)
│   │   ├── api/            # 32 Serverless API route handlers
│   │   ├── login/          # Role authentication portal
│   │   └── register/       # Dynamic cascading registration form
│   ├── components/         # Reusable UI (DataTable, PDFViewer, Modal, Sidebar)
│   ├── context/            # AuthContext with client session management
│   ├── lib/                # Core engines (auth, permissions, storage, reports)
│   └── validations/        # Zod schemas for input validation
```
