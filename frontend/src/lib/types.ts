// shapes returned by the avelora api.

export interface User {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  homeCity: string | null;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  // seconds until the access token expires.
  expiresIn: number;
}

export type TripStatus = 'DRAFT' | 'PLANNING' | 'UPCOMING' | 'ONGOING' | 'COMPLETED';
export type TripRole = 'OWNER' | 'EDITOR' | 'VIEWER';

export const TRIP_STATUSES: TripStatus[] = ['DRAFT', 'PLANNING', 'UPCOMING', 'ONGOING', 'COMPLETED'];

export interface TripMember {
  id: string;
  tripId: string;
  userId: string | null;
  user: User | null;
  displayName: string;
  role: TripRole;
  isGuest: boolean;
  joinedAt: string;
}

export interface Trip {
  id: string;
  title: string;
  description: string | null;
  origin: string | null;
  destination: string | null;
  // "yyyy-mm-dd"
  startDate: string | null;
  endDate: string | null;
  status: TripStatus;
  coverUrl: string | null;
  // the same budget for every traveller; 0 = not set.
  budgetPerPerson: number;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  myRole: TripRole;
}

export interface TripListItem extends Trip {
  memberCount: number;
}

export interface TripDetail extends Trip {
  members: TripMember[];
}

export type TripStats = Record<TripStatus, number> & { total: number };

export interface Paginated<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED';

// an invitation to join a trip, addressed to an email.
export interface TripInvitation {
  id: string;
  tripId: string;
  email: string;
  role: TripRole;
  status: InvitationStatus;
  // set when accepting links an existing guest participant to the invitee's account.
  guestMemberId: string | null;
  guestMember: TripMember | null;
  invitedBy: User;
  createdAt: string;
}

// one of my invitations, from get /invitations: also carries the trip.
export interface MyInvitation extends TripInvitation {
  trip: Omit<Trip, 'myRole'>;
}

export type ExpenseCategory = 'TRANSPORT' | 'ACCOMMODATION' | 'FOOD' | 'ACTIVITY' | 'SOUVENIR' | 'OTHER';
export type ExpenseType = 'PERSONAL' | 'SHARED';
export const EXPENSE_CATEGORIES: ExpenseCategory[] = ['TRANSPORT', 'ACCOMMODATION', 'FOOD', 'ACTIVITY', 'SOUVENIR', 'OTHER'];
// covered by the fixed part of the budget (the plan), not the flexible part.
export const FIXED_CATEGORIES: ExpenseCategory[] = ['TRANSPORT', 'ACCOMMODATION'];

export interface ExpenseShare {
  id: string;
  memberId: string;
  member: TripMember;
  amount: number;
}

export interface Expense {
  id: string;
  tripId: string;
  title: string;
  category: ExpenseCategory;
  type: ExpenseType;
  amount: number;
  // "yyyy-mm-dd"
  spentOn: string;
  paidById: string;
  paidBy: TripMember;
  shares: ExpenseShare[];
  receiptUrl: string | null;
  createdById: string;
  createdAt: string;
}

export interface Contribution {
  id: string;
  memberId: string;
  member: TripMember;
  amount: number;
  note: string | null;
  paidOn: string;
  createdById: string;
}

export type ByCategory = Record<ExpenseCategory, number>;

export interface MemberMoney {
  memberId: string;
  displayName: string;
  isGuest: boolean;
  cost: number;
  personalCost: number;
  sharedCost: number;
  // their part of food, souvenirs, activities and other.
  flexibleSpent: number;
  // null without a budget; negative = over budget.
  flexibleLeft: number | null;
  overBudget: boolean;
  paid: number;
  balance: number;
  contributed: number;
  costByCategory: ByCategory;
}

export interface FinanceSummary {
  budgetPerPerson: number;
  fixedPerPerson: number;
  flexiblePerPerson: number | null;
  totals: { spent: number; shared: number; personal: number; contributed: number; byCategory: ByCategory };
  members: MemberMoney[];
  settlements: { fromMemberId: string; toMemberId: string; amount: number; fromName: string; toName: string }[];
}

export type PriceLabel = 'OWN_QUOTE' | 'INDICATIVE' | 'SAMPLE' | 'REALTIME';

