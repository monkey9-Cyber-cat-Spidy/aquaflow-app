import React, { createContext, useContext, useMemo, useState } from "react";
import { useColorScheme } from "react-native";

/** Palette modelled on the AquaFlow reference: deep navy, water blue, soft ice backgrounds. */
const light = {
  mode: "light" as "light" | "dark",
  bg: "#F3F7FC",
  surface: "#FFFFFF",
  surfaceAlt: "#EAF1FA",
  border: "#DDE6F2",
  text: "#0B1B33",
  textMuted: "#5D6B82",
  textFaint: "#8C98AC",
  primary: "#0B2A55",
  primaryText: "#FFFFFF",
  accent: "#1E6BF1",
  accentSoft: "#E3EDFF",
  success: "#14915F",
  successSoft: "#E0F5EC",
  warning: "#C77A06",
  warningSoft: "#FFF1DC",
  danger: "#D23B3B",
  dangerSoft: "#FDE6E6",
  heroFrom: "#0B2A55",
  heroTo: "#1E6BF1",
  shadow: "#0B2A55",
};

const dark: typeof light = {
  mode: "dark",
  bg: "#07111F",
  surface: "#0F1D31",
  surfaceAlt: "#16263D",
  border: "#22344F",
  text: "#EAF1FB",
  textMuted: "#A3B2C8",
  textFaint: "#73839B",
  primary: "#3D86FF",
  primaryText: "#FFFFFF",
  accent: "#5B9BFF",
  accentSoft: "#17304F",
  success: "#3CCB8A",
  successSoft: "#123526",
  warning: "#F0A43A",
  warningSoft: "#3A2A12",
  danger: "#FF6B6B",
  dangerSoft: "#3C1A1D",
  heroFrom: "#0B2A55",
  heroTo: "#1A56C4",
  shadow: "#000000",
};

export type Colors = typeof light;

export const font = {
  regular: "Manrope_400Regular",
  medium: "Manrope_500Medium",
  semibold: "Manrope_600SemiBold",
  bold: "Manrope_700Bold",
  heavy: "Manrope_800ExtraBold",
};

export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };

type ThemeCtx = { c: Colors; dark: boolean; toggle: () => void };
const Ctx = createContext<ThemeCtx>({ c: light, dark: false, toggle: () => {} });

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [override, setOverride] = useState<"light" | "dark" | null>(null);
  const isDark = (override ?? system) === "dark";
  const value = useMemo(
    () => ({ c: isDark ? dark : light, dark: isDark, toggle: () => setOverride(isDark ? "light" : "dark") }),
    [isDark],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useTheme = () => useContext(Ctx);

/** Soft elevation that reads well on both palettes. */
export const elevation = (c: Colors, level: 1 | 2 = 1) => ({
  shadowColor: c.shadow,
  shadowOpacity: c.mode === "dark" ? 0.4 : level === 1 ? 0.06 : 0.12,
  shadowRadius: level === 1 ? 10 : 18,
  shadowOffset: { width: 0, height: level === 1 ? 4 : 8 },
  elevation: level === 1 ? 2 : 6,
});
