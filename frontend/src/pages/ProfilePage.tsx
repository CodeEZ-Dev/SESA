import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, Flame, Gem, Shield, Sparkles, Store, Volume2 } from 'lucide-react';
import { api, ApiError } from '../services/api';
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
import { RobloxAvatar } from '../components/RobloxAvatar';
import { Gender, Grade, User } from '../types';

const AVATAR_EMOJIS = ['🦊', '🦉', '🐼', '🦁', '🐰', '🐢', '🚀', '🌟'];

export const ProfilePage: React.FC = () => {
  const { user, setUser } = useAuth();
  const [grades, setGrades] = useState<Grade[]>([]);
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [gender, setGender] = useState<Gender>(user?.profile?.gender || 'PREFER_NOT_TO_SAY');
  const [avatarEmoji, setAvatarEmoji] = useState(user?.profile?.avatarEmoji || '🦊');
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(user?.profile?.dailyGoalMinutes || 20);
  const [gradeId, setGradeId] = useState(user?.profile?.gradeId || '');

  const [soundEnabled, setSoundEnabled] = useState(user?.profile?.soundEnabled ?? true);
  const [musicEnabled, setMusicEnabled] = useState<boolean>(
    user?.profile?.musicEnabled ?? !isVibeMusicMutedPref()
  );
  const [musicVibe, setMusicVibe] = useState<MusicVibe>(() => getStoredMusicVibe());
  const [animationsEnabled, setAnimationsEnabled] = useState(user?.profile?.animationsEnabled ?? true);
  const [notificationsEnabled, setNotificationsEnabled] = useState(user?.profile?.notificationsEnabled ?? true);
  const [preferredLanguage, setPreferredLanguage] = useState(user?.profile?.preferredLanguage || 'en');
  const [highContrast, setHighContrast] = useState(user?.profile?.highContrast ?? false);
  const [leaderboardOptIn, setLeaderboardOptIn] = useState(user?.profile?.leaderboardOptIn ?? true);

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    api.get<{ grades: Grade[] }>('/grades').then((res) => setGrades(res.grades)).catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      const res = await api.patch<{ user: User }>('/auth/profile', {
        fullName,
        gender,
        avatarEmoji,
        soundEnabled,
        musicEnabled,
        animationsEnabled,
        notificationsEnabled,
        preferredLanguage,
        highContrast,
        leaderboardOptIn,
        ...(user?.role === 'STUDENT' ? { dailyGoalMinutes, gradeId: gradeId || undefined } : {}),
      });
      setUser(res.user);
      setVibeMusicMutedPref(!musicEnabled);
      setStoredMusicVibe(musicVibe);
      if (musicEnabled) {
        startBackgroundMusic(musicVibe);
      } else {
        stopBackgroundMusic();
      }
      setStatusMsg('Profile & settings saved!');
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const copyInviteCode = () => {
    if (!user?.profile?.parentInviteCode) return;
    navigator.clipboard.writeText(user.profile.parentInviteCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-white">Profile &amp; Settings</h1>
        <p className="text-sm font-bold text-slate-400">
          Customize your avatar, study goals, sound, accessibility, and privacy controls.
        </p>
      </div>

      {user?.role === 'STUDENT' && (
        <div className="sesa-card p-5 border-cyan-400/35 bg-gradient-to-r from-[#171E3E] via-[#1B1740] to-[#13253D] flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <RobloxAvatar
              equipped={user.profile?.equippedAvatarJson}
              fallbackEmoji={user.profile?.avatarEmoji}
              size={92}
              roundedClass="rounded-3xl"
            />
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 text-[10px] font-black uppercase">
                Roblox-Style Avatar
              </span>
              <h2 className="text-lg font-black text-white">Your Learning Character</h2>
              <p className="text-xs font-bold text-slate-300">
                Equip free local hats, outfits &amp; pets or spend 💎 diamonds!
              </p>
            </div>
          </div>
          <Link
            to="/avatar"
            className="btn-chunky px-5 py-2.5 bg-gradient-to-r from-violet-600 to-cyan-500 text-white shadow-chunky-purple text-xs shrink-0 w-full sm:w-auto"
          >
            <Store className="w-4 h-4" />
            <span>Open Avatar Studio</span>
          </Link>
        </div>
      )}

      {user?.role === 'STUDENT' && (
        <div className="grid grid-cols-3 gap-3">
          <div className="sesa-card p-4 text-center border-violet-400/30">
            <p className="text-xs font-black text-slate-400 uppercase">Level &amp; XP</p>
            <p className="text-lg sm:text-xl font-black text-violet-300 mt-0.5">
              Lvl {user.profile?.level || 1} ({user.profile?.xp || 0} XP)
            </p>
          </div>
          <div className="sesa-card p-4 text-center border-cyan-400/30">
            <p className="text-xs font-black text-slate-400 uppercase">Diamonds</p>
            <p className="text-lg sm:text-xl font-black text-cyan-300 mt-0.5 inline-flex items-center gap-1">
              <Gem className="w-5 h-5" /> {user.profile?.diamondBalance || 0}
            </p>
          </div>
          <div className="sesa-card p-4 text-center border-amber-400/30">
            <p className="text-xs font-black text-slate-400 uppercase">Streak</p>
            <p className="text-lg sm:text-xl font-black text-amber-300 mt-0.5 inline-flex items-center gap-1">
              <Flame className="w-5 h-5" /> {user.profile?.currentStreakDays || 0}d
            </p>
          </div>
        </div>
      )}

      <form onSubmit={handleSave} className="sesa-card p-6 sm:p-7 space-y-5">
        {statusMsg && (
          <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 font-bold text-sm">
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-400/50 text-rose-200 font-bold text-sm">
            {errorMsg}
          </div>
        )}

        <div>
          <label className="block text-xs font-extrabold text-slate-300 uppercase mb-2">Study Avatar</label>
          <div className="flex flex-wrap gap-2.5">
            {AVATAR_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => setAvatarEmoji(emoji)}
                className={`w-12 h-12 rounded-2xl text-2xl flex items-center justify-center border-2 transition ${
                  avatarEmoji === emoji
                    ? 'border-cyan-400 bg-violet-600/25 scale-105 shadow-neon-cyan'
                    : 'border-white/10 bg-[#0B0E1A] hover:border-white/30'
                }`}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-extrabold text-slate-300 uppercase mb-1.5">Display Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="sesa-input"
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold text-slate-300 uppercase mb-1.5">Gender (Optional)</label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value as Gender)}
              className="sesa-input"
            >
              <option value="BOY">Boy</option>
              <option value="GIRL">Girl</option>
              <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
            </select>
          </div>
        </div>

        {user?.role === 'STUDENT' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-extrabold text-slate-300 uppercase mb-1.5">School Grade</label>
              <select
                value={gradeId}
                onChange={(e) => setGradeId(e.target.value)}
                className="sesa-input"
              >
                <option value="">Select grade...</option>
                {grades.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-300 uppercase mb-1.5">Daily Goal</label>
              <select
                value={dailyGoalMinutes}
                onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
                className="sesa-input"
              >
                <option value={10}>10 minutes per day</option>
                <option value={20}>20 minutes per day</option>
                <option value={30}>30 minutes per day</option>
                <option value={60}>1 hour per day</option>
              </select>
            </div>
          </div>
        )}

        <div className="pt-3 border-t border-white/10 space-y-3">
          <h2 className="font-black text-sm text-white flex items-center gap-1.5">
            <Volume2 className="w-4 h-4 text-cyan-300" />
            <span>Experience, Accessibility &amp; Privacy</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm font-bold">
            {[
              ['Sound Effects', soundEnabled, setSoundEnabled],
              ['Background Music', musicEnabled, setMusicEnabled],
              ['Animations & Motion', animationsEnabled, setAnimationsEnabled],
              ['Study Notifications', notificationsEnabled, setNotificationsEnabled],
              ['High Contrast Mode', highContrast, setHighContrast],
              ['Show on Leaderboard', leaderboardOptIn, setLeaderboardOptIn],
            ].map(([label, val, setter]) => (
              <label
                key={String(label)}
                className="flex items-center justify-between p-3 rounded-2xl bg-[#0B0E1A]/80 border border-white/10 cursor-pointer text-slate-200"
              >
                <span>{String(label)}</span>
                <input
                  type="checkbox"
                  checked={Boolean(val)}
                  onChange={(e) => (setter as React.Dispatch<React.SetStateAction<boolean>>)(e.target.checked)}
                  className="w-4 h-4 accent-violet-500"
                />
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black text-slate-400 uppercase mb-1">
                Background Music Vibe
              </label>
              <select
                value={musicVibe}
                onChange={(e) => {
                  const next = e.target.value as MusicVibe;
                  setMusicVibe(next);
                  setStoredMusicVibe(next);
                  if (musicEnabled) startBackgroundMusic(next);
                }}
                className="sesa-input text-sm"
              >
                {MUSIC_VIBES.map((v) => (
                  <option key={v.key} value={v.key}>
                    {v.emoji} {v.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-400 uppercase mb-1">
                Preferred UI Language
              </label>
              <select
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
                className="sesa-input text-sm"
              >
                <option value="en">English</option>
                <option value="ta">தமிழ் (Tamil)</option>
                <option value="hi">हिन्दी (Hindi)</option>
              </select>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="btn-chunky px-6 py-3 bg-gradient-to-r from-violet-600 to-cyan-500 text-white shadow-chunky-purple"
        >
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </form>

      {user?.role === 'STUDENT' && user?.profile?.parentInviteCode && (
        <div className="sesa-card bg-cyan-500/10 border-cyan-400/35 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Shield className="w-6 h-6 text-cyan-300 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-black text-white flex items-center gap-1.5">
                <span>Parent Link Code</span>
                <Sparkles className="w-4 h-4 text-amber-300" />
              </h2>
              <p className="text-xs font-semibold text-slate-300">
                Share this code with your parent so they can view your progress and set study reminders.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={copyInviteCode}
            className="btn-chunky px-4 py-2.5 bg-[#0B0E1A] border border-cyan-400/50 text-cyan-300 text-sm shrink-0"
          >
            {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{user.profile.parentInviteCode}</span>
          </button>
        </div>
      )}
    </div>
  );
};
