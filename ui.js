import React, { useState } from "react";
import { Alert, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { localDay } from "./ledger";

const lime = "#CCFF72",
  ink = "#101714",
  muted = "#A6B2A9";
const money = (value) =>
  "₹" + (value / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const dayLabel = (day) =>
  new Date(day + "T12:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2);
function Label({ children }) {
  return <Text style={s.label}>{children}</Text>;
}
function Action({ title, onPress, disabled, secondary = false, destructive = false }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.action,
        secondary && s.secondary,
        destructive && s.destructive,
        { opacity: disabled || pressed ? 0.6 : 1 },
      ]}
    >
      <Text style={[s.actionText, secondary && { color: lime }, destructive && s.dangerText]}>{title}</Text>
    </Pressable>
  );
}
function Field({ title, ...props }) {
  return (
    <View style={s.field}>
      <Label>{title}</Label>
      <TextInput
        accessibilityLabel={title}
        placeholderTextColor="#8A978F"
        selectionColor={lime}
        style={s.input}
        {...props}
      />
    </View>
  );
}
function DateField({ title, value, change, min, max }) {
  const [open, setOpen] = useState(false);
  const date = (str) => (str ? new Date(str + "T12:00:00") : undefined);
  return (
    <View style={s.field}>
      <Label>{title}</Label>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title + ", " + dayLabel(value)}
        style={s.input}
        onPress={() => setOpen(!open)}
      >
        <Text style={s.body}>{dayLabel(value)} ▾</Text>
      </Pressable>
      {open && (
        <DateTimePicker
          value={date(value)}
          mode="date"
          minimumDate={date(min)}
          maximumDate={date(max)}
          themeVariant="dark"
          display={Platform.OS === "ios" ? "inline" : "default"}
          onDismiss={() => setOpen(false)}
          onValueChange={(_, picked) => {
            change(localDay(picked));
            setOpen(false);
          }}
        />
      )}
    </View>
  );
}
function Balance({ title, amount, footer }) {
  return (
    <View style={s.balance}>
      <View pointerEvents="none" accessible={false} style={s.art}>
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            style={[s.ring, { right: -50 + i * 16, top: -55 + i * 13 }]}
          />
        ))}
      </View>
      <Text style={s.darkLabel}>{title}</Text>
      <Text style={s.total}>{money(amount)}</Text>
      <Text style={s.caption}>{footer}</Text>
    </View>
  );
}

function confirmDelete(title, message, onDelete) {
  Alert.alert(title, message, [
    { text: "Cancel", style: "cancel", isPreferred: true },
    { text: "Delete", style: "destructive", onPress: onDelete },
  ], { cancelable: true });
}
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: ink },
  wrap: {
    padding: 22,
    paddingBottom: 48,
    gap: 16,
    maxWidth: 640,
    width: "100%",
    alignSelf: "center",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 56,
  },
  brand: { flexDirection: "row", gap: 10, alignItems: "center" },
  logo: {
    width: 28,
    height: 28,
    borderWidth: 2,
    borderColor: lime,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "-30deg" }, { scaleY: 0.7 }],
  },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: lime },
  brandName: {
    color: "white",
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -1,
  },
  heading: {
    color: "#F3F7EF",
    fontSize: 38,
    fontWeight: "700",
    letterSpacing: -1.6,
  },
  balance: {
    backgroundColor: lime,
    borderRadius: 24,
    padding: 23,
    gap: 12,
    overflow: "hidden",
  },
  art: {
    position: "absolute",
    top: 0,
    right: 0,
    width: "52%",
    height: "100%",
    overflow: "hidden",
  },
  ring: {
    position: "absolute",
    width: 124,
    height: 175,
    borderRadius: 90,
    borderColor: "#ADD962",
    borderWidth: 1,
    transform: [{ rotate: "35deg" }],
  },
  darkLabel: {
    color: "#314227",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.3,
  },
  total: { fontSize: 43, fontWeight: "800", color: ink, letterSpacing: -2 },
  caption: { color: "#344629", fontSize: 14, fontWeight: "600" },
  stats: { flexDirection: "row", gap: 10 },
  stat: {
    flex: 1,
    backgroundColor: "#1C2821",
    padding: 15,
    borderRadius: 16,
    gap: 7,
  },
  metric: { color: "white", fontSize: 22, fontWeight: "700" },
  label: { color: muted, fontSize: 13, fontWeight: "700", letterSpacing: 0.6 },
  action: {
    backgroundColor: lime,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 46,
  },
  destructive: { backgroundColor: "#382723" },
  dangerText: { color: "#FFB29A" },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 12, borderRadius: 14, backgroundColor: "#1C2821" },
  secondary: { backgroundColor: "#25332A" },
  actionText: { color: ink, fontWeight: "800", fontSize: 16 },
  section: { fontSize: 23, fontWeight: "700", color: "white", marginTop: 10 },
  tabs: {
    flexDirection: "row",
    backgroundColor: "#19231D",
    padding: 4,
    borderRadius: 14,
  },
  tab: { flex: 1, alignItems: "center", padding: 12, borderRadius: 10 },
  selected: { backgroundColor: "#304031" },
  panel: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#344138",
    padding: 19,
    gap: 7,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderBottomWidth: 1,
    borderColor: "#334137",
    paddingVertical: 12,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#29392E",
    alignItems: "center",
    justifyContent: "center",
  },
  initial: { color: lime, fontWeight: "700" },
  subtitle: { color: "white", fontSize: 17, fontWeight: "600" },
  hint: { color: muted, fontSize: 14, lineHeight: 21 },
  figure: { color: lime, fontSize: 16, fontWeight: "700", maxWidth: "44%" },
  field: { gap: 8 },
  input: {
    backgroundColor: "#1E2A23",
    color: "white",
    borderWidth: 1,
    borderColor: "#3A493F",
    borderRadius: 13,
    padding: 15,
    fontSize: 17,
  },
  body: { color: "#EEF4EC", fontSize: 16 },
  error: { color: "#FFB29A", fontSize: 15 },
});

export { s, lime, muted, money, dayLabel, uid, Label, Action, Field, DateField, Balance, confirmDelete };
