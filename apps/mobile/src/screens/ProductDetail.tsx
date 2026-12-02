import React, { useState } from "react";
import { ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { money } from "../../../../packages/shared/src/index";
import { categoryLabel, highlights } from "../lib/catalogMeta";
import { MAX_LINE_QTY, useApp } from "../state/app";
import { Badge, Button, Empty, Header, QtyStepper, SectionTitle, T, Tap } from "../components/ui";
import { ImageLightbox, ProductCard, ProductImage } from "../components/product";
import { CartButton } from "./Shop";
import { radius, space, useTheme } from "../theme";

export function ProductScreen({ id }: { id: string }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { productById, products, priceOf, isDealer, packSize, addToCart, pop, push } = useApp();
  const p = productById(id);
  const [qty, setQty] = useState(packSize);
  const [zoom, setZoom] = useState(false);
  if (!p) return <View style={{ flex: 1, backgroundColor: c.bg }}><Header title="Product" onBack={pop} /><Empty icon="package-variant" title="Product unavailable" /></View>;

  const max = Math.min(MAX_LINE_QTY, p.stock);
  const related = products.filter((x) => x.category === p.category && x.id !== p.id).slice(0, 4);
  const cardW = (width - space.lg * 2 - space.md) / 2;
  const saving = isDealer ? Math.round(((p.price - p.dealerPrice) / p.price) * 100) : 0;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title={categoryLabel(p.category)} onBack={pop} right={<CartButton />} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 140 }}>
        <Tap onPress={() => setZoom(true)}>
          <ProductImage product={p} height={width - space.lg * 2} rounded={radius.xl} />
          <View style={[styles.zoomHint, { backgroundColor: c.surface }]}>
            <MaterialCommunityIcons name="magnify-plus-outline" size={16} color={c.text} />
          </View>
        </Tap>

        <View style={{ flexDirection: "row", gap: space.sm, marginTop: space.lg }}>
          <Badge label={p.stock > 10 ? "In stock" : p.stock > 0 ? `Only ${p.stock} left` : "Out of stock"} tone={p.stock > 10 ? "success" : p.stock > 0 ? "warning" : "danger"} />
          <Badge label={`SKU ${p.sku}`} tone="muted" />
        </View>
        <T v="h1" style={{ marginTop: space.sm }}>{p.name}</T>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: space.sm, marginTop: space.sm }}>
          <T v="display">{money(priceOf(p))}</T>
          {isDealer && <T v="body" color={c.textFaint} style={{ textDecorationLine: "line-through" }}>{money(p.price)}</T>}
          {isDealer && <Badge label={`Dealer −${saving}%`} tone="success" />}
        </View>
        <T v="caption">Inclusive of all taxes · Free delivery</T>

        <View style={styles.chips}>
          {highlights(p).map((h) => (
            <View key={h.label} style={[styles.spec, { backgroundColor: c.surface, borderColor: c.border }]}>
              <MaterialCommunityIcons name={h.icon} size={18} color={c.accent} />
              <T v="small" color={c.text}>{h.label}</T>
            </View>
          ))}
        </View>

        <SectionTitle title="About this product" />
        <T v="body" color={c.textMuted}>{p.description}</T>

        {isDealer && (
          <View style={[styles.note, { backgroundColor: c.accentSoft }]}>
            <MaterialCommunityIcons name="package-variant-closed" size={20} color={c.accent} />
            <T v="small" color={c.text} style={{ flex: 1 }}>Bulk ordering: quantities step in packs of {packSize}, up to {MAX_LINE_QTY} per line.</T>
          </View>
        )}

        {related.length > 0 && (
          <>
            <SectionTitle title="You may also like" />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md }}>
              {related.map((r) => <ProductCard key={r.id} product={r} width={cardW} />)}
            </View>
          </>
        )}
      </ScrollView>

      <View style={[styles.bar, { backgroundColor: c.surface, borderColor: c.border, paddingBottom: insets.bottom + space.md }]}>
        <QtyStepper value={qty} step={packSize} max={max} onChange={(n) => setQty(Math.max(packSize, Math.min(max, n)))} />
        <Button
          title={p.stock ? "Add to cart" : "Out of stock"}
          icon="cart-plus"
          disabled={!p.stock}
          onPress={() => {
            addToCart(p.id, qty);
            push({ name: "cart" });
          }}
          style={{ flex: 1 }}
        />
      </View>
      <ImageLightbox product={p} visible={zoom} onClose={() => setZoom(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  zoomHint: { position: "absolute", right: 12, bottom: 12, width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm, marginTop: space.lg },
  spec: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 9, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
  note: { flexDirection: "row", gap: space.sm, alignItems: "center", padding: space.md, borderRadius: radius.md, marginTop: space.lg },
  bar: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth },
});
