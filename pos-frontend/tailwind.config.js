import scrollbarHide from 'tailwind-scrollbar-hide'

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: 'var(--color-primary)',
          hover: 'var(--color-primary-hover)',
          dark: 'var(--color-primary-dark)',
          light: 'var(--color-primary-light)',
          foreground: 'var(--color-text-on-primary)',
          10: 'var(--color-primary-alpha-10)',
          20: 'var(--color-primary-alpha-20)',
          30: 'var(--color-primary-alpha-30)',
          50: 'var(--color-primary-alpha-50)',
        },
        // Literal hex values, so that opacity modifiers such as /50 work.
        surface: {
          DEFAULT: '#1a1a1a',
          raised: '#1f1f1f',
          input: '#262626',
          hover: '#2a2a2a',
        },
        line: {
          DEFAULT: '#343434',
          strong: '#3a3a3a',
        },
        content: {
          DEFAULT: '#f5f5f5',
          muted: '#ababab',
          subtle: '#6a6a6a',
        },
        accent: '#4ecdc4',
      },
      screens: {
        'xs': '475px',
        'sm': '640px',
        'md': '768px',
        'lg': '1024px',
        'xl': '1280px',
        '2xl': '1536px',
      },
    },
  },
  plugins: [
    scrollbarHide
  ],
}

