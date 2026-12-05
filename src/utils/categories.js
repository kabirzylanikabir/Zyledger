export const DEFAULT_INCOME_CATEGORIES = ["Sales", "Services", "Other income"];

export const DEFAULT_EXPENSE_CATEGORIES = [
  "Supplies",
  "Rent",
  "Transport",
  "Salaries",
  "Utilities",
  "Marketing",
  "Other expense",
];

export const PAYMENT_METHODS = [
  { id: "cash", label: "Cash" },
  { id: "transfer", label: "Bank transfer" },
  { id: "pos", label: "POS" },
  { id: "card", label: "Card" },
];

export function paymentMethodLabel(id) {
  if (!id) return "Not specified";
  return PAYMENT_METHODS.find((method) => method.id === id)?.label || "Not specified";
}

export function normalizeCategoryList(list, fallback) {
  const source = Array.isArray(list) ? list : fallback;
  const cleaned = [];
  const seen = new Set();

  for (const item of source) {
    const name = String(item || "").trim();
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    cleaned.push(name);
  }

  return cleaned.length > 0 ? cleaned : [...fallback];
}

export function withCurrentCategory(list, current) {
  const name = String(current || "").trim();
  if (!name) return list;
  if (list.some((item) => item.toLowerCase() === name.toLowerCase())) return list;
  return [name, ...list];
}
