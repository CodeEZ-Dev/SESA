export type UserRole = 'STUDENT' | 'TEACHER' | 'PARENT' | 'ADMIN';
export type Gender = 'BOY' | 'GIRL' | 'PREFER_NOT_TO_SAY';
export type QuestionType =
  | 'MULTIPLE_CHOICE'
  | 'TRUE_FALSE'
  | 'FILL_IN_THE_BLANK'
  | 'NUMERIC'
  | 'MATCH_FOLLOWING'
  | 'BASIC_TYPING'
  | 'ORDERING'
  | 'DRAG_DROP'
  | 'IMAGE_CHOICE';

export type MascotMood =
  | 'welcome'
  | 'happy'
  | 'excited'
  | 'thinking'
  | 'encouraging'
  | 'celebrating'
  | 'explaining'
  | 'congratulations';

export interface EquippedAvatar {
  character: string;
  hat: string;
  glasses: string;
  outfit: string;
  aura: string;
  pet: string;
}

export type AvatarItemCategory = 'CHARACTER' | 'HAT' | 'GLASSES' | 'OUTFIT' | 'AURA' | 'PET';

export interface AvatarShopItem {
  id: string;
  code: string;
  name: string;
  description: string;
  category: AvatarItemCategory;
  priceDiamonds: number;
  rarity: string;
  assetKey: string;
  accentColor: string;
  sortOrder: number;
  owned: boolean;
  equipped: boolean;
}

export interface Grade {
  id: string;
  number: number;
  name: string;
  ageGroup: string;
}

export interface Subject {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  priceInr: number;
  isActive: boolean;
  isFree?: boolean;
  isSelected?: boolean;
  isUnlocked?: boolean;
}

export interface UserProfile {
  id: string;
  userId: string;
  dateOfBirth: string | null;
  ageGroup: string | null;
  gender: Gender;
  avatarEmoji: string;
  avatarColor: string;
  equippedAvatarJson?: string;
  gradeId: string | null;
  grade: Grade | null;
  dailyGoalMinutes: number;
  onboardingCompleted: boolean;
  diamondBalance: number;
  xp: number;
  level: number;
  hearts: number;
  maxHearts: number;
  learningStyle: string;
  interestsJson: string;
  soundEnabled: boolean;
  musicEnabled: boolean;
  animationsEnabled: boolean;
  notificationsEnabled: boolean;
  preferredLanguage: string;
  highContrast: boolean;
  leaderboardOptIn: boolean;
  lastDailyChestDate: string | null;
  currentStreakDays: number;
  longestStreakDays: number;
  consecutiveCorrect: number;
  isMinor: boolean;
  parentalConsent: boolean;
  parentInviteCode: string | null;
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  isActive: boolean;
  profile: UserProfile | null;
  selectedSubjects: Subject[];
}

export interface LearningPathLesson {
  id: string;
  title: string;
  chapterName: string;
  description: string;
  lessonType: 'LESSON' | 'PRACTICE' | 'QUIZ' | 'FINAL_ASSESSMENT';
  orderIndex: number;
  estimatedMinutes: number;
  status: 'LOCKED' | 'AVAILABLE' | 'IN_PROGRESS' | 'COMPLETED';
  bestScorePercent: number;
  starsEarned: number;
  quizId: string | null;
  questionCount: number;
}

export interface LearningPathUnit {
  id: string;
  title: string;
  description: string;
  orderIndex: number;
  color: string;
  worldName: string;
  worldIcon: string;
  levelNumber: number;
  isBoss: boolean;
  gradeName: string;
  lessons: LearningPathLesson[];
}

export interface SubjectPath {
  subject: Subject;
  units: LearningPathUnit[];
}

export interface LessonDetail {
  id: string;
  title: string;
  chapterName: string;
  description: string;
  lessonType: string;
  estimatedMinutes: number;
  contentCards: Array<{
    title: string;
    body: string;
    example?: string;
    tip?: string;
    visualType?: string;
  }>;
  unit: {
    id: string;
    title: string;
    worldName?: string;
    color: string;
    subject: Subject;
    grade: Grade;
  };
  quiz: {
    id: string;
    title: string;
    description: string;
    passingScore: number;
    _count: { questions: number };
  } | null;
  progress: {
    status: string;
    bestScorePercent: number;
  };
}

export interface QuizQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  options: unknown;
  hint?: string | null;
  language: string;
  orderIndex: number;
}

export interface QuizData {
  id: string;
  title: string;
  description: string;
  passingScore: number;
  lessonId: string;
  lessonTitle: string;
  subjectName: string;
  subjectColor: string;
  gradeName: string;
  isDynamic?: boolean;
  questions: QuizQuestion[];
}

export interface Achievement {
  id: string;
  code: string;
  title: string;
  description: string;
  icon: string;
  badgeColor: string;
  diamondReward: number;
  earned: boolean;
  earnedAt: string | null;
}

export interface DashboardData {
  student: {
    id: string;
    fullName: string;
    email: string;
    avatarEmoji: string;
    avatarColor: string;
    equippedAvatarJson?: string | null;
    grade: Grade | null;
    onboardingCompleted: boolean;
  };
  stats: {
    diamondBalance: number;
    xp: number;
    level: number;
    hearts: number;
    maxHearts: number;
    dailyChestAvailable: boolean;
    unreadNotificationsCount: number;
    currentStreakDays: number;
    longestStreakDays: number;
    consecutiveCorrect: number;
    completedLessonsCount: number;
  };
  dailyGoal: {
    goalMinutes: number;
    completedMinutes: number;
    activeSeconds: number;
    remainingMinutes: number;
    progressPercent: number;
    goalCompleted: boolean;
    lessonsCompletedToday: number;
  };
  selectedSubjects: Subject[];
  nextRecommendedLesson: {
    id: string;
    title: string;
    chapterName: string;
    description: string;
    estimatedMinutes: number;
    lessonType: string;
    unitTitle: string;
    subjectId: string;
    subjectName: string;
    subjectColor: string;
    quizId: string | null;
  } | null;
  recentAchievements: Achievement[];
}

export interface ChallengeItem {
  id: string;
  code: string;
  title: string;
  description: string;
  period: 'DAILY' | 'WEEKLY';
  metric: string;
  targetCount: number;
  subjectSlug: string | null;
  rewardDiamonds: number;
  rewardXp: number;
  progressCount: number;
  isCompleted: boolean;
  isSkipped: boolean;
  claimedAt: string | null;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  category: string;
  isRead: boolean;
  createdAt: string;
}
