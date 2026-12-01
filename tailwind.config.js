/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    // A restrained radius scale keeps cards soft and controls compact.
    borderRadius: {
      none: "0",
      sm: "0.125rem",
      DEFAULT: "0.25rem",
      md: "0.375rem",
      lg: "0.5rem",
      xl: "0.625rem",
      "2xl": "0.875rem",
      "3xl": "1.25rem",
      full: "9999px",
    },
    extend: {
      colors: {
        // Quiet charcoal surfaces with a clear periwinkle accent.
        canvas: "#0b0d12",
        surface: "#12151c",
        "surface-2": "#191d26",
        "surface-3": "#222733",
        line: "#2a2f3b",
        muted: "#9aa3b3",
        accent: {
          DEFAULT: "#b4c0ff",
          hover: "#cbd3ff",
          soft: "#b4c0ff26",
        },
      },
      fontFamily: {
        sans: [
          "Inter Variable",
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
};
