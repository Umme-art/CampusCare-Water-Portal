/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#F2F6FA',
          100: '#E2ECF5',
          200: '#C2D6EA',
          300: '#94B7DB',
          400: '#5C8FC4',
          500: '#356DA8',
          600: '#245487',
          700: '#1D426C',
          800: '#163557',
          900: '#0F2942',
          950: '#091A2B',
        },
        teal: {
          50: '#F0FDFA',
          100: '#CCFBF1',
          200: '#99F6E4',
          300: '#5EEAD4',
          400: '#2DD4BF',
          500: '#14B8A6',
          600: '#0D9488',
          700: '#0F766E',
          800: '#115E59',
          900: '#134E4A',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(15, 41, 66, 0.05), 0 1px 2px -1px rgba(15, 41, 66, 0.04)',
        'card-hover': '0 10px 25px -5px rgba(15, 41, 66, 0.08), 0 4px 10px -4px rgba(15, 41, 66, 0.04)',
      },
    },
  },
  plugins: [],
};
