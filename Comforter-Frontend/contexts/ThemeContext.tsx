import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react";
import { Appearance } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Colors } from "../constants/Colors";
import { getInitialThemeSync } from "../utils/themeUtils";

type Theme = "light" | "dark" | "auto";
type ColorScheme = "light" | "dark";

interface ThemeContextType {
  theme: Theme;
  colorScheme: ColorScheme;
  colors: typeof Colors.light;
  setTheme: (theme: Theme) => void;
  isDark: boolean;
  isLoading: boolean;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

interface ThemeProviderProps {
  children: ReactNode;
}

const THEME_STORAGE_KEY = "comforter_theme_preference";

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
  // Initialize with system theme to prevent flashing
  const initialSystemScheme = Appearance.getColorScheme() || "light";

  // Try to get initial theme synchronously to reduce flashing
  const syncTheme = getInitialThemeSync();
  const [theme, setThemeState] = useState<Theme>(syncTheme || "auto");
  const [systemColorScheme, setSystemColorScheme] =
    useState<ColorScheme>(initialSystemScheme);
  const [isLoading, setIsLoading] = useState(!syncTheme); // If we got sync theme, no need to load

  // Determine actual color scheme based on theme preference
  const colorScheme: ColorScheme = theme === "auto" ? systemColorScheme : theme;
  const isDark = colorScheme === "dark";
  const colors = isDark ? Colors.dark : Colors.light;

  // Load theme preference from storage (only if not already loaded synchronously)
  useEffect(() => {
    if (!isLoading) {
      // Already loaded synchronously, no need to load again
      return;
    }

    const loadThemePreference = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        if (savedTheme && ["light", "dark", "auto"].includes(savedTheme)) {
          setThemeState(savedTheme as Theme);
        }
      } catch (error) {
        console.warn("Failed to load theme preference:", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadThemePreference();
  }, [isLoading]);

  // Listen to system theme changes
  useEffect(() => {
    const subscription = Appearance.addChangeListener(({ colorScheme }) => {
      setSystemColorScheme(colorScheme || "light");
    });

    return () => subscription?.remove();
  }, []);

  // Save theme preference
  const setTheme = async (newTheme: Theme) => {
    try {
      setThemeState(newTheme);
      await AsyncStorage.setItem(THEME_STORAGE_KEY, newTheme);
    } catch (error) {
      console.warn("Failed to save theme preference:", error);
    }
  };

  const value: ThemeContextType = {
    theme,
    colorScheme,
    colors,
    setTheme,
    isDark,
    isLoading,
  };

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
};
