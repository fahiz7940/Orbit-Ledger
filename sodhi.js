const { localDay } = require("./ledger");

function dueDay(row, index = row.index) {
  const date = new Date(row.start + "T12:00:00");
  if (row.frequency === "weekly") {
    date.setDate(date.getDate() + 7 * index);
  } else {
    const anchor = date.getDate();
    date.setMonth(date.getMonth() + index + 1, 0);
    date.setDate(Math.min(anchor, date.getDate()));
  }
  return localDay(date);
}

function remainingCount(row) {
  return row.installments == null ? Infinity : Math.max(0, row.installments - row.payments.length);
}

function isActive(row) {
  return !row.ended && remainingCount(row) > 0;
}

function nextInstallment(row) {
  return row.restored?.[0] ?? { due: dueDay(row), amount: row.amount };
}

function undoPayment(row) {
  const last = row.payments[row.payments.length - 1];
  if (!last) return row;
  const payments = row.payments.slice(0, -1);
  if (!row.restored?.length && row.index > 0 && last.due === dueDay(row, row.index - 1) &&
      last.amount === row.amount) {
    return { ...row, payments, index: row.index - 1 };
  }
  // Preserve the original installment even if later terms changed.
  const restored = [{ due: last.due, amount: last.amount }, ...(row.restored ?? [])];
  return { ...row, payments, restored };
}

function recordPayment(row, paidOn) {
  if (!isActive(row)) return row;
  const payment = { ...nextInstallment(row), paidOn };
  const next = row.restored?.length ? { restored: row.restored.slice(1) } : { index: row.index + 1 };
  return { ...row, ...next, payments: [...row.payments, payment] };
}

// Keep the nearest notices across all schedules within the native pending limit.
function planReminders(rows, now, limit = 60) {
  const reminders = [];
  for (const row of rows.filter(isActive)) {
    const start = new Date(row.start + "T12:00:00");
    const elapsed = row.frequency === "weekly"
      ? Math.floor((now - start) / (7 * 86400000))
      : (now.getFullYear() - start.getFullYear()) * 12 + now.getMonth() - start.getMonth();
    let index = Math.max(row.index, elapsed - 1);
    let count = 0;
    function addInstallment({ due, amount }) {
      for (const advance of [1, 0]) {
        const date = new Date(due + "T" + row.time + ":00");
        date.setDate(date.getDate() - advance);
        if (date <= now) continue;
        reminders.push({ id: "sodhi-" + row.id + "-" + due + "-" + advance,
          date, name: row.name, amount, advance });
        count++;
      }
    }
    const restored = row.restored ?? [];
    for (const installment of restored) addInstallment(installment);
    const end = row.index + remainingCount(row) - restored.length;
    while (count < limit && index < end) addInstallment({ due: dueDay(row, index++), amount: row.amount });
  }
  return reminders.sort((a, b) => a.date - b.date).slice(0, limit);
}

module.exports = { dueDay, nextInstallment, remainingCount, isActive, recordPayment, undoPayment, planReminders };
