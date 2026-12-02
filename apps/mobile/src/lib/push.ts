import { Platform } from "react-native";
import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Notifications from "expo-notifications";

/** Expo Go (SDK 53+) can't receive remote push on Android; a dev/EAS build can. */
export const remotePushAvailable = Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

/** Android needs a channel before any notification (local or remote) can show. */
export async function setupNotifications() {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("orders", {
      name: "Order updates",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 120, 200],
      lightColor: "#1E6BF1",
    });
  }
  const p = await Notifications.getPermissionsAsync();
  if (p.status === "granted") return true;
  return (await Notifications.requestPermissionsAsync()).status === "granted";
}
