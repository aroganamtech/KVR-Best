/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./kvradmin/index.html",
    "./src/admin/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        kvr: {
          navy: '#1b357f',
          navyDark: '#0b1636',
          navyLight: '#e8eef9',
          cyan: '#00acd2',
          cyanLight: '#e0f7fa',
          grey: '#8e978f',
          steel: '#64748b',
        },
        brand: {
          50: '#f0f9ff',
          100: '#e0f2fe',
          200: '#bae6fd',
          300: '#7dd3fc',
          400: '#38bdf8',
          500: '#0ea5e9',
          600: '#0284c7',
          700: '#0369a1',
          800: '#075985',
          900: '#0c4a6e',
          950: '#082f49',
        },
        tealAccent: {
          50: '#f0fdfa',
          100: '#ccfbf1',
          200: '#99f6e4',
          300: '#5eead4',
          400: '#2dd4bf',
          500: '#14b8a6',
          600: '#0d9488',
          700: '#0f766e',
          800: '#115e59',
          900: '#134e4a',
        },
        navy: {
          800: '#1e3a8a',
          900: '#0f172a',
          950: '#0a192f',
        },
        lime: {
          400: '#a3e635',
          500: '#84cc16',
          600: '#65a30d',
        }
      },
    },
  },
  plugins: [],
}
