import type { Config } from "tailwindcss";
import colors from "tailwindcss/colors";

const config: Config = {
  content: ["./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // warm, dark office palette; "navy" keeps its name so existing classes pick it up
        navy: { 950: "#100c09", 900: "#19130e", 800: "#251c14", 700: "#3a2a1b", 600: "#54402c" },
        slate: colors.stone,
        brand: { DEFAULT: "#ad5218", dark: "#8a3f10" },
        cyan: { accent: "#f0a64f" },
      },
      fontFamily: { sans: ["var(--font-sans)", "system-ui", "sans-serif"], display: ["var(--font-display)", "var(--font-sans)", "system-ui", "sans-serif"] },
      boxShadow: { glow: "0 10px 40px -10px rgba(173,82,24,.5)" },
    },
  },
  plugins: [],
};
export default config;
