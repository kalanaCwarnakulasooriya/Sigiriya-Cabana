/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          50: '#F2F6F4',
          100: '#DFEAE5',
          200: '#BFD5CC',
          300: '#94B8AA',
          400: '#659583',
          500: '#457766',
          600: '#335E50',
          700: '#274B40',
          800: '#1B362D',
          900: '#142922',
          950: '#0B1814',
          DEFAULT: '#1B362D',
        },
        terracotta: {
          50: '#FCF7F2',
          100: '#F7EBD9',
          200: '#EED4B4',
          300: '#E2B886',
          400: '#D49E65',
          500: '#C88A55',
          600: '#B0703E',
          700: '#8F5732',
          800: '#74472B',
          900: '#5F3B26',
          DEFAULT: '#C88A55',
        },
        cream: {
          DEFAULT: '#FAF8F5',
          soft: '#F4EFE8',
          deep: '#EAE2D6',
        },
        gold: {
          light: '#E3CC99',
          DEFAULT: '#C9A45C',
          dark: '#9E7B39',
        },
        charcoal: {
          DEFAULT: '#1F2421',
          muted: '#525B56',
        },
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        luxury: '0 20px 50px -15px rgba(27, 54, 45, 0.12)',
        'luxury-sm': '0 8px 24px -8px rgba(27, 54, 45, 0.08)',
        'gold-glow': '0 8px 30px -6px rgba(200, 138, 85, 0.35)',
      },
      backgroundImage: {
        'subtle-grain':
          'radial-gradient(rgba(27, 54, 45, 0.03) 1px, transparent 0)',
      },
    },
  },
  plugins: [],
};
