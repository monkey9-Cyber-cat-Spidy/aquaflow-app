import React, { useEffect, useRef, useState } from "react";
import { FlatList, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { showAlert } from "../components/dialog";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { httpsCallable } from "firebase/functions";
import { doc, updateDoc, writeBatch } from "firebase/firestore";
import { db, functions } from "../lib/firebase";
import { useApp } from "../state/app";
import { Button, Card, Chip, Empty, Field, Header, T, Tap } from "../components/ui";
import { font, radius, space, useTheme } from "../theme";

const ICON: Record<string, React.ComponentProps<typeof MaterialCommunityIcons>["name"]> = {
  confirmed: "check-circle-outline", processing: "package-variant-closed", shipped: "truck-fast-outline",
  delivered: "home-circle-outline", cancelled: "close-circle-outline",
};

function ago(ts: any) {
  const d: Date | null = ts?.toDate?.() ?? null;
  if (!d) return "now";
  const m = Math.round((Date.now() - d.getTime()) / 60000);
  if (m < 1) return "now";
  if (m < 60) return `${m}m ago`;
  if (m < 1440) return `${Math.round(m / 60)}h ago`;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export function InboxScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { inbox, user, pop, push, unread } = useApp();
  const open = (id: string, orderId?: string, read?: boolean, chatId?: string, serviceId?: string) => {
    if (db && user && !read) updateDoc(doc(db, "users", user.uid, "notifications", id), { read: true }).catch(() => {});
    if (chatId) push({ name: "support", chatId });
    else if (serviceId) push({ name: "serviceRequest", id: serviceId });
    else if (orderId) push({ name: "order", id: orderId });
  };
  const readAll = async () => {
    if (!db || !user) return;
    const b = writeBatch(db);
    inbox.filter((n) => !n.read).forEach((n) => b.update(doc(db!, "users", user.uid, "notifications", n.id), { read: true }));
    await b.commit().catch(() => {});
  };
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title="Notifications" onBack={pop} right={unread ? <Tap onPress={readAll}><T v="small" color={c.accent}>Read all</T></Tap> : undefined} />
      <FlatList
        data={inbox}
        keyExtractor={(n) => n.id}
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: insets.bottom + 40, gap: space.sm }}
        ListEmptyComponent={<Empty icon="bell-outline" title="No notifications yet" body="Order updates will appear here, and on your phone's notification bar." />}
        renderItem={({ item: n }) => (
          <Tap onPress={() => open(n.id, n.orderId, n.read, n.chatId, n.serviceId)} style={[styles.item, { backgroundColor: n.read ? c.surface : c.accentSoft, borderColor: c.border }]}>
            <View style={[styles.icon, { backgroundColor: c.surface }]}>
              <MaterialCommunityIcons name={ICON[n.status ?? ""] ?? "bell-outline"} size={20} color={c.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <T v="h3" style={{ flex: 1 }} numberOfLines={1}>{n.title}</T>
                <T v="caption">{ago(n.createdAt)}</T>
              </View>
              <T v="small" style={{ marginTop: 2 }}>{n.body}</T>
            </View>
            {!n.read && <View style={[styles.dot, { backgroundColor: c.accent }]} />}
          </Tap>
        )}
      />
    </View>
  );
}

