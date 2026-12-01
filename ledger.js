function localDay(date = new Date()) {
  return [
    String(date.getFullYear()).padStart(4, "0"),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
function isDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T12:00:00");
  return Number.isFinite(date.getTime()) && localDay(date) === value;
}
function cents(input) {
  const text = input.trim();
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(text)) return 0;
  const [whole, fraction = ""] = text.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}
function remaining(debt) {
  return debt.amount - debt.payments.reduce((sum, p) => sum + p.amount, 0);
}
function validateDebt(name, amount, start, due, today, payments = []) {
  if (!name.trim()) return "Enter the name of the person you borrowed from.";
  if (!cents(amount))
    return "Enter a positive amount with up to two decimal places.";
  if (!isDate(start) || !isDate(due))
    return "Use a valid date in YYYY-MM-DD format.";
  if (start > today) return "The borrowing date is in the future.";
  if (due < start) return "Choose a due date on or after the borrowing date.";
  if (cents(amount) < payments.reduce((sum, payment) => sum + payment.amount, 0))
    return "The borrowed amount must cover the money you have already repaid.";
  if (payments.some((payment) => payment.day < start))
    return "Choose a borrowing date on or before your first repayment.";
  return "";
}
function debtRecord(existing, id, name, amount, start, due) {
  return {
    ...(existing || { id, payments: [] }),
    name: name.trim(), amount: cents(amount), start, due,
  };
}
module.exports = { localDay, isDate, cents, remaining, validateDebt, debtRecord };
