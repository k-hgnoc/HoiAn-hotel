/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        forest: { DEFAULT: '#526B48', 700: '#445A3B', 800: '#364830', 900: '#2A3825' },
        gold: { DEFAULT: '#D5AC55', soft: '#F1E3BD' },
        wood: { DEFAULT: '#795640', soft: '#E9DDD3' },
        ivory: '#F7F3E9',
        warm: '#FFFEFA',
        // AI Concierge (nhận diện navy + teal)
        cc: { navy: '#102A43', navy2: '#163B5C', teal: '#14B8A6', bg: '#F4F7FA', ink: '#243B53', muted: '#829AB1' },
      },
      fontFamily: {
        display: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"Be Vietnam Pro"', 'system-ui', 'sans-serif'],
      },
      borderRadius: { card: '14px' },
      boxShadow: { card: '0 1px 2px rgba(121,86,64,.08), 0 4px 14px rgba(121,86,64,.06)' },
    },
  },
  plugins: [],
}
