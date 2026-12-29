# SESA 2.0 – Audit & Redesign Plan

## 1. Existing Application Audit
- **Frontend (`frontend/src`)**: React 18, TypeScript, Vite, Tailwind CSS, React Router v6, Lucide icons. Currently implements Auth (`Login`, `Register`, `ForgotPassword`), 5-step `Onboarding`, `Dashboard`, `Subjects` (Demo Purchase), `LearningPath`, `LessonPage`, `QuizPage` (6 question types), `Achievements`, `Profile`, and `Admin`/`Teacher`/`Parent` pages.
- **Backend (`backend/src`)**: Express + TypeScript + Zod + JWT in `HttpOnly` cookies + `bcryptjs` + Helmet/CORS + rate limiting. Clean RBAC (`STUDENT`, `TEACHER`, `PARENT`, `ADMIN`) and idempotent `DiamondTransaction` ledger.
- **Database (`backend/prisma/schema.prisma`)**: SQLite with Prisma 6 (`20261206121704_init`). Existing `dev.db` holds user accounts, grades 1–12, 6 subjects, units, lessons, quizzes, and sample progress.
- **Identified Gaps for SESA 2.0**:
  1. Missing unified SESA 2.0 design tokens (`#7456E8`, `#3998F5`, `#48C98B`, `#FFD34E`, `#FF806D`, `#F7F7FC`, `#25243A`).
  2. `SesaMascot` lacks the purple/blue **SESA Buddy** robot aesthetic, floating diamond, and all 8 contextual expressions.
  3. Missing XP & Leveling system, optional 5-Hearts Challenge vs Practice mode, Daily/Weekly Challenges, Daily Reward / Treasure Chests, and Web Audio sound effects + accessibility/motion toggles.
  4. Missing Adventure Worlds (`Number Kingdom`, `Addition Village`, `Multiplication Mountain`, `Division Castle`, `Geometry Galaxy`, `Fraction Forest`, `Tamil Alphabet Garden`, etc.) and rich interactive lesson blocks (step-by-step math visuals, language pronunciation/word builders, science diagrams).
  5. Missing `DRAG_DROP` / `ORDERING` / `IMAGE_CHOICE` question types and Exit Confirmation modal in Quiz Engine.
  6. Missing Privacy-Safe Leaderboards, Asynchronous Multiplayer Challenges, Interactive "Ask SESA Buddy" AI Assistant, Personalised Lesson Recommendations, Notifications, and PWA manifest.

## 2. Additive Database & Backend Upgrade Strategy (Zero Data Loss)
- Add nullable/defaulted fields on `UserProfile`: `xp`, `level`, `hearts`, `heartsUpdatedAt`, `learningStyle`, `interestsJson`, `soundEnabled`, `musicEnabled`, `animationsEnabled`, `leaderboardOptIn`, `highContrast`, `lastDailyChestDate`.
- Add `worldName`, `worldTheme`, `levelNumber`, `starsRequired` on `Unit` (optional/defaulted so existing units remain intact).
- Add `starsEarned` on `UserProgress` (`0..3`).
- Add new models: `Challenge`, `UserChallenge`, `MultiplayerBattle`, `BattleEntry`, `Notification`, `AssistantMessage`.
- Expand `QuestionType` enum safely in SQLite/Prisma with `ORDERING`, `DRAG_DROP`, `IMAGE_CHOICE`.
- Apply via `npx prisma migrate dev --name sesa_2_upgrade` + non-destructive `prisma/seed_v2.ts` using `upsert` so existing user accounts and progress are preserved.

## 3. Phased Delivery
1. **Phase 1 & 2**: Schema upgrade + non-destructive migration + SESA 2.0 Design System, `SesaBuddy` (8 expressions), Web Audio sound engine, App Shell & 5-item mobile/desktop navigation, redesigned Login/Register, and 7-screen Onboarding.
2. **Phase 3**: Home Dashboard ("Good evening, superstar!"), Adventure Learning Map & Subject Worlds, Interactive Lesson Player (step-by-step math, language pronunciation, science visuals), Upgraded Quiz Engine (9 question types, Practice vs 5-Heart Challenge mode, Exit confirmation).
3. **Phase 4**: XP/Level-Up engine, Hearts regeneration, Daily & Weekly Challenges (with skip/replace), Daily Treasure Chest, Notifications, and Upgraded Achievements.
4. **Phase 5**: Privacy-safe Leaderboards (Friends/Class/Weekly/Monthly), Asynchronous Multiplayer Challenges, Rule-based Personalised Learning recommendations, and Interactive "Ask SESA Buddy" AI Learning Assistant.
5. **Phase 6**: Upgraded Admin (world/challenge/reward management), Teacher & Parent portals (learning reminders), PWA manifest + service worker, and full Vitest + Supertest + Playwright desktop/mobile verification.
