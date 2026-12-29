import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { AppLayout } from './layouts/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { DashboardPage } from './pages/DashboardPage';
import { SubjectsPage } from './pages/SubjectsPage';
import { LearningPathPage } from './pages/LearningPathPage';
import { LessonPage } from './pages/LessonPage';
import { QuizPage } from './pages/QuizPage';
import { AchievementsPage } from './pages/AchievementsPage';
import { ChallengesPage } from './pages/ChallengesPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { AvatarShopPage } from './pages/AvatarShopPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { TeacherDashboardPage } from './pages/TeacherDashboardPage';
import { ParentDashboardPage } from './pages/ParentDashboardPage';
import { UserRole } from './types';

function ProtectedRoute({
  children,
  roles,
}: {
  children: React.ReactNode;
  roles?: UserRole[];
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center neon-grid-bg font-extrabold text-cyan-300">
        Loading SESA...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(user.role)) {
    const fallback =
      user.role === 'ADMIN'
        ? '/admin'
        : user.role === 'TEACHER'
        ? '/teacher'
        : user.role === 'PARENT'
        ? '/parent'
        : '/dashboard';
    return <Navigate to={fallback} replace />;
  }

  return <>{children}</>;
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'ADMIN') return <Navigate to="/admin" replace />;
  if (user.role === 'TEACHER') return <Navigate to="/teacher" replace />;
  if (user.role === 'PARENT') return <Navigate to="/parent" replace />;
  if (!user.profile?.onboardingCompleted) return <Navigate to="/onboarding" replace />;
  return <Navigate to="/dashboard" replace />;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomeRedirect />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />

          <Route
            path="/onboarding"
            element={
              <ProtectedRoute roles={['STUDENT']}>
                <OnboardingPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute roles={['STUDENT']}>
                <AppLayout>
                  <DashboardPage />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/subjects"
            element={
              <ProtectedRoute roles={['STUDENT', 'ADMIN']}>
                <AppLayout>
                  <SubjectsPage />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/learn"
            element={
              <ProtectedRoute>
                <AppLayout>
                  <LearningPathPage />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/lessons/:id"
            element={
              <ProtectedRoute>
                <AppLayout>
                  <LessonPage />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/quizzes/:id"
            element={
              <ProtectedRoute>
                <AppLayout>
                  <QuizPage />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/achievements"
            element={
              <ProtectedRoute roles={['STUDENT']}>
                <AppLayout>
                  <AchievementsPage />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/challenges"
            element={
              <ProtectedRoute roles={['STUDENT']}>
                <AppLayout>
                  <ChallengesPage />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/leaderboard"
            element={
              <ProtectedRoute roles={['STUDENT']}>
                <AppLayout>
                  <LeaderboardPage />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/avatar"
            element={
              <ProtectedRoute>
                <AppLayout>
                  <AvatarShopPage />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <AppLayout>
                  <ProfilePage />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin"
            element={
              <ProtectedRoute roles={['ADMIN']}>
                <AppLayout>
                  <AdminDashboardPage />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/teacher"
            element={
              <ProtectedRoute roles={['TEACHER', 'ADMIN']}>
                <AppLayout>
                  <TeacherDashboardPage />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/parent"
            element={
              <ProtectedRoute roles={['PARENT', 'ADMIN']}>
                <AppLayout>
                  <ParentDashboardPage />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
