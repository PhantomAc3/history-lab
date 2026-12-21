/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#0B0E13',
          900: '#11161D',
          850: '#141B24',
          800: '#18212B',
          700: '#222D3A',
          600: '#2E3C4C',
          500: '#405266',
        },
        parchment: {
          100: '#EFEAE0',
          200: '#DED6C7',
          300: '#C3B9A7',
          400: '#A79B87',
        },
        brass: {
          300: '#EFCB9A',
          400: '#E3B273',
          500: '#D4954A',
          600: '#B3752F',
        },
        sage: {
          300: '#A9CDBF',
          400: '#7FB3A2',
          500: '#5C9484',
        },
        clay: {
          400: '#D08A72',
          500: '#B96B52',
        },
      },
      fontFamily: {
        serif: ['ui-serif', 'Georgia', 'Cambria', '"Times New Roman"', 'serif'],
        sans: [
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      boxShadow: {
        panel: '0 1px 0 0 rgba(255,255,255,0.03) inset, 0 20px 45px -30px rgba(0,0,0,0.9)',
      },
      maxWidth: {
        content: '78rem',
      },
    },
  },
  plugins: [],
};
