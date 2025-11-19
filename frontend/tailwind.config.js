/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                monarch: {
                    bg: '#0a0a0a',
                    card: '#1a1a1a',
                    accent: '#3b82f6', // Blue-ish like the reference or customizable
                    text: '#ffffff',
                    muted: '#a1a1aa'
                }
            },
            fontFamily: {
                sans: ['Inter', 'sans-serif'],
            }
        },
    },
    plugins: [],
}
