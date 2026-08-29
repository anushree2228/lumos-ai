/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        investigation: {
          dark: '#0a0d14',
          panel: '#111726',
          card: '#161f33',
          border: '#23304d',
          accent: '#3b82f6',
          danger: '#ef4444',
          warning: '#f59e0b',
          success: '#10b981',
          inferred: '#8b5cf6',
          confirmed: '#06b6d4'
        }
      }
    },
  },
  plugins: [],
}
