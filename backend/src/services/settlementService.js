export function simplifyDebts(balances) {
  if (!Array.isArray(balances)) {
    throw Object.assign(new Error('Invalid balances for suggestions'), { statusCode: 422 });
  }
  const seen = new Set();
  let sum = 0n;
  const creditors = [];
  const debtors = [];

  for (const balance of balances) {
    if (typeof balance?.userId !== 'string' || !balance.userId || seen.has(balance.userId) ||
        !Number.isSafeInteger(balance.balancePaise)) {
      throw Object.assign(new Error('Invalid balances for suggestions'), { statusCode: 422 });
    }
    seen.add(balance.userId);
    sum += BigInt(balance.balancePaise);
    if (balance.balancePaise > 0) creditors.push({ userId: balance.userId, amount: balance.balancePaise });
    if (balance.balancePaise < 0) debtors.push({ userId: balance.userId, amount: -balance.balancePaise });
  }
  if (sum !== 0n) {
    throw Object.assign(new Error('Balances must sum to zero for suggestions'), { statusCode: 422 });
  }

  const byId = (a, b) => a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0;
  creditors.sort(byId);
  debtors.sort(byId);
  const suggestions = [];
  let creditorIndex = 0;
  let debtorIndex = 0;

  while (creditorIndex < creditors.length && debtorIndex < debtors.length) {
    const creditor = creditors[creditorIndex];
    const debtor = debtors[debtorIndex];
    const amountPaise = Math.min(creditor.amount, debtor.amount);
    suggestions.push({ fromUser: debtor.userId, toUser: creditor.userId, amountPaise });
    creditor.amount -= amountPaise;
    debtor.amount -= amountPaise;
    if (creditor.amount === 0) creditorIndex += 1;
    if (debtor.amount === 0) debtorIndex += 1;
  }
  return suggestions;
}