/** Verify the mobile number (SMS) or email with a 6-digit OTP. */
export function VerifyScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { profile, user, pop } = useApp();
  const [channel, setChannel] = useState<"sms" | "email">("sms");
  const [phone, setPhone] = useState(profile?.phone ?? profile?.defaultAddress?.phone ?? "");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (!wait) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const send = async () => {
    if (!functions) return;
    if (channel === "sms" && !/^[6-9]\d{9}$/.test(phone)) return showAlert("Mobile number", "Enter a valid 10-digit mobile number.");
    setBusy(true);
    try {
      const r: any = await httpsCallable(functions, "sendOtp")({ channel, phone });
      setSentTo(r.data.sentTo);
      setCode("");
      setWait(45);
      setTimeout(() => input.current?.focus(), 300);
    } catch (e: any) {
      showAlert("Couldn't send code", e?.message ?? "Try again.");
    } finally {
      setBusy(false);
    }
  };

  const verify = async (value = code) => {
    if (!functions || value.length !== 6) return;
    setBusy(true);
    try {
      await httpsCallable(functions, "verifyOtp")({ code: value });
      showAlert("Verified", channel === "sms" ? "Your mobile number is verified." : "Your email is verified.");
      pop();
    } catch (e: any) {
      setCode("");
      showAlert("Verification failed", e?.message ?? "Try again.");
    } finally {
      setBusy(false);
    }
  };

  const done = channel === "sms" ? profile?.phoneVerified : profile?.emailVerified;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title="Verify account" onBack={pop} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: insets.bottom + 40 }}>
        <View style={[styles.hero, { backgroundColor: c.accentSoft }]}>
          <MaterialCommunityIcons name="shield-lock-outline" size={40} color={c.accent} />
          <T v="h2" center style={{ marginTop: space.sm }}>Secure your account</T>
          <T v="small" center>We'll send a one-time code. Verified numbers get SMS updates for every order.</T>
        </View>

        <View style={{ flexDirection: "row", gap: space.sm, marginTop: space.lg }}>
          <Chip label="SMS" icon="message-text-outline" active={channel === "sms"} onPress={() => { setChannel("sms"); setSentTo(null); }} />
          <Chip label="Email" icon="email-outline" active={channel === "email"} onPress={() => { setChannel("email"); setSentTo(null); }} />
        </View>

        {done && (
          <Card style={{ marginTop: space.md, flexDirection: "row", gap: space.sm, alignItems: "center" }}>
            <MaterialCommunityIcons name="check-decagram" size={22} color={c.success} />
            <T v="body" style={{ flex: 1 }}>{channel === "sms" ? `${profile?.phone} is verified` : `${user?.email} is verified`}</T>
          </Card>
        )}

        {!sentTo ? (
          <>
            {channel === "sms" ? (
              <Field label="Mobile number" icon="phone-outline" value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={10} placeholder="10-digit mobile" />
            ) : (
              <Field label="Email" icon="email-outline" value={user?.email ?? ""} editable={false} />
            )}
            <Button title="Send code" icon="send" loading={busy} onPress={send} style={{ marginTop: space.xl }} />
          </>
        ) : (
          <>
            <T v="body" center style={{ marginTop: space.xl }}>Enter the code sent to <T v="h3">{sentTo}</T></T>
            <Tap onPress={() => input.current?.focus()} style={styles.boxes}>
              {Array.from({ length: 6 }, (_, i) => (
                <View key={i} style={[styles.box, { borderColor: i === code.length ? c.accent : c.border, backgroundColor: c.surface }]}>
                  <T v="h1">{code[i] ?? ""}</T>
                </View>
              ))}
            </Tap>
            {/* Hidden input drives the six boxes; Android autofills SMS codes into it. */}
            <TextInput
              ref={input}
              value={code}
              onChangeText={(v) => {
                const d = v.replace(/\D/g, "").slice(0, 6);
                setCode(d);
                if (d.length === 6) verify(d);
              }}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="sms-otp"
              maxLength={6}
              style={{ position: "absolute", opacity: 0, height: 1, width: 1 }}
            />
            <Button title="Verify" loading={busy} disabled={code.length !== 6} onPress={() => verify()} style={{ marginTop: space.xl }} />
            <Tap onPress={send} disabled={wait > 0 || busy} style={{ alignSelf: "center", marginTop: space.lg }}>
              <T v="small" color={wait ? c.textFaint : c.accent} style={{ fontFamily: font.bold }}>{wait ? `Resend code in ${wait}s` : "Resend code"}</T>
            </Tap>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: "row", gap: space.md, padding: space.md, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, alignItems: "flex-start" },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  hero: { alignItems: "center", padding: space.xl, borderRadius: radius.xl, gap: 4 },
  boxes: { flexDirection: "row", justifyContent: "center", gap: space.sm, marginTop: space.lg },
  box: { width: 46, height: 56, borderRadius: radius.md, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
});
