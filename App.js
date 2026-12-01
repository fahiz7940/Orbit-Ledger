import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import Storage from "expo-sqlite/kv-store";
import { localDay, cents, remaining, validateDebt, debtRecord } from "./ledger";
import { debtKey, expenseKey, sodhiKey, readRecords, writeRecords } from "./storage";
import UpdateNotice from "./UpdateNotice";
import { SodhiDashboard, SodhiDetail, SodhiForm } from "./SodhiScreens";
import { useSodhiReminders } from "./sodhiReminders";
import { ExpenseDashboard, ExpenseForm } from "./ExpenseScreens";
import { s, lime, muted, money, dayLabel, uid, Label, Action, Field, DateField, Balance, confirmDelete } from "./ui";

function Screen() {
  const [debts, setDebts] = useState([]),
    [loaded, setLoaded] = useState(false),
    [busy, setBusy] = useState(false);
  const [expenses, setExpenses] = useState([]);
  const [sodhis, setSodhis] = useState([]);
  const [month, setMonth] = useState(() => localDay().slice(0, 7));
  const [filter, setFilter] = useState(null);
  const [page, go] = useState("home"),
    [selected, select] = useState(null),
    [tab, setTab] = useState("Active"),
    [error, fail] = useState("");
  const [name, setName] = useState(""),
    [amount, setAmount] = useState(""),
    [start, setStart] = useState(localDay),
    [due, setDue] = useState(localDay),
    [today, setToday] = useState(localDay);
  const reminders = useSodhiReminders(sodhis, loaded, today);
  const lock = useRef(false),
    scroll = useRef(null);
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [page, selected]);
  async function load() {
    fail("");
    try {
      const [storedDebts, storedExpenses, storedSodhis] = await Promise.all([
        readRecords(Storage, debtKey), readRecords(Storage, expenseKey), readRecords(Storage, sodhiKey),
      ]);
      setDebts(storedDebts);
      setExpenses(storedExpenses);
      setSodhis(storedSodhis);
      setLoaded(true);
    } catch {
      fail("Your ledger could not be opened. Try again.");
    }
  }
  useEffect(() => {
    load();
    const refresh = () => setToday(localDay());
    const timer = setInterval(refresh, 30000);
    const sub = AppState.addEventListener("change", refresh);
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  function navigate(next) {
    fail("");
    go(next);
  }
  const backPage = page === "pay" || page === "edit" ? "detail"
    : page === "sodhiForm" && selected ? "sodhiDetail"
    : page === "sodhiDetail" || page === "sodhiForm" ? "sodhi" : page === "expenseForm" ? "expenses" : "home";
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (busy) return true;
        if (page === "home") return false;
        navigate(backPage);
        return true;
      },
    );
    return () => subscription.remove();
  }, [page, busy, backPage]);
  function openNew() {
    setName("");
    setAmount("");
    setStart(localDay());
    setDue(localDay());
    navigate("new");
  }
  const debt = debts.find((d) => d.id === selected);
  const active = debts.filter((d) => remaining(d) > 0);
  const listed = (
    tab === "Active" ? active : debts.filter((d) => !remaining(d))
  )
    .slice()
    .sort((a, b) => a.due.localeCompare(b.due));
  const repaid = debts.reduce((sum, d) => sum + d.amount - remaining(d), 0);
  const status = (d) =>
    !remaining(d)
      ? "Settled"
      : d.due < today
        ? "Overdue"
        : d.due === today
          ? "Due today"
          : "Upcoming";
  async function save(key, next, done) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    fail("");
    try {
      await writeRecords(Storage, key, next);
      if (key === debtKey) setDebts(next);
      else if (key === sodhiKey) setSodhis(next);
      else setExpenses(next);
      done();
    } catch {
      fail(
        "Could not save on this device. Your entry is still here. Try again.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function openEdit() {
    setName(debt.name);
    setAmount((debt.amount / 100).toFixed(2));
    setStart(debt.start);
    setDue(debt.due);
    navigate("edit");
  }
  function saveDebt() {
    const existing = page === "edit" ? debt : null;
    const problem = validateDebt(name, amount, start, due, localDay(), existing?.payments);
    if (problem) return fail(problem);
    const row = debtRecord(existing, existing?.id ?? uid(), name, amount, start, due);
    const next = existing ? debts.map((d) => d.id === row.id ? row : d) : [...debts, row];
    save(debtKey, next, () => {
      setTab(remaining(row) ? "Active" : "Settled");
      navigate(existing ? "detail" : "home");
    });
  }
  function deleteDebt() {
    confirmDelete("Delete debt?", "The debt to " + debt.name +
      " and its repayment history will be permanently removed.", () =>
      save(debtKey, debts.filter((d) => d.id !== debt.id), () => navigate("home")));
  }
  function saveSodhi(row) {
    const next = sodhis.some((entry) => entry.id === row.id)
      ? sodhis.map((entry) => entry.id === row.id ? row : entry) : [...sodhis, row];
    save(sodhiKey, next, () => { select(row.id); navigate("sodhiDetail"); });
  }
  function openExpense(id) {
    select(id);
    navigate("expenseForm");
  }
  function saveExpense(row) {
    const next = selected ? expenses.map((e) => e.id === selected ? row : e) : [...expenses, row];
    save(expenseKey, next, () => {
      setMonth(row.day.slice(0, 7));
      if (filter && filter !== row.category) setFilter(null);
      navigate("expenses");
    });
  }
  function repay() {
    const value = cents(amount);
    if (!value || value > remaining(debt))
      return fail(
        "Enter an amount between ₹0.01 and " + money(remaining(debt)) + ".",
      );
    const payment = { id: uid(), day: localDay(), amount: value };
    save(
      debtKey,
      debts.map((d) =>
        d.id === selected ? { ...d, payments: [...d.payments, payment] } : d,
      ),
      () => navigate("detail"),
    );
  }
  return (
    <SafeAreaView style={s.root}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          ref={scroll}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={s.wrap}
        >
          <View style={s.header}>
            <View style={s.brand}>
              <View style={s.logo}>
                <View style={s.dot} />
              </View>
              <Text style={s.brandName}>Orbit</Text>
            </View>
            {page !== "home" && page !== "expenses" && page !== "sodhi" && (
              <Action
                secondary
                title="‹  Back"
                disabled={busy}
                onPress={() => navigate(backPage)}
              />
            )}
          </View>
          <UpdateNotice />
          {!loaded ? (
            error ? (
              <>
                <Text style={s.error}>{error}</Text>
                <Action title="Retry" onPress={load} />
              </>
            ) : (
              <ActivityIndicator color={lime} />
            )
          ) : (
            <>
              {(page === "home" || page === "expenses" || page === "sodhi") && (
                <View style={s.tabs}>
                  {["Debts", "Expenses", "Sodhi"].map((section) => {
                    const target = section === "Debts" ? "home" : section.toLowerCase();
                    return (
                      <Pressable key={section} accessibilityRole="tab"
                        accessibilityState={{ selected: page === target }}
                        style={[s.tab, page === target && s.selected]}
                        onPress={() => {
                          if (target === page) return;
                          if (target === "expenses") {
                            setMonth(localDay().slice(0, 7));
                            setFilter(null);
                          }
                          navigate(target);
                        }}>
                        <Text style={{ color: page === target ? lime : muted, fontWeight: "700" }}>{section}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
              {page === "sodhi" && <SodhiDashboard rows={sodhis} {...{ today, busy, reminders }}
                open={(id) => { select(id); navigate(id ? "sodhiDetail" : "sodhiForm"); }} />}
              {page === "sodhiDetail" && <SodhiDetail row={sodhis.find((entry) => entry.id === selected)}
                {...{ busy, today }} save={saveSodhi} edit={() => navigate("sodhiForm")} />}
              {page === "sodhiForm" && <SodhiForm row={sodhis.find((entry) => entry.id === selected)}
                busy={busy} save={saveSodhi} />}
              {page === "expenses" && (
                <ExpenseDashboard {...{ expenses, month, setMonth, filter, setFilter, openExpense }} />
              )}
              {page === "expenseForm" && (
                <ExpenseForm expense={expenses.find((e) => e.id === selected)} today={today}
                  busy={busy} onSave={saveExpense} onDelete={() =>
                    save(expenseKey, expenses.filter((e) => e.id !== selected), () => navigate("expenses"))} />
              )}
              {page === "home" && (
                <>
                  <Text style={s.heading}>My ledger</Text>
                  <Balance
                    title="OUTSTANDING BALANCE"
                    amount={active.reduce((sum, d) => sum + remaining(d), 0)}
                    footer={
                      active.length +
                      " active " +
                      (active.length === 1 ? "debt" : "debts")
                    }
                  />
                  <View style={s.stats}>
                    <View style={s.stat}>
                      <Label>REPAID</Label>
                      <Text style={s.metric}>{money(repaid)}</Text>
                    </View>
                    <View style={s.stat}>
                      <Label>OVERDUE</Label>
                      <Text
                        style={[
                          s.metric,
                          {
                            color: active.some((d) => d.due < today)
                              ? "#FFB29A"
                              : "white",
                          },
                        ]}
                      >
                        {money(
                          active
                            .filter((d) => d.due < today)
                            .reduce((sum, d) => sum + remaining(d), 0),
                        )}
                      </Text>
                    </View>
                  </View>
                  <Action title="＋  Add a debt" onPress={openNew} />
                  <Text style={s.section}>Your debts</Text>
                  <View style={s.tabs}>
                    {["Active", "Settled"].map((t) => (
                      <Pressable
                        key={t}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: t === tab }}
                        onPress={() => setTab(t)}
                        style={[s.tab, t === tab && s.selected]}
                      >
                        <Text
                          style={{
                            fontWeight: "700",
                            color: t === tab ? lime : muted,
                          }}
                        >
                          {t}{" "}
                          {t === "Active"
                            ? active.length
                            : debts.length - active.length}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  {listed.length === 0 && (
                    <View style={s.panel}>
                      <Text style={s.subtitle}>
                        {tab === "Active"
                          ? "No active debts"
                          : "No settled debts"}
                      </Text>
                      <Text style={s.hint}>
                        {tab === "Active"
                          ? "Add a debt to track who you owe and when it’s due."
                          : "Fully repaid debts will appear here."}
                      </Text>
                    </View>
                  )}
                  {listed.map((d) => (
                    <Pressable
                      accessibilityRole="button"
                      key={d.id}
                      style={s.item}
                      onPress={() => {
                        select(d.id);
                        navigate("detail");
                      }}
                    >
                      <View style={s.avatar}>
                        <Text style={s.initial}>
                          {Array.from(d.name)[0].toUpperCase()}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={s.subtitle}>{d.name}</Text>
                        <Text style={s.hint}>
                          {status(d)} · {dayLabel(d.due)}
                        </Text>
                      </View>
                      <Text style={s.figure}>
                        {money(remaining(d) || d.amount)}
                      </Text>
                    </Pressable>
                  ))}
                </>
              )}
              {(page === "new" || page === "edit") && (
                <>
                  <Text style={s.heading}>{page === "edit" ? "Edit debt" : "Add a debt"}</Text>
                  <Field
                    title="Lender’s name"
                    value={name}
                    onChangeText={setName}
                    maxLength={100}
                    placeholder="Who did you borrow from?"
                  />
                  <Field
                    title="Amount borrowed (₹)"
                    keyboardType="decimal-pad"
                    value={amount}
                    onChangeText={setAmount}
                    placeholder="0.00"
                  />
                  <DateField
                    title="Borrowed on"
                    max={today}
                    value={start}
                    change={(v) => {
                      setStart(v);
                      if (v > due) setDue(v);
                    }}
                  />
                  <DateField
                    title="Repay by"
                    value={due}
                    min={start}
                    change={setDue}
                  />
                </>
              )}
              {page === "detail" && debt && (
                <>
                  <Text style={s.heading}>{debt.name}</Text>
                  <Balance
                    title="LEFT TO REPAY"
                    amount={remaining(debt)}
                    footer={status(debt) + " · Due " + dayLabel(debt.due)}
                  />
                  <View style={s.panel}>
                    <Label>BORROWED</Label>
                    <Text style={s.subtitle}>
                      {money(debt.amount)} on {dayLabel(debt.start)}
                    </Text>
                  </View>
                  {remaining(debt) > 0 && (
                    <Action
                      title="Record repayment"
                      disabled={busy}
                      onPress={() => {
                        setAmount("");
                        navigate("pay");
                      }}
                    />
                  )}
                  <Action secondary title="Edit debt" disabled={busy} onPress={openEdit} />
                  <Action destructive title="Delete debt" disabled={busy} onPress={deleteDebt} />
                  <Text style={s.section}>Repayment history</Text>
                  {debt.payments.length === 0 ? (
                    <Text style={s.hint}>No repayments recorded yet.</Text>
                  ) : (
                    [...debt.payments].reverse().map((p) => (
                      <View key={p.id} style={s.item}>
                        <Text style={[s.body, { flex: 1 }]}>
                          {dayLabel(p.day)}
                        </Text>
                        <Text style={s.figure}>{money(p.amount)}</Text>
                      </View>
                    ))
                  )}
                </>
              )}
              {page === "pay" && debt && (
                <>
                  <Text style={s.heading}>Record repayment</Text>
                  <Text style={s.body}>
                    You owe {debt.name} {money(remaining(debt))}.
                  </Text>
                  <Field
                    title="Amount repaid (₹)"
                    placeholder="0.00"
                    keyboardType="decimal-pad"
                    value={amount}
                    onChangeText={setAmount}
                  />
                  <Action
                    secondary
                    title="Use full balance"
                    onPress={() =>
                      setAmount((remaining(debt) / 100).toFixed(2))
                    }
                  />
                </>
              )}
              {!!error && (
                <Text accessibilityRole="alert" style={s.error}>
                  {error}
                </Text>
              )}
              {(page === "new" || page === "edit" || page === "pay") && (
                <Action
                  title={
                    busy
                      ? "Saving…"
                      : page !== "pay"
                        ? "Save debt"
                        : "Save repayment"
                  }
                  onPress={page === "pay" ? repay : saveDebt}
                  disabled={busy}
                />
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export default function App() {
  return (
    <SafeAreaProvider>
      <Screen />
    </SafeAreaProvider>
  );
}
