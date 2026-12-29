import React from 'react';
import { MascotMood } from '../types';

interface MascotProps {
  mood?: MascotMood | 'cheer' | 'think';
  size?: number;
  className?: string;
  speech?: string;
}

/**
 * SESA Buddy – Cyber-Neon Educational Robot Mascot with glowing diamond core
 * and 8 contextual expressions.
 */
export const SesaMascot: React.FC<MascotProps> = ({
  mood = 'happy',
  size = 88,
  className = '',
  speech,
}) => {
  const normalizedMood: MascotMood =
    mood === 'cheer' ? 'celebrating' : mood === 'think' ? 'thinking' : mood;

  const isCheering =
    normalizedMood === 'excited' ||
    normalizedMood === 'celebrating' ||
    normalizedMood === 'congratulations';

  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 128 128"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label={`SESA Buddy (${normalizedMood})`}
        className="shrink-0 drop-shadow-[0_0_16px_rgba(139,92,246,0.45)]"
      >
        <defs>
          <linearGradient id="sesaNeonBody" x1="22" y1="30" x2="106" y2="112" gradientUnits="userSpaceOnUse">
            <stop stopColor="#8B5CF6" />
            <stop offset="1" stopColor="#06B6D4" />
          </linearGradient>
          <linearGradient id="sesaNeonDiamond" x1="56" y1="4" x2="72" y2="24" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FBBF24" />
            <stop offset="1" stopColor="#22D3EE" />
          </linearGradient>
        </defs>

        {/* Floating Neon Diamond */}
        <path
          d="M64 4L74 14L64 24L54 14L64 4Z"
          fill="url(#sesaNeonDiamond)"
          stroke="#FFFFFF"
          strokeWidth="1.5"
        />
        <rect x="61.5" y="23" width="5" height="9" rx="2.5" fill="#A78BFA" />

        {isCheering && (
          <>
            <circle cx="15" cy="30" r="4" fill="#FBBF24" />
            <circle cx="113" cy="28" r="4.5" fill="#34D399" />
            <circle cx="111" cy="84" r="3.5" fill="#FB7185" />
          </>
        )}

        {/* Side Neon Headphones / Antennas */}
        <rect x="13" y="52" width="13" height="26" rx="6.5" fill="#22D3EE" />
        <rect x="102" y="52" width="13" height="26" rx="6.5" fill="#22D3EE" />

        {/* Robot Body */}
        <rect x="24" y="30" width="80" height="76" rx="28" fill="url(#sesaNeonBody)" />
        <rect x="27" y="33" width="74" height="68" rx="25" stroke="#FFFFFF" strokeOpacity="0.3" strokeWidth="2" />

        {/* Dark Cyber Visor */}
        <rect x="34" y="44" width="60" height="40" rx="18" fill="#0B0E1A" stroke="#22D3EE" strokeOpacity="0.55" strokeWidth="2" />

        {/* Glowing Cheeks */}
        <circle cx="43" cy="69" r="4" fill="#FB7185" opacity="0.85" />
        <circle cx="85" cy="69" r="4" fill="#FB7185" opacity="0.85" />

        {/* Glowing Cyan Eyes */}
        {isCheering ? (
          <>
            <path d="M44 60C46.5 53.5 52.5 53.5 55 60" stroke="#22D3EE" strokeWidth="3.8" strokeLinecap="round" />
            <path d="M73 60C75.5 53.5 81.5 53.5 84 60" stroke="#22D3EE" strokeWidth="3.8" strokeLinecap="round" />
          </>
        ) : normalizedMood === 'thinking' ? (
          <>
            <circle cx="49" cy="59" r="4.8" fill="#22D3EE" />
            <circle cx="79" cy="56" r="4.8" fill="#22D3EE" />
            <circle cx="50.5" cy="57.5" r="1.6" fill="#FFFFFF" />
            <circle cx="80.5" cy="54.5" r="1.6" fill="#FFFFFF" />
            <path d="M73 49L84 47" stroke="#FBBF24" strokeWidth="2.6" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx="49" cy="58" r="5" fill="#22D3EE" />
            <circle cx="79" cy="58" r="5" fill="#22D3EE" />
            <circle cx="51" cy="56" r="1.8" fill="#FFFFFF" />
            <circle cx="81" cy="56" r="1.8" fill="#FFFFFF" />
          </>
        )}

        {/* Mouth */}
        {normalizedMood === 'thinking' ? (
          <path d="M58 72H70" stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" />
        ) : normalizedMood === 'explaining' ? (
          <ellipse cx="64" cy="71" rx="4.5" ry="3.5" fill="#34D399" />
        ) : normalizedMood === 'welcome' || isCheering ? (
          <path
            d="M54 68C57 76 71 76 74 68Z"
            fill="#FB7185"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        ) : (
          <path d="M55 69C58 74 70 74 73 69" stroke="#34D399" strokeWidth="3.2" strokeLinecap="round" />
        )}

        {(normalizedMood === 'welcome' || normalizedMood === 'congratulations') && (
          <circle cx="113" cy="40" r="7" fill="#FBBF24" stroke="#0B0E1A" strokeWidth="2" />
        )}

        {/* Neon Chest Core */}
        <rect x="46" y="92" width="36" height="18" rx="9" fill="#0B0E1A" stroke="#34D399" strokeWidth="2" />
        <path d="M64 95L69 101L64 107L59 101L64 95Z" fill="#FBBF24" />
      </svg>

      {speech && (
        <div className="bg-[#1A213D] border border-violet-500/40 rounded-2xl px-4 py-2.5 shadow-neon-purple text-xs sm:text-sm font-bold text-slate-100 max-w-xs">
          {speech}
        </div>
      )}
    </div>
  );
};
