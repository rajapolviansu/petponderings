/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        agama: {
          bg: "#f4efe6",
          green: "#5f6f52",
          orange: "#c26d2d",
          "orange-hover": "#a5571f",
          brown: "#6b4f3a",
          card: "#ffffff",
        },
      },
      fontFamily: {
        sans: ['"Segoe UI"', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
