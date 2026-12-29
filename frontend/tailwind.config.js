/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        display: ['"Space Grotesk"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      colors: {
        sesa: {
          void: '#0B0E1A',
          panel: '#13182E',
          surface: '#1A213D',
          purple: '#8B5CF6',
          purpleDark: '#6D28D9',
          cyan: '#22D3EE',
          blue: '#38BDF8',
          green: '#34D399',
          yellow: '#FBBF24',
          coral: '#FB7185',
        },
      },
      boxShadow: {
        soft: '0 14px 36px -12px rgba(0, 0, 0, 0.65)',
        'neon-purple': '0 0 24px -4px rgba(139, 92, 246, 0.55)',
        'neon-cyan': '0 0 24px -4px rgba(34, 211, 238, 0.5)',
        'neon-green': '0 0 24px -4px rgba(52, 211, 153, 0.5)',
        chunky: '0 4px 0 0 rgba(0, 0, 0, 0.45)',
        'chunky-purple': '0 4px 0 0 #5B21B6',
        'chunky-blue': '0 4px 0 0 #0369A1',
        'chunky-green': '0 4px 0 0 #047857',
        'chunky-yellow': '0 4px 0 0 #B45309',
        'chunky-coral': '0 4px 0 0 #BE123C',
      },
    },
  },
  plugins: [],
};
