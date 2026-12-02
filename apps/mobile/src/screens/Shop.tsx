import React, { useEffect, useMemo, useRef, useState } from "react";
import { FlatList, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { categories, categoryLabel } from "../lib/catalogMeta";
import { useApp } from "../state/app";
import { Chip, Empty, Field, Header, IconButton, SectionTitle, T, Tap } from "../components/ui";
import { ProductCard } from "../components/product";
import { elevation, font, radius, space, useTheme } from "../theme";
import type { Product } from "../../../../packages/shared/src/index";

const PAD = space.lg;

function useGrid() {
  const { width } = useWindowDimensions();
  return (width - PAD * 2 - space.md) / 2;
}

export function CartButton() {
  const { cartCount, push } = useApp();
  return <IconButton icon="cart-outline" badge={cartCount} onPress={() => push({ name: "cart" })} />;
}

const SLIDES = [
  { kicker: "Pure water. Better living.", title: "RO + UV purifiers for every home", cta: "Shop purifiers", icon: "water-outline", go: "purifiers", colors: null },
  { kicker: "Doorstep service", title: "Book a certified technician in 2 taps", cta: "Book service", icon: "tools", go: "service", colors: ["#0E4D3F", "#14915F"] },
  { kicker: "Keep it fresh", title: "Filters & cartridges, delivered free", cta: "Shop filters", icon: "filter-variant", go: "filters", colors: ["#3A1F78", "#6B4BF0"] },
] as const;

const PERKS = [
  { icon: "truck-fast-outline", label: "Free delivery" },
  { icon: "shield-check-outline", label: "Genuine parts" },
  { icon: "wrench-clock", label: "Installation help" },
] as const;

const SHORT: Record<string, string> = { purifiers: "Purifiers", dispensers: "Dispensers", filters: "Filters", pumps: "Pumps", spares: "Spares" };

function HeroCarousel() {
  const { c } = useTheme();
  const { push, setTab, isDealer } = useApp();
  const { width } = useWindowDimensions();
  const w = width - PAD * 2;
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => {
      setI((n) => {
        const next = (n + 1) % SLIDES.length;
        ref.current?.scrollTo({ x: next * w, animated: true });
        return next;
      });
    }, 4500);
    return () => clearInterval(t);
  }, [w]);
  return (
    <View style={{ marginTop: space.lg }}>
      <ScrollView
        ref={ref}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setI(Math.round(e.nativeEvent.contentOffset.x / w))}
        style={{ borderRadius: radius.xl }}
      >
        {SLIDES.map((s, k) => (
          <LinearGradient
            key={s.title}
            colors={s.colors ? [s.colors[0], s.colors[1]] : [c.heroFrom, c.heroTo]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.hero, { width: w }]}
          >
            <View style={{ paddingRight: 72 }}>
              <T v="label" color="rgba(255,255,255,0.72)">{k === 0 && isDealer ? "Dealer pricing active" : s.kicker}</T>
              <T v="h2" color="#fff" style={{ marginTop: 6 }}>{s.title}</T>
              <Tap onPress={() => (s.go === "service" ? setTab("service") : push({ name: "category", category: s.go }))} style={styles.heroBtn}>
                <T v="small" color="#0B1B33" style={{ fontFamily: font.bold }}>{s.cta}</T>
                <MaterialCommunityIcons name="arrow-right" size={15} color="#0B1B33" />
              </Tap>
            </View>
            <View style={styles.heroArt}>
              <MaterialCommunityIcons name={s.icon} size={64} color="#fff" />
            </View>
          </LinearGradient>
        ))}
      </ScrollView>
      <View style={styles.dots}>
        {SLIDES.map((s, k) => (
          <View key={s.title} style={[styles.dot, { backgroundColor: k === i ? c.accent : c.border, width: k === i ? 18 : 6 }]} />
        ))}
      </View>
    </View>
  );
}

function Rail({ title, items, onAll }: { title: string; items: Product[]; onAll: () => void }) {
  if (!items.length) return null;
  return (
    <>
      <SectionTitle title={title} action="View all" onAction={onAll} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -PAD }} contentContainerStyle={{ paddingHorizontal: PAD, gap: space.md, paddingBottom: 4 }}>
        {items.map((p) => <ProductCard key={p.id} product={p} width={158} />)}
      </ScrollView>
    </>
  );
}

