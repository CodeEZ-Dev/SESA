import React from 'react';
import { Gem, Sparkles } from 'lucide-react';

interface DiamondCelebrationProps {
  amount: number;
  title?: string;
  subtitle?: string;
  onClose?: () => void;
}

export const DiamondCelebration: React.FC<DiamondCelebrationProps> = ({
  amount,
  title = 'Diamonds Earned!',
  subtitle,
  onClose,
}) => {
  if (amount <= 0) return null;

  return (
    <div className="animate-diamond-burst bg-gradient-to-r from-violet-600/90 via-indigo-600/90 to-cyan-500/90 text-white rounded-3xl p-4 sm:p-5 shadow-neon-cyan border border-cyan-300/40 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3.5">
        <div className="w-12 h-12 rounded-2xl bg-[#0B0E1A]/40 border border-cyan-300/40 flex items-center justify-center shrink-0">
          <Gem className="w-7 h-7 text-cyan-300 fill-cyan-300 animate-bounce" />
        </div>
        <div>
          <div className="flex items-center gap-1.5 font-black text-lg">
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span>+{amount} Diamonds!</span>
          </div>
          <p className="text-sm text-cyan-50 font-bold">
            {title} {subtitle ? `— ${subtitle}` : ''}
          </p>
        </div>
      </div>
      {onClose && (
        <button
          onClick={onClose}
          className="px-3.5 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-xs font-black"
        >
          Nice!
        </button>
      )}
    </div>
  );
};
