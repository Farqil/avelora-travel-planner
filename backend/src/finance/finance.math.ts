/**
 * Money calculations, kept free of the database so they are easy to test and explain.
 * All amounts are whole rupiah (integers).
 */

/**
 * Splits `amount` equally between members (AR-39).
 * Rupiah has no cents, so the leftover rupiah go one each to the first members:
 * 100 between 3 people -> 34, 33, 33. The parts always add up to `amount`.
 */
export function splitEvenly(amount: number, memberIds: string[]): Map<string, number> {
  const base = Math.floor(amount / memberIds.length);
  let leftover = amount - base * memberIds.length;
  const parts = new Map<string, number>();
  for (const id of memberIds) {
    parts.set(id, base + (leftover > 0 ? 1 : 0));
    leftover--;
  }
  return parts;
}

export interface Transfer {
  fromMemberId: string;
  toMemberId: string;
  amount: number;
}

/**
 * Who pays whom to settle up (AR-41).
 * `balances` maps a member to what they paid minus their share: positive = gets money back,
 * negative = owes money. The balances of a trip always add up to 0.
 *
 * Greedy method: the biggest debtor pays the biggest creditor as much as possible, repeat.
 * Each step settles at least one person, so n people need at most n - 1 transfers.
 */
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
    transfers.push({ fromMemberId: debtors[d].id, toMemberId: creditors[c].id, amount });
    debtors[d].left -= amount;
    creditors[c].left -= amount;
    if (debtors[d].left === 0) d++;
    if (creditors[c].left === 0) c++;
  }
  return transfers;
}
