const test = require("node:test");
const assert = require("node:assert/strict");
const { validateExpense, shiftMonth, monthSummary } = require("./expenses");
const { remaining } = require("./ledger");
const { readRecords, writeRecords, debtKey, expenseKey } = require("./storage");

test("expense validation checks description, paise, category and local date", () => {
  const check = (name, amount, category, day) => validateExpense(name, amount, category, day, "2024-02-29");
  assert.match(check(" ", "1", "Food", "2024-02-29"), /description/);
  for (const amount of ["0", "-1", "1.234", "tea"])
    assert.match(check("Tea", amount, "Food", "2024-02-29"), /positive amount/);
  assert.match(check("Tea", "1", "", "2024-02-29"), /category/);
  assert.match(check("Tea", "1", "Food", "2024-02-30"), /valid expense date/);
  assert.match(check("Tea", "1", "Food", "2024-03-01"), /earlier date/);
  assert.equal(check("Tea", "0.01", "Food", "2024-02-29"), "");
});

test("month navigation crosses year and leap-month boundaries", () => {
  assert.equal(shiftMonth("2025-01", -1), "2024-12");
  assert.equal(shiftMonth("2024-12", 1), "2025-01");
  assert.equal(shiftMonth("2024-03", -1), "2024-02");
  assert.equal(shiftMonth("2024-02", 1), "2024-03");
});

test("monthly totals and breakdown include all categories while the list and subtotal follow the filter", () => {
  const entries = [
    { day: "2024-02-01", category: "Food", amount: 101 },
    { day: "2024-01-31", category: "Food", amount: 200 },
    { day: "2024-02-29", category: "Bills", amount: 400 },
    { day: "2024-03-01", category: "Bills", amount: 800 },
    { day: "2024-02-29", category: "Food", amount: 2 },
  ];
  const all = monthSummary(entries, "2024-02", null);
  assert.deepEqual(all.entries, [entries[4], entries[2], entries[0]]);
  assert.equal(all.total, 503);
  const food = monthSummary(entries, "2024-02", "Food");
  assert.equal(food.total, 503);
  assert.equal(food.filtered, 103);
  assert.deepEqual(food.breakdown, all.breakdown);
  assert.equal(food.breakdown.Bills, 400);
  assert.deepEqual(food.entries, [entries[4], entries[0]]);
  assert.equal(monthSummary(entries, "2024-02", "Health").filtered, 0);
  const empty = monthSummary(entries, "2024-04", null);
  assert.equal(empty.total, 0);
  assert.deepEqual(empty.entries, []);
});

test("legacy ledger opens without migration and each collection saves independently", async () => {
  const raw = '[{"id":"old","name":"Ari","amount":12500,"start":"2025-12-01","due":"2026-01-01","payments":[{"id":"p","amount":2501,"day":"2025-12-15"}]}]';
  const values = new Map([["orbit.ledger.v1", raw]]);
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const [debt] = await readRecords(storage, debtKey);
  assert.equal(remaining(debt), 9999);
  assert.deepEqual(await readRecords(storage, expenseKey), []);
  const expenses = [{ id: "e", description: "Bus", category: "Transport", day: "2025-12-16", amount: 2500 }];
  await writeRecords(storage, expenseKey, expenses);
  assert.equal(values.get("orbit.ledger.v1"), raw);
  debt.payments.push({ id: "p2", day: "2025-12-17", amount: 9999 });
  await writeRecords(storage, debtKey, [debt]);
  assert.deepEqual(await readRecords(storage, expenseKey), expenses);
  assert.equal(remaining((await readRecords(storage, debtKey))[0]), 0);
});
