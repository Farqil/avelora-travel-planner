// money math without the database, all in whole rupiah

/** splits an amount equally: 100 / 3 -> 34, 33, 33 */
export function splitEvenly(
  amount: number,
  memberIds: string[],
): Map<string, number> {
  const base = Math.floor(amount / memberIds.length);
  let leftover = amount - base * memberIds.length;
  const parts = new Map<string, number>();
  for (const id of memberIds) {
    parts.set(id, base + (leftover > 0 ? 1 : 0));
    leftover--;
  }
  return parts;
}

/** one payment that settles debts */
export interface Transfer {
  fromMemberId: string;
  toMemberId: string;
  amount: number;
}

/** who pays whom to settle up: the biggest debtor pays the biggest creditor, repeat */
export function settle(balances: Map<string, number>): Transfer[] {
  const debtors = [...balances]
    .filter(([, balance]) => balance < 0)
    .map(([id, balance]) => ({ id, left: -balance }))
    .sort((a, b) => b.left - a.left);
  const creditors = [...balances]
    .filter(([, balance]) => balance > 0)
    .map(([id, balance]) => ({ id, left: balance }))
    .sort((a, b) => b.left - a.left);

  const transfers: Transfer[] = [];
  let d = 0;
  let c = 0;
  while (d < debtors.length && c < creditors.length) {
    const amount = Math.min(debtors[d].left, creditors[c].left);
    transfers.push({
      fromMemberId: debtors[d].id,
      toMemberId: creditors[c].id,
      amount,
    });
    debtors[d].left -= amount;
    creditors[c].left -= amount;
    if (debtors[d].left === 0) d++;
    if (creditors[c].left === 0) c++;
  }
  return transfers;
}
