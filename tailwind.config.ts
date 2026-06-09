import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
    "./src/lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#333333",
        blush: "#ffb6c1",
        skyglass: "#87cefa",
        lavender: "#d8bfd8",
        mint: "#b8eadc",
        champagne: "#f2d7a6",
      },
      boxShadow: {
        glass: "0 18px 60px rgba(78, 63, 92, 0.16)",
        soft: "0 10px 30px rgba(78, 63, 92, 0.12)",
      },
    },
  },
  plugins: [],
};

export default config;
