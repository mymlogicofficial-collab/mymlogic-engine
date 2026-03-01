import { createContext, useContext, useEffect, useState } from "react";

type Theme = "light" | "dark";
type ColorScheme = "cipher-blue" | "midnight" | "matrix" | "sterling-gold" | "stealth";

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
  colorScheme: ColorScheme;
  setColorScheme: (scheme: ColorScheme) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: "dark",
  toggleTheme: () => {},
  colorScheme: "cipher-blue",
  setColorScheme: () => {},
});

const COLOR_SCHEMES: ColorScheme[] = ["cipher-blue", "midnight", "matrix", "sterling-gold", "stealth"];

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window !== "undefined") {
      return (localStorage.getItem("mym-theme") as Theme) || "dark";
    }
    return "dark";
  });

  const [colorScheme, setColorScheme] = useState<ColorScheme>(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("mym-color-scheme") as ColorScheme;
      if (stored && COLOR_SCHEMES.includes(stored)) return stored;
    }
    return "cipher-blue";
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    localStorage.setItem("mym-theme", theme);
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    COLOR_SCHEMES.forEach((s) => {
      root.classList.remove(`scheme-${s}`);
    });
    if (colorScheme !== "cipher-blue") {
      root.classList.add(`scheme-${colorScheme}`);
    }
    localStorage.setItem("mym-color-scheme", colorScheme);
  }, [colorScheme]);

  const toggleTheme = () => setTheme((prev) => (prev === "dark" ? "light" : "dark"));

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, colorScheme, setColorScheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

export type { ColorScheme };
