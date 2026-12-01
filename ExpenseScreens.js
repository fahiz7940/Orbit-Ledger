import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { cents, localDay } from "./ledger";
import { categories, monthSummary, shiftMonth, validateExpense } from "./expenses";
import {
  Action, Balance, DateField, Field, Label, confirmDelete, dayLabel, lime, money, s, uid,
} from "./ui";

function CategoryChoices({ value, change, allowAll }) {
  const options = allowAll ? [null, ...categories] : categories;
  return (
    <View style={s.choices}>
      {options.map((category) => (
        <Pressable key={category ?? "All"} accessibilityRole="button"
          accessibilityState={{ selected: category === value }}
          onPress={() => change(category)}
          style={[s.chip, category === value && s.selected]}>
          <Text style={[s.body, category === value && { color: lime }]}>{category ?? "All"}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function ExpenseDashboard({ expenses, month, setMonth, filter, setFilter, openExpense }) {
  const { entries, breakdown, total, filtered } = monthSummary(expenses, month, filter);
  const monthLabel = new Date(month + "-01T12:00:00").toLocaleDateString("en-GB", {
    month: "long", year: "numeric",
  });
  return (
    <>
      <Text style={s.heading}>Expenses</Text>
      <View style={s.header}>
        <Action secondary title="‹ Prev" onPress={() => setMonth(shiftMonth(month, -1))} />
        <Text style={[s.subtitle, { flex: 1, textAlign: "center" }]}>{monthLabel}</Text>
        <Action secondary title="Next ›" onPress={() => setMonth(shiftMonth(month, 1))} />
      </View>
      <Balance title="WHOLE-MONTH TOTAL" amount={total} footer={monthLabel + " · All categories"} />
      <Action title="＋  Add an expense" onPress={() => openExpense(null)} />
      {total > 0 && (
        <View style={s.panel}>
          <Label>MONTHLY CATEGORY BREAKDOWN</Label>
          {categories.filter((name) => breakdown[name] > 0).map((name) => (
            <View style={s.item} key={name}>
              <Text style={[s.body, { flex: 1 }]}>{name}</Text>
              <Text style={s.figure}>{money(breakdown[name])}</Text>
            </View>
          ))}
        </View>
      )}
      <Text style={s.section}>Your expenses</Text>
      <Label>Filter by category</Label>
      <CategoryChoices allowAll value={filter} change={setFilter} />
      {filter && <Text style={s.subtitle}>{filter} subtotal · {money(filtered)}</Text>}
      {entries.length === 0 && (
        <Text style={s.hint}>{total === 0 ? "No expenses recorded for " + monthLabel + "."
          : "No " + filter + " expenses this month."}</Text>
      )}
      {entries.map((entry) => (
        <Pressable key={entry.id} accessibilityRole="button" accessibilityHint="Opens expense for editing"
          style={s.item} onPress={() => openExpense(entry.id)}>
          <View style={{ flex: 1 }}>
            <Text style={s.subtitle}>{entry.description}</Text>
            <Text style={s.hint}>{entry.category} · {dayLabel(entry.day)}</Text>
          </View>
          <Text style={s.figure}>{money(entry.amount)}</Text>
        </Pressable>
      ))}
    </>
  );
}

export function ExpenseForm({ expense, today, busy, onSave, onDelete }) {
  const [description, setDescription] = useState(expense?.description ?? "");
  const [amount, setAmount] = useState(expense ? (expense.amount / 100).toFixed(2) : "");
  const [category, setCategory] = useState(expense?.category ?? "Other");
  const [day, setDay] = useState(() => expense?.day ?? localDay());
  const [error, setError] = useState("");
  function submit() {
    const problem = validateExpense(description, amount, category, day, localDay());
    setError(problem);
    if (problem) return;
    onSave({ id: expense?.id ?? uid(), description: description.trim(), amount: cents(amount), category, day });
  }
  return (
    <>
      <Text style={s.heading}>{expense ? "Edit expense" : "Add an expense"}</Text>
      <Field title="Description" placeholder="What did you buy?" value={description} onChangeText={setDescription} />
      <Field title="Amount (₹)" keyboardType="decimal-pad" placeholder="0.00" value={amount} onChangeText={setAmount} />
      <Label>Category</Label>
      <CategoryChoices value={category} change={setCategory} />
      <DateField title="Expense date" value={day} change={setDay} max={today} />
      {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
      <Action title={busy ? "Saving…" : "Save expense"} disabled={busy} onPress={submit} />
      {expense && <Action destructive title="Delete expense" disabled={busy}
        onPress={() => confirmDelete("Delete expense?", "Permanently remove “" + expense.description +
          "” (" + money(expense.amount) + ")?", onDelete)} />}
    </>
  );
}
