import React, { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { cents, isDate, localDay } from "./ledger";
import { dueDay, isActive, nextInstallment, remainingCount, recordPayment, undoPayment } from "./sodhi";
import { Action, Balance, Field, DateField, Label, dayLabel, money, s, uid } from "./ui";

export function SodhiDashboard({ rows, today, busy, open, reminders }) {
  const sorted = [...rows].sort((a, b) => Number(isActive(b)) - Number(isActive(a)) ||
    nextInstallment(a).due.localeCompare(nextInstallment(b).due));
  return <>
    <Text style={s.heading}>Sodhi</Text>
    <Action title="Add a Sodhi" onPress={() => open(null)} disabled={busy} />
    {!!reminders.message && <View style={s.panel}>
      <Text style={s.hint}>{reminders.message}</Text>
      {!!reminders.action && <Action secondary onPress={reminders.activate}
        title={{ enable: "Enable notifications", settings: "Open settings", retry: "Retry reminders" }[reminders.action]} />}
    </View>}
    {!sorted.length && <Text style={s.hint}>Add your first Sodhi to track contributions and get payment reminders.</Text>}
    {sorted.map((row) => {
      const next = nextInstallment(row);
      return <Pressable key={row.id} style={s.panel} accessibilityRole="button"
        accessibilityHint="Opens payment history and schedule" disabled={busy} onPress={() => open(row.id)}>
        <Text style={s.subtitle}>{row.name}</Text>
        <Text style={s.body}>{progressLabel(row)}</Text>
        <Text style={isActive(row) && next.due < today ? s.error : s.hint}>
          {isActive(row) ? dueLabel(next.due, today) + " · " + money(next.amount) : scheduleStatus(row)}
        </Text>
      </Pressable>;
    })}
  </>;
}

function progressLabel(row) {
  return row.payments.length + (row.installments ? " of " + row.installments : "") + " paid";
}

function scheduleStatus(row) {
  return row.ended ? "Ended" : "Completed";
}

function dueLabel(due, today) {
  const status = due < today ? "Overdue" : due === today ? "Due today" : "Next due";
  return status + " · " + dayLabel(due);
}

export function SodhiDetail({ row, today, busy, save, edit }) {
  const next = nextInstallment(row);
  const last = row.payments[row.payments.length - 1];
  const contributed = row.payments.reduce((sum, payment) => sum + payment.amount, 0);
  const restored = row.restored ?? [];
  const remaining = (remainingCount(row) - restored.length) * row.amount +
    restored.reduce((sum, payment) => sum + payment.amount, 0);
  const active = isActive(row);
  return <>
    <Text style={s.heading}>{row.name}</Text>
    <Balance title="TOTAL CONTRIBUTED" amount={contributed} footer={progressLabel(row)} />
    <View style={s.panel}>
      <Text style={s.subtitle}>{active ? dueLabel(next.due, today) : scheduleStatus(row)}</Text>
      {active && <Text style={s.body}>{money(next.amount)} due · {row.frequency}</Text>}
      {row.installments != null && !row.ended && <Text style={s.body}>{money(remaining)} remaining</Text>}
      {active && <Text style={s.hint}>Reminder at {row.time} the day before and on the due date</Text>}
    </View>
    {active && <Action title="Mark as paid" disabled={busy} onPress={() =>
      Alert.alert("Record contribution?", money(next.amount) + " due " + dayLabel(next.due) + ".", [
        { text: "Cancel", style: "cancel" },
        { text: "Mark as paid", onPress: () => save(recordPayment(row, localDay())) },
      ])} />}
    {!row.ended && <Action secondary title="Edit schedule" disabled={busy} onPress={edit} />}
    <Text style={s.section}>Payment history</Text>
    {!last && <Text style={s.hint}>Your first contribution will appear here when you mark it paid.</Text>}
    {row.payments.slice().reverse().map((payment) => <View key={payment.due} style={s.item}>
      <View style={{ flex: 1 }}>
        <Text style={s.body}>Paid {dayLabel(payment.paidOn)}</Text>
        <Text style={s.hint}>Due {dayLabel(payment.due)}</Text>
      </View>
      <Text style={s.figure}>{money(payment.amount)}</Text>
    </View>)}
    {last && <Action secondary title="Undo latest payment" disabled={busy} onPress={() =>
      Alert.alert("Undo latest payment?", "Remove the " + money(last.amount) + " payment for " +
        dayLabel(last.due) + (row.ended ? "? This schedule has ended." : " and restore that installment as unpaid?"), [
        { text: "Cancel", style: "cancel" }, { text: "Undo payment", onPress: () => save(undoPayment(row)) },
      ])} />}
  </>;
}

export function SodhiForm({ row, busy, save }) {
  const [name, setName] = useState(row?.name ?? "");
  const [amount, setAmount] = useState(row ? (row.amount / 100).toFixed(2) : "");
  const [frequency, setFrequency] = useState(row?.frequency ?? "monthly");
  const [due, setDue] = useState(row ? dueDay(row) : localDay());
  const [time, setTime] = useState(row?.time ?? "09:00");
  const [count, setCount] = useState(row?.installments?.toString() ?? "");
  const [error, setError] = useState("");
  function submit() {
    if (!name.trim()) return setError("Enter a Sodhi name.");
    if (!cents(amount)) return setError("Enter a positive amount with up to two decimal places.");
    if (!isDate(due)) return setError("Choose a valid due date.");
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return setError("Enter a time from 00:00 to 23:59.");
    const installments = count.trim() ? Number(count.trim()) : null;
    const committed = (row?.payments.length ?? 0) + (row?.restored?.length ?? 0);
    if (installments !== null && (!/^\d+$/.test(count.trim()) || !Number.isSafeInteger(installments) ||
        installments < Math.max(1, committed) || !Number.isSafeInteger(installments * cents(amount)))) {
      return setError("Enter a whole installment count of at least " + Math.max(1, committed) + " within the supported amount range.");
    }
    const last = row?.restored?.at(-1) ?? row?.payments.at(-1);
    if (last && due <= last.due) return setError("Choose a date after the installments already recorded.");
    const reset = !row || due !== dueDay(row) || frequency !== row.frequency;
    save({ ...(row ?? { id: uid(), payments: [], ended: false }),
      name: name.trim(), amount: cents(amount), frequency, time, installments,
      start: reset ? due : row.start, index: reset ? 0 : row.index });
  }
  return <>
    <Text style={s.heading}>{row ? "Edit Sodhi" : "Add a Sodhi"}</Text>
    <Field title="Sodhi name" value={name} onChangeText={setName} />
    <Field title="Contribution (₹)" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} />
    <Field title="Total installments (optional)" value={count} onChangeText={setCount}
      keyboardType="number-pad" placeholder="Leave blank for an ongoing Sodhi" />
    <Label>Payment frequency</Label>
    <View style={s.choices}>{["weekly", "monthly"].map((value) =>
      <Action key={value} title={value === "weekly" ? "Weekly" : "Monthly"}
        secondary={value !== frequency} onPress={() => setFrequency(value)} />)}</View>
    <DateField title={row?.restored?.length ? "Next regular due date after restored payments" : row ? "Next scheduled due date" : "First due date"} value={due} change={setDue} />
    <Field title="Reminder time (24-hour)" value={time} maxLength={5} placeholder="09:00" onChangeText={setTime} />
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    <Action title="Save schedule" disabled={busy} onPress={submit} />
    {row && <Action destructive title="End Sodhi" disabled={busy} onPress={() =>
      Alert.alert("End this Sodhi?", "Future reminders will stop. Your past contributions will stay in Sodhi.", [
        { text: "Cancel", style: "cancel" }, { text: "End Sodhi", style: "destructive", onPress: () => save({ ...row, ended: true }) },
      ])} />}
  </>;
}
