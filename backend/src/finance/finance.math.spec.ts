import { settle, splitEvenly } from './finance.math';

describe('splitEvenly()', () => {
  it('splits an amount that divides evenly', () => {
    expect([...splitEvenly(4_000_000, ['a', 'b', 'c', 'd']).values()]).toEqual([
      1_000_000, 1_000_000, 1_000_000, 1_000_000,
    ]);
  });

  it('gives the leftover rupiah to the first members, and the parts add up', () => {
    const parts = splitEvenly(100, ['a', 'b', 'c']);
    expect([...parts.values()]).toEqual([34, 33, 33]);
    expect([...parts.values()].reduce((s, v) => s + v, 0)).toBe(100);
  });

  it('gives everything to a single member', () => {
    expect(splitEvenly(55_500, ['a']).get('a')).toBe(55_500);
  });
});

describe('settle()', () => {
  it('returns no transfers when everyone is even', () => {
    expect(
      settle(
        new Map([
          ['a', 0],
          ['b', 0],
        ]),
      ),
    ).toEqual([]);
  });

  it('pays the creditor back from each debtor', () => {
    // a paid 300k for three people: a +200k, b -100k, c -100k.
    const transfers = settle(
      new Map([
        ['a', 200_000],
        ['b', -100_000],
        ['c', -100_000],
      ]),
    );
    expect(transfers).toEqual([
      { fromMemberId: 'b', toMemberId: 'a', amount: 100_000 },
      { fromMemberId: 'c', toMemberId: 'a', amount: 100_000 },
    ]);
  });

  it('settles everyone with at most n - 1 transfers', () => {
    const balances = new Map([
      ['a', 500],
      ['b', 300],
      ['c', -450],
      ['d', -350],
    ]);
    const transfers = settle(balances);
    expect(transfers.length).toBeLessThanOrEqual(3);

    // applying the transfers brings every balance to 0.
    for (const t of transfers) {
      balances.set(t.fromMemberId, balances.get(t.fromMemberId)! + t.amount);
      balances.set(t.toMemberId, balances.get(t.toMemberId)! - t.amount);
    }
    expect([...balances.values()].every((b) => b === 0)).toBe(true);
  });
});
