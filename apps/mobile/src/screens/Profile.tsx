import React, { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Switch, View } from "react-native";
import { showAlert } from "../components/dialog";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { addDoc, collection, doc, onSnapshot, query, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useApp } from "../state/app";
import { Badge, Button, Card, Field, Header, T, Tap } from "../components/ui";
import { radius, space, useTheme } from "../theme";

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"];

function MenuRow({ icon, label, sub, onPress, right }: { icon: IconName; label: string; sub?: string; onPress?: () => void; right?: React.ReactNode }) {
  const { c } = useTheme();
  return (
    <Tap onPress={onPress} disabled={!onPress && !right} style={styles.row}>
      <View style={[styles.rowIcon, { backgroundColor: c.accentSoft }]}><MaterialCommunityIcons name={icon} size={20} color={c.accent} /></View>
      <View style={{ flex: 1 }}>
        <T v="h3">{label}</T>
        {sub && <T v="caption">{sub}</T>}
      </View>
      {right ?? (onPress && <MaterialCommunityIcons name="chevron-right" size={22} color={c.textFaint} />)}
    </Tap>
  );
}

function useDealerApp() {
  const { user } = useApp();
  const [app, setApp] = useState<any | null>(null);
  useEffect(() => {
    if (!db || !user) return;
    return onSnapshot(query(collection(db, "dealerApplications"), where("userId", "==", user.uid)), (s) => {
      const docs = s.docs.map((d) => ({ id: d.id, ...d.data() })) as any[];
      setApp(docs.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0))[0] ?? null);
    });
  }, [user]);
  return app;
}

export function ProfileScreen() {
  const { c, dark, toggle } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, profile, isDealer, orders, signOut, setTab, push, unread } = useApp();
  const prefs = { push: true, email: true, sms: true, ...(profile?.notify ?? {}) };
  const setPref = (k: keyof typeof prefs) => (v: boolean) => {
    if (db && user) updateDoc(doc(db, "users", user.uid), { notify: { ...prefs, [k]: v }, updatedAt: serverTimestamp() }).catch((e) => showAlert("Settings", e.message));
  };
  const dealerApp = useDealerApp();
  const name = profile?.displayName || user?.email?.split("@")[0] || "Customer";
  const dealerLine = isDealer ? "Approved · wholesale prices on" : dealerApp?.status === "pending" ? "Application under review" : dealerApp?.status === "rejected" ? "Application not approved" : "Apply for wholesale pricing";

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}>
      <LinearGradient colors={[c.heroFrom, c.heroTo]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, { paddingTop: insets.top + space.xl }]}>
        <View style={styles.avatar}><T v="h1" color="#fff">{name[0]?.toUpperCase()}</T></View>
        <T v="h1" color="#fff" style={{ marginTop: space.md, textTransform: "capitalize" }}>{name}</T>
        <T v="small" color="#C9DAF5">{user?.email}</T>
        <View style={{ marginTop: space.sm }}><Badge label={isDealer ? "Dealer" : "Customer"} tone={isDealer ? "success" : "accent"} /></View>
      </LinearGradient>

      <View style={{ paddingHorizontal: space.lg, marginTop: -space.xl, gap: space.md }}>
        <Card style={styles.stats}>
          {[
            [String(orders.length), "Orders"],
            [String(orders.filter((o) => o.status === "delivered").length), "Delivered"],
            [String(orders.filter((o) => ["confirmed", "processing", "shipped"].includes(o.status)).length), "Active"],
          ].map(([n, l]) => (
            <View key={l} style={{ flex: 1, alignItems: "center" }}>
              <T v="h1">{n}</T>
              <T v="caption">{l}</T>
            </View>
          ))}
        </Card>

        <Card style={{ paddingVertical: space.sm }}>
          <MenuRow icon="package-variant-closed" label="My orders" sub="Track, reorder" onPress={() => setTab("orders")} />
          <MenuRow icon="tools" label="Service requests" sub="Book or track a technician" onPress={() => setTab("service")} />
          <MenuRow icon="map-marker-outline" label="Saved address" sub={profile?.defaultAddress ? [profile.defaultAddress.line1, profile.defaultAddress.city].map((s) => s?.trim()).filter(Boolean).join(", ") : "Added at checkout"} />
          <MenuRow icon="storefront-outline" label="Dealer account" sub={dealerLine} onPress={isDealer ? undefined : () => push({ name: "dealer" })} />
          <MenuRow icon="cellphone-check" label="Mobile number" sub={profile?.phoneVerified ? `${profile.phone} · verified` : "Not verified — tap to verify with OTP"} onPress={() => push({ name: "verify" })} />
          <MenuRow icon="chat-question-outline" label="Help & support" sub="Chat with Aqua or our support team" onPress={() => push({ name: "support" })} />
          <MenuRow icon="bell-outline" label="Notifications" sub={unread ? `${unread} unread` : "Order updates inbox"} onPress={() => push({ name: "inbox" })} />
          <MenuRow icon="theme-light-dark" label="Dark mode" right={<Switch value={dark} onValueChange={toggle} trackColor={{ true: c.accent }} />} />
        </Card>

        <Card style={{ paddingVertical: space.sm }}>
          <T v="label" style={{ marginTop: space.sm }}>Order updates via</T>
          <MenuRow icon="cellphone-message" label="App notifications" right={<Switch value={prefs.push} onValueChange={setPref("push")} trackColor={{ true: c.accent }} />} />
          <MenuRow icon="email-outline" label="Email" sub={user?.email ?? undefined} right={<Switch value={prefs.email} onValueChange={setPref("email")} trackColor={{ true: c.accent }} />} />
          <MenuRow icon="message-text-outline" label="SMS" sub={profile?.phoneVerified ? profile.phone : "Uses your order's mobile number"} right={<Switch value={prefs.sms} onValueChange={setPref("sms")} trackColor={{ true: c.accent }} />} />
        </Card>

        <Button title="Sign out" icon="logout" variant="danger" onPress={() => showAlert("Sign out?", "Your cart stays saved on this device.", [{ text: "Cancel" }, { text: "Sign out", style: "destructive", onPress: signOut }])} />
        <T v="caption" center>AquaFlow · v1.0</T>
      </View>
    </ScrollView>
  );
}

