import React, { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { confirm, showAlert } from "../components/dialog";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { addDoc, collection, doc, onSnapshot, query, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useApp } from "../state/app";
import { Badge, Button, Card, Chip, Divider, Empty, Field, Header, Row, SectionTitle, T, Tap } from "../components/ui";
import { radius, space, useTheme } from "../theme";

const TYPES = [
  { key: "installation", label: "Installation", icon: "wrench-outline" },
  { key: "maintenance", label: "Servicing", icon: "water-check-outline" },
  { key: "repair", label: "Repair", icon: "tools" },
] as const;
const SLOTS = ["9 AM – 12 PM", "12 PM – 3 PM", "3 PM – 6 PM"];
const STATUS: Record<string, { label: string; tone: "warning" | "accent" | "success" | "danger" }> = {
  open: { label: "Requested", tone: "warning" },
  assigned: { label: "Technician assigned", tone: "accent" },
  completed: { label: "Completed", tone: "success" },
  cancelled: { label: "Cancelled", tone: "danger" },
};
const fmtDate = (iso?: string) => (iso ? new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }) : "—");
const fmtStamp = (t: any) => {
  const d = t?.toDate?.();
  return d ? d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";
};

/** Next 7 days as selectable chips (avoids a free-text date field). */
function nextDays() {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i + 1);
    return { iso: d.toISOString().slice(0, 10), label: d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric" }) };
  });
}

