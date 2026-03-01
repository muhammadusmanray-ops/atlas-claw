/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                obsidian: '#0a0a0c',
                nvidia: '#76b900', // nvidia green
                nvidiaDark: '#335000',
                toxic: '#39ff14',
                warning: '#ffae00',
                panel: 'rgba(12, 12, 15, 0.8)',
            },
            boxShadow: {
                'glow': '0 0 15px rgba(118, 185, 0, 0.4)',
                'glow-toxic': '0 0 15px rgba(57, 255, 20, 0.4)',
            }
        },
    },
    plugins: [],
}
