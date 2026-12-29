# SESA – Students Educational Study App

A responsive, Duolingo-inspired gamified educational platform for school students (1st–12th Standard), built with React, TypeScript, Vite, Tailwind CSS, Node.js, Express, Prisma ORM, and SQLite.

## Features
- **Student Registration, Login, Password Reset & Profile**: Secure `bcryptjs` password hashing, JWT in HTTP-only cookies, minor privacy safeguards, optional gender field, and parent-child invite code linking.
- **5-Step Student Onboarding**: Welcome screen, colorful subject cards with configurable prices (`FREE` or ₹ INR), grade selection (`1st Standard` – `12th Standard`), daily study goal (`10`, `20`, `30`, `60` mins/day), and personalized study plan summary.
- **Subject Pricing & Safe Demo Purchase**: Authoritative server-side pricing, `SUBJECT_LOCKED` enforcement, and a safe `"Demo Purchase – No real payment processed"` unlock flow ready for future payment gateway integration.
- **Learning Dashboard & Duolingo-Inspired Path**: Units, chapters, lessons, practice exercises, and assessments with locked/available/in-progress/completed states, custom SESA mascot ("Sparky"), and 7-day learning summary.
- **Interactive Quiz Engine (6 Question Types)**:
  - Multiple-choice
  - True or False
  - Fill in the blanks
  - Numeric answer
  - Match the following
  - Basic typing (including Tamil and Hindi Unicode support)
- **AI Learning Assistant**: Server-side explanation service with stored grade-appropriate explanations, deterministic step-by-step arithmetic explanations, and an LLM provider abstraction (no keys exposed to frontend).
- **Diamonds, Streaks & Active Time Tracking**:
  - 5 consecutive correct answers = +10 diamonds
  - 10 consecutive correct answers = +20 diamonds
  - Completing a lesson = +5 diamonds
  - Completing daily goal = +10 diamonds
  - Idempotent backend reward ledger & active-time heartbeat tracking.
- **Role-Based Dashboards**:
  - **Student**: Dashboard, Learning Path, Subjects, Quizzes, Achievements, Profile.
  - **Teacher**: Assigned students overview, quiz results, lesson & question authoring.
  - **Parent**: Link child via invite code, view daily study time, completed lessons, and achievements.
  - **Admin**: Application statistics, user role management, subject pricing, grade/unit/lesson/question/explanation management, and configurable diamond rules.

## Project Structure
```text
SESA/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/
│   │   └── seed.ts
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── validators/
│   │   ├── app.ts
│   │   └── index.ts
│   └── tests/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── styles/
│   │   └── types/
│   └── tests/
├── .env.example
├── package.json
└── README.md
```

## Setup & Running Locally

1. **Install dependencies**:
   ```bash
   npm run install:all
   ```

2. **Initialize database, run migrations & seed demo data**:
   ```bash
   npm run db:setup
   ```

3. **Start the backend API** (runs on `http://localhost:4000`):
   ```bash
   npm run dev:backend
   ```

4. **Start the frontend dev server** (runs on `http://localhost:5173`):
   ```bash
   npm run dev:frontend
   ```

5. **Run automated tests**:
   ```bash
   npm test
   ```

## Docker Deployment
Run the full-stack application (Nginx frontend + Express/SQLite backend) with Docker Compose:
```bash
docker compose up -d --build
```
- **Web App URL**: http://localhost:3000
- **Backend API Health**: http://localhost:4000/api/health

## Demo Accounts (Development Only)
Password for all seeded demo accounts: `sesa1234`

| Role    | Email                |
|---------|----------------------|
| Admin   | `admin@sesa.local`   |
| Teacher | `teacher@sesa.local` |
| Student | `student@sesa.local` |
| Parent  | `parent@sesa.local`  |
