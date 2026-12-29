# SESA – Students Educational Study App: Architecture & Development Plan

## 1. Architecture Overview
- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, React Router v6, Lucide React icons. Mobile-first responsive Duolingo-inspired UI (branded exclusively as SESA with custom SVG mascot & illustrations).
- **Backend**: Node.js, Express.js, TypeScript, REST API, Zod input validation, bcryptjs password hashing, JWT in HTTP-only cookies, express-rate-limit on auth endpoints, CORS with credentials.
- **Database**: SQLite via Prisma ORM (`schema.prisma`, migrations, `seed.ts`).

## 2. Database Schema Summary
- **Users & RBAC**: `User` (role: `STUDENT | TEACHER | PARENT | ADMIN`), `UserProfile` (DOB, ageGroup, gender, gradeId, dailyGoalMinutes, diamonds, streaks, onboardingCompleted, parentalConsent), `PasswordResetToken`, `TeacherStudent`, `ParentChildLink`.
- **Curriculum**: `Grade` (1st–12th Standard), `Subject` (slug, name, color, icon, priceInr, isActive), `Unit`, `Lesson` (content cards, lessonType, estimatedMinutes), `Quiz`, `Question` (6 types: `MULTIPLE_CHOICE`, `TRUE_FALSE`, `FILL_IN_THE_BLANK`, `NUMERIC`, `MATCH_FOLLOWING`, `BASIC_TYPING`).
- **Enrollment & Purchases**: `UserSubject`, `SubjectPurchase` (authoritative DB price, `DEMO` provider ref, status).
- **Progress, Quizzes & Gamification**: `UserProgress`, `QuizAttempt`, `QuestionResponse`, `DiamondTransaction` (idempotent keys), `DailyLearningActivity`, `Achievement`, `UserAchievement`, `RewardConfig`.

## 3. Phased Implementation
1. **Phase 1**: Project setup, Prisma SQLite schema, migrations, seed data, Express auth + RBAC + security middleware.
2. **Phase 2**: Registration/Login/Forgot Password/Profile, Student Onboarding (5 steps), Subject Pricing & Demo Unlock.
3. **Phase 3**: Student Dashboard, Learning Path (Units/Lessons/Quizzes), Lesson Viewer, Interactive Quiz Engine (all 6 types + AI Explanation service).
4. **Phase 4**: Diamond Rewards (streak & completion rules, idempotency), Active Learning Time tracker, Daily Goals, Streaks, Achievements.
5. **Phase 5**: Admin Dashboard (CRUD subjects/prices/grades/units/lessons/questions/users/roles/reward config + stats), Teacher Dashboard (assigned students, lesson/quiz authoring, results), Parent Dashboard (linked children progress & activity).
6. **Phase 6**: Vitest + Supertest API tests, frontend component tests, live server verification, browser E2E verification across desktop and mobile viewports, README & `.env.example`.
