import React, { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Award,
  Bell,
  BookOpen,
  Bot,
  Flame,
  Gem,
  GraduationCap,
  Heart,
  Home,
  LogOut,
  Map,
  Music,
  ShieldCheck,
  Sparkles,
  Store,
  Target,
  Trophy,
  UserCircle,
  Users,
  VolumeX,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import {
  getStoredMusicVibe,
  isVibeMusicMutedPref,
  MUSIC_VIBES,
  MusicVibe,
  setStoredMusicVibe,
  setVibeMusicMutedPref,
  startBackgroundMusic,
  stopBackgroundMusic,
} from '../services/sound';
import { SesaMascot } from '../components/SesaMascot';
import { RobloxAvatar } from '../components/RobloxAvatar';
import { AssistantWidget } from '../components/AssistantWidget';
import { NotificationItem, User } from '../types';

interface AppLayoutProps {
  children: React.ReactNode;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ children }) => {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();

  const [showNotifs, setShowNotifs] = useState(false);
  const [showAssistant, setShowAssistant] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [musicOn, setMusicOn] = useState<boolean>(() => !isVibeMusicMutedPref());
  const [musicVibe, setMusicVibe] = useState<MusicVibe>(() => getStoredMusicVibe());

  const role = user?.role || 'STUDENT';

  useEffect(() => {
    if (!user) return;
    api
      .get<{ notifications: NotificationItem[]; unreadCount: number }>('/notifications')
      .then((res) => {
        setNotifications(res.notifications);
        setUnreadCount(res.unreadCount);
      })
      .catch(() => {});
  }, [user?.id, user?.profile?.xp]);

  // Auto-start Vibe Background Music on first user gesture if not muted
  useEffect(() => {
    if (!user || !musicOn) {
      stopBackgroundMusic();
      return;
    }

    const unlockAndPlay = () => {
      startBackgroundMusic(musicVibe);
      window.removeEventListener('pointerdown', unlockAndPlay);
      window.removeEventListener('keydown', unlockAndPlay);
    };

    startBackgroundMusic(musicVibe);
    window.addEventListener('pointerdown', unlockAndPlay, { passive: true });
    window.addEventListener('keydown', unlockAndPlay, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', unlockAndPlay);
      window.removeEventListener('keydown', unlockAndPlay);
    };
  }, [user?.id, musicOn, musicVibe]);

  useEffect(() => {
    return () => {
      stopBackgroundMusic();
    };
  }, []);

  const handleToggleMusic = async () => {
    const next = !musicOn;
    setMusicOn(next);
    setVibeMusicMutedPref(!next);
    if (next) {
      startBackgroundMusic(musicVibe);
    } else {
      stopBackgroundMusic();
    }
    try {
      const res = await api.patch<{ user: User }>('/auth/profile', { musicEnabled: next });
      setUser(res.user);
    } catch {
      // Keep local audio state even if offline
    }
  };

  const handleCycleVibe = () => {
    const idx = MUSIC_VIBES.findIndex((v) => v.key === musicVibe);
    const nextVibe = MUSIC_VIBES[(idx + 1) % MUSIC_VIBES.length].key;
    setMusicVibe(nextVibe);
    setStoredMusicVibe(nextVibe);
    if (!musicOn) {
      setMusicOn(true);
      setVibeMusicMutedPref(false);
    }
    startBackgroundMusic(nextVibe);
  };

  const handleOpenNotifs = async () => {
    const next = !showNotifs;
    setShowNotifs(next);
    if (next && unreadCount > 0) {
      await api.post('/notifications/read').catch(() => {});
      setUnreadCount(0);
    }
  };

  const handleLogout = async () => {
    stopBackgroundMusic();
    await logout();
    navigate('/login');
  };

  const mobileNavItems =
    role === 'ADMIN'
      ? [
          { to: '/admin', label: 'Admin', icon: ShieldCheck },
          { to: '/learn', label: 'Worlds', icon: Map },
          { to: '/teacher', label: 'Students', icon: Users },
          { to: '/profile', label: 'Profile', icon: UserCircle },
        ]
      : role === 'TEACHER'
      ? [
          { to: '/teacher', label: 'Hub', icon: GraduationCap },
          { to: '/learn', label: 'Worlds', icon: Map },
          { to: '/profile', label: 'Profile', icon: UserCircle },
        ]
      : role === 'PARENT'
      ? [
          { to: '/parent', label: 'Portal', icon: Users },
          { to: '/profile', label: 'Profile', icon: UserCircle },
        ]
      : [
          { to: '/dashboard', label: 'Home', icon: Home },
          { to: '/learn', label: 'Learn', icon: Map },
          { to: '/challenges', label: 'Challenges', icon: Target },
          { to: '/leaderboard', label: 'Ranks', icon: Trophy },
          { to: '/profile', label: 'Profile', icon: UserCircle },
        ];

  const desktopNavItems =
    role === 'STUDENT'
      ? [
          { to: '/dashboard', label: 'Home', icon: Home },
          { to: '/learn', label: 'Adventure Worlds', icon: Map },
          { to: '/avatar', label: 'Avatar Studio', icon: Store },
          { to: '/subjects', label: 'Subjects & Shop', icon: BookOpen },
          { to: '/challenges', label: 'Challenges & Battles', icon: Target },
          { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
          { to: '/achievements', label: 'Rewards & Badges', icon: Award },
          { to: '/profile', label: 'Profile & Settings', icon: UserCircle },
        ]
      : mobileNavItems;

  const accessibilityClasses = [
    user?.profile?.animationsEnabled === false ? 'reduce-motion' : '',
    user?.profile?.highContrast ? 'high-contrast' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={`h-screen h-[100dvh] overflow-hidden neon-grid-bg text-slate-100 flex flex-col md:flex-row ${accessibilityClasses}`}>
      {/* Desktop Gaming Sidebar (Fixed / Non-Scrolling Shell) */}
      <aside className="hidden md:flex md:flex-col md:w-64 shrink-0 h-full overflow-y-auto bg-[#0F1428]/95 backdrop-blur-xl border-r border-white/10 p-4 justify-between">
        <div className="space-y-5">
          <div className="flex items-center gap-3 px-2 py-2">
            <SesaMascot size={46} mood="happy" />
            <div>
              <span className="text-2xl font-black tracking-tight bg-gradient-to-r from-violet-400 via-fuchsia-400 to-cyan-300 bg-clip-text text-transparent">
                SESA
              </span>
              <p className="text-[10px] font-extrabold text-cyan-300/80 uppercase tracking-widest">
                Learn • Play • Win
              </p>
            </div>
          </div>

          <nav className="space-y-1">
            {desktopNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-4 py-2.5 rounded-2xl font-extrabold text-sm transition-all ${
                      isActive
                        ? 'bg-violet-600/25 text-cyan-300 border border-violet-400/50 shadow-neon-purple'
                        : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
                    }`
                  }
                >
                  <Icon className="w-5 h-5" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-white/10 pt-3 space-y-2.5">
          <div className="flex items-center gap-3 px-2">
            <div
              className="w-10 h-10 rounded-2xl flex items-center justify-center text-xl ring-2 ring-violet-400/50"
              style={{ backgroundColor: user?.profile?.avatarColor || '#7C3AED' }}
            >
              {user?.profile?.avatarEmoji || '🦊'}
            </div>
            <div className="min-w-0">
              <p className="font-extrabold text-sm text-white truncate">{user?.fullName}</p>
              <p className="text-[11px] font-black text-cyan-300">
                {role === 'STUDENT' ? `LVL ${user?.profile?.level ?? 1} • ${user?.profile?.xp ?? 0} XP` : role}
              </p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-4 py-2 rounded-2xl text-xs font-extrabold text-rose-400 hover:bg-rose-500/10 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top Gaming HUD Header (Non-Scrolling) */}
        <header className="shrink-0 z-20 bg-[#0F1428]/90 backdrop-blur-xl border-b border-white/10 px-3 sm:px-6 py-2.5 flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 md:hidden shrink-0">
            <SesaMascot size={30} mood="happy" />
            <span className="text-lg font-black bg-gradient-to-r from-violet-400 to-cyan-300 bg-clip-text text-transparent">
              SESA
            </span>
          </div>

          <div className="hidden md:flex items-center gap-2">
            {user?.profile?.grade?.name && (
              <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 font-black text-xs">
                {user.profile.grade.name}
              </span>
            )}
            {role === 'STUDENT' && (
              <span className="px-3 py-1 rounded-full bg-violet-500/15 border border-violet-400/30 text-violet-300 font-black text-xs inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                Level {user?.profile?.level ?? 1} • {user?.profile?.xp ?? 0} XP
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 relative shrink-0">
            {role === 'STUDENT' && (
              <>
                <div
                  className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-300 font-black text-xs sm:text-sm"
                  title="Learning Streak"
                >
                  <Flame className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                  <span>{user?.profile?.currentStreakDays ?? 0}d</span>
                </div>

                <div
                  className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-cyan-500/15 border border-cyan-400/40 text-cyan-300 font-black text-xs sm:text-sm"
                  title="SESA Diamonds"
                  data-testid="header-diamonds"
                >
                  <Gem className="w-3.5 h-3.5 text-cyan-300 fill-cyan-300" />
                  <span>{user?.profile?.diamondBalance ?? 0}</span>
                </div>

                <div
                  className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-rose-500/15 border border-rose-400/40 text-rose-300 font-black text-xs sm:text-sm"
                  title="Learning Hearts"
                >
                  <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400" />
                  <span>{user?.profile?.hearts ?? 5}</span>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAssistant(true)}
                  className="md:hidden p-1.5 rounded-xl bg-violet-500/20 text-violet-300 border border-violet-400/30"
                  aria-label="Ask SESA Buddy"
                >
                  <Bot className="w-4 h-4" />
                </button>
              </>
            )}

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleToggleMusic}
                aria-label={musicOn ? 'Mute Background Music' : 'Play Vibe Music'}
                title={musicOn ? 'Vibe Music On (Click to mute)' : 'Play Vibe Background Music'}
                data-testid="vibe-music-toggle"
                className={`p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl border text-xs font-black inline-flex items-center gap-1.5 transition ${
                  musicOn
                    ? 'bg-violet-500/20 border-violet-400/50 text-cyan-300 shadow-neon-purple'
                    : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                {musicOn ? <Music className="w-4 h-4 animate-pulse" /> : <VolumeX className="w-4 h-4" />}
                <span className="hidden lg:inline">
                  {musicOn
                    ? MUSIC_VIBES.find((v) => v.key === musicVibe)?.label || 'Vibe On'
                    : 'Music Off'}
                </span>
              </button>
              {musicOn && (
                <button
                  type="button"
                  onClick={handleCycleVibe}
                  title="Switch Music Vibe (Lo-Fi / Arcade / Space)"
                  aria-label="Switch Music Vibe"
                  className="hidden sm:inline-flex px-2 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-black text-amber-300"
                >
                  {MUSIC_VIBES.find((v) => v.key === musicVibe)?.emoji}
                </button>
              )}
            </div>

            <Link
              to="/avatar"
              title="Customize Avatar in Studio"
              aria-label="Open Avatar Studio"
              className="rounded-xl hover:ring-2 hover:ring-cyan-400 transition shrink-0"
            >
              <RobloxAvatar
                equipped={user?.profile?.equippedAvatarJson}
                fallbackEmoji={user?.profile?.avatarEmoji}
                size={34}
                roundedClass="rounded-xl"
                showPet={false}
              />
            </Link>

            <button
              type="button"
              onClick={handleOpenNotifs}
              className="relative p-1.5 sm:p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4 sm:w-5 sm:h-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              onClick={handleLogout}
              className="md:hidden p-1.5 rounded-xl text-rose-400 hover:bg-rose-500/10"
              aria-label="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>

            {showNotifs && (
              <div className="absolute right-0 top-12 w-72 sm:w-80 bg-[#13182E] rounded-3xl border border-violet-500/40 shadow-neon-purple p-4 space-y-2.5 z-40 animate-pop-in">
                <div className="flex items-center justify-between">
                  <h3 className="font-black text-sm text-white">Notifications</h3>
                  <button
                    onClick={() => setShowNotifs(false)}
                    className="text-xs font-extrabold text-cyan-300"
                  >
                    Close
                  </button>
                </div>
                {notifications.length === 0 ? (
                  <p className="text-xs font-semibold text-slate-400 py-3 text-center">
                    You&apos;re all caught up!
                  </p>
                ) : (
                  <div className="max-h-60 overflow-y-auto space-y-2">
                    {notifications.slice(0, 6).map((n) => (
                      <div key={n.id} className="p-2.5 rounded-2xl bg-[#1A213D] border border-white/10 text-xs space-y-0.5">
                        <p className="font-black text-white">{n.title}</p>
                        <p className="font-semibold text-slate-400">{n.body}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Body Region (Scrollable Body + Bottom-Left Floating Ask SESA Buddy Chatbot) */}
        <div className="relative flex-1 flex flex-col min-h-0">
          <div
            data-testid="app-scroll-body"
            className="flex-1 overflow-y-auto overflow-x-hidden min-h-0"
          >
            <main className="p-4 sm:p-6 lg:p-8 pb-20 max-w-6xl w-full mx-auto">{children}</main>
          </div>

          {!showAssistant ? (
            <button
              type="button"
              data-testid="floating-sesa-chatbot"
              onClick={() => setShowAssistant(true)}
              aria-label="Open Ask SESA Buddy Chatbot"
              className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 z-30 btn-chunky px-4 py-2.5 rounded-full bg-gradient-to-r from-violet-600 via-fuchsia-600 to-cyan-500 text-white shadow-[0_0_24px_rgba(34,211,238,0.45)] border border-cyan-300/50 hover:scale-105 text-xs sm:text-sm"
            >
              <Bot className="w-4 h-4 sm:w-5 sm:h-5 animate-bounce" />
              <span>Ask SESA Buddy</span>
            </button>
          ) : (
            <AssistantWidget variant="dock" onClose={() => setShowAssistant(false)} />
          )}
        </div>

        {/* Fixed Copyright Footer */}
        <footer
          data-testid="app-footer"
          className="shrink-0 z-20 bg-[#0F1428]/95 backdrop-blur-xl border-t border-white/10 px-4 sm:px-6 py-1.5 md:py-2.5 flex flex-col sm:flex-row items-center justify-between gap-0.5 text-[10px] sm:text-xs font-bold text-slate-400"
        >
          <span className="truncate max-w-full">
            © {new Date().getFullYear()} SESA – Students Educational Study App. All rights reserved.
          </span>
          <span className="hidden sm:inline text-cyan-300/80 font-extrabold">
            Learn. Play. Explore. Achieve.
          </span>
        </footer>

        {/* Mobile Bottom Dock (Non-Scrolling) */}
        <nav className="md:hidden shrink-0 z-30 bg-[#0F1428]/95 backdrop-blur-xl border-t border-white/10 px-1 py-1.5 flex items-center justify-around">
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const isLearn = item.to === '/learn';
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex-1 flex flex-col items-center gap-0.5 px-1 py-1.5 rounded-2xl text-[10px] font-black transition-all ${
                    isLearn && isActive
                      ? 'bg-gradient-to-r from-violet-600 to-cyan-500 text-white shadow-neon-purple'
                      : isActive
                      ? 'text-cyan-300 bg-violet-500/20'
                      : 'text-slate-400'
                  }`
                }
              >
                <Icon className="w-5 h-5" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
