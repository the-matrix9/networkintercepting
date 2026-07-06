/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        base: {
          950: "#0a0e14",
          900: "#0f1420",
          850: "#131926",
          800: "#171d2c",
          700: "#212838",
          600: "#2c3548",
          500: "#3c4760",
        },
        accent: {
          DEFAULT: "#3fb6a8",
          dim: "#2c8478",
          bright: "#5fd9ca",
        },
        method: {
          get: "#5fb0f0",
          post: "#5fd97a",
          put: "#e0b34d",
          patch: "#c98ee0",
          delete: "#f06767",
        },
        status: {
          ok: "#5fd97a",
          redirect: "#e0b34d",
          client: "#f0975f",
          server: "#f06767",
        },
      },
      fontFamily: {
        mono: ["'JetBrains Mono'", "'Fira Code'", "ui-monospace", "monospace"],
        sans: ["'Inter'", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
