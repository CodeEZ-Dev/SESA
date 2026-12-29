-- CreateTable
CREATE TABLE "Challenge" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "metric" TEXT NOT NULL,
    "targetCount" INTEGER NOT NULL,
    "subjectSlug" TEXT,
    "rewardDiamonds" INTEGER NOT NULL DEFAULT 5,
    "rewardXp" INTEGER NOT NULL DEFAULT 25,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "UserChallenge" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "challengeId" TEXT NOT NULL,
    "periodKey" TEXT NOT NULL,
    "progressCount" INTEGER NOT NULL DEFAULT 0,
    "isCompleted" BOOLEAN NOT NULL DEFAULT false,
    "isSkipped" BOOLEAN NOT NULL DEFAULT false,
    "claimedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "UserChallenge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "UserChallenge_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "Challenge" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MultiplayerBattle" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'MATH_BATTLE',
    "subjectId" TEXT NOT NULL,
    "quizId" TEXT NOT NULL,
    "rewardXp" INTEGER NOT NULL DEFAULT 40,
    "rewardDiamonds" INTEGER NOT NULL DEFAULT 10,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MultiplayerBattle_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BattleEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "battleId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "scorePercent" INTEGER NOT NULL,
    "correctCount" INTEGER NOT NULL,
    "totalQuestions" INTEGER NOT NULL,
    "timeSeconds" INTEGER NOT NULL DEFAULT 60,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BattleEntry_battleId_fkey" FOREIGN KEY ("battleId") REFERENCES "MultiplayerBattle" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "BattleEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "UserNotification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'REWARD',
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "UserNotification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ParentReminder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "parentId" TEXT NOT NULL,
    "childId" TEXT NOT NULL,
    "reminderTime" TEXT NOT NULL DEFAULT '18:00',
    "message" TEXT NOT NULL,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ParentReminder_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ParentReminder_childId_fkey" FOREIGN KEY ("childId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_RewardConfig" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "streak5Diamonds" INTEGER NOT NULL DEFAULT 10,
    "streak10Diamonds" INTEGER NOT NULL DEFAULT 20,
    "lessonDiamonds" INTEGER NOT NULL DEFAULT 5,
    "dailyGoalDiamonds" INTEGER NOT NULL DEFAULT 10,
    "xpPerCorrect" INTEGER NOT NULL DEFAULT 10,
    "xpPerLesson" INTEGER NOT NULL DEFAULT 30,
    "dailyChestDiamonds" INTEGER NOT NULL DEFAULT 5,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_RewardConfig" ("dailyGoalDiamonds", "id", "lessonDiamonds", "streak10Diamonds", "streak5Diamonds", "updatedAt") SELECT "dailyGoalDiamonds", "id", "lessonDiamonds", "streak10Diamonds", "streak5Diamonds", "updatedAt" FROM "RewardConfig";
DROP TABLE "RewardConfig";
ALTER TABLE "new_RewardConfig" RENAME TO "RewardConfig";
CREATE TABLE "new_Unit" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "subjectId" TEXT NOT NULL,
    "gradeId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "orderIndex" INTEGER NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#0EA5E9',
    "worldName" TEXT NOT NULL DEFAULT 'Adventure World',
    "worldIcon" TEXT NOT NULL DEFAULT 'Compass',
    "levelNumber" INTEGER NOT NULL DEFAULT 1,
    "isBoss" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Unit_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Unit_gradeId_fkey" FOREIGN KEY ("gradeId") REFERENCES "Grade" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Unit" ("color", "createdAt", "description", "gradeId", "id", "orderIndex", "subjectId", "title", "updatedAt") SELECT "color", "createdAt", "description", "gradeId", "id", "orderIndex", "subjectId", "title", "updatedAt" FROM "Unit";
