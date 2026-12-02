import React, { useState } from "react";
import { httpsCallable } from "firebase/functions";
import { functions } from "../lib/firebase";
import { useCancellationPolicy } from "../lib/policy";
import { policyLines, quoteCancellation } from "../../../../packages/shared/src/policy";
import { confirm, showAlert } from "../components/dialog";
import { FlatList, ScrollView, StyleSheet, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { money } from "../../../../packages/shared/src/index";
import { statusLabel } from "../lib/catalogMeta";
import { useApp, type Order } from "../state/app";
import { Badge, Button, Card, Divider, Empty, Header, Row, T, Tap } from "../components/ui";
import { shareInvoice } from "../lib/invoice";
import { ProductImage, StatusTimeline } from "../components/product";
import { space, useTheme } from "../theme";

const tone = (s: string) =>
  (({ delivered: "success", cancelled: "danger", pending_payment: "warning", shipped: "accent", processing: "accent", confirmed: "accent" }) as const)[
    s as "delivered"
  ] ?? "muted";

const when = (o: Order) => {
  const d = o.createdAt?.toDate?.();
  return d ? d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Just now";
};

export function OrdersScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { orders, push, setTab } = useApp();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title="My Orders" />
      <FlatList
        data={orders}
        keyExtractor={(o) => o.id}
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: insets.bottom + 120, gap: space.md }}
        ListEmptyComponent={<Empty icon="package-variant" title="No orders yet" body="Your purchases will show up here with live tracking." action="Browse products" onAction={() => setTab("shop")} />}
        renderItem={({ item: o }) => (
          <Card onPress={() => push({ name: "order", id: o.id })}>
            <View style={styles.head}>
              <View style={{ flex: 1 }}>
                <T v="h3">Order #{o.id.slice(0, 8).toUpperCase()}</T>
                <T v="caption">{when(o)} · {o.items?.length ?? 0} item{o.items?.length === 1 ? "" : "s"}</T>
              </View>
              <Badge label={statusLabel[o.status] ?? o.status} tone={tone(o.status)} />
            </View>
            <Divider />
            <View style={styles.head}>
              <T v="small" style={{ flex: 1 }} numberOfLines={1}>{o.items?.map((i: any) => i.name).join(", ")}</T>
              <T v="h3">{money(o.total ?? 0)}</T>
              <MaterialCommunityIcons name="chevron-right" size={20} color={c.textFaint} />
            </View>
          </Card>
        )}
      />
    </View>
  );
}

