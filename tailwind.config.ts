import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "Georgia", "serif"],
      },
      colors: {
        snow: "#FFFBF4",
        cream: "#FDF5E6",
        pine: {
          DEFAULT: "#165B33",
          dark: "#0E3F23",
          soft: "#EAF4EE",
        },
        holly: {
          DEFAULT: "#C42B2B",
          dark: "#9B1D1D",
          soft: "#FCECEC",
        },
        gold: {
          DEFAULT: "#D4A037",
          soft: "#FBF3DC",
        },
      },
    },
  },
  plugins: [],
};

export default config;
