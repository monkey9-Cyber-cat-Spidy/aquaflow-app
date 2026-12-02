import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { BackHandler } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { remotePushAvailable } from "../lib/push";
import { onAuthStateChanged, signOut as fbSignOut, type User } from "firebase/auth";
import { collection, doc, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { auth, db } from "../lib/firebase";
import { catalog } from "../../../../packages/shared/src/catalog";
import type { Product } from "../../../../packages/shared/src/index";
import { tierFor, type DealerTier } from "../../../../packages/shared/src/tiers";

export type Profile = {
  email?: string;
  displayName?: string;
  phone?: string;
  role: "customer" | "dealer" | "admin";
  dealerStatus: "none" | "pending" | "approved" | "rejected";
  defaultAddress?: Address;
  phoneVerified?: boolean;
  emailVerified?: boolean;
  notify?: { push?: boolean; email?: boolean; sms?: boolean };
};
export type InboxItem = { id: string; title: string; body: string; orderId?: string; chatId?: string; serviceId?: string; status?: string; read: boolean; createdAt?: any };
export type Address = { name: string; phone: string; line1: string; line2?: string; city: string; state: string; pincode: string };
export type CartLine = { productId: string; quantity: number };
export type Order = { id: string; [k: string]: any };

export type Tab = "home" | "shop" | "service" | "orders" | "profile";
export type Route =
  | { name: "category"; category: string }
  | { name: "product"; id: string }
  | { name: "cart" }
  | { name: "checkout" }
  | { name: "order"; id: string }
  | { name: "dealer" }
  | { name: "verify" }
  | { name: "inbox" }
  | { name: "support"; orderId?: string; chatId?: string }
  | { name: "serviceRequest"; id: string }
  | { name: "bulk" };

type AppState = {
  ready: boolean;
  user: User | null;
  profile: Profile | null;
  isDealer: boolean;
  products: Product[];
  productById: (id: string) => Product | undefined;
  priceOf: (p: Product) => number;
  packSize: number;
  cart: CartLine[];
  cartCount: number;
  /** Cart value at the buyer's unit prices, before any dealer volume discount. */
  cartSubtotal: number;
  /** Dealer volume tier reached by this cart, if any, and its rupee discount. */
  cartTier: DealerTier | null;
  cartDiscount: number;
  /** What will actually be charged (server applies the same rule). */
  cartTotal: number;
  addToCart: (id: string, qty?: number) => void;
  setQty: (id: string, qty: number) => void;
  clearCart: () => void;
  orders: Order[];
  inbox: InboxItem[];
  unread: number;
  tab: Tab;
  setTab: (t: Tab) => void;
  stack: Route[];
  push: (r: Route) => void;
  pop: () => void;
  resetTo: (t: Tab) => void;
  signOut: () => Promise<void>;
};

const Ctx = createContext<AppState | null>(null);
export const MAX_LINE_QTY = 50; // mirrors the createOrder Cloud Function limit

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(!auth);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [products, setProducts] = useState<Product[]>(catalog);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [inbox, setInbox] = useState<InboxItem[]>([]);
  const [tab, setTabState] = useState<Tab>("home");
  const [stack, setStack] = useState<Route[]>([]);
  const cartLoadedFor = useRef<string | null>(null);

  // Auth session
  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (!u) {
        setProfile(null);
        setOrders([]);
        setInbox([]);
        setCart([]);
        cartLoadedFor.current = null;
        setStack([]);
        setTabState("home");
      }
      setReady(true);
    });
  }, []);

  // Live profile (role changes from the admin panel apply instantly)
  useEffect(() => {
    if (!db || !user) return;
    return onSnapshot(doc(db, "users", user.uid), (s) => {
      setProfile(s.exists() ? (s.data() as Profile) : { role: "customer", dealerStatus: "none", email: user.email ?? undefined });
    });
  }, [user]);

  // Live catalogue; falls back to the bundled seed list until Firestore answers
  useEffect(() => {
    if (!db || !user) return;
    return onSnapshot(query(collection(db, "products"), where("active", "==", true)), (s) => {
      if (!s.empty) setProducts(s.docs.map((d) => ({ ...(d.data() as Product), id: d.id })).sort((a, b) => a.sku.localeCompare(b.sku)));
    });
  }, [user]);

  // Live order history
  useEffect(() => {
    if (!db || !user) return;
    return onSnapshot(
      query(collection(db, "orders"), where("userId", "==", user.uid), orderBy("createdAt", "desc")),
      (s) => setOrders(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => console.warn("orders listener", e.message),
    );
  }, [user]);

  // Notification inbox, written by the notifyOrder Cloud Function. In Expo Go (no remote push)
  // a new entry raises a local notification so the user still gets a system alert.
  useEffect(() => {
    if (!db || !user) return;
    let first = true;
    return onSnapshot(
      query(collection(db, "users", user.uid, "notifications"), orderBy("createdAt", "desc")),
      (s) => {
        setInbox(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InboxItem, "id">) })));
        if (!first && !remotePushAvailable) {
          s.docChanges()
            .filter((ch) => ch.type === "added" && !ch.doc.metadata.hasPendingWrites)
            .forEach((ch) => {
              const n = ch.doc.data();
              Notifications.scheduleNotificationAsync({ content: { title: n.title, body: n.body, data: { orderId: n.orderId } }, trigger: null }).catch(() => {});
            });
        }
        first = false;
      },
      (e) => console.warn("inbox listener", e.message),
    );
  }, [user]);

  // Cart survives app restarts, per signed-in user
  useEffect(() => {
    if (!user) return;
    AsyncStorage.getItem(`cart:${user.uid}`).then((raw) => {
      cartLoadedFor.current = user.uid;
      if (raw) setCart(JSON.parse(raw));
    });
  }, [user]);
  useEffect(() => {
    if (user && cartLoadedFor.current === user.uid) AsyncStorage.setItem(`cart:${user.uid}`, JSON.stringify(cart));
  }, [cart, user]);

  const isDealer = profile?.role === "dealer" && profile.dealerStatus === "approved";
  const packSize = isDealer ? 5 : 1;
  const productById = useCallback((id: string) => products.find((p) => p.id === id), [products]);
  const priceOf = useCallback((p: Product) => (isDealer ? p.dealerPrice : p.price), [isDealer]);

  const clamp = (p: Product | undefined, q: number) => Math.max(0, Math.min(q, MAX_LINE_QTY, p?.stock ?? MAX_LINE_QTY));
  const addToCart = useCallback(
    (id: string, qty?: number) =>
      setCart((old) => {
        const add = qty ?? packSize;
        const found = old.find((l) => l.productId === id);
        const next = clamp(productById(id), (found?.quantity ?? 0) + add);
        return found ? old.map((l) => (l.productId === id ? { ...l, quantity: next } : l)) : [...old, { productId: id, quantity: next }];
      }),
    [packSize, productById],
  );
  const setQty = useCallback(
    (id: string, qty: number) =>
      setCart((old) => old.map((l) => (l.productId === id ? { ...l, quantity: clamp(productById(id), qty) } : l)).filter((l) => l.quantity > 0)),
    [productById],
  );

  const cartCount = cart.reduce((n, l) => n + l.quantity, 0);
  const cartSubtotal = cart.reduce((n, l) => {
    const p = productById(l.productId);
    return n + (p ? priceOf(p) * l.quantity : 0);
  }, 0);
  const cartTier = isDealer ? tierFor(cartCount) : null;
  const cartDiscount = cartTier ? Math.round((cartSubtotal * cartTier.pct) / 100) : 0;
  const cartTotal = cartSubtotal - cartDiscount;

  const push = useCallback((r: Route) => setStack((s) => [...s, r]), []);
  const pop = useCallback(() => setStack((s) => s.slice(0, -1)), []);
  const setTab = useCallback((t: Tab) => {
    setStack([]);
    setTabState(t);
  }, []);

  // Android hardware back: pop a screen, then return to Home, then exit.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (stack.length) return pop(), true;
      if (tab !== "home") return setTab("home"), true;
      return false;
    });
    return () => sub.remove();
  }, [stack.length, tab, pop, setTab]);

  const value = useMemo<AppState>(
    () => ({
      ready, user, profile, isDealer, products, productById, priceOf, packSize,
      cart, cartCount, cartSubtotal, cartTier, cartDiscount, cartTotal, addToCart, setQty, clearCart: () => setCart([]),
      orders, inbox, unread: inbox.filter((n) => !n.read).length, tab, setTab, stack, push, pop, resetTo: setTab,
      signOut: async () => { if (auth) await fbSignOut(auth); },
    }),
    [ready, user, profile, isDealer, products, productById, priceOf, packSize, cart, cartCount, cartSubtotal, cartTier, cartDiscount, cartTotal, addToCart, setQty, orders, inbox, tab, setTab, stack, push, pop],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp must be used inside AppProvider");
  return v;
}