export function HomeScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { profile, user, products, push, setTab, orders, unread } = useApp();
  const first = (profile?.displayName || user?.email || "there").split(/[\s@]/)[0];
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const addr = profile?.defaultAddress;
  const purifiers = useMemo(() => products.filter((p) => p.category === "purifiers").slice(0, 8), [products]);
  const essentials = useMemo(() => products.filter((p) => p.category === "filters" || p.category === "spares").slice(0, 8), [products]);
  const active = orders.find((o) => ["confirmed", "processing", "shipped"].includes(o.status));
  const tileW = (width - PAD * 2 - space.sm * 4) / 5;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ paddingTop: insets.top + space.sm, paddingHorizontal: PAD, paddingBottom: 130 }}>
      <View style={styles.topRow}>
        <View style={[styles.avatar, { backgroundColor: c.accentSoft }]}>
          <T v="h3" color={c.accent}>{first[0]?.toUpperCase()}</T>
        </View>
        <View style={{ flex: 1 }}>
          <T v="caption">{greet}</T>
          <T v="h2" numberOfLines={1} style={{ textTransform: "capitalize" }}>{first}</T>
        </View>
        <IconButton icon="bell-outline" badge={unread} onPress={() => push({ name: "inbox" })} />
        <CartButton />
      </View>

      {profile && !profile.phoneVerified && (
        <Tap onPress={() => push({ name: "verify" })} style={[styles.verify, { backgroundColor: c.warningSoft }]}>
          <MaterialCommunityIcons name="shield-alert-outline" size={20} color={c.warning} />
          <T v="small" color={c.text} style={{ flex: 1 }}>Verify your mobile number to get order updates by SMS</T>
          <T v="small" color={c.warning} style={{ fontFamily: font.bold }}>Verify</T>
        </Tap>
      )}

      <Tap onPress={() => setTab("profile")} style={styles.deliver}>
        <MaterialCommunityIcons name="map-marker" size={16} color={c.accent} />
        <T v="small" numberOfLines={1} style={{ flex: 1 }}>
          {addr ? `Deliver to ${addr.city} ${addr.pincode}` : "Add a delivery address at checkout"}
        </T>
      </Tap>

      <Tap onPress={() => push({ name: "category", category: "all" })} style={[styles.search, { backgroundColor: c.surface, borderColor: c.border }]}>
        <MaterialCommunityIcons name="magnify" size={20} color={c.textFaint} />
        <T v="body" color={c.textFaint} style={{ flex: 1 }}>Search purifiers, filters, spares…</T>
        <View style={[styles.searchTag, { backgroundColor: c.accentSoft }]}>
          <MaterialCommunityIcons name="tune-variant" size={16} color={c.accent} />
        </View>
      </Tap>

      <HeroCarousel />

      {active && (
        <Tap onPress={() => push({ name: "order", id: active.id })} style={[styles.track, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={[styles.trackIcon, { backgroundColor: c.accentSoft }]}>
            <MaterialCommunityIcons name="truck-fast-outline" size={20} color={c.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <T v="h3">Order #{active.id.slice(0, 6).toUpperCase()}</T>
            <T v="caption">{String(active.status).replace("_", " ")} · tap to track</T>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={22} color={c.textFaint} />
        </Tap>
      )}

      <SectionTitle title="Shop by category" action="See all" onAction={() => setTab("shop")} />
      <View style={{ flexDirection: "row", gap: space.sm }}>
        {categories.map((cat) => (
          <Tap key={cat.key} onPress={() => push({ name: "category", category: cat.key })} style={{ width: tileW, alignItems: "center", gap: 6 }}>
            <View style={[styles.catIcon, { width: tileW, height: tileW, backgroundColor: c.surface, borderColor: c.border }]}>
              <MaterialCommunityIcons name={cat.icon} size={26} color={c.accent} />
            </View>
            <T v="caption" center color={c.text} numberOfLines={1}>{SHORT[cat.key] ?? cat.label}</T>
          </Tap>
        ))}
      </View>

      <View style={[styles.perks, { backgroundColor: c.surface, borderColor: c.border }]}>
        {PERKS.map((p) => (
          <View key={p.label} style={styles.perk}>
            <MaterialCommunityIcons name={p.icon} size={18} color={c.accent} />
            <T v="caption" color={c.text}>{p.label}</T>
          </View>
        ))}
      </View>

      <Rail title="Popular purifiers" items={purifiers} onAll={() => push({ name: "category", category: "purifiers" })} />
      <Rail title="Filters & spares" items={essentials} onAll={() => push({ name: "category", category: "filters" })} />

      <Tap onPress={() => setTab("service")} style={[styles.serviceCard, { backgroundColor: c.surface, borderColor: c.border }, elevation(c)]}>
        <View style={[styles.trackIcon, { backgroundColor: c.successSoft, width: 48, height: 48 }]}>
          <MaterialCommunityIcons name="tools" size={24} color={c.success} />
        </View>
        <View style={{ flex: 1 }}>
          <T v="h3">Need a service visit?</T>
          <T v="small">Installation, servicing & repairs at your doorstep</T>
        </View>
        <MaterialCommunityIcons name="chevron-right" size={22} color={c.textFaint} />
      </Tap>
    </ScrollView>
    {/* Solid strip behind the status bar so scrolled content doesn't run under the clock/icons. */}
    <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, height: insets.top, backgroundColor: c.bg }} />
    </View>
  );
}

