import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        blue: {
          50: "#f0f3ff",
          100: "#e0e6fe",
          200: "#c4cffd",
          300: "#9faefb",
          400: "#758af7",
          500: "#4a65f2",
          600: "#3953e5",
          700: "#2840d0",
          800: "#1e31aa",
          900: "#172688",
          950: "#0c1550",
        },
        brand: {
          50: "#f0f3ff",
          100: "#e0e6fe",
          200: "#c4cffd",
          300: "#9faefb",
          400: "#758af7",
          500: "#4a65f2",
          600: "#3953e5",
          700: "#2840d0",
          800: "#1e31aa",
          900: "#172688",
          950: "#0c1550",
        },
      },
    },
  },
  plugins: [],
};
export default config;
