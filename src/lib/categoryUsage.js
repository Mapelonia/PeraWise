// How many records point at a category. Custom categories can only be deleted when this is zero.
export function categoryUsage(type, id, { transactions, rules, budgetMonths }) {
  const tx = transactions.filter((t) => t.type === type && t.category === id).length;
  const rl = rules.filter((r) => r.type === type && r.category === id).length;
  const bg = type === "expense" ? Object.values(budgetMonths).filter((m) => m.categories?.[id]).length : 0;
  return { transactions: tx, rules: rl, budgets: bg, total: tx + rl + bg };
}
