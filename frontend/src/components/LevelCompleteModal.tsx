import React from 'react';
import { Gem, PartyPopper, Sparkles, Star, Trophy, X } from 'lucide-react';
import { SesaMascot } from './SesaMascot';

interface LevelCompleteModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  congratsMessage?: string;
  diamondsEarned: number;
  xpEarned?: number;
  starsEarned?: number;
  scoreLabel?: string;
  accuracyPercent?: number;
  leveledUp?: boolean;
  newLevel?: number;
  onClose: () => void;
}

const BALLOON_CONFIG = [
  { left: '4%', color: '#8B5CF6', shine: '#DDD6FE', dur: '5.8s', delay: '0s', size: 54 },
  { left: '12%', color: '#22D3EE', shine: '#CFFAFE', dur: '6.6s', delay: '0.5s', size: 46 },
  { left: '20%', color: '#FB7185', shine: '#FFE4E6', dur: '5.4s', delay: '0.2s', size: 58 },
  { left: '28%', color: '#FBBF24', shine: '#FEF3C7', dur: '6.9s', delay: '0.9s', size: 48 },
  { left: '37%', color: '#34D399', shine: '#D1FAE5', dur: '5.9s', delay: '0.4s', size: 52 },
  { left: '47%', color: '#EC4899', shine: '#FCE7F3', dur: '6.3s', delay: '1.1s', size: 50 },
  { left: '56%', color: '#38BDF8', shine: '#E0F2FE', dur: '5.5s', delay: '0.1s', size: 56 },
  { left: '65%', color: '#A855F7', shine: '#F3E8FF', dur: '6.7s', delay: '0.7s', size: 48 },
  { left: '74%', color: '#FBBF24', shine: '#FEF3C7', dur: '5.7s', delay: '0.3s', size: 54 },
  { left: '83%', color: '#34D399', shine: '#D1FAE5', dur: '6.4s', delay: '0.8s', size: 46 },
  { left: '91%', color: '#FB7185', shine: '#FFE4E6', dur: '5.6s', delay: '0.25s', size: 52 },
  { left: '16%', color: '#22D3EE', shine: '#CFFAFE', dur: '7.1s', delay: '1.6s', size: 44 },
  { left: '52%', color: '#8B5CF6', shine: '#DDD6FE', dur: '6.8s', delay: '1.9s', size: 50 },
  { left: '79%', color: '#EC4899', shine: '#FCE7F3', dur: '6.2s', delay: '1.4s', size: 46 },
];

const CONFETTI_COLORS = ['#FBBF24', '#22D3EE', '#34D399', '#8B5CF6', '#FB7185', '#EC4899'];

