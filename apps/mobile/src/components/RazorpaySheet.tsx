import React, { useMemo } from "react";
import { ActivityIndicator, Linking, Modal, View } from "react-native";
import { showAlert } from "./dialog";
import { WebView } from "react-native-webview";
import { useTheme } from "../theme";
import { Header } from "./ui";

const WEB_SCHEMES = /^(https?|about|data|blob|javascript):/i;

/**
 * Razorpay's UPI "pay with app" buttons navigate to upi://, phonepe://, tez:// or
 * Android intent:// URLs. A WebView can't load those (ERR_UNKNOWN_URL_SCHEME), so
 * we hand them to the OS, which opens the UPI app, and keep the checkout page.
 */
function openExternal(url: string) {
  let target = url;
  if (url.startsWith("intent://")) {
    // intent://pay?pa=..#Intent;scheme=upi;package=...;end → upi://pay?pa=..
    const scheme = /;scheme=([^;]+)/.exec(url)?.[1] ?? "upi";
    target = `${scheme}://${url.slice("intent://".length).split("#Intent")[0]}`;
  }
  Linking.openURL(target).catch(() =>
    showAlert("UPI app not found", "No app on this phone can handle that payment option. Use a card, or UPI ID success@razorpay in test mode."),
  );
}

export type RazorpayResult = { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string };
export type RazorpayOptions = {
  keyId: string; razorpayOrderId: string; amount: number; currency: string;
  name: string; email?: string; contact?: string;
};

/**
 * Razorpay Standard Checkout running in a WebView. This works inside Expo Go,
 * unlike react-native-razorpay which needs a custom native build. The signature
 * returned here is still verified server-side by verifyRazorpayPayment.
 */
export function RazorpaySheet({
  options, onSuccess, onDismiss,
}: { options: RazorpayOptions | null; onSuccess: (r: RazorpayResult) => void; onDismiss: (reason: string) => void }) {
  const { c } = useTheme();
  const html = useMemo(() => {
    if (!options) return "";
    const cfg = JSON.stringify({
      key: options.keyId, order_id: options.razorpayOrderId, amount: options.amount, currency: options.currency,
      name: "AquaFlow", description: "Water care order (test mode)",
      prefill: { name: options.name, email: options.email ?? "", contact: options.contact ?? "" },
      theme: { color: "#0B2A55" },
    });
    return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"/>
<script src="https://checkout.razorpay.com/v1/checkout.js"></script></head>
<body style="background:${c.bg}">
<script>
  const post = (m) => window.ReactNativeWebView.postMessage(JSON.stringify(m));
  const opts = ${cfg};
  opts.handler = (r) => post({ type: "success", r });
  opts.modal = { ondismiss: () => post({ type: "dismiss", reason: "Payment window closed." }), escape: false };
  try {
    const rzp = new Razorpay(opts);
    rzp.on("payment.failed", (e) => post({ type: "failed", reason: (e.error && e.error.description) || "Payment failed." }));
    rzp.open();
  } catch (e) { post({ type: "dismiss", reason: "Couldn't load Razorpay: " + e.message }); }
</script></body></html>`;
  }, [options, c.bg]);

  return (
    <Modal visible={!!options} animationType="slide" onRequestClose={() => onDismiss("Payment cancelled.")}>
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <Header title="Secure payment" subtitle="Razorpay · Test mode" onBack={() => onDismiss("Payment cancelled.")} />
        {options && (
          <WebView
            originWhitelist={["*"]}
            source={{ html, baseUrl: "https://checkout.razorpay.com" }}
            javaScriptEnabled
            domStorageEnabled
            startInLoadingState
            renderLoading={() => <ActivityIndicator style={{ marginTop: 40 }} color={c.accent} />}
            setSupportMultipleWindows={false}
            onShouldStartLoadWithRequest={(req) => {
              if (WEB_SCHEMES.test(req.url)) return true;
              openExternal(req.url);
              return false;
            }}
            onMessage={(e) => {
              try {
                const m = JSON.parse(e.nativeEvent.data);
                if (m.type === "success") onSuccess(m.r);
                else onDismiss(m.reason ?? "Payment not completed.");
              } catch {
                onDismiss("Unexpected response from payment page.");
              }
            }}
          />
        )}
      </View>
    </Modal>
  );
}
