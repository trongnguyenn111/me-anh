/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: {
          dark: '#be185d',
          main: '#ec4899',
          light: '#f472b6',
          mist: '#fbcfe8',
          glow: '#fce7f3',
        },
        accent: {
          dark: '#7c3aed',
          main: '#a78bfa',
          light: '#c4b5fd',
          foil: '#ede9fe',
        },
        surface: {
          deep: '#fff5fa',
          dark: '#ffe9f3',
          main: '#ffffff',
          light: '#fdf2f8',
        },
        text: {
          dark: '#9d7089',
          main: '#5b3b4d',
          light: '#3f2233',
          white: '#ffffff',
        },
        meitu: {
          pink: '#CB6F84',
          vivid: '#F01E47',
          nav: '#1F1F1F',
          gray: '#737272',
        },
      },
      fontFamily: {
        title: ['"Fraunces"', 'Georgia', 'serif'],
        body: ['"Be Vietnam Pro"', '"Helvetica Neue"', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 10px 40px -12px rgba(236, 72, 153, 0.28)',
        lift: '0 18px 50px -18px rgba(157, 23, 77, 0.35)',
        inset: 'inset 0 1px 0 rgba(255,255,255,0.7)',
      },
      animation: {
        float: 'float 7s ease-in-out infinite',
        'glow-pulse': 'glow-pulse 4s ease-in-out infinite',
        shimmer: 'shimmer 3s linear infinite',
        'fade-up': 'fade-up 0.7s ease-out forwards',
        'pop-in': 'pop-in 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) forwards',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-14px)' },
        },
        'glow-pulse': {
          '0%, 100%': { opacity: '0.35' },
          '50%': { opacity: '0.8' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(22px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'pop-in': {
          '0%': { opacity: '0', transform: 'scale(0.94)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
      },
    },
  },
  plugins: [],
}