export function ServiceScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, profile, orders, push } = useApp();
  const days = useMemo(nextDays, []);
  const owned = useMemo(() => Array.from(new Set(orders.flatMap((o) => o.items?.map((i: any) => i.name) ?? []))).slice(0, 6), [orders]);
  const addr = profile?.defaultAddress;
  const [type, setType] = useState<(typeof TYPES)[number]["key"]>("maintenance");
  const [date, setDate] = useState(days[0].iso);
  const [slot, setSlot] = useState(SLOTS[0]);
  const [product, setProduct] = useState("");
  const [name, setName] = useState(addr?.name ?? profile?.displayName ?? "");
  const [phone, setPhone] = useState(addr?.phone ?? profile?.phone ?? "");
  const [address, setAddress] = useState(addr ? [addr.line1, addr.line2, addr.city, addr.pincode].map((s) => s?.trim()).filter(Boolean).join(", ") : "");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [mine, setMine] = useState<any[]>([]);

  useEffect(() => {
    if (!db || !user) return;
    return onSnapshot(query(collection(db, "serviceRequests"), where("userId", "==", user.uid)), (s) =>
      setMine(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a: any, b: any) => (b.createdAt?.seconds ?? 9e9) - (a.createdAt?.seconds ?? 9e9))),
    );
  }, [user]);

  const submit = async () => {
    if (!db || !user) return;
    if (!name.trim() || !/^[6-9]\d{9}$/.test(phone) || !address.trim()) return showAlert("Missing details", "Name, a 10-digit mobile number and address are required.");
    setBusy(true);
    try {
      await addDoc(collection(db, "serviceRequests"), {
        userId: user.uid, name: name.trim(), phone, address: address.trim(), product: product.trim() || "Not specified",
        serviceType: type, preferredDate: date, preferredSlot: slot, notes: notes.trim(), status: "open", createdAt: serverTimestamp(),
      });
      setNotes("");
      showAlert("Booked", "Our service desk will confirm your technician visit shortly.");
    } catch (e: any) {
      showAlert("Couldn't book", e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title="Book a Service" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: insets.bottom + 120 }}>
        <View style={{ flexDirection: "row", gap: space.md }}>
          {TYPES.map((t) => (
            <Tap key={t.key} onPress={() => setType(t.key)} style={[styles.type, { backgroundColor: type === t.key ? c.primary : c.surface, borderColor: type === t.key ? c.primary : c.border }]}>
              <MaterialCommunityIcons name={t.icon} size={24} color={type === t.key ? "#fff" : c.accent} />
              <T v="small" color={type === t.key ? "#fff" : c.text}>{t.label}</T>
            </Tap>
          ))}
        </View>

        <SectionTitle title="Pick a date" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          {days.map((d) => <Chip key={d.iso} label={d.label} active={date === d.iso} onPress={() => setDate(d.iso)} />)}
        </ScrollView>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm, marginTop: space.md }}>
          {SLOTS.map((s) => <Chip key={s} label={s} icon="clock-outline" active={slot === s} onPress={() => setSlot(s)} />)}
        </View>

        <SectionTitle title="Details" />
        {owned.length > 0 && (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            {owned.map((n) => <Chip key={n} label={n} active={product === n} onPress={() => setProduct(n)} />)}
          </View>
        )}
        <Field label="Product" icon="water-outline" value={product} onChangeText={setProduct} placeholder="e.g. AquaPure RO+UV 8L" />
        <Field label="Name" icon="account-outline" value={name} onChangeText={setName} />
        <Field label="Mobile" icon="phone-outline" value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={10} />
        <Field label="Address" icon="map-marker-outline" value={address} onChangeText={setAddress} multiline />
        <Field label="Describe the issue (optional)" icon="text" value={notes} onChangeText={setNotes} multiline />
        <Button title="Confirm booking" icon="calendar-check" loading={busy} onPress={submit} style={{ marginTop: space.xl }} />

        {mine.length > 0 && <SectionTitle title="My requests" />}
        <View style={{ gap: space.md }}>
          {mine.map((r) => (
            <Card key={r.id} onPress={() => push({ name: "serviceRequest", id: r.id })} style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
              <View style={[styles.icon, { backgroundColor: c.accentSoft }]}>
                <MaterialCommunityIcons name={TYPES.find((t) => t.key === r.serviceType)?.icon ?? "tools"} size={20} color={c.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <T v="h3" style={{ textTransform: "capitalize" }}>{r.serviceType} · {r.product}</T>
                <T v="caption">{r.preferredDate}{r.preferredSlot ? ` · ${r.preferredSlot}` : ""}</T>
              </View>
              <Badge label={STATUS[r.status]?.label ?? r.status} tone={STATUS[r.status]?.tone ?? "warning"} />
              <MaterialCommunityIcons name="chevron-right" size={20} color={c.textFaint} />
            </Card>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

/** One service request: live status, visit details, help and cancel. */
export function ServiceRequestScreen({ id }: { id: string }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { pop, push } = useApp();
  const [r, setR] = useState<any | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!db) return;
    return onSnapshot(doc(db, "serviceRequests", id), (d) => setR(d.exists() ? { id: d.id, ...d.data() } : null), () => setR(null));
  }, [id]);

  const header = <Header title="Service request" subtitle={`#${id.slice(0, 8).toUpperCase()}`} onBack={pop} />;
  if (r === undefined) return <View style={{ flex: 1, backgroundColor: c.bg }}>{header}<Empty icon="timer-sand" title="Loading request…" /></View>;
  if (r === null) return <View style={{ flex: 1, backgroundColor: c.bg }}>{header}<Empty icon="file-question-outline" title="Request not found" /></View>;

  const type = TYPES.find((t) => t.key === r.serviceType);
  const cancelled = r.status === "cancelled";
  const steps = [
    { key: "open", label: "Request received", icon: "clipboard-check-outline", at: r.createdAt },
    { key: "assigned", label: "Technician assigned", icon: "account-hard-hat", at: r.assignedAt },
    { key: "completed", label: "Visit completed", icon: "check-decagram", at: r.completedAt },
  ] as const;
  const idx = Math.max(0, steps.findIndex((s) => s.key === r.status));
  const canCancel = r.status === "open" || r.status === "assigned";

  const cancel = () =>
    confirm(
      "Cancel this visit?",
      `Your ${type?.label.toLowerCase() ?? "service"} visit on ${fmtDate(r.preferredDate)} will be cancelled. You can book again anytime.`,
      "Cancel visit",
      async () => {
        if (!db) return;
        setBusy(true);
        try {
          await updateDoc(doc(db, "serviceRequests", id), { status: "cancelled", cancelledBy: "customer", cancelledAt: serverTimestamp(), updatedAt: serverTimestamp() });
          showAlert("Visit cancelled", "We've let our service desk know.", undefined, { tone: "success", icon: "check-circle-outline" });
        } catch (e: any) {
          showAlert("Couldn't cancel", e?.message ?? "Please try again.");
        } finally {
          setBusy(false);
        }
      },
      { icon: "calendar-remove" },
    );

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {header}
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: insets.bottom + 40, gap: space.md }}>
        <Card style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          <View style={[styles.icon, { width: 48, height: 48, backgroundColor: c.accentSoft }]}>
            <MaterialCommunityIcons name={type?.icon ?? "tools"} size={24} color={c.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <T v="h3">{type?.label ?? r.serviceType}</T>
            <T v="small" numberOfLines={2}>{r.product}</T>
          </View>
          <Badge label={STATUS[r.status]?.label ?? r.status} tone={STATUS[r.status]?.tone ?? "warning"} />
        </Card>

        <Card>
          <T v="label">Status</T>
          {cancelled ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, marginTop: space.md }}>
              <MaterialCommunityIcons name="close-circle-outline" size={22} color={c.danger} />
              <T v="body" style={{ flex: 1 }}>
                Cancelled{r.cancelledBy === "customer" ? " by you" : " by our service desk"}{fmtStamp(r.cancelledAt) ? ` · ${fmtStamp(r.cancelledAt)}` : ""}
              </T>
            </View>
          ) : (
            <View style={{ marginTop: space.lg }}>
              {steps.map((s, i) => {
                const done = i <= idx;
                return (
                  <View key={s.key} style={{ flexDirection: "row", gap: space.md }}>
                    <View style={{ alignItems: "center" }}>
                      <View style={[styles.node, { backgroundColor: done ? c.accent : c.surfaceAlt, borderColor: done ? c.accent : c.border }]}>
                        <MaterialCommunityIcons name={s.icon} size={16} color={done ? "#fff" : c.textFaint} />
                      </View>
                      {i < steps.length - 1 && <View style={[styles.rail, { backgroundColor: i < idx ? c.accent : c.border }]} />}
                    </View>
                    <View style={{ flex: 1, paddingTop: 5, paddingBottom: space.lg }}>
                      <T v="h3" color={done ? c.text : c.textFaint}>{s.label}</T>
                      {done && !!fmtStamp(s.at) && <T v="caption">{fmtStamp(s.at)}</T>}
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </Card>

        <Card>
          <T v="label">Visit details</T>
          <View style={{ marginTop: space.sm }}>
            <Row label="Date" value={fmtDate(r.preferredDate)} />
            <Row label="Time slot" value={r.preferredSlot || "—"} />
            {!!r.technicianName && <Row label="Technician" value={r.technicianName} />}
            {!!r.technicianPhone && <Row label="Technician phone" value={r.technicianPhone} />}
            <Row label="Booked on" value={fmtStamp(r.createdAt) || "—"} />
          </View>
          <Divider />
          <T v="h3">{r.name} · {r.phone}</T>
          <T v="small">{r.address}</T>
          {!!r.notes && (
            <>
              <Divider />
              <T v="label">Issue described</T>
              <T v="small" style={{ marginTop: 4 }}>{r.notes}</T>
            </>
          )}
        </Card>

        <Button title="Get help with this visit" icon="chat-question-outline" variant="ghost" onPress={() => push({ name: "support" })} />
        {canCancel && <Button title="Cancel visit" icon="calendar-remove" variant="danger" loading={busy} onPress={cancel} />}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  type: { flex: 1, alignItems: "center", gap: 6, paddingVertical: space.lg, borderRadius: radius.lg, borderWidth: 1 },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  node: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  rail: { width: 2, flex: 1, minHeight: 18, marginVertical: 2 },
});
