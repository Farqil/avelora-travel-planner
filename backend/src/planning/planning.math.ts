import { Pricing } from './entities/pricing';

/**
 * Costs per person from the plan (AR-34). Group prices are split between all travellers and
 * rounded up, so a budget that covers the estimate always covers the real split.
 */

/**
 * One planned price for one traveller: a transport leg or a food/activity plan.
 * Plane ticket Rp 800.000 per person -> 800.000; car Rp 900.000 for a group of 4 -> 225.000.
 */
export function pricePerPerson(item: { price: number; pricing: Pricing }, travellers: number): number {
  return item.pricing === Pricing.PER_PERSON ? item.price : Math.ceil(item.price / travellers);
}

/** Nights between two 'YYYY-MM-DD' dates: 15 -> 18 Jan is 3 nights. */
export function nightsBetween(checkIn: string, checkOut: string): number {
  const ms = Date.parse(`${checkOut}T00:00:00Z`) - Date.parse(`${checkIn}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

/** A stay's total: price per room per night x nights x rooms. */
export function stayTotal(stay: { pricePerNight: number; rooms: number; checkIn: string; checkOut: string }): number {
  return stay.pricePerNight * nightsBetween(stay.checkIn, stay.checkOut) * stay.rooms;
}

export function stayPerPerson(
  stay: { pricePerNight: number; rooms: number; checkIn: string; checkOut: string },
  travellers: number,
): number {
  return Math.ceil(stayTotal(stay) / travellers);
}
