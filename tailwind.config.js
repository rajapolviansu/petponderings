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
        stone: {
          50: "rgb(var(--stone-50) / <alpha-value>)",
          100: "rgb(var(--stone-100) / <alpha-value>)",
          200: "rgb(var(--stone-200) / <alpha-value>)",
          300: "rgb(var(--stone-300) / <alpha-value>)",
          400: "rgb(var(--stone-400) / <alpha-value>)",
          500: "rgb(var(--stone-500) / <alpha-value>)",
          600: "rgb(var(--stone-600) / <alpha-value>)",
          700: "rgb(var(--stone-700) / <alpha-value>)",
          800: "rgb(var(--stone-800) / <alpha-value>)",
          900: "rgb(var(--stone-900) / <alpha-value>)",
          950: "rgb(var(--stone-950) / <alpha-value>)",
        },
        surface: "rgb(var(--surface) / <alpha-value>)",
        // Muted (desaturated) accent palettes: calm on the eyes, with WCAG AA contrast
        // for white text on 500+ and for 600+ text on light surfaces.
        orange: {
          50: "#f7efe6",
          100: "#f0e0cf",
          200: "#e4c7a8",
          300: "#d4a77c",
          400: "#c4905f",
          500: "#a5653a",
          600: "#97562b",
          700: "#7d4420",
          800: "#643619",
          900: "#4a2813",
          950: "#2b1608",
        },
        amber: {
          50: "#f6f0df",
          100: "#ecdfbd",
          200: "#dfcb97",
          300: "#cfb36d",
          400: "#bd9a4a",
          500: "#957126",
          600: "#8a6820",
          700: "#6f5319",
          800: "#574116",
          900: "#412f13",
          950: "#251a09",
        },
        agama: {
          bg: "#ece6db",
          green: "#566548",
          orange: "#97562b",
          "orange-hover": "#7d4420",
          brown: "#5e4432",
          card: "#f8f5ef",
        },
      },
      fontFamily: {
        sans: ['Nunito', '"Segoe UI"', 'sans-serif'],
        heading: ['Fredoka', 'Nunito', '"Segoe UI"', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