export function OrderDetailScreen({ id }: { id: string }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { orders, pop, productById, addToCart, push } = useApp();
  const o = orders.find((x) => x.id === id);
  const [cancelling, setCancelling] = useState(false);
  const [showPolicy, setShowPolicy] = useState(false);
  const [invoicing, setInvoicing] = useState(false);
  const policy = useCancellationPolicy();
  if (!o) return <View style={{ flex: 1, backgroundColor: c.bg }}><Header title="Order" onBack={pop} /><Empty icon="timer-sand" title="Loading order…" /></View>;
  const history = [
    { status: "confirmed", at: o.paidAt ?? o.createdAt },
    { status: "processing", at: o.processingAt },
    { status: "shipped", at: o.shippedAt },
    { status: "delivered", at: o.deliveredAt },
  ];
  const reorder = () => {
    o.items?.forEach((i: any) => productById(i.productId) && addToCart(i.productId, i.quantity));
    push({ name: "cart" });
  };
  const quote = quoteCancellation(policy, {
    status: o.status, total: Number(o.total), paymentStatus: o.paymentStatus, razorpayPaymentId: o.razorpayPaymentId, createdAtMs: o.createdAt?.toMillis?.(),
  });
  const doCancel = async (reason: string) => {
    if (!functions) return;
    setCancelling(true);
    try {
      const r: any = await httpsCallable(functions, "cancelOrder")({ orderId: o.id, reason });
      showAlert(
        "Order cancelled",
        r.data?.refunded
          ? `Your refund of ${money(r.data.refund)} has been started${r.data.fee ? ` (after a ${money(r.data.fee)} cancellation fee)` : ""}. It reaches your account in 5–7 working days.`
          : "Your order has been cancelled.",
        undefined,
        { tone: "success", icon: "check-circle-outline" },
      );
    } catch (e: any) {
      showAlert("Couldn't cancel", e?.message ?? "Please try again.");
    } finally {
      setCancelling(false);
    }
  };
  // Step 2: confirm with the exact refund the policy gives.
  const confirmCancel = (reason: string) =>
    confirm(
      "Cancel this order?",
      quote.paidOnline
        ? quote.fee
          ? `A ${policy.feePercent}% cancellation fee of ${money(quote.fee)} applies because the order is already packed. We'll refund ${money(quote.refund)} to your original payment method within 5–7 working days.`
          : `We'll refund the full ${money(quote.refund)} to your original payment method within 5–7 working days.`
        : o.paymentStatus === "paid"
          ? "Your order will be cancelled. Our team will contact you about returning your payment."
          : "Your order will be cancelled. Nothing will be charged.",
      "Cancel order",
      () => doCancel(reason),
      { icon: "package-variant-remove" },
    );
  // Step 1: ask why (helps the team, and the dialog doubles as a speed bump).
  const cancel = () =>
    showAlert("Why are you cancelling?", "Pick a reason. Your order isn't cancelled yet.", [
      ...["Ordered by mistake", "Found a better price", "Delivery takes too long", "Changed my mind"].map((reason) => ({ text: reason, onPress: () => confirmCancel(reason) })),
      { text: "Keep my order", style: "cancel" as const },
    ], { icon: "help-circle-outline", tone: "warning" });
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title="Order Details" subtitle={`#${o.id.slice(0, 8).toUpperCase()}`} onBack={pop} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: insets.bottom + 40, gap: space.md }}>
        <Card>
          <View style={styles.head}>
            <T v="label" style={{ flex: 1 }}>Order status</T>
            <Badge label={o.paymentStatus === "paid" ? "Paid" : o.paymentMethod === "cod" ? "Cash on delivery" : String(o.paymentStatus)} tone={o.paymentStatus === "paid" ? "success" : "muted"} />
          </View>
          <View style={{ marginTop: space.lg }}><StatusTimeline status={o.status} history={history} /></View>
        </Card>
        <Card>
          <T v="label">Items</T>
          {o.items?.map((i: any) => {
            const p = productById(i.productId);
            return (
              <Tap key={i.productId} onPress={() => p && push({ name: "product", id: p.id })} style={styles.item}>
                <View style={{ width: 54 }}>{p ? <ProductImage product={p} height={54} /> : null}</View>
                <View style={{ flex: 1 }}>
                  <T v="h3" numberOfLines={2}>{i.name}</T>
                  <T v="small">{money(i.unitPrice)} × {i.quantity}</T>
                </View>
                <T v="h3">{money(i.unitPrice * i.quantity)}</T>
              </Tap>
            );
          })}
          <Divider />
          <Row label="Subtotal" value={money(o.subtotal ?? o.total)} />
          {!!o.tierDiscount && <Row label={`${o.tier?.name ?? "Volume"} tier (−${o.tier?.pct ?? ""}%)`} value={`−${money(o.tierDiscount)}`} />}
          <Row label="Delivery" value={o.shipping ? money(o.shipping) : "Free"} />
          <Row label="Total" value={money(o.total)} strong />
        </Card>
        <Card>
          <T v="label">Delivery address</T>
          <T v="h3" style={{ marginTop: 6 }}>{o.address?.name} · {o.address?.phone}</T>
          <T v="small">{[o.address?.line1, o.address?.line2, o.address?.city, o.address?.state, o.address?.pincode].map((s) => s?.trim()).filter(Boolean).join(", ")}</T>
        </Card>
        {o.status === "cancelled" && (
          <Card>
            <View style={styles.head}>
              <MaterialCommunityIcons name="close-circle-outline" size={22} color={c.danger} />
              <View style={{ flex: 1 }}>
                <T v="h3">Order cancelled</T>
                <T v="small">
                  {o.paymentStatus === "refunded"
                    ? `Refund of ${money(o.refundAmount ?? o.total)} started${o.cancellationFee ? ` (${money(o.cancellationFee)} fee)` : ""} · 5–7 working days`
                    : o.paymentStatus === "paid" ? "Our team will contact you about returning your payment." : "Nothing was charged for this order."}
                  {o.cancelReason ? `
Reason: ${o.cancelReason}` : ""}
                </T>
              </View>
            </View>
          </Card>
        )}
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <Button title="Get help" icon="chat-question-outline" variant="ghost" onPress={() => push({ name: "support", orderId: o.id })} style={{ flex: 1 }} />
          <Button title="Buy again" icon="refresh" variant="ghost" onPress={reorder} style={{ flex: 1 }} />
        </View>
        {o.role === "dealer" && o.status !== "cancelled" && (
          <Button title="GST invoice (PDF)" icon="file-document-outline" variant="ghost" loading={invoicing}
            onPress={async () => { setInvoicing(true); try { await shareInvoice(o); } catch (e: any) { console.warn("invoice", e?.message); } finally { setInvoicing(false); } }} />
        )}
        {quote.allowed && <Button title="Cancel order" icon="close-circle-outline" variant="danger" loading={cancelling} onPress={cancel} />}
        <Card>
          <Tap onPress={() => setShowPolicy((v) => !v)} style={styles.head}>
            <MaterialCommunityIcons name="shield-check-outline" size={20} color={c.accent} />
            <T v="h3" style={{ flex: 1 }}>Cancellation & returns policy</T>
            <MaterialCommunityIcons name={showPolicy ? "chevron-up" : "chevron-down"} size={22} color={c.textFaint} />
          </Tap>
          {!quote.allowed && o.status !== "cancelled" && quote.reason && (
            <T v="small" color={c.warning} style={{ marginTop: space.sm }}>{quote.reason}</T>
          )}
          {showPolicy && (
            <View style={{ marginTop: space.md, gap: space.sm }}>
              {policyLines(policy).map((line) => (
                <View key={line} style={{ flexDirection: "row", gap: space.sm }}>
                  <MaterialCommunityIcons name="circle-small" size={20} color={c.textMuted} />
                  <T v="small" style={{ flex: 1 }}>{line}</T>
                </View>
              ))}
            </View>
          )}
        </Card>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: space.sm },
  item: { flexDirection: "row", alignItems: "center", gap: space.md, marginTop: space.md },
});
