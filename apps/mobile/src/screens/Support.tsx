import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, FlatList, KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { collection, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { plainText } from "../../../../packages/shared/src/text";
import { db, functions } from "../lib/firebase";
import { useApp } from "../state/app";
import { Chip, Header, IconButton, T, Tap } from "../components/ui";
import { confirm, showAlert } from "../components/dialog";
import { font, radius, space, useTheme } from "../theme";

type Msg = { id: string; role: "user" | "ai" | "agent" | "system"; text: string; agentName?: string; createdAt?: any; pending?: boolean };
type Chat = { id: string; status: "ai" | "waiting" | "agent" | "closed"; agentName?: string; orderId?: string | null; updatedAt?: any };

const SUGGESTIONS = ["Where is my order?", "How do I cancel an order?", "Which purifier suits my home?", "Book a filter change"];

const time = (m: Msg) => m.createdAt?.toDate?.()?.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) ?? "";

/** Live chat with the AI assistant, which can hand over to the AquaFlow support team. */
export function SupportScreen({ orderId, chatId: initialChatId }: { orderId?: string; chatId?: string }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, pop } = useApp();
  const [chats, setChats] = useState<Chat[]>([]);
  const [chatId, setChatId] = useState<string | undefined>(initialChatId);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [outbox, setOutbox] = useState<Msg | null>(null);
  const [thinking, setThinking] = useState(false);
  const list = useRef<FlatList<Msg>>(null);

  // The customer's chats; reopen the latest open one unless a specific chat was requested.
  useEffect(() => {
    if (!db || !user) return;
    return onSnapshot(query(collection(db, "supportChats"), where("userId", "==", user.uid)), (s) => {
      const rows = s.docs.map((d) => ({ id: d.id, ...d.data() }) as Chat)
        .sort((a, b) => (b.updatedAt?.seconds ?? 0) - (a.updatedAt?.seconds ?? 0));
      setChats(rows);
      setChatId((cur) => cur ?? rows.find((r) => r.status !== "closed")?.id);
    });
  }, [user]);

  useEffect(() => {
    if (!db || !chatId) return setMessages([]);
    return onSnapshot(query(collection(db, "supportChats", chatId, "messages"), orderBy("createdAt", "asc")), (s) => {
      setMessages(s.docs.map((d) => ({ id: d.id, ...d.data() }) as Msg));
    });
  }, [chatId]);

  const chat = chats.find((x) => x.id === chatId);
  const status = chat?.status ?? "ai";
  const closed = status === "closed";
  const shown = useMemo(() => (outbox ? [...messages, outbox] : messages), [messages, outbox]);

  useEffect(() => {
    const t = setTimeout(() => list.current?.scrollToEnd({ animated: true }), 60);
    return () => clearTimeout(t);
  }, [shown.length, thinking]);

  const send = async (raw = draft) => {
    const text = raw.trim();
    if (!text || !functions || thinking) return;
    setDraft("");
    setOutbox({ id: "pending", role: "user", text, pending: true });
    setThinking(status === "ai");
    try {
      const r: any = await httpsCallable(functions, "supportSend", { timeout: 70000 })({ chatId, orderId, text });
      setChatId(r.data.chatId);
    } catch (e: any) {
      setDraft(text);
      showAlert("Message not sent", e?.message ?? "Check your connection and try again.");
    } finally {
      setOutbox(null);
      setThinking(false);
    }
  };

  const human = () => {
    if (!functions) return;
    if (!chatId) return send("I'd like to talk to a person from the support team.");
    httpsCallable(functions, "supportHandoff")({ chatId }).catch((e) => showAlert("Couldn't connect", e?.message));
  };

  const end = () =>
    confirm("End this chat?", "You can always start a new conversation later.", "End chat", () => {
      if (functions && chatId) httpsCallable(functions, "supportClose")({ chatId }).catch((e) => showAlert("Couldn't end chat", e?.message));
    }, { icon: "chat-remove-outline" });

  const fresh = () => { setChatId(undefined); setMessages([]); };

  const banner = {
    ai: { icon: "robot-happy-outline", text: "AquaFlow Assistant · replies instantly", color: c.accent, soft: c.accentSoft },
    waiting: { icon: "account-clock-outline", text: "Waiting for a support agent · we'll notify you", color: c.warning, soft: c.warningSoft },
    agent: { icon: "headset", text: `${chat?.agentName || "A support agent"} has joined`, color: c.success, soft: c.successSoft },
    closed: { icon: "check-circle-outline", text: "This chat has ended", color: c.textMuted, soft: c.surfaceAlt },
  }[status] as { icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"]; text: string; color: string; soft: string };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header
        title="Help & support"
        subtitle={orderId || chat?.orderId ? `About order #${(orderId || chat?.orderId)!.slice(0, 8).toUpperCase()}` : undefined}
        onBack={pop}
        right={chatId && !closed ? (
          <View style={{ flexDirection: "row", gap: space.sm }}>
            {status === "ai" && <IconButton icon="headset" onPress={human} />}
            <IconButton icon="close" onPress={end} />
          </View>
        ) : undefined}
      />
      <View style={[styles.banner, { backgroundColor: banner.soft }]}>
        <MaterialCommunityIcons name={banner.icon} size={16} color={banner.color} />
        <T v="small" color={banner.color} style={{ flex: 1 }}>{banner.text}</T>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <FlatList
          ref={list}
          data={shown}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: space.lg, gap: space.sm, flexGrow: 1 }}
          ListEmptyComponent={<Welcome onPick={send} />}
          renderItem={({ item }) => <Bubble m={item} />}
          ListFooterComponent={thinking ? <Typing /> : undefined}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
        />

        {closed ? (
          <View style={[styles.composer, { borderColor: c.border, backgroundColor: c.surface, paddingBottom: insets.bottom + space.md }]}>
            <Tap onPress={fresh} style={[styles.newChat, { backgroundColor: c.primary }]}>
              <MaterialCommunityIcons name="chat-plus-outline" size={18} color={c.primaryText} />
              <T v="h3" color={c.primaryText}>Start a new chat</T>
            </Tap>
          </View>
        ) : (
          <View style={[styles.composer, { borderColor: c.border, backgroundColor: c.surface, paddingBottom: insets.bottom + space.md }]}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder={status === "ai" ? "Ask about orders, products, service…" : "Message the support team…"}
              placeholderTextColor={c.textFaint}
              multiline
              maxLength={1000}
              style={[styles.input, { backgroundColor: c.surfaceAlt, color: c.text }]}
            />
            <Tap onPress={() => send()} disabled={!draft.trim() || thinking} style={[styles.send, { backgroundColor: c.accent }]}>
              <MaterialCommunityIcons name="send" size={20} color="#fff" />
            </Tap>
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

function Welcome({ onPick }: { onPick: (t: string) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space.md, paddingVertical: space.xxl }}>
      <View style={[styles.hello, { backgroundColor: c.accentSoft }]}>
        <MaterialCommunityIcons name="robot-happy-outline" size={34} color={c.accent} />
      </View>
      <T v="h2" center>Hi, I'm Aqua</T>
      <T v="body" center color={c.textMuted}>I know your orders, our products and how service visits work. Tap the headset anytime to reach a person.</T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm, justifyContent: "center", marginTop: space.sm }}>
        {SUGGESTIONS.map((s) => <Chip key={s} label={s} onPress={() => onPick(s)} />)}
      </View>
    </View>
  );
}