export function DealerScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, profile, pop } = useApp();
  const existing = useDealerApp();
  const [f, setF] = useState({ business: "", phone: profile?.phone ?? "", gstin: "", address: "" });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((o) => ({ ...o, [k]: v }));

  const submit = async () => {
    if (!db || !user) return;
    if (!f.business.trim() || !/^[6-9]\d{9}$/.test(f.phone) || !f.address.trim()) return showAlert("Missing details", "Business name, 10-digit mobile and address are required.");
    setBusy(true);
    try {
      await addDoc(collection(db, "dealerApplications"), {
        userId: user.uid, email: user.email, businessName: f.business.trim(), phone: f.phone, gstin: f.gstin.trim().toUpperCase(),
        address: f.address.trim(), status: "pending", createdAt: serverTimestamp(),
      });
      showAlert("Submitted", "The admin team will review your application.");
    } catch (e: any) {
      showAlert("Couldn't submit", e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title="Dealer account" onBack={pop} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: insets.bottom + 40 }}>
        {existing?.status === "pending" ? (
          <Card style={{ alignItems: "center", gap: space.sm }}>
            <MaterialCommunityIcons name="timer-sand" size={40} color={c.warning} />
            <T v="h2" center>Under review</T>
            <T v="small" center>{existing.businessName} — we'll unlock wholesale pricing as soon as an admin approves it.</T>
          </Card>
        ) : (
          <>
            <View style={[styles.perks, { backgroundColor: c.accentSoft }]}>
              {["Wholesale prices on every product", "Bulk ordering in packs of 5", "Dedicated order history"].map((p) => (
                <View key={p} style={{ flexDirection: "row", gap: space.sm, alignItems: "center" }}>
                  <MaterialCommunityIcons name="check-circle" size={18} color={c.accent} />
                  <T v="body">{p}</T>
                </View>
              ))}
            </View>
            {existing?.status === "rejected" && <View style={{ marginTop: space.md }}><Badge label="Your previous application was not approved — you can reapply" tone="danger" /></View>}
            <Field label="Business name" icon="storefront-outline" value={f.business} onChangeText={set("business")} />
            <Field label="Business mobile" icon="phone-outline" value={f.phone} onChangeText={set("phone")} keyboardType="phone-pad" maxLength={10} />
            <Field label="GSTIN (optional)" icon="file-document-outline" value={f.gstin} onChangeText={set("gstin")} autoCapitalize="characters" />
            <Field label="Business address" icon="map-marker-outline" value={f.address} onChangeText={set("address")} multiline />
            <Button title="Submit application" loading={busy} onPress={submit} style={{ marginTop: space.xl }} />
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: "center", paddingBottom: space.xxl + space.xl, borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl },
  avatar: { width: 72, height: 72, borderRadius: 36, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "rgba(255,255,255,0.5)" },
  stats: { flexDirection: "row", paddingVertical: space.lg },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.md },
  rowIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  perks: { padding: space.lg, borderRadius: radius.lg, gap: space.sm },
});
