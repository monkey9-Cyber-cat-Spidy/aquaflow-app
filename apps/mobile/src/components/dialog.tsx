import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Modal, Pressable, StyleSheet, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Button, T } from "./ui";
import { elevation, radius, space, useTheme } from "../theme";

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"];
type Tone = "accent" | "success" | "warning" | "danger";
export type DialogButton = { text: string; style?: "default" | "cancel" | "destructive"; onPress?: () => void };
type Options = { icon?: IconName; tone?: Tone };
type Dialog = { id: number; title: string; message?: string; buttons: DialogButton[] } & Options;

/**
 * In-app replacement for Alert.alert, themed to match the app.
 * Same call shape: showAlert(title, message?, buttons?, { icon?, tone? }).
 * Dialogs queue, so two alerts fired back to back show one after the other.
 */
let enqueue: ((d: Omit<Dialog, "id">) => void) | null = null;
let nextId = 1;
export function showAlert(title: string, message?: string, buttons?: DialogButton[], opts: Options = {}) {
  const d = { title, message, buttons: buttons?.length ? buttons : [{ text: "OK" }], ...opts };
  if (enqueue) enqueue(d);
  else console.warn("DialogHost not mounted:", title, message);
}

/** Shorthand for a yes/no question with a destructive confirm button. */
export function confirm(title: string, message: string, confirmText: string, onConfirm: () => void, opts: Options = {}) {
  showAlert(title, message, [{ text: "Cancel", style: "cancel" }, { text: confirmText, style: "destructive", onPress: onConfirm }], { tone: "danger", ...opts });
}

// Picks a sensible icon from the wording when the caller doesn't pass one.
function guess(d: Dialog): { icon: IconName; tone: Tone } {
  if (d.icon || d.tone) {
    const tone = d.tone ?? "accent";
    return { tone, icon: d.icon ?? ({ accent: "information-outline", success: "check-circle-outline", warning: "alert-outline", danger: "alert-circle-outline" } as const)[tone] };
  }
  const t = d.title.toLowerCase();
  if (d.buttons.some((b) => b.style === "destructive")) return { icon: "help-circle-outline", tone: "danger" };
  if (/fail|couldn't|could not|not completed|error|not found|not signed/.test(t)) return { icon: "alert-circle-outline", tone: "danger" };
  if (/missing|check|pending|mobile number|details/.test(t)) return { icon: "alert-outline", tone: "warning" };
  if (/placed|booked|verified|submitted|received|sent|inbox/.test(t)) return { icon: "check-circle-outline", tone: "success" };
  return { icon: "information-outline", tone: "accent" };
}

export function DialogHost() {
  const { c } = useTheme();
  const [queue, setQueue] = useState<Dialog[]>([]);
  const fade = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const current = queue[0];

  useEffect(() => {
    enqueue = (d) => setQueue((q) => [...q, { ...d, id: nextId++ }]);
    return () => { enqueue = null; };
  }, []);

  useEffect(() => {
    if (!current) return;
    fade.setValue(0);
    pop.setValue(0);
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.spring(pop, { toValue: 1, speed: 18, bounciness: 7, useNativeDriver: true }),
    ]).start();
  }, [current?.id]);

  const close = (b?: DialogButton) => {
    Animated.timing(fade, { toValue: 0, duration: 140, useNativeDriver: true }).start(() => {
      setQueue((q) => q.slice(1));
      b?.onPress?.();
    });
  };

  if (!current) return null;
  const { icon, tone } = guess(current);
  const toneColor = { accent: c.accent, success: c.success, warning: c.warning, danger: c.danger }[tone];
  const toneSoft = { accent: c.accentSoft, success: c.successSoft, warning: c.warningSoft, danger: c.dangerSoft }[tone];
  const cancel = current.buttons.find((b) => b.style === "cancel");
  // Two buttons sit side by side; three or more stack.
  const stacked = current.buttons.length > 2;

  return (
    <Modal transparent visible statusBarTranslucent animationType="none" onRequestClose={() => close(cancel ?? (current.buttons.length === 1 ? current.buttons[0] : undefined))}>
      <Animated.View style={[styles.scrim, { opacity: fade }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => cancel && close(cancel)} />
        <Animated.View
          style={[
            styles.card,
            { backgroundColor: c.surface, borderColor: c.border },
            elevation(c, 2),
            { transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }, { translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] },
          ]}
        >
          <View style={[styles.badge, { backgroundColor: toneSoft }]}>
            <MaterialCommunityIcons name={icon} size={30} color={toneColor} />
          </View>
          <T v="h2" center>{current.title}</T>
          {!!current.message && <T v="body" center color={c.textMuted} style={{ marginTop: space.sm }}>{current.message}</T>}
          <View style={[styles.actions, stacked && { flexDirection: "column" }]}>
            {current.buttons.map((b, i) => (
              <Button
                key={i}
                title={b.text}
                onPress={() => close(b)}
                variant={b.style === "cancel" ? "ghost" : b.style === "destructive" ? "danger" : "primary"}
                style={[stacked ? { alignSelf: "stretch" } : { flex: 1 }, b.style === "destructive" && { backgroundColor: c.danger }]}
                textColor={b.style === "destructive" ? "#fff" : undefined}
              />
            ))}
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: "rgba(3,10,24,0.62)", alignItems: "center", justifyContent: "center", padding: space.xl },
  card: { width: "100%", maxWidth: 380, borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, padding: space.xl, paddingTop: space.xxl, alignItems: "center" },
  badge: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", marginBottom: space.lg },
  actions: { flexDirection: "row", gap: space.sm, alignSelf: "stretch", marginTop: space.xl },
});
