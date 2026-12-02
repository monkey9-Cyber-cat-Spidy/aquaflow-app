import React, { useEffect, useState } from "react";
import * as SplashScreen from "expo-splash-screen";
import { Splash } from "./src/components/Splash";
import { DialogHost } from "./src/components/dialog";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import {
  useFonts, Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold,
} from "@expo-google-fonts/manrope";
import { ThemeProvider, elevation, useTheme } from "./src/theme";
import { AppProvider, useApp, type Route, type Tab } from "./src/state/app";
import { db } from "./src/lib/firebase";
import { T, Tap } from "./src/components/ui";
import { AuthScreen } from "./src/screens/Auth";
import { CategoryScreen, HomeScreen, ShopScreen } from "./src/screens/Shop";
import { BulkOrderScreen, DealerHomeScreen, GOLD } from "./src/screens/Dealer";
import { ProductScreen } from "./src/screens/ProductDetail";
import { CartScreen, CheckoutScreen } from "./src/screens/Cart";
import { OrderDetailScreen, OrdersScreen } from "./src/screens/Orders";
import { ServiceRequestScreen, ServiceScreen } from "./src/screens/Service";
import { DealerScreen, ProfileScreen } from "./src/screens/Profile";
import { InboxScreen, VerifyScreen } from "./src/screens/Notifications";
import { SupportScreen } from "./src/screens/Support";
import { remotePushAvailable, setupNotifications } from "./src/lib/push";

SplashScreen.preventAutoHideAsync().catch(() => {});

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }),
});


function usePushRegistration() {
  const { user, push } = useApp();
  useEffect(() => {
    if (!db || !user) return;
    let alive = true;
    (async () => {
      try {
        // Channel + permission are needed for local notifications in Expo Go as well.
        const granted = await setupNotifications();
        if (!granted || !alive || !Device.isDevice || !remotePushAvailable) return;
        const token = (await Notifications.getDevicePushTokenAsync()).data as string;
        if (alive && token) await setDoc(doc(db!, "users", user.uid, "pushTokens", token), { platform: Device.osName ?? "unknown", updatedAt: serverTimestamp() }, { merge: true });
      } catch (e) {
        console.warn("push registration", e);
      }
    })();
    // Tapping an order notification opens that order.
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const data = r.notification.request.content.data ?? {};
      if (typeof data.chatId === "string") push({ name: "support", chatId: data.chatId });
      else if (typeof data.serviceId === "string") push({ name: "serviceRequest", id: data.serviceId });
      else if (typeof data.orderId === "string") push({ name: "order", id: data.orderId });
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, [user, push]);
}

const TABS: { key: Tab; label: string; icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"] }[] = [
  { key: "home", label: "Home", icon: "home-variant-outline" },
  { key: "shop", label: "Shop", icon: "shopping-outline" },
  { key: "service", label: "Service", icon: "tools" },
  { key: "orders", label: "Orders", icon: "package-variant-closed" },
  { key: "profile", label: "Profile", icon: "account-circle-outline" },
];

function TabBar() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { tab, setTab, orders, isDealer } = useApp();
  // Dealers get the gold trade accent so the account visibly differs from retail.
  const tint = isDealer ? GOLD : c.accent;
  const live = orders.filter((o) => ["confirmed", "processing", "shipped"].includes(o.status)).length;
  return (
    <View style={[styles.tabs, { backgroundColor: c.surface, borderColor: c.border, paddingBottom: Math.max(insets.bottom, 10) }, elevation(c, 2)]}>
      {TABS.map((t) => {
        const on = tab === t.key;
        return (
          <Tap key={t.key} onPress={() => setTab(t.key)} style={styles.tab}>
            <View style={[styles.tabPill, on && { backgroundColor: isDealer ? "rgba(212,166,58,0.16)" : c.accentSoft }]}>
              <MaterialCommunityIcons name={isDealer && t.key === "home" ? "storefront-outline" : t.icon} size={22} color={on ? tint : c.textFaint} />
              {t.key === "orders" && live > 0 && <View style={[styles.liveDot, { backgroundColor: c.accent, borderColor: c.surface }]} />}
            </View>
            <T v="caption" color={on ? tint : c.textFaint}>{isDealer && t.key === "home" ? "Trade" : t.label}</T>
          </Tap>
        );
      })}
    </View>
  );
}

function renderRoute(r: Route) {
  switch (r.name) {
    case "category": return <CategoryScreen category={r.category} />;
    case "product": return <ProductScreen id={r.id} />;
    case "cart": return <CartScreen />;
    case "checkout": return <CheckoutScreen />;
    case "order": return <OrderDetailScreen id={r.id} />;
    case "dealer": return <DealerScreen />;
    case "verify": return <VerifyScreen />;
    case "inbox": return <InboxScreen />;
    case "support": return <SupportScreen orderId={r.orderId} chatId={r.chatId} />;
    case "serviceRequest": return <ServiceRequestScreen id={r.id} />;
    case "bulk": return <BulkOrderScreen />;
  }
}

function Shell() {
  const { c, dark } = useTheme();
  const { ready, user, tab, stack, isDealer } = useApp();
  usePushRegistration();
  if (!ready) return <View style={[styles.center, { backgroundColor: c.bg }]}><ActivityIndicator color={c.accent} size="large" /></View>;
  const top = stack[stack.length - 1];
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={dark || !user ? "light" : "dark"} />
      {!user ? (
        <AuthScreen />
      ) : top ? (
        // key forces a fresh screen (and scroll position) for each pushed route
        <View key={stack.length + JSON.stringify(top)} style={{ flex: 1 }}>{renderRoute(top)}</View>
      ) : (
        <>
          <View style={{ flex: 1 }}>
            {tab === "home" && (isDealer ? <DealerHomeScreen /> : <HomeScreen />)}
            {tab === "shop" && <ShopScreen />}
            {tab === "service" && <ServiceScreen />}
            {tab === "orders" && <OrdersScreen />}
            {tab === "profile" && <ProfileScreen />}
          </View>
          <TabBar />
        </>
      )}
    </View>
  );
}

export default function App() {
  const [loaded] = useFonts({ Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold });
  const [intro, setIntro] = useState(true);
  // Swap the native splash for the in-app intro once fonts are ready; both share the navy
  // background and logo position, so the hand-off is seamless.
  useEffect(() => { if (loaded) SplashScreen.hideAsync().catch(() => {}); }, [loaded]);
  if (!loaded) return null;
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AppProvider>
          <Shell />
          <DialogHost />
        </AppProvider>
      </ThemeProvider>
      {intro && <Splash onDone={() => setIntro(false)} />}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  tabs: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  tab: { flex: 1, alignItems: "center", gap: 2 },
  tabPill: { paddingHorizontal: 16, paddingVertical: 4, borderRadius: 999 },
  liveDot: { position: "absolute", top: 2, right: 12, width: 9, height: 9, borderRadius: 5, borderWidth: 1.5 },
});
