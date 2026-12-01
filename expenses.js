const { cents, isDate, localDay } = require("./ledger");

const categories = [
  "Food", "Transport", "Shopping", "Bills", "Health", "Education",
  "Entertainment", "Other",
];

function validateExpense(description, amount, category, day, today) {
  if (!description.trim()) return "Enter a description for this expense.";
  if (!cents(amount)) return "Enter a positive amount with up to two decimal places.";
  if (!categories.includes(category)) return "Choose an expense category.";
  if (!isDate(day)) return "Choose a valid expense date.";
  if (day > today) return "Choose today or an earlier date for this expense.";
  return "";
}

function shiftMonth(month, offset) {
  const first = new Date(month + "-01T12:00:00");
  first.setMonth(first.getMonth() + offset);
  return localDay(first).slice(0, 7);
}

function monthSummary(expenses, month, category) {
  const breakdown = Object.fromEntries(categories.map((name) => [name, 0]));
  let total = 0;
  const entries = [];
  for (const expense of expenses) {
    if (expense.day.slice(0, 7) !== month) continue;
    total += expense.amount;
    breakdown[expense.category] += expense.amount;
    if (!category || expense.category === category) entries.push(expense);
  }
  // The ledger appends new purchases. Show the latest entry first on tied dates.
  entries.reverse().sort((a, b) => b.day.localeCompare(a.day));
  return { entries, breakdown, total, filtered: category ? breakdown[category] : total };
}

module.exports = { categories, validateExpense, shiftMonth, monthSummary };
