/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#f6f7f9',
        ink: '#101828',
        'ink-2': '#344054',
        'ink-3': '#475467',
        muted: '#667085',
        line: '#e4e7ec',
        'line-2': '#d0d5dd',
        sea: '#1f7a99',
        'sea-soft': '#e6f4f8',
        'sea-deep': '#155e75',
        warn: '#f79009',
        'warn-soft': '#fffaeb',
        danger: '#d92d20',
      },
      boxShadow: {
        card: '0 2px 10px rgba(16,24,40,0.08)',
        lift: '0 8px 24px rgba(16,24,40,0.10)',
        cta: '0 8px 20px rgba(31,122,153,0.3)',
      },
    },
    fontFamily: {
      sans: ['"DM Sans"', 'system-ui', 'sans-serif'],
      mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
    },
  },
  plugins: [],
}