/** "Shop" tab: category directory, like the reference's Shop by Category screen. */
export function ShopScreen() {
  const { c } = useTheme();
  const { products, push } = useApp();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title="Shop by Category" right={<CartButton />} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: insets.bottom + 120, gap: space.md }}>
        <Tap onPress={() => push({ name: "category", category: "all" })} style={[styles.search, { backgroundColor: c.surface, borderColor: c.border, marginTop: 0 }]}>
          <MaterialCommunityIcons name="magnify" size={20} color={c.textFaint} />
          <T v="body" color={c.textFaint}>Search all {products.length} products</T>
        </Tap>
        {categories.map((cat) => {
          const n = products.filter((p) => p.category === cat.key).length;
          return (
            <Tap key={cat.key} onPress={() => push({ name: "category", category: cat.key })} style={[styles.catRow, { backgroundColor: c.surface, borderColor: c.border }, elevation(c)]}>
              <View style={[styles.catIcon, { backgroundColor: c.accentSoft, borderWidth: 0 }]}>
                <MaterialCommunityIcons name={cat.icon} size={28} color={c.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <T v="h3">{cat.label}</T>
                <T v="small">{cat.blurb} · {n} items</T>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={22} color={c.textFaint} />
            </Tap>
          );
        })}
      </ScrollView>
    </View>
  );
}

type Sort = "popular" | "low" | "high";

export function CategoryScreen({ category }: { category: string }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { products, pop, priceOf } = useApp();
  const cardW = useGrid();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState(category);
  const [sort, setSort] = useState<Sort>("popular");
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const out = products.filter(
      (p) => (cat === "all" || p.category === cat) && (!needle || `${p.name} ${p.description} ${p.sku}`.toLowerCase().includes(needle)),
    );
    if (sort === "low") out.sort((a, b) => priceOf(a) - priceOf(b));
    if (sort === "high") out.sort((a, b) => priceOf(b) - priceOf(a));
    return out;
  }, [products, cat, q, sort, priceOf]);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title={cat === "all" ? "All products" : categoryLabel(cat)} subtitle={`${list.length} items`} onBack={pop} right={<CartButton />} />
      <FlatList
        data={list}
        keyExtractor={(p) => p.id}
        numColumns={2}
        columnWrapperStyle={{ gap: space.md }}
        contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: insets.bottom + 32, gap: space.md }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={{ gap: space.md }}>
            <Field icon="magnify" value={q} onChangeText={setQ} placeholder="Search by name or SKU" returnKeyType="search" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
              <Chip label="All" active={cat === "all"} onPress={() => setCat("all")} />
              {categories.map((x) => <Chip key={x.key} label={x.label} active={cat === x.key} onPress={() => setCat(x.key)} />)}
            </ScrollView>
            <View style={{ flexDirection: "row", gap: space.sm, alignItems: "center" }}>
              <T v="caption">Sort</T>
              {([["popular", "Popular"], ["low", "Price ↑"], ["high", "Price ↓"]] as const).map(([k, l]) => (
                <Chip key={k} label={l} active={sort === k} onPress={() => setSort(k)} />
              ))}
            </View>
          </View>
        }
        ListEmptyComponent={<Empty icon="magnify-close" title="No matches" body="Try another word or category." />}
        renderItem={({ item }) => <ProductCard product={item} width={cardW} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: "row", alignItems: "center", gap: space.md },
  avatar: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  verify: { flexDirection: "row", alignItems: "center", gap: space.sm, padding: space.md, borderRadius: radius.md, marginTop: space.md },
  deliver: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: space.md },
  searchTag: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  heroArt: { position: "absolute", right: 18, top: 0, bottom: 0, justifyContent: "center", opacity: 0.3 },
  dots: { flexDirection: "row", justifyContent: "center", gap: 5, marginTop: space.sm },
  dot: { height: 6, borderRadius: 3 },
  trackIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  perks: { flexDirection: "row", borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, paddingVertical: space.md, marginTop: space.lg },
  perk: { flex: 1, alignItems: "center", gap: 4 },
  search: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderRadius: radius.md, paddingLeft: 14, paddingRight: 8, minHeight: 50, marginTop: space.md },
  hero: { padding: space.xl, minHeight: 156, justifyContent: "center" },
  heroBtn: { flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start", backgroundColor: "#fff", paddingHorizontal: 13, paddingVertical: 8, borderRadius: radius.pill, marginTop: space.md },
  track: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, borderRadius: radius.lg, marginTop: space.lg, borderWidth: StyleSheet.hairlineWidth },
  catIcon: { width: 60, height: 60, borderRadius: 18, alignItems: "center", justifyContent: "center", borderWidth: StyleSheet.hairlineWidth },
  serviceCard: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.lg, borderRadius: radius.lg, marginTop: space.xxl, borderWidth: StyleSheet.hairlineWidth },
  catRow: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
});
