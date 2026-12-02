import React, { useRef } from "react";
import {
  ActivityIndicator, Animated, Pressable, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { elevation, font, radius, space, useTheme } from "../theme";

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"];

/** Text with the app font; variants map to the reference's type scale. */
export function T({
  children, v = "body", color, style, numberOfLines, center,
}: {
  children: React.ReactNode;
  v?: "display" | "h1" | "h2" | "h3" | "body" | "small" | "caption" | "label";
  color?: string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  center?: boolean;
}) {
  const { c } = useTheme();
  const base: Record<string, TextStyle> = {
    display: { fontFamily: font.heavy, fontSize: 30, lineHeight: 36, letterSpacing: -0.5 },
    h1: { fontFamily: font.heavy, fontSize: 24, lineHeight: 30, letterSpacing: -0.3 },
    h2: { fontFamily: font.bold, fontSize: 19, lineHeight: 25 },
    h3: { fontFamily: font.bold, fontSize: 15, lineHeight: 20 },
    body: { fontFamily: font.medium, fontSize: 14, lineHeight: 20 },
    small: { fontFamily: font.medium, fontSize: 12.5, lineHeight: 17 },
    caption: { fontFamily: font.semibold, fontSize: 11, lineHeight: 14 },
    label: { fontFamily: font.bold, fontSize: 11, lineHeight: 14, letterSpacing: 1.2, textTransform: "uppercase" },
  };
  const tone = v === "small" || v === "caption" ? c.textMuted : c.text;
  return (
    <Text numberOfLines={numberOfLines} style={[base[v], { color: color ?? tone }, center && { textAlign: "center" }, style]}>
      {children}
    </Text>
  );
}

/** Pressable that gently scales down while pressed. */
export function Tap({
  children, onPress, style, disabled, hitSlop,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  hitSlop?: number;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(scale, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 6 }).start();
  // Layout props must sit on the Pressable (the element the parent lays out); the rest
  // stays on the animated view. Otherwise `flex: 1` on a Tap is silently ignored.
  const { flex, flexGrow, flexShrink, flexBasis, alignSelf, width, minWidth, maxWidth, margin, marginHorizontal, marginVertical, marginTop, marginBottom, marginLeft, marginRight, position, top, left, right, bottom, zIndex, ...inner } = StyleSheet.flatten(style) ?? {};
  const outer = { flex, flexGrow, flexShrink, flexBasis, alignSelf, width, minWidth, maxWidth, margin, marginHorizontal, marginVertical, marginTop, marginBottom, marginLeft, marginRight, position, top, left, right, bottom, zIndex };
  const fill = flex !== undefined || flexGrow !== undefined || width !== undefined;
  return (
    <Pressable style={outer} onPress={onPress} disabled={disabled} hitSlop={hitSlop} onPressIn={() => to(0.97)} onPressOut={() => to(1)}>
      <Animated.View style={[{ transform: [{ scale }] }, fill && { flexGrow: 1 }, disabled && { opacity: 0.5 }, inner]}>{children}</Animated.View>
    </Pressable>
  );
}

export function Button({
  title, onPress, icon, variant = "primary", loading, disabled, style, textColor,
}: {
  title: string;
  onPress?: () => void;
  icon?: IconName;
  variant?: "primary" | "accent" | "ghost" | "danger";
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  textColor?: string;
}) {
  const { c } = useTheme();
  const bg = { primary: c.primary, accent: c.accent, ghost: c.surfaceAlt, danger: c.dangerSoft }[variant];
  const fg = textColor ?? { primary: c.primaryText, accent: "#fff", ghost: c.text, danger: c.danger }[variant];
  return (
    <Tap onPress={onPress} disabled={disabled || loading} style={[styles.button, { backgroundColor: bg }, variant === "primary" && elevation(c, 2), style]}>
      {loading ? <ActivityIndicator color={fg} /> : (
        <>
          {icon && <MaterialCommunityIcons name={icon} size={19} color={fg} />}
          <T v="h3" color={fg}>{title}</T>
        </>
      )}
    </Tap>
  );
}

export function Card({ children, style, onPress }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const { c } = useTheme();
  const body = <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }, elevation(c), style]}>{children}</View>;
  return onPress ? <Tap onPress={onPress}>{body}</Tap> : body;
}

export function Field({ label, icon, error, ...props }: TextInputProps & { label?: string; icon?: IconName; error?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ marginTop: space.md }}>
      {label && <T v="caption" style={{ marginBottom: 6, marginLeft: 2 }}>{label}</T>}
      <View style={[styles.field, { backgroundColor: c.surface, borderColor: error ? c.danger : c.border }]}>
        {icon && <MaterialCommunityIcons name={icon} size={19} color={c.textFaint} />}
        <TextInput
          placeholderTextColor={c.textFaint}
          {...props}
          style={[{ flex: 1, color: c.text, fontFamily: font.medium, fontSize: 14.5, paddingVertical: 13 }, props.style]}
        />
      </View>
      {error && <T v="caption" color={c.danger} style={{ marginTop: 4, marginLeft: 2 }}>{error}</T>}
    </View>
  );
}

export function Chip({ label, active, onPress, icon }: { label: string; active?: boolean; onPress?: () => void; icon?: IconName }) {
  const { c } = useTheme();
  return (
    <Tap onPress={onPress} style={[styles.chip, { backgroundColor: active ? c.primary : c.surface, borderColor: active ? c.primary : c.border }]}>
      {icon && <MaterialCommunityIcons name={icon} size={15} color={active ? c.primaryText : c.textMuted} />}
      <T v="small" color={active ? c.primaryText : c.text} style={{ fontFamily: font.semibold }}>{label}</T>
    </Tap>
  );
}

