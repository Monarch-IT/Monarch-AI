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
                    primary: '#313338',
                    secondary: '#2b2d31',
                    tertiary: '#1e1f22',
                },
                text: {
                    normal: '#dbdee1',
                    muted: '#949ba4',
                },
                accent: {
                    DEFAULT: '#5865F2',
                    hover: '#4752c4',
                },
                message: {
                    hover: '#2e3035',
                }
            }
        },
    },
    plugins: [],
}
