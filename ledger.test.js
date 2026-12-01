const test = require("node:test");
const assert = require("node:assert/strict");
const { cents, isDate, remaining, validateDebt, debtRecord } = require("./ledger");
test("parses exact paise and rejects unsupported amounts", () => {
  for (const [value, expected] of [
    ["1.01", 101],
    ["0.1", 10],
    ["0.01", 1],
    ["0.001", 0],
    ["-1", 0],
    ["12x", 0],
  ])
    assert.equal(cents(value), expected);
});
test("validates calendar dates, borrowing date and repayment deadline", () => {
  assert.ok(isDate("2024-02-29"));
  assert.equal(isDate("2026-02-29"), false);
  const check = (a, b) => validateDebt("Sam", "1", a, b, "2026-11-24");
  assert.ok(check("2026-11-25", "2026-12-05"));
  assert.ok(check("2026-11-24", "2026-11-23"));
  assert.equal(check("2026-11-24", "2026-11-24"), "");
});
test("partial payments leave the correct balance and full payment settles it", () => {
  const debt = { amount: 15550, payments: [{ amount: 2550 }] };
  assert.equal(remaining(debt), 13000);
  debt.payments.push({ amount: 13000 });
  assert.equal(remaining(debt), 0);
});

const priorDebt = {
  id: "old-id", name: "Sam", amount: 20000, start: "2025-11-01", due: "2025-12-01",
  payments: [
    { id: "b", day: "2025-11-15", amount: 5001 },
    { id: "a", day: "2025-11-10", amount: 4999 },
  ],
};

test("editing a partially repaid debt preserves its ID and full history", () => {
  const edited = debtRecord(priorDebt, "unused", " Kim ", "150.01", "2025-11-02", "2025-12-10");
  assert.deepEqual(edited, { ...priorDebt, name: "Kim", amount: 15001, start: "2025-11-02", due: "2025-12-10" });
  assert.equal(remaining(edited), 5001);
  assert.equal(remaining(priorDebt), 10000);
});

test("editing to exactly the repaid amount settles a debt and increasing it reopens it", () => {
  const edit = (d, amount) => debtRecord(d, d.id, d.name, amount, d.start, d.due);
  const settled = edit(priorDebt, "100");
  assert.equal(remaining(settled), 0);
  assert.equal(remaining(edit(settled, "100.01")), 1);
});

test("edited terms must cover all repayments and include the earliest repayment date", () => {
  const check = (amount, start) =>
    validateDebt("Sam", amount, start, priorDebt.due, "2025-12-10", priorDebt.payments);
  assert.match(check("99.99", priorDebt.start), /already repaid/);
  assert.match(check("100", "2025-11-11"), /first repayment/);
  assert.equal(check("100", "2025-11-10"), "");
});