export const LevelCompleteModal: React.FC<LevelCompleteModalProps> = ({
  open,
  title,
  subtitle,
  congratsMessage = 'Congratulations! You completed the level!',
  diamondsEarned,
  xpEarned = 0,
  starsEarned = 3,
  scoreLabel,
  accuracyPercent,
  leveledUp = false,
  newLevel,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      data-testid="level-complete-popup"
      role="dialog"
      aria-modal="true"
      aria-label="Level Complete Celebration"
      className="fixed inset-0 z-50 bg-[#060812]/80 backdrop-blur-md flex items-center justify-center p-4 overflow-hidden"
    >
      {/* Flying Balloons Celebration Layer */}
      <div
        aria-hidden="true"
        data-testid="flying-balloons-layer"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        {BALLOON_CONFIG.map((b, idx) => (
          <div
            key={idx}
            className="animate-balloon-fly absolute bottom-0"
            style={
              {
                left: b.left,
                '--dur': b.dur,
                '--delay': b.delay,
              } as React.CSSProperties
            }
          >
            <svg width={b.size} height={b.size * 1.45} viewBox="0 0 60 88" fill="none">
              <ellipse cx="30" cy="28" rx="22" ry="26" fill={b.color} />
              <ellipse cx="22" cy="18" rx="6" ry="9" fill={b.shine} fillOpacity="0.6" transform="rotate(-18 22 18)" />
              <polygon points="26,53 34,53 30,58" fill={b.color} />
              <path
                d="M30 58 Q25 68 32 76 Q36 82 28 87"
                stroke="#E2E8F0"
                strokeOpacity="0.7"
                strokeWidth="1.8"
                strokeLinecap="round"
                fill="none"
              />
            </svg>
          </div>
        ))}

        {/* Falling Confetti Ribbons */}
        {Array.from({ length: 18 }).map((_, i) => (
          <span
            key={i}
            className="animate-confetti-fall absolute top-0 rounded-sm"
            style={
              {
                left: `${(i * 5.5 + 3) % 97}%`,
                width: i % 2 === 0 ? '10px' : '7px',
                height: i % 3 === 0 ? '14px' : '9px',
                backgroundColor: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
                '--dur': `${3.6 + (i % 4) * 0.6}s`,
                '--delay': `${(i % 5) * 0.25}s`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Main Congratulations Card */}
      <div className="relative z-10 max-w-md w-full rounded-3xl bg-gradient-to-b from-[#1E194B] via-[#141A36] to-[#0D1326] border-2 border-amber-400/60 shadow-[0_0_50px_rgba(139,92,246,0.55)] p-6 sm:p-8 text-center space-y-5 animate-diamond-burst">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Level Celebration"
          className="absolute right-4 top-4 p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex justify-center">
          <SesaMascot size={102} mood="congratulations" className="animate-float-slow" />
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-400/20 border border-amber-300/60 text-amber-300 text-xs font-black uppercase tracking-wider">
            <PartyPopper className="w-4 h-4" />
            <span>
              {leveledUp && newLevel ? `Level Complete • Level ${newLevel} Up!` : 'Level Complete!'}
            </span>
          </div>

          {starsEarned > 0 && (
            <div className="flex justify-center gap-1.5 pt-1">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={`w-8 h-8 ${
                    s <= starsEarned
                      ? 'text-amber-300 fill-amber-300 drop-shadow-[0_0_10px_rgba(251,191,36,0.85)]'
                      : 'text-white/15'
                  }`}
                />
              ))}
            </div>
          )}

          <h2 className="text-2xl sm:text-3xl font-black bg-gradient-to-r from-amber-300 via-white to-cyan-300 bg-clip-text text-transparent">
            {congratsMessage}
          </h2>
          <p className="text-base font-extrabold text-white">{title}</p>
          {subtitle && <p className="text-xs font-bold text-slate-300">{subtitle}</p>}
        </div>

        {(scoreLabel || accuracyPercent !== undefined) && (
          <div className="grid grid-cols-2 gap-2.5">
            {scoreLabel && (
              <div className="p-2.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/40">
                <p className="text-[10px] font-black text-emerald-300 uppercase">Score</p>
                <p className="text-xl font-black text-white">{scoreLabel}</p>
              </div>
            )}
            {accuracyPercent !== undefined && (
              <div className="p-2.5 rounded-2xl bg-cyan-500/15 border border-cyan-400/40">
                <p className="text-[10px] font-black text-cyan-300 uppercase">Accuracy</p>
                <p className="text-xl font-black text-white">{accuracyPercent}%</p>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {diamondsEarned > 0 && (
            <div className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 font-black text-sm">
              <Gem className="w-4 h-4 text-cyan-300 fill-cyan-300" />
              <span>+{diamondsEarned} Diamonds</span>
            </div>
          )}
          {xpEarned > 0 && (
            <div className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-violet-500/20 border border-violet-400/50 text-violet-200 font-black text-sm">
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>+{xpEarned} XP</span>
            </div>
          )}
          {diamondsEarned === 0 && xpEarned === 0 && (
            <div className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-black text-sm">
              <Trophy className="w-4 h-4 text-amber-300" />
              <span>Adventure Mastered!</span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="btn-chunky w-full py-3.5 bg-gradient-to-r from-amber-400 via-yellow-300 to-cyan-300 text-slate-950 shadow-chunky-yellow hover:brightness-110 text-base"
        >
          <span>Awesome! Continue</span>
        </button>
      </div>
    </div>
  );
};
