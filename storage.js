const sodhiKey = "orbit.sodhi.v1";
const debtKey = "orbit.ledger.v1";
const expenseKey = "orbit.expenses.v1";

async function readRecords(storage, key) {
  const raw = await storage.getItem(key);
  if (raw === null) return [];
  const records = JSON.parse(raw);
  if (!Array.isArray(records)) throw new Error("Expected a list of records.");
  return records;
}

function writeRecords(storage, key, records) {
  return storage.setItem(key, JSON.stringify(records));
}

module.exports = { sodhiKey, debtKey, expenseKey, readRecords, writeRecords };
