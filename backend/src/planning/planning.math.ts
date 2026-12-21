import { Pricing } from './entities/pricing';

// per-person costs from the plan; group prices are split and rounded up

const DAY_MS = 86_400_000;

/** one planned price for one traveller: per person as is, per group split */
export function pricePerPerson(
  item: { price: number; pricing: Pricing },
  travellers: number,
): number {
  return item.pricing === Pricing.PER_PERSON
    ? item.price
    : Math.ceil(item.price / travellers);
}

/** nights between two 'yyyy-mm-dd' dates: 15 -> 18 jan is 3 */
export function nightsBetween(checkIn: string, checkOut: string): number {
  const ms =
    Date.parse(`${checkOut}T00:00:00Z`) - Date.parse(`${checkIn}T00:00:00Z`);
  return Math.round(ms / DAY_MS);
}

type StayPrice = {
  pricePerNight: number;
  rooms: number;
  checkIn: string;
  checkOut: string;
};

/** a stay's total: price per room per night x nights x rooms */
export function stayTotal(stay: StayPrice): number {
  return (
    stay.pricePerNight * nightsBetween(stay.checkIn, stay.checkOut) * stay.rooms
  );
}

/** a stay's total split between the travellers */
export function stayPerPerson(stay: StayPrice, travellers: number): number {
  return Math.ceil(stayTotal(stay) / travellers);
}
