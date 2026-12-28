/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        cream: {
          DEFAULT: '#FAF8F5',
          warm: '#FDFBF7',
          surface: '#F5F2EB',
          border: '#E8E3D8',
        },
        parrot: {
          DEFAULT: '#91C83E',
          light: '#A4D852',
          dark: '#7BB32A',
        },
        action: {
          light: '#EBF5DF',
          surface: '#F2F8EB',
          DEFAULT: '#3E7D20',
          hover: '#316618',
          dark: '#224810',
        },
        contrast: {
          DEFAULT: '#1C2E12',
          heading: '#15240E',
          muted: '#3D5230',
          subtle: '#5A704D',
        },
        agri: {
          50: '#f2fbf4',
          100: '#e1f6e6',
          200: '#c5ebd0',
          300: '#97d9a9',
          400: '#61bd7c',
          500: '#3c9f59',
          600: '#2b8044',
          700: '#246538',
          800: '#215130',
          900: '#1c4329',
          950: '#0b2414',
        },
        harvest: {
          50: '#fefce8',
          100: '#fef9c3',
          200: '#fef08a',
          300: '#fde047',
          400: '#facc15',
          500: '#eab308',
          600: '#ca8a04',
          700: '#a16207',
          800: '#854d0e',
          900: '#713f12',
        }
      },
      fontFamily: {
        sans: ['Noto Sans Telugu', 'Plus Jakarta Sans', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      minHeight: {
        'touch': '44px',
      },
      minWidth: {
        'touch': '44px',
      },
      boxShadow: {
        'farmer': '0 2px 8px -2px rgba(28, 46, 18, 0.08), 0 1px 4px -1px rgba(28, 46, 18, 0.04)',
        'farmer-hover': '0 8px 20px -4px rgba(28, 46, 18, 0.12), 0 4px 8px -2px rgba(28, 46, 18, 0.06)',
        'farmer-active': '0 0 0 3px rgba(145, 200, 62, 0.35)',
      }
    },
  },
  plugins: [],
}