DROP TABLE "Unit";
ALTER TABLE "new_Unit" RENAME TO "Unit";
CREATE INDEX "Unit_subjectId_gradeId_idx" ON "Unit"("subjectId", "gradeId");
CREATE UNIQUE INDEX "Unit_subjectId_gradeId_orderIndex_key" ON "Unit"("subjectId", "gradeId", "orderIndex");
CREATE TABLE "new_UserProfile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "dateOfBirth" DATETIME,
    "ageGroup" TEXT,
    "gender" TEXT NOT NULL DEFAULT 'PREFER_NOT_TO_SAY',
    "avatarEmoji" TEXT NOT NULL DEFAULT '🦊',
    "avatarColor" TEXT NOT NULL DEFAULT '#22C55E',
    "gradeId" TEXT,
    "dailyGoalMinutes" INTEGER NOT NULL DEFAULT 20,
    "onboardingCompleted" BOOLEAN NOT NULL DEFAULT false,
    "diamondBalance" INTEGER NOT NULL DEFAULT 0,
    "currentStreakDays" INTEGER NOT NULL DEFAULT 0,
    "longestStreakDays" INTEGER NOT NULL DEFAULT 0,
    "lastActiveDate" TEXT,
    "consecutiveCorrect" INTEGER NOT NULL DEFAULT 0,
    "streak5AwardedInCycle" BOOLEAN NOT NULL DEFAULT false,
    "streak10AwardedInCycle" BOOLEAN NOT NULL DEFAULT false,
    "isMinor" BOOLEAN NOT NULL DEFAULT true,
    "parentalConsent" BOOLEAN NOT NULL DEFAULT false,
    "parentInviteCode" TEXT,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "level" INTEGER NOT NULL DEFAULT 1,
    "hearts" INTEGER NOT NULL DEFAULT 5,
    "maxHearts" INTEGER NOT NULL DEFAULT 5,
    "heartsUpdatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "learningStyle" TEXT NOT NULL DEFAULT 'visual',
    "interestsJson" TEXT NOT NULL DEFAULT '[]',
    "soundEnabled" BOOLEAN NOT NULL DEFAULT true,
    "musicEnabled" BOOLEAN NOT NULL DEFAULT false,
    "animationsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "notificationsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "preferredLanguage" TEXT NOT NULL DEFAULT 'en',
    "highContrast" BOOLEAN NOT NULL DEFAULT false,
    "leaderboardOptIn" BOOLEAN NOT NULL DEFAULT true,
    "lastDailyChestDate" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "UserProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "UserProfile_gradeId_fkey" FOREIGN KEY ("gradeId") REFERENCES "Grade" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_UserProfile" ("ageGroup", "avatarColor", "avatarEmoji", "consecutiveCorrect", "createdAt", "currentStreakDays", "dailyGoalMinutes", "dateOfBirth", "diamondBalance", "gender", "gradeId", "id", "isMinor", "lastActiveDate", "longestStreakDays", "onboardingCompleted", "parentInviteCode", "parentalConsent", "streak10AwardedInCycle", "streak5AwardedInCycle", "updatedAt", "userId") SELECT "ageGroup", "avatarColor", "avatarEmoji", "consecutiveCorrect", "createdAt", "currentStreakDays", "dailyGoalMinutes", "dateOfBirth", "diamondBalance", "gender", "gradeId", "id", "isMinor", "lastActiveDate", "longestStreakDays", "onboardingCompleted", "parentInviteCode", "parentalConsent", "streak10AwardedInCycle", "streak5AwardedInCycle", "updatedAt", "userId" FROM "UserProfile";
DROP TABLE "UserProfile";
ALTER TABLE "new_UserProfile" RENAME TO "UserProfile";
CREATE UNIQUE INDEX "UserProfile_userId_key" ON "UserProfile"("userId");
CREATE UNIQUE INDEX "UserProfile_parentInviteCode_key" ON "UserProfile"("parentInviteCode");
CREATE INDEX "UserProfile_gradeId_idx" ON "UserProfile"("gradeId");
CREATE TABLE "new_UserProgress" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'AVAILABLE',
    "startedAt" DATETIME,
    "completedAt" DATETIME,
    "bestScorePercent" INTEGER NOT NULL DEFAULT 0,
    "starsEarned" INTEGER NOT NULL DEFAULT 0,
    "timeSpentSeconds" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "UserProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "UserProgress_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_UserProgress" ("bestScorePercent", "completedAt", "createdAt", "id", "lessonId", "startedAt", "status", "timeSpentSeconds", "updatedAt", "userId") SELECT "bestScorePercent", "completedAt", "createdAt", "id", "lessonId", "startedAt", "status", "timeSpentSeconds", "updatedAt", "userId" FROM "UserProgress";
DROP TABLE "UserProgress";
ALTER TABLE "new_UserProgress" RENAME TO "UserProgress";
CREATE INDEX "UserProgress_userId_status_idx" ON "UserProgress"("userId", "status");
CREATE UNIQUE INDEX "UserProgress_userId_lessonId_key" ON "UserProgress"("userId", "lessonId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "Challenge_code_key" ON "Challenge"("code");

-- CreateIndex
CREATE INDEX "UserChallenge_userId_periodKey_idx" ON "UserChallenge"("userId", "periodKey");

-- CreateIndex
CREATE UNIQUE INDEX "UserChallenge_userId_challengeId_periodKey_key" ON "UserChallenge"("userId", "challengeId", "periodKey");

-- CreateIndex
CREATE INDEX "BattleEntry_battleId_scorePercent_idx" ON "BattleEntry"("battleId", "scorePercent");

-- CreateIndex
CREATE UNIQUE INDEX "BattleEntry_battleId_userId_key" ON "BattleEntry"("battleId", "userId");

-- CreateIndex
CREATE INDEX "UserNotification_userId_isRead_idx" ON "UserNotification"("userId", "isRead");

-- CreateIndex
CREATE UNIQUE INDEX "ParentReminder_parentId_childId_key" ON "ParentReminder"("parentId", "childId");
