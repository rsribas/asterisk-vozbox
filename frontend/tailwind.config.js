/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{vue,js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef8f6',
          100: '#d5efe9',
          200: '#aae0d4',
          300: '#74c9b8',
          400: '#45ab97',
          500: '#2b8f7c',
          600: '#217366',
          700: '#1d5c53',
          800: '#1b4a44',
          900: '#193e3a',
          950: '#0c2422',
        },
        ink: {
          50: '#f5f7f8',
          100: '#e4e9ec',
          200: '#ccd5db',
          300: '#a7b6c1',
          400: '#7c91a1',
          500: '#617586',
          600: '#536070',
          700: '#47505d',
          800: '#3e454f',
          900: '#373c44',
          950: '#23272d',
        },
      },
      fontFamily: {
        sans: ['"Source Sans 3"', 'Segoe UI', 'sans-serif'],
        display: ['"Fraunces"', 'Georgia', 'serif'],
      },
      boxShadow: {
        panel: '0 1px 2px rgba(35, 39, 45, 0.06), 0 8px 24px rgba(35, 39, 45, 0.06)',
        'panel-dark': '0 1px 2px rgba(0, 0, 0, 0.35), 0 8px 24px rgba(0, 0, 0, 0.25)',
      },
      backgroundImage: {
        'login-atmosphere':
          'radial-gradient(ellipse 80% 60% at 10% 20%, rgba(43, 143, 124, 0.18), transparent 55%), radial-gradient(ellipse 70% 50% at 90% 80%, rgba(61, 117, 134, 0.14), transparent 50%), linear-gradient(160deg, #f5f7f8 0%, #e8eef0 45%, #dfe9e7 100%)',
        'login-atmosphere-dark':
          'radial-gradient(ellipse 80% 60% at 10% 20%, rgba(43, 143, 124, 0.22), transparent 55%), radial-gradient(ellipse 70% 50% at 90% 80%, rgba(61, 117, 134, 0.16), transparent 50%), linear-gradient(160deg, #0c2422 0%, #23272d 45%, #1b4a44 100%)',
      },
      transitionProperty: {
        width: 'width',
      },
    },
  },
  plugins: [],
}
