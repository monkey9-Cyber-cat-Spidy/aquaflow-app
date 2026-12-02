import React, { useRef, useState } from "react";
import { Animated, Modal, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Product } from "../../../../packages/shared/src/index";
import { money } from "../../../../packages/shared/src/index";
import { categoryIcon, categoryLabel, productImage, statusLabel, statusSteps } from "../lib/catalogMeta";
import { useApp } from "../state/app";
import { elevation, font, radius, space, useTheme } from "../theme";
import { Badge, T, Tap } from "./ui";

/**
 * Product photo, or a branded placeholder when no verified photo exists yet.
 * Showing a placeholder is deliberate: a wrong stock photo is worse than none.
 */
export function ProductImage({ product, height, rounded = radius.md }: { product: Product; height: number; rounded?: number }) {
  const { c } = useTheme();
  const uri = productImage(product);
  const [failed, setFailed] = useState(false);
  if (uri && !failed) {
    return (
      <View style={{ height, borderRadius: rounded, overflow: "hidden", backgroundColor: "#FFFFFF" }}>
        <Image source={{ uri }} style={{ flex: 1 }} contentFit="contain" transition={200} onError={() => setFailed(true)} />
      </View>
    );
  }
  return (
    <LinearGradient colors={[c.surfaceAlt, c.accentSoft]} style={{ height, borderRadius: rounded, alignItems: "center", justifyContent: "center" }}>
      <MaterialCommunityIcons name={categoryIcon(product.category)} size={height * 0.36} color={c.accent} style={{ opacity: 0.75 }} />
    </LinearGradient>
  );
}

export function ProductCard({ product, width }: { product: Product; width: number }) {
  const { c } = useTheme();
  const { push, priceOf, addToCart, isDealer, cart } = useApp();
  const inCart = cart.find((l) => l.productId === product.id)?.quantity ?? 0;
  const out = product.stock <= 0;
  return (
    <Tap onPress={() => push({ name: "product", id: product.id })} style={[styles.card, { width, backgroundColor: c.surface, borderColor: c.border }, elevation(c)]}>
      <ProductImage product={product} height={Math.round((width - 20) * 0.78)} rounded={radius.md} />
      <T v="caption" style={{ marginTop: space.sm, letterSpacing: 0.3 }} numberOfLines={1}>{categoryLabel(product.category).toUpperCase()}</T>
      <T v="body" numberOfLines={2} color={c.text} style={{ marginTop: 2, minHeight: 40, fontFamily: font.bold }}>{product.name}</T>
      <View style={styles.cardFoot}>
        <View style={{ flex: 1 }}>
          <T v="h3">{money(priceOf(product))}</T>
          {isDealer ? (
            <T v="caption" style={{ textDecorationLine: "line-through" }}>{money(product.price)}</T>
          ) : (
            <T v="caption" color={product.stock > 10 ? c.success : c.warning}>{product.stock > 10 ? "In stock" : product.stock > 0 ? `${product.stock} left` : "Sold out"}</T>
          )}
        </View>
        <Tap
          disabled={out}
          onPress={() => addToCart(product.id)}
          hitSlop={6}
          style={[styles.add, { backgroundColor: inCart ? c.success : c.primary }]}
        >
          <MaterialCommunityIcons name={inCart ? "check" : "plus"} size={18} color="#fff" />
        </Tap>
      </View>
      {out && <View style={styles.outTag}><Badge label="Out of stock" tone="danger" /></View>}
    </Tap>
  );
}

/** Full-screen photo viewer; double-tap toggles 2.2× zoom. */
export function ImageLightbox({ product, visible, onClose }: { product: Product; visible: boolean; onClose: () => void }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const scale = useRef(new Animated.Value(1)).current;
  const zoomed = useRef(false);
  const lastTap = useRef(0);
  const onTap = () => {
    const now = Date.now();
    if (now - lastTap.current < 280) {
      zoomed.current = !zoomed.current;
      Animated.spring(scale, { toValue: zoomed.current ? 2.2 : 1, useNativeDriver: true }).start();
    }
    lastTap.current = now;
  };
  const uri = productImage(product);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: "rgba(4,10,20,0.96)", justifyContent: "center" }}>
        <Pressable onPress={onTap}>
          <Animated.View style={{ transform: [{ scale }] }}>
            {uri ? (
              <Image source={{ uri }} style={{ width, height: width }} contentFit="contain" />
            ) : (
              <View style={{ paddingHorizontal: 24 }}><ProductImage product={product} height={width - 48} /></View>
            )}
          </Animated.View>
        </Pressable>
        <T v="small" color="#B9C6DA" center style={{ marginTop: 24 }}>Double-tap to zoom</T>
        <Tap onPress={onClose} hitSlop={10} style={[styles.close, { top: insets.top + 12 }]}>
          <MaterialCommunityIcons name="close" size={24} color="#fff" />
        </Tap>
      </View>
    </Modal>
  );
}

/** Horizontal order-progress timeline used on Order Details. */
export function StatusTimeline({ status, history }: { status: string; history?: { status: string; at?: any }[] }) {
  const { c } = useTheme();
  if (status === "cancelled") return <Badge label="Cancelled" tone="danger" />;
  if (status === "pending_payment") return <Badge label="Awaiting payment" tone="warning" />;
  const idx = statusSteps.indexOf(status as (typeof statusSteps)[number]);
  const when = (s: string) => {
    const at = history?.find((h) => h.status === s)?.at;
    const d = at?.toDate ? at.toDate() : at ? new Date(at) : null;
    return d ? d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "";
  };
  return (
    <View>
      {statusSteps.map((s, i) => {
        const done = i <= idx;
        const icon = (["check-circle", "package-variant-closed", "truck-delivery", "home-circle"] as const)[i];
        return (
          <View key={s} style={{ flexDirection: "row", gap: space.md }}>
            <View style={{ alignItems: "center" }}>
              <View style={[styles.node, { backgroundColor: done ? c.accent : c.surfaceAlt, borderColor: done ? c.accent : c.border }]}>
                <MaterialCommunityIcons name={icon} size={16} color={done ? "#fff" : c.textFaint} />
              </View>
              {i < statusSteps.length - 1 && <View style={[styles.rail, { backgroundColor: i < idx ? c.accent : c.border }]} />}
            </View>
            <View style={{ flex: 1, paddingTop: 5, paddingBottom: space.lg }}>
              <T v="h3" color={done ? c.text : c.textFaint}>{statusLabel[s]}</T>
              {!!when(s) && <T v="caption">{when(s)}</T>}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 10, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
  cardFoot: { flexDirection: "row", alignItems: "center", marginTop: space.sm },
  add: { width: 32, height: 32, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  outTag: { position: "absolute", top: 18, left: 18 },
  close: { position: "absolute", right: 18, width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center" },
  node: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", borderWidth: 1.5 },
  rail: { width: 2, flex: 1, minHeight: 18, marginVertical: 2 },
});

