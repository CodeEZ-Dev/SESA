-- CreateTable
CREATE TABLE "AvatarItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "priceDiamonds" INTEGER NOT NULL DEFAULT 0,
    "rarity" TEXT NOT NULL DEFAULT 'COMMON',
    "assetKey" TEXT NOT NULL,
    "accentColor" TEXT NOT NULL DEFAULT '#8B5CF6',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "UserAvatarItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "purchasedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "UserAvatarItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "UserAvatarItem_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "AvatarItem" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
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
    "equippedAvatarJson" TEXT NOT NULL DEFAULT '{"character":"fox","hat":"none","glasses":"none","outfit":"hoodie","aura":"classic","pet":"none"}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "UserProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "UserProfile_gradeId_fkey" FOREIGN KEY ("gradeId") REFERENCES "Grade" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_UserProfile" ("ageGroup", "animationsEnabled", "avatarColor", "avatarEmoji", "consecutiveCorrect", "createdAt", "currentStreakDays", "dailyGoalMinutes", "dateOfBirth", "diamondBalance", "gender", "gradeId", "hearts", "heartsUpdatedAt", "highContrast", "id", "interestsJson", "isMinor", "lastActiveDate", "lastDailyChestDate", "leaderboardOptIn", "learningStyle", "level", "longestStreakDays", "maxHearts", "musicEnabled", "notificationsEnabled", "onboardingCompleted", "parentInviteCode", "parentalConsent", "preferredLanguage", "soundEnabled", "streak10AwardedInCycle", "streak5AwardedInCycle", "updatedAt", "userId", "xp") SELECT "ageGroup", "animationsEnabled", "avatarColor", "avatarEmoji", "consecutiveCorrect", "createdAt", "currentStreakDays", "dailyGoalMinutes", "dateOfBirth", "diamondBalance", "gender", "gradeId", "hearts", "heartsUpdatedAt", "highContrast", "id", "interestsJson", "isMinor", "lastActiveDate", "lastDailyChestDate", "leaderboardOptIn", "learningStyle", "level", "longestStreakDays", "maxHearts", "musicEnabled", "notificationsEnabled", "onboardingCompleted", "parentInviteCode", "parentalConsent", "preferredLanguage", "soundEnabled", "streak10AwardedInCycle", "streak5AwardedInCycle", "updatedAt", "userId", "xp" FROM "UserProfile";
DROP TABLE "UserProfile";
ALTER TABLE "new_UserProfile" RENAME TO "UserProfile";
CREATE UNIQUE INDEX "UserProfile_userId_key" ON "UserProfile"("userId");
CREATE UNIQUE INDEX "UserProfile_parentInviteCode_key" ON "UserProfile"("parentInviteCode");
CREATE INDEX "UserProfile_gradeId_idx" ON "UserProfile"("gradeId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "AvatarItem_code_key" ON "AvatarItem"("code");

-- CreateIndex
CREATE INDEX "UserAvatarItem_userId_idx" ON "UserAvatarItem"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "UserAvatarItem_userId_itemId_key" ON "UserAvatarItem"("userId", "itemId");
