import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { LoginPage } from '../src/pages/LoginPage';
import { RegisterPage } from '../src/pages/RegisterPage';
import { AppLayout } from '../src/layouts/AppLayout';
import { DiamondCelebration } from '../src/components/DiamondCelebration';
import { LevelCompleteModal } from '../src/components/LevelCompleteModal';
import { SesaMascot } from '../src/components/SesaMascot';
import { RobloxAvatar } from '../src/components/RobloxAvatar';
import {
  getStoredMusicVibe,
  MUSIC_VIBES,
  setStoredMusicVibe,
  startBackgroundMusic,
  stopBackgroundMusic,
} from '../src/services/sound';

vi.mock('../src/hooks/useAuth', () => ({
  useAuth: () => ({
    user: null,
    loading: false,
    setUser: vi.fn(),
    refreshUser: vi.fn(),
    logout: vi.fn(),
  }),
}));

describe('SESA 2.0 Frontend UI Components', () => {
  it('renders SESA 2.0 Login page with tagline, SESA Buddy mascot, and demo accounts', () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );

    expect(screen.getAllByText(/Learn\. Play\. Explore\. Achieve\./i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('heading', { name: /Welcome back to SESA/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign In & Start Learning/i })).toBeInTheDocument();
    expect(screen.getAllByLabelText(/SESA Buddy/i).length).toBeGreaterThanOrEqual(1);
  });

  it('renders Registration page with required fields and privacy safeguard', () => {
    render(
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>
    );

    expect(screen.getByPlaceholderText(/Diya Sharma/i)).toBeInTheDocument();
    expect(screen.getByText(/Never affects lessons or pricing/i)).toBeInTheDocument();
    expect(screen.getByText(/Student Privacy Safeguard/i)).toBeInTheDocument();
  });

  it('renders SESA Buddy mascot with expression speech bubble and DiamondCelebration', () => {
    render(
      <div>
        <SesaMascot mood="celebrating" speech="Awesome! You got it right!" />
        <DiamondCelebration amount={10} title="5 Correct Answers in a Row!" />
      </div>
    );
    expect(screen.getByLabelText('SESA Buddy (celebrating)')).toBeInTheDocument();
    expect(screen.getByText(/Awesome! You got it right!/i)).toBeInTheDocument();
    expect(screen.getByText(/\+10 Diamonds!/i)).toBeInTheDocument();
  });

  it('renders layered Roblox-style SESA Avatar from equipped JSON configuration', () => {
    render(
      <div>
        <RobloxAvatar
          equipped={JSON.stringify({
            character: 'astro',
            hat: 'crown',
            glasses: 'visor',
            outfit: 'spacesuit',
            aura: 'cyber',
            pet: 'buddy',
          })}
          size={120}
        />
        <RobloxAvatar
          equipped={JSON.stringify({
            character: 'dragon:cyber:mythic',
            hat: 'none',
            glasses: 'none',
            outfit: 'cyberarmor',
            aura: 'rainbow',
            pet: 'phoenix',
          })}
          size={120}
        />
      </div>
    );
    expect(screen.getByLabelText('SESA Avatar (astro)')).toBeInTheDocument();
    expect(screen.getByLabelText('SESA Avatar (dragon:cyber:mythic)')).toBeInTheDocument();
  });

  it('stores music vibe preference and handles background music safely in browser/headless env', () => {
    expect(MUSIC_VIBES.length).toBe(3);
    setStoredMusicVibe('cosmos');
    expect(getStoredMusicVibe()).toBe('cosmos');
    startBackgroundMusic('chill');
    stopBackgroundMusic();
  });

  it('renders LevelCompleteModal with congratulations message and flying balloons', () => {
    render(
      <LevelCompleteModal
        open={true}
        title="Mental Multiplication Power"
        subtitle="Mathematics • 5th Standard"
        congratsMessage="Congratulations! Level Complete!"
        diamondsEarned={15}
        xpEarned={50}
        starsEarned={3}
        scoreLabel="5/6"
        accuracyPercent={83}
        onClose={vi.fn()}
      />
    );
    expect(screen.getByTestId('level-complete-popup')).toBeInTheDocument();
    expect(screen.getByTestId('flying-balloons-layer')).toBeInTheDocument();
    expect(screen.getByText(/Congratulations! Level Complete!/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Awesome! Continue/i })).toBeInTheDocument();
  });

  it('renders AppLayout with non-scrolling shell, scrollable body, and copyright footer', () => {
    render(
      <MemoryRouter>
        <AppLayout>
          <div>Scrollable Body Content</div>
        </AppLayout>
      </MemoryRouter>
    );
    expect(screen.getByTestId('app-scroll-body')).toHaveClass('overflow-y-auto');
    expect(screen.getByTestId('floating-sesa-chatbot')).toBeInTheDocument();
    expect(screen.getByTestId('app-footer')).toHaveTextContent(
      /SESA – Students Educational Study App\. All rights reserved\./i
    );
  });
});
