const test = require("node:test");
const assert = require("node:assert/strict");
const { dueDay, planReminders, recordPayment } = require("./sodhi");
const { localDay } = require("./ledger");

const row = { id: "family", name: "Family", amount: 100000, time: "09:00",
  frequency: "weekly", start: "2026-12-04", index: 0, ended: false, payments: [] };

test("paying before Friday removes both remaining notices for that installment", () => {
  const thursday = new Date("2026-12-03T08:59:00");
  const notices = planReminders([row], thursday, 4);
  assert.deepEqual(notices.map((r) => localDay(r.date)), ["2026-12-03", "2026-12-04", "2026-12-10", "2026-12-11"]);
  const paid = recordPayment(row, localDay(thursday));
  assert.deepEqual(paid.payments, [{ due: row.start, paidOn: "2026-12-03", amount: 100000 }]);
  assert.equal(dueDay(paid), "2026-12-11");
  assert.deepEqual(planReminders([paid], thursday, 2), notices.slice(2));
});

test("monthly installments recover their original day after a short month", () => {
  const monthly = { ...row, frequency: "monthly", start: "2028-01-31" };
  assert.deepEqual([0, 1, 2, 13].map((i) => dueDay(monthly, i)),
    ["2028-01-31", "2028-02-29", "2028-03-31", "2029-02-28"]);
  const first = { ...monthly, start: "2026-01-01" };
  const reminders = planReminders([first], new Date("2025-12-30T12:00:00"), 2);
  assert.equal(localDay(reminders[0].date), "2025-12-31");
  assert.equal(reminders[0].date.getHours(), 9);
});

test("overdue installments stay outstanding while future reminders continue", () => {
  const now = new Date("2027-01-01T09:01:00");
  assert.equal(dueDay(row), row.start);
  assert.equal(localDay(planReminders([row], now, 1)[0].date), "2027-01-07");
  assert.equal(dueDay(recordPayment(row, localDay(now))), "2026-12-11");
});

test("the device queue prioritizes soonest notices and omits ended schedules", () => {
  const next = { ...row, id: "other", start: "2026-12-06", time: "14:15" };
  const now = new Date("2026-12-03T10:00:00");
  const reminders = planReminders([next, row, { ...row, id: "ended", ended: true }], now, 3);
  assert.deepEqual(reminders.map((r) => [localDay(r.date), r.date.getHours(), r.date.getMinutes()]),
    [["2026-12-04", 9, 0], ["2026-12-05", 14, 15], ["2026-12-06", 14, 15]]);
  assert.deepEqual(planReminders([row], now, 0), []);
});

test("a fixed schedule stops at its final installment and undo restores future alerts", () => {
  const { undoPayment, isActive } = require("./sodhi");
  const now = new Date("2026-12-03T12:00:00");
  const fixed = { ...row, installments: 2 };
  const paid = recordPayment(fixed, "2026-12-03");
  const complete = recordPayment(paid, "2026-12-03");
  assert.equal(planReminders([fixed], now).length, 3);
  assert.equal(isActive(complete), false);
  assert.deepEqual(planReminders([complete], now), []);
  assert.equal(recordPayment(complete, "2026-12-03"), complete);
  const undone = undoPayment(complete);
  assert.deepEqual(undone, paid);
  assert.deepEqual(planReminders([undone], now).map((r) => localDay(r.date)), ["2026-12-10", "2026-12-11"]);
  assert.deepEqual(planReminders([{ ...undone, ended: true }], now), []);
});

test("undo after a schedule edit restores original terms and preserves the edited future schedule", () => {
  const { undoPayment, nextInstallment } = require("./sodhi");
  const paid = recordPayment(recordPayment(row, row.start), row.start);
  const edited = { ...paid, amount: 50000, index: 0, start: "2027-01-01", installments: 3 };
  const undone = undoPayment(undoPayment(edited));
  assert.deepEqual(nextInstallment(undone), { due: row.start, amount: row.amount });
  const dates = planReminders([undone], new Date("2026-12-01T12:00:00")).filter((r) => !r.advance);
  assert.deepEqual(dates.map((r) => [localDay(r.date), r.amount]),
    [[row.start, row.amount], ["2026-12-11", row.amount], ["2027-01-01", 50000]]);
  const caughtUp = recordPayment(recordPayment(undone, row.start), row.start);
  assert.deepEqual(caughtUp.payments, paid.payments);
  assert.deepEqual(nextInstallment(caughtUp), { due: edited.start, amount: edited.amount });
});