export function Badge({ label, tone = "accent" }: { label: string; tone?: "accent" | "success" | "warning" | "danger" | "muted" }) {
  const { c } = useTheme();
  const map = {
    accent: [c.accentSoft, c.accent], success: [c.successSoft, c.success], warning: [c.warningSoft, c.warning],
    danger: [c.dangerSoft, c.danger], muted: [c.surfaceAlt, c.textMuted],
  } as const;
  const [bg, fg] = map[tone];
  return <View style={[styles.badge, { backgroundColor: bg }]}><T v="caption" color={fg}>{label}</T></View>;
}

export function IconButton({ icon, onPress, badge, tint }: { icon: IconName; onPress?: () => void; badge?: number; tint?: string }) {
  const { c } = useTheme();
  return (
    <Tap onPress={onPress} hitSlop={8} style={[styles.iconBtn, { backgroundColor: c.surface, borderColor: c.border }]}>
      <MaterialCommunityIcons name={icon} size={21} color={tint ?? c.text} />
      {!!badge && (
        <View style={[styles.dot, { backgroundColor: c.accent, borderColor: c.bg }]}>
          <Text style={{ color: "#fff", fontSize: 9.5, fontFamily: font.bold }}>{badge > 99 ? "99+" : badge}</Text>
        </View>
      )}
    </Tap>
  );
}

export function QtyStepper({ value, onChange, step = 1, max }: { value: number; onChange: (n: number) => void; step?: number; max?: number }) {
  const { c } = useTheme();
  return (
    <View style={[styles.stepper, { borderColor: c.border, backgroundColor: c.surface }]}>
      <Tap onPress={() => onChange(value - step)} hitSlop={6}><MaterialCommunityIcons name="minus" size={18} color={c.text} /></Tap>
      <T v="h3" style={{ minWidth: 26, textAlign: "center" }}>{value}</T>
      <Tap onPress={() => onChange(value + step)} disabled={max !== undefined && value + step > max} hitSlop={6}>
        <MaterialCommunityIcons name="plus" size={18} color={c.text} />
      </Tap>
    </View>
  );
}

/** Screen header with back button, title and optional right-side actions. */
export function Header({ title, onBack, right, subtitle }: { title: string; onBack?: () => void; right?: React.ReactNode; subtitle?: string }) {
  const insets = useSafeAreaInsets();
  const { c } = useTheme();
  return (
    <View style={[styles.header, { paddingTop: insets.top + 8, backgroundColor: c.bg }]}>
      {onBack ? <IconButton icon="chevron-left" onPress={onBack} /> : <View style={{ width: 40 }} />}
      <View style={{ flex: 1, alignItems: "center" }}>
        <T v="h2" numberOfLines={1}>{title}</T>
        {subtitle && <T v="caption">{subtitle}</T>}
      </View>
      <View style={{ minWidth: 40, alignItems: "flex-end" }}>{right}</View>
    </View>
  );
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const { c } = useTheme();
  return (
    <View style={styles.section}>
      <T v="h2">{title}</T>
      {action && <Tap onPress={onAction}><T v="small" color={c.accent} style={{ fontFamily: font.bold }}>{action}</T></Tap>}
    </View>
  );
}

export function Empty({ icon, title, body, action, onAction }: { icon: IconName; title: string; body?: string; action?: string; onAction?: () => void }) {
  const { c } = useTheme();
  return (
    <View style={{ alignItems: "center", paddingVertical: 48, paddingHorizontal: 24 }}>
      <View style={[styles.emptyIcon, { backgroundColor: c.accentSoft }]}><MaterialCommunityIcons name={icon} size={34} color={c.accent} /></View>
      <T v="h2" center style={{ marginTop: space.lg }}>{title}</T>
      {body && <T v="small" center style={{ marginTop: 6 }}>{body}</T>}
      {action && <Button title={action} onPress={onAction} style={{ marginTop: space.xl, alignSelf: "stretch" }} />}
    </View>
  );
}

export function Divider() {
  const { c } = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginVertical: space.md }} />;
}

export function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 8 }}>
      <T v={strong ? "h3" : "body"} color={strong ? undefined : undefined} style={!strong && { opacity: 0.75 }}>{label}</T>
      <T v={strong ? "h2" : "h3"}>{value}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  button: { height: 54, borderRadius: radius.lg, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 20 },
  card: { borderRadius: radius.lg, padding: space.lg, borderWidth: StyleSheet.hairlineWidth },
  field: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 14 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.pill, borderWidth: 1 },
  badge: { alignSelf: "flex-start", paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill },
  iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", borderWidth: StyleSheet.hairlineWidth },
  // Centred on the circle's 45° point (r=20 → ~6px in from the box corner), ringed in the page
  // colour so it reads as a notch cut into the button rather than a chip floating beside it.
  dot: { position: "absolute", top: -3, right: -3, minWidth: 20, height: 20, borderRadius: 10, alignItems: "center", justifyContent: "center", paddingHorizontal: 4, borderWidth: 2.5 },
  stepper: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: space.lg, paddingBottom: space.md, gap: space.md },
  section: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginTop: space.xxl, marginBottom: space.md },
  emptyIcon: { width: 76, height: 76, borderRadius: 38, alignItems: "center", justifyContent: "center" },
});
