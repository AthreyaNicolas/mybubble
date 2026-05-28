/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ["Inter", "ui-sans-serif", "system-ui"],
      },
      colors: {
        ink: {
          50: "#f7f7fb",  100: "#eef0f6", 200: "#d9dbe6",
          300: "#a9adc1", 400: "#7a7f96", 500: "#525874",
          600: "#363b54", 700: "#23273b", 800: "#161a2a",
          900: "#0b0d18", 950: "#06070f",
        },
      },
    },
  },
  plugins: [],
};
