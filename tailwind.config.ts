import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{ts,tsx,jsx,js}",
    "./components/**/*.{ts,tsx,jsx,js}",
    "./app/**/*.{ts,tsx,jsx,js}",
    "./src/**/*.{ts,tsx,jsx,js}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans:    ["Inter", "system-ui", "sans-serif"],
        display: ["Manrope", "Inter", "system-ui", "sans-serif"],
      },
      colors: {
        // ── LookUp brand palette ──────────────────────────
        gold: {
          50:  "#fdf9ed",
          100: "#faf0cc",
          200: "#f5de95",
          300: "#efc85a",
          400: "#e8b430",
          DEFAULT: "#D6A83D",
          500: "#D6A83D",
          600: "#b8891e",
          700: "#956a17",
          800: "#7a5319",
          900: "#65441a",
        },
        ink: {
          50:  "#f5f5f5",
          100: "#e8e8e8",
          200: "#d0d0d0",
          300: "#a8a8a8",
          400: "#737373",
          500: "#4a4a4a",
          600: "#2e2e2e",
          700: "#1f1f1f",
          800: "#141414",
          900: "#0a0a0a",
          DEFAULT: "#101010",
        },
        ivory: "#FAFAF8",
        // ── shadcn/ui tokens (CSS variables) ─────────────
        border:      "hsl(var(--border))",
        input:       "hsl(var(--input))",
        ring:        "hsl(var(--ring))",
        background:  "hsl(var(--background))",
        foreground:  "hsl(var(--foreground))",
        primary: {
          DEFAULT:    "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT:    "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT:    "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT:    "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT:    "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT:    "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT:    "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      borderRadius: {
        lg:   "var(--radius)",
        md:   "calc(var(--radius) - 2px)",
        sm:   "calc(var(--radius) - 4px)",
        "2xl": "1.25rem",
        "3xl": "1.75rem",
      },
      boxShadow: {
        "gold-sm": "0 2px 8px rgba(214,168,61,0.20)",
        "gold":    "0 4px 20px rgba(214,168,61,0.30)",
        "gold-lg": "0 8px 40px rgba(214,168,61,0.40)",
        "card":    "0 1px 3px rgba(0,0,0,0.08), 0 4px 16px rgba(0,0,0,0.06)",
        "card-hover": "0 4px 12px rgba(0,0,0,0.12), 0 12px 32px rgba(0,0,0,0.10)",
        "dark":    "0 4px 24px rgba(0,0,0,0.40)",
      },
      keyframes: {
        "fade-in": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to:   { opacity: "1", transform: "translateY(0)" },
        },
        "slide-up": {
          from: { opacity: "0", transform: "translateY(20px)" },
          to:   { opacity: "1", transform: "translateY(0)" },
        },
        "scale-in": {
          from: { opacity: "0", transform: "scale(0.95)" },
          to:   { opacity: "1", transform: "scale(1)" },
        },
        shimmer: {
          "0%":   { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0"  },
        },
      },
      animation: {
        "fade-in":  "fade-in 0.4s ease-out both",
        "slide-up": "slide-up 0.5s ease-out both",
        "scale-in": "scale-in 0.3s ease-out both",
        shimmer:    "shimmer 2s linear infinite",
      },
      backgroundImage: {
        "gold-gradient": "linear-gradient(135deg, #D6A83D 0%, #e8c46a 50%, #D6A83D 100%)",
        "dark-gradient": "linear-gradient(135deg, #101010 0%, #1f1f1f 100%)",
        "hero-pattern":  "radial-gradient(ellipse at 20% 50%, rgba(214,168,61,0.15) 0%, transparent 60%), radial-gradient(ellipse at 80% 20%, rgba(214,168,61,0.08) 0%, transparent 50%)",
      },
    },
  },
  plugins: [
    require("tailwindcss-animate"),
  ],
} satisfies Config;
