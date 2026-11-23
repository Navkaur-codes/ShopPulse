/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        display: ['Sora', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        // Movement only — never starts invisible, so nothing can get stuck hidden.
        'fade-up': { from: { transform: 'translateY(8px)' }, to: { transform: 'none' } },
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-8px)' } },
      },
      // No fill-mode: if a browser pauses animations, content still shows in its final place.
      animation: { 'fade-up': 'fade-up .4s cubic-bezier(.2,.7,.2,1)', float: 'float 6s ease-in-out infinite' },
      colors: {
        brand: {
          50: '#eef2ff', 100: '#e0e7ff', 200: '#c7d2fe', 300: '#a5b4fc', 400: '#818cf8',
          500: '#6366f1', 600: '#4f46e5', 700: '#4338ca', 800: '#3730a3', 900: '#312e81',
        },
      },
      boxShadow: {
        card: '0 1px 1px rgba(16,24,40,.03), 0 8px 24px -6px rgba(30,27,75,.10)',
        glow: '0 10px 30px -8px rgba(99,102,241,.55)',
      },
    },
  },
  plugins: [],
}
