/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                bg: {
                    primary: '#000000',
                    secondary: '#0a0a0a',
                    tertiary: '#141414',
                },
                text: {
                    normal: '#F2E6FF',
                    muted: '#9966CC',
                },
                accent: {
                    DEFAULT: '#9966CC',
                    hover: '#b380ff',
                    glow: 'rgba(153, 102, 204, 0.5)',
                },
                message: {
                    user: '#1a1a1a',
                    ai: '#0a0a0a',
                    hover: '#1f1f1f',
                },
                purple: {
                    300: '#C77DFF',
                    400: '#B565FF',
                    500: '#9D4EDD',
                    600: '#7B2CBF',
                    700: '#5A189A',
                    800: '#3C096C',
                }
            },
            boxShadow: {
                'glow': '0 0 20px rgba(153, 102, 204, 0.3)',
                'glow-strong': '0 0 30px rgba(153, 102, 204, 0.6)',
            },
            animation: {
                'pulse': 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
                'ping': 'ping 1s cubic-bezier(0, 0, 0.2, 1) infinite',
            }
        },
    },
    plugins: [],
}