// where a price came from; typed-in prices are own_quote
export interface PriceSource {
  priceLabel: PriceLabel;
  provider: string | null;
  externalRef: string | null;
  priceFetchedAt: string | null;
  bookingUrl: string | null;
}

export type TransportMode = 'PLANE' | 'TRAIN' | 'BUS' | 'FERRY' | 'CAR' | 'MOTORBIKE' | 'OTHER';
export const TRANSPORT_MODES: TransportMode[] = ['PLANE', 'TRAIN', 'BUS', 'FERRY', 'CAR', 'MOTORBIKE', 'OTHER'];
export type Pricing = 'PER_PERSON' | 'PER_GROUP';

export interface TransportPlan extends PriceSource {
  id: string;
  mode: TransportMode;
  origin: string;
  destination: string;
  departureDate: string | null;
  departureTime: string | null;
  // round trip (pp): one price, with a day and time back
  roundTrip: boolean;
  returnDate: string | null;
  returnTime: string | null;
  operator: string | null;
  notes: string | null;
  price: number;
  pricing: Pricing;
  // worked out by the api from the number of travellers.
  perPerson: number;
}

export interface StayPlan extends PriceSource {
  id: string;
  name: string;
  location: string | null;
  checkIn: string;
  checkOut: string;
  rooms: number;
  // people sharing one room
  peoplePerRoom: number | null;
  // 'hh:mm' check-in and check-out
  checkInTime: string | null;
  checkOutTime: string | null;
  pricePerNight: number;
  notes: string | null;
  nights: number;
  total: number;
  perPerson: number;
}

// paid from the flexible budget: everything but transport and accommodation.
export type SpendingCategory = 'FOOD' | 'ACTIVITY' | 'SOUVENIR' | 'OTHER';
export const SPENDING_CATEGORIES: SpendingCategory[] = ['FOOD', 'ACTIVITY', 'SOUVENIR', 'OTHER'];

export interface SpendingPlan {
  id: string;
  category: SpendingCategory;
  title: string;
  date: string | null;
  // 'hh:mm', only with a date.
  startTime: string | null;
  endTime: string | null;
  place: string | null;
  notes: string | null;
  price: number;
  pricing: Pricing;
  perPerson: number;
}

// get /trips/:tripid/plan. amounts per traveller unless named otherwise.
export interface TripPlan {
  transports: TransportPlan[];
  stays: StayPlan[];
  spending: SpendingPlan[];
  travellers: number;
  fixedPerPerson: { transport: number; accommodation: number; total: number };
  // budget set aside per category
  spendingPerPerson: Record<SpendingCategory, number> & { total: number };
  // what itinerary activities cost per category, to track against it
  scheduledPerPerson: Record<SpendingCategory, number> & { total: number };
  // fixed + spending: the budget can't be lower.
  plannedPerPerson: number;
  budgetPerPerson: number;
  // budget - fixed: what travellers actually spend. null without a budget.
  flexiblePerPerson: number | null;
  // flexible - planned spending. null without a budget.
  unplannedPerPerson: number | null;
  budgetBelowPlan: boolean;
}

// get /places?q=: a city or country for origin, destination and accommodation fields.
export interface Place {
  id: string;
  kind: 'city' | 'country';
  name: string;
  region: string | null;
  country: string;
  countryCode: string;
  label: string;
  latitude: number | null;
  longitude: number | null;
}

// one line of an itinerary day; edit it at its source
export interface ItineraryEntry {
  kind: 'transport' | 'check-in' | 'check-out' | 'activity';
  sourceId: string;
  startTime: string | null;
  endTime: string | null;
  title: string;
  mode: TransportMode | null;
  category: ExpenseCategory;
  place: string | null;
  detail: string | null;
  notes: string | null;
  perPerson: number;
  overlaps: boolean;
  // the way back of a round trip
  returnLeg: boolean;
}

export interface ItineraryDay {
  date: string;
  // null for a day outside the trip's dates.
  dayNumber: number | null;
  outsideTrip: boolean;
  entries: ItineraryEntry[];
  stayTonight: { sourceId: string; name: string; location: string | null } | null;
  spendingPerPerson: number;
}

// get /trips/:tripid/itinerary
export interface Itinerary {
  trip: { id: string; title: string; destination: string | null; startDate: string | null; endDate: string | null };
  travellers: number;
  days: ItineraryDay[];
  unscheduled: ItineraryEntry[];
  spendingPerPerson: number;
}
