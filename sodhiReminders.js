import { useEffect, useRef, useState } from "react";
import { AppState, Linking, Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { isActive, planReminders } from "./sodhi";
import { money } from "./ui";

const channelId = "sodhi";
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
  }),
});

async function reconcile(rows, requestPermission) {
  const active = rows.some(isActive);
  let enabled = false;
  let canAsk = true;
  if (active) {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(channelId, {
        name: "Sodhi reminders", importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    let permission = await Notifications.getPermissionsAsync();
    if (requestPermission && !permission.granted && permission.canAskAgain) {
      permission = await Notifications.requestPermissionsAsync();
    }
    enabled = permission.granted;
    canAsk = permission.canAskAgain;
    if (enabled && Platform.OS === "android") {
      const channel = await Notifications.getNotificationChannelAsync(channelId);
      if (channel?.importance === Notifications.AndroidImportance.NONE) {
        enabled = false;
        canAsk = false;
      }
    }
  }
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  const owned = pending.filter((entry) => entry.identifier.startsWith("sodhi-"));
  const capacity = Math.max(0, 60 - (pending.length - owned.length));
  const desired = new Map();
  for (const item of enabled ? planReminders(rows, new Date(), capacity) : []) {
    const title = item.name;
    const body = money(item.amount) + " is due " + (item.advance ? "tomorrow." : "today.");
    desired.set(item.id, { identifier: item.id,
      content: { title, body, sound: "default", data: { scheduledAt: item.date.getTime() } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: item.date, channelId },
    });
  }
  const last = Array.from(desired.values()).pop();
  for (const entry of owned) {
    const next = desired.get(entry.identifier);
    if (next && next.content.title === entry.content.title && next.content.body === entry.content.body &&
        next.content.data.scheduledAt === entry.content.data?.scheduledAt) {
      desired.delete(entry.identifier);
    } else {
      await Notifications.cancelScheduledNotificationAsync(entry.identifier);
    }
  }
  for (const next of desired.values()) await Notifications.scheduleNotificationAsync(next);
  if (!active) return {};
  if (!enabled) return { message: "Phone notifications are off. You can still check due dates here.", action: canAsk ? "enable" : "settings" };
  return { message: last ? "Reminders queued through " + last.trigger.date.toLocaleDateString("en-GB") + ". Open Orbit to refresh upcoming reminders." : capacity ? "There are no upcoming reminder dates." : "Your phone’s reminder queue is full." };
}

export function useSodhiReminders(rows, loaded, today) {
  const [status, setStatus] = useState({});
  const [revision, refresh] = useState(0);
  const queue = useRef(Promise.resolve());
  const prompt = useRef(false);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh((n) => n + 1);
    });
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!loaded) return;
    let current = true;
    queue.current = queue.current.then(async () => {
      if (!current) return;
      const ask = prompt.current;
      prompt.current = false;
      try {
        const result = await reconcile(rows, ask);
        if (current) setStatus(result);
      } catch {
        if (current) setStatus({ message: "Your schedule is saved. Phone reminders could not be updated.", action: "retry" });
      }
    });
    return () => { current = false; };
  }, [rows, loaded, today, revision]);
  return { ...status, activate: async () => {
    if (status.action === "settings") {
      try { await Linking.openSettings(); }
      catch { setStatus({ message: "Open phone settings and allow Orbit Ledger notifications.", action: "retry" }); }
    } else {
      prompt.current = status.action === "enable";
      refresh((n) => n + 1);
    }
  } };
}
