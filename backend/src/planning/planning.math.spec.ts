import { Pricing } from './entities/pricing';
import {
  nightsBetween,
  stayPerPerson,
  stayTotal,
  pricePerPerson,
} from './planning.math';

describe('planning math', () => {
  it('keeps a per-person transport price and splits a group price, rounding up', () => {
    expect(
      pricePerPerson({ price: 800_000, pricing: Pricing.PER_PERSON }, 4),
    ).toBe(800_000);
    expect(
      pricePerPerson({ price: 900_000, pricing: Pricing.PER_GROUP }, 4),
    ).toBe(225_000);
    expect(
      pricePerPerson({ price: 1_000_000, pricing: Pricing.PER_GROUP }, 3),
    ).toBe(333_334);
  });

  it('counts nights between dates, across months and years', () => {
    expect(nightsBetween('2027-01-15', '2027-01-18')).toBe(3);
    expect(nightsBetween('2026-12-30', '2027-01-02')).toBe(3);
  });

  it('prices a stay per room per night and splits it between travellers', () => {
    const villa = {
      pricePerNight: 750_000,
      rooms: 2,
      checkIn: '2027-01-15',
      checkOut: '2027-01-18',
    };
    expect(stayTotal(villa)).toBe(4_500_000);
    expect(stayPerPerson(villa, 4)).toBe(1_125_000);
  });
});
