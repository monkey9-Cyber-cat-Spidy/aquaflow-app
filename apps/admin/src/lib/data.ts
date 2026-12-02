"use client";
import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, orderBy, query, updateDoc, writeBatch, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";

export type Row = { id: string; [key: string]: any };

/** Live Firestore collection, newest first when the docs carry createdAt. */
export function useCollection(name: string, enabled: boolean, ordered = true) {
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!db || !enabled) return;
    const q = ordered ? query(collection(db, name), orderBy("createdAt", "desc")) : collection(db, name);
    return onSnapshot(
      q,
      (s) => setRows(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => setError(`${name}: ${e.message}`),
    );
  }, [name, enabled, ordered]);
  return { rows, error };
}

export async function patch(path: string, id: string, data: Record<string, unknown>) {
  if (!db) throw new Error("Firebase is not configured.");
  await updateDoc(doc(db, path, id), { ...data, updatedAt: serverTimestamp() });
}

/** Approving/rejecting updates the application and the user's role in one atomic write. */
export async function decideDealer(app: Row, approve: boolean) {
  if (!db) throw new Error("Firebase is not configured.");
  const b = writeBatch(db);
  b.update(doc(db, "dealerApplications", app.id), { status: approve ? "approved" : "rejected", decidedAt: serverTimestamp() });
  b.update(doc(db, "users", app.userId), approve
    ? { role: "dealer", dealerStatus: "approved", updatedAt: serverTimestamp() }
    : { dealerStatus: "rejected", updatedAt: serverTimestamp() });
  await b.commit();
}

export const inr = (n: unknown) => "₹" + Number(n ?? 0).toLocaleString("en-IN", { maximumFractionDigits: 0 });

export function when(ts: any, withTime = true) {
  const d: Date | null = ts?.toDate?.() ?? null;
  if (!d) return "—";
  return d.toLocaleString("en-IN", withTime ? { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" } : { day: "numeric", month: "short", year: "numeric" });
}

export const ORDER_STATUSES = ["pending_payment", "confirmed", "processing", "shipped", "delivered", "cancelled"] as const;
export const SERVICE_STATUSES = ["open", "assigned", "completed", "cancelled"] as const;

export function tone(status?: string) {
  switch (status) {
    case "delivered": case "paid": case "approved": case "completed": case "captured": return "ok";
    case "pending_payment": case "pending": case "unpaid": case "open": return "warn";
    case "cancelled": case "failed": case "rejected": return "bad";
    default: return "";
  }
}
export const label = (s?: string) => (s ?? "—").replace(/_/g, " ");