function Bubble({ m }: { m: Msg }) {
  const { c } = useTheme();
  if (m.role === "system") {
    return (
      <View style={[styles.system, { backgroundColor: c.surfaceAlt }]}>
        <T v="small" center color={c.textMuted}>{m.text}</T>
      </View>
    );
  }
  const mine = m.role === "user";
  const who = m.role === "agent" ? m.agentName || "Support team" : m.role === "ai" ? "Aqua · AI assistant" : "";
  return (
    <View style={{ alignItems: mine ? "flex-end" : "flex-start" }}>
      {!mine && (
        <View style={styles.who}>
          <MaterialCommunityIcons name={m.role === "agent" ? "headset" : "robot-happy-outline"} size={13} color={m.role === "agent" ? c.success : c.accent} />
          <T v="caption" color={c.textFaint}>{who}</T>
        </View>
      )}
      <View
        style={[
          styles.bubble,
          mine
            ? { backgroundColor: c.accent, borderBottomRightRadius: 6 }
            : { backgroundColor: c.surface, borderColor: m.role === "agent" ? c.success : c.border, borderWidth: StyleSheet.hairlineWidth, borderBottomLeftRadius: 6 },
          m.pending && { opacity: 0.7 },
        ]}
      >
        <T v="body" color={mine ? "#fff" : c.text}>{mine ? m.text : plainText(m.text)}</T>
      </View>
      <T v="caption" color={c.textFaint} style={{ marginTop: 3 }}>{m.pending ? "Sending…" : time(m)}</T>
    </View>
  );
}

/** Three bouncing dots while the assistant is replying. */
function Typing() {
  const { c } = useTheme();
  const dots = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  useEffect(() => {
    const loops = dots.map((d, i) =>
      Animated.loop(Animated.sequence([
        Animated.delay(i * 140),
        Animated.timing(d, { toValue: 1, duration: 280, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(d, { toValue: 0, duration: 280, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        Animated.delay((2 - i) * 140),
      ])));
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, []);
  return (
    <View style={[styles.bubble, styles.typing, { backgroundColor: c.surface, borderColor: c.border }]}>
      {dots.map((d, i) => (
        <Animated.View key={i} style={[styles.dot, { backgroundColor: c.accent, transform: [{ translateY: d.interpolate({ inputRange: [0, 1], outputRange: [0, -5] }) }] }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: "row", alignItems: "center", gap: space.sm, marginHorizontal: space.lg, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.md },
  hello: { width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center" },
  who: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 3, marginLeft: 4 },
  bubble: { maxWidth: "82%", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18 },
  system: { alignSelf: "center", maxWidth: "90%", paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.md, marginVertical: space.xs },
  typing: { flexDirection: "row", gap: 5, alignSelf: "flex-start", borderWidth: StyleSheet.hairlineWidth, paddingVertical: 14, marginTop: space.xs },
  dot: { width: 7, height: 7, borderRadius: 4 },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth },
  input: { flex: 1, minHeight: 46, maxHeight: 120, borderRadius: 23, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, fontFamily: font.medium, fontSize: 14 },
  send: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
  newChat: { flex: 1, height: 48, borderRadius: radius.pill, flexDirection: "row", gap: space.sm, alignItems: "center", justifyContent: "center" },
});
