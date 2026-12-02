import React, { useState } from "react";
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { showAlert } from "../components/dialog";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword } from "firebase/auth";
import { addDoc, collection, doc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db, firebaseReady } from "../lib/firebase";
import { Button, Chip, Field, T, Tap } from "../components/ui";
import { radius, space, useTheme } from "../theme";

const friendly = (code?: string) =>
  ({
    "auth/invalid-credential": "Email or password is incorrect.",
    "auth/email-already-in-use": "An account already exists for this email. Sign in instead.",
    "auth/weak-password": "Use at least 6 characters for the password.",
    "auth/invalid-email": "That email address doesn't look right.",
    "auth/too-many-requests": "Too many attempts. Wait a minute and try again.",
    "auth/network-request-failed": "No internet connection.",
  })[code ?? ""] ?? "Something went wrong. Please try again.";

export function AuthScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [role, setRole] = useState<"customer" | "dealer">("customer");
  const [mode, setMode] = useState<"signin" | "register">("signin");
  const [f, setF] = useState({ name: "", email: "", password: "", business: "", gstin: "", phone: "", address: "" });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((o) => ({ ...o, [k]: v }));

  const submit = async () => {
    if (!auth || !db) return showAlert("Setup pending", "Firebase is not configured in this build.");
    if (!f.email.trim() || f.password.length < 6) return showAlert("Check details", "Enter your email and a password of 6+ characters.");
    if (mode === "register" && role === "dealer" && (!f.business.trim() || !/^[6-9]\d{9}$/.test(f.phone) || !f.address.trim()))
      return showAlert("Dealer details", "Business name, a 10-digit mobile number and business address are required.");
    setBusy(true);
    try {
      if (mode === "signin") {
        await signInWithEmailAndPassword(auth, f.email.trim(), f.password);
      } else {
        const cred = await createUserWithEmailAndPassword(auth, f.email.trim(), f.password);
        // Security rules only let a user create themselves as a customer; the admin upgrades dealers on approval.
        await setDoc(doc(db, "users", cred.user.uid), {
          email: f.email.trim(), displayName: f.name.trim() || f.business.trim(), phone: f.phone,
          role: "customer", dealerStatus: "none", createdAt: serverTimestamp(),
        });
        if (role === "dealer") {
          await addDoc(collection(db, "dealerApplications"), {
            userId: cred.user.uid, businessName: f.business.trim(), gstin: f.gstin.trim().toUpperCase(),
            phone: f.phone, address: f.address.trim(), email: f.email.trim(), status: "pending", createdAt: serverTimestamp(),
          });
          showAlert("Application received", "You can shop at retail prices now. Wholesale pricing unlocks once the admin approves your dealer account.");
        }
      }
    } catch (e: any) {
      showAlert(mode === "signin" ? "Sign in failed" : "Couldn't create account", friendly(e?.code));
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    if (!auth || !f.email.trim()) return showAlert("Reset password", "Enter your email above first.");
    try {
      await sendPasswordResetEmail(auth, f.email.trim());
      showAlert("Check your inbox", "We sent a password reset link.");
    } catch (e: any) {
      showAlert("Reset password", friendly(e?.code));
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
        <LinearGradient colors={[c.heroFrom, c.heroTo]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, { paddingTop: insets.top + 28 }]}>
          <View style={styles.logoRow}>
            <View style={styles.logo}><Image source={require("../../assets/splash-icon.png")} style={{ width: 30, height: 30 }} /></View>
            <T v="h2" color="#fff">AquaFlow</T>
          </View>
          <T v="display" color="#fff" style={{ marginTop: 28 }}>Pure water,{"\n"}delivered to your door.</T>
          <T v="body" color="#C9DAF5" style={{ marginTop: 8 }}>Purifiers, filters, spares and doorstep service.</T>
        </LinearGradient>

        <View style={[styles.sheet, { backgroundColor: c.bg }]}>
          <View style={[styles.segment, { backgroundColor: c.surfaceAlt }]}>
            {(["customer", "dealer"] as const).map((r) => (
              <Tap key={r} onPress={() => setRole(r)} style={[styles.segItem, role === r && { backgroundColor: c.surface }]}>
                <MaterialCommunityIcons name={r === "customer" ? "account-outline" : "storefront-outline"} size={18} color={role === r ? c.accent : c.textMuted} />
                <T v="h3" color={role === r ? c.text : c.textMuted}>{r === "customer" ? "Customer" : "Dealer"}</T>
              </Tap>
            ))}
          </View>

          <T v="h1" style={{ marginTop: space.xl }}>{mode === "signin" ? "Welcome back" : role === "dealer" ? "Register as a dealer" : "Create your account"}</T>
          <T v="small" style={{ marginTop: 4 }}>
            {role === "dealer" ? "Approved dealers see wholesale prices and order in packs of 5." : "Sign in to shop, track orders and book service."}
          </T>

          {mode === "register" && <Field label="Full name" icon="account-outline" value={f.name} onChangeText={set("name")} placeholder="Your name" />}
          <Field label="Email" icon="email-outline" value={f.email} onChangeText={set("email")} placeholder="you@example.com" autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
          <Field label="Password" icon="lock-outline" value={f.password} onChangeText={set("password")} placeholder="6+ characters" secureTextEntry autoComplete="password" />

          {mode === "register" && role === "dealer" && (
            <>
              <Field label="Business name" icon="storefront-outline" value={f.business} onChangeText={set("business")} placeholder="e.g. Sri Sai Water Solutions" />
              <Field label="Business mobile" icon="phone-outline" value={f.phone} onChangeText={set("phone")} placeholder="10-digit mobile" keyboardType="phone-pad" maxLength={10} />
              <Field label="GSTIN (optional)" icon="file-document-outline" value={f.gstin} onChangeText={set("gstin")} placeholder="22AAAAA0000A1Z5" autoCapitalize="characters" />
              <Field label="Business address" icon="map-marker-outline" value={f.address} onChangeText={set("address")} placeholder="Shop no, street, city" multiline />
            </>
          )}

          {mode === "signin" && (
            <Tap onPress={reset} style={{ alignSelf: "flex-end", marginTop: space.sm }}>
              <T v="small" color={c.accent}>Forgot password?</T>
            </Tap>
          )}

          <Button title={mode === "signin" ? "Sign in" : role === "dealer" ? "Submit dealer application" : "Create account"} onPress={submit} loading={busy} style={{ marginTop: space.xl }} />

          <View style={styles.switchRow}>
            <T v="small">{mode === "signin" ? "New to AquaFlow?" : "Already have an account?"}</T>
            <Chip label={mode === "signin" ? "Create account" : "Sign in"} onPress={() => setMode(mode === "signin" ? "register" : "signin")} />
          </View>
          {!firebaseReady && <T v="caption" color={c.danger} center>Firebase keys are missing from this build.</T>}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  hero: { paddingHorizontal: space.xl, paddingBottom: 56 },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  logo: { width: 38, height: 38, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  sheet: { marginTop: -28, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingHorizontal: space.xl, paddingTop: space.xl },
  segment: { flexDirection: "row", borderRadius: radius.md, padding: 4 },
  segItem: { flex: 1, flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center", paddingVertical: 10, borderRadius: radius.sm },
  switchRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, marginTop: space.xl, marginBottom: space.md },
});
