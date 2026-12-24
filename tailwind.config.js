/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      colors: {
        navy: {
          50: "#f1f5fb",
          100: "#dfe7f4",
          200: "#c0cfe8",
          300: "#93aad3",
          400: "#6381b8",
          500: "#42619b",
          600: "#324c80",
          700: "#293e67",
          800: "#1b2d4f",
          900: "#12213f",
          950: "#0a1428",
        },
      },
      boxShadow: {
        card: "0 1px 2px rgb(10 20 40 / 0.04), 0 4px 16px rgb(10 20 40 / 0.05)",
        "card-hover": "0 2px 4px rgb(10 20 40 / 0.06), 0 12px 28px rgb(10 20 40 / 0.1)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": { "0%": { opacity: "0" }, "100%": { opacity: "1" } },
        "slide-in": {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(0)" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.4s ease-out both",
        "fade-in": "fade-in 0.2s ease-out both",
        "slide-in": "slide-in 0.25s ease-out both",
      },
    },
  },
  plugins: [],
};
