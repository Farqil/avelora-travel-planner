import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { definedOnly } from '../common/db';
import { rupiah } from '../mail/mail.service';
import { TripMember } from '../trips/entities/trip-member.entity';
import { Trip } from '../trips/entities/trip.entity';
import {
  CreateSpendingDto,
  CreateStayDto,
  CreateTransportDto,
  SetAllocationsDto,
  SetBudgetDto,
  UpdateSpendingDto,
  UpdateStayDto,
  UpdateTransportDto,
} from './dto/planning.dto';
import {
  SPENDING_CATEGORIES,
  SpendingCategory,
  SpendingPlan,
} from './entities/spending-plan.entity';
import { BudgetAllocation } from './entities/budget-allocation.entity';
import { StayPlan } from './entities/stay-plan.entity';
import { TransportPlan } from './entities/transport-plan.entity';
import {
  nightsBetween,
  pricePerPerson,
  stayPerPerson,
  stayTotal,
} from './planning.math';

// plan rows with what the api works out for them
export type TransportView = TransportPlan & { perPerson: number };
export type StayView = StayPlan & {
  nights: number;
  total: number;
  perPerson: number;
};
export type SpendingView = SpendingPlan & { perPerson: number };

// get /trips/:tripId/plan: amounts in rupiah, per traveller unless named otherwise
export interface TripPlan {
  transports: TransportView[];
  stays: StayView[];
  // planned food, activities, souvenirs and other costs
  spending: SpendingView[];
  travellers: number;
  // transport + accommodation: the fixed cost (ar-34)
  fixedPerPerson: { transport: number; accommodation: number; total: number };
  // budget set aside per category: food, activities, souvenirs, other (ar-33)
  spendingPerPerson: Record<SpendingCategory, number> & { total: number };
  // what the itinerary's activities cost per category, to track against the allocation
  scheduledPerPerson: Record<SpendingCategory, number> & { total: number };
  // fixed + spending: the budget can't be lower (ar-32, ar-34)
  plannedPerPerson: number;
  // the same for everyone; 0 = not set
  budgetPerPerson: number;
  // budget - fixed: what travellers actually spend; null without a budget
  flexiblePerPerson: number | null;
  // flexible - planned spending: room nothing is planned for yet
  unplannedPerPerson: number | null;
  // the plan grew past the budget after it was set (ar-35)
  budgetBelowPlan: boolean;
}

// the way back needs a round trip, and can't be before the way there
function assertReturn(leg: {
  roundTrip?: boolean;
  departureDate?: string | null;
  returnDate?: string | null;
  returnTime?: string | null;
}): void {
  if (!leg.roundTrip && (leg.returnDate || leg.returnTime)) {
    throw new BadRequestException(['A return date needs roundTrip: true']);
  }
  if (leg.returnTime && !leg.returnDate) {
    throw new BadRequestException(['Pick a return day before a return time']);
  }
  if (
    leg.departureDate &&
    leg.returnDate &&
    leg.returnDate < leg.departureDate
  ) {
    throw new BadRequestException([
      'returnDate must be on or after departureDate',
    ]);
  }
}

// at least one night: check-out after check-in
function assertStayDates(checkIn: string, checkOut: string): void {
  if (checkOut <= checkIn) {
    throw new BadRequestException(['checkOut must be after checkIn']);
  }
}

// a time needs a day, an end needs a start, and the end comes after the start
function assertSchedule(item: {
  date?: string | null;
  startTime?: string | null;
  endTime?: string | null;
}): void {
  if (item.startTime && !item.date) {
    throw new BadRequestException(['Pick a day before a time']);
  }
  if (item.endTime && !item.startTime) {
    throw new BadRequestException(['endTime needs a startTime']);
  }
  if (item.startTime && item.endTime && item.endTime <= item.startTime) {
    throw new BadRequestException(['endTime must be after startTime']);
  }
}

// the stored value unless the patch sends a new one (null included)
const patched = <T>(next: T | undefined, stored: T): T =>
  next !== undefined ? next : stored;

@Injectable()
export class PlanningService {
  constructor(
    @InjectRepository(TransportPlan)
    private readonly transports: Repository<TransportPlan>,
    @InjectRepository(StayPlan) private readonly stays: Repository<StayPlan>,
    @InjectRepository(SpendingPlan)
    private readonly spending: Repository<SpendingPlan>,
    @InjectRepository(Trip) private readonly trips: Repository<Trip>,
    @InjectRepository(BudgetAllocation)
    private readonly allocations: Repository<BudgetAllocation>,
    @InjectRepository(TripMember)
    private readonly members: Repository<TripMember>,
  ) {}

  // the whole plan with per-person costs and the budget, from five parallel queries
  async getPlan(tripId: string): Promise<TripPlan> {
    const [trip, transports, stays, spending, travellers] = await Promise.all([
      this.trips.findOneByOrFail({ id: tripId }),
      this.transports.find({
        where: { tripId },
        order: {
          departureDate: { direction: 'ASC', nulls: 'LAST' },
          departureTime: { direction: 'ASC', nulls: 'LAST' },
          createdAt: 'ASC',
        },
      }),
      this.stays.find({
        where: { tripId },
        order: { checkIn: 'ASC', createdAt: 'ASC' },
      }),
      this.spending.find({
        where: { tripId },
        order: {
          date: { direction: 'ASC', nulls: 'LAST' },
          startTime: { direction: 'ASC', nulls: 'LAST' },
          createdAt: 'ASC',
        },
      }),
      this.members.countBy({ tripId }),
    ]);
    const allocations = await this.allocations.findBy({ tripId });

    // per-person cost of every row
    const transportViews = transports.map((leg) =>
      Object.assign(leg, { perPerson: pricePerPerson(leg, travellers) }),
    );
    const stayViews = stays.map((stay) =>
      Object.assign(stay, {
        nights: nightsBetween(stay.checkIn, stay.checkOut),
        total: stayTotal(stay),
        perPerson: stayPerPerson(stay, travellers),
      }),
    );
    const spendingViews = spending.map((item) =>
      Object.assign(item, { perPerson: pricePerPerson(item, travellers) }),
    );

    // fixed = transport + accommodation
    const transport = transportViews.reduce((sum, l) => sum + l.perPerson, 0);
    const accommodation = stayViews.reduce((sum, s) => sum + s.perPerson, 0);
    const fixed = transport + accommodation;

    // allocation per category, and what the itinerary's activities cost
    const zero = () =>
      Object.fromEntries(SPENDING_CATEGORIES.map((c) => [c, 0])) as Record<
        SpendingCategory,
        number
      >;
    const byCategory = zero();
    for (const a of allocations) byCategory[a.category] = a.amountPerPerson;
    const scheduled = zero();
    for (const item of spendingViews)
      scheduled[item.category] += item.perPerson;
    const sum = (r: Record<SpendingCategory, number>) =>
      SPENDING_CATEGORIES.reduce((s, c) => s + r[c], 0);
    const planned = sum(byCategory);

    const budget = trip.budgetPerPerson;
    const flexible = budget > 0 ? budget - fixed : null;

    return {
      transports: transportViews,
      stays: stayViews,
      spending: spendingViews,
      travellers,
      fixedPerPerson: { transport, accommodation, total: fixed },
      spendingPerPerson: { ...byCategory, total: planned },
      scheduledPerPerson: { ...scheduled, total: sum(scheduled) },
      plannedPerPerson: fixed + planned,
      budgetPerPerson: budget,
      flexiblePerPerson: flexible,
      unplannedPerPerson: flexible === null ? null : flexible - planned,
      budgetBelowPlan: budget > 0 && budget < fixed + planned,
    };
  }

  // plan changes are saved even past the budget; budgetBelowPlan flags it

  // adds a transport leg
  async addTransport(
    tripId: string,
    dto: CreateTransportDto,
  ): Promise<TripPlan> {
    assertReturn(dto);
    await this.transports.save(this.transports.create({ ...dto, tripId }));
    return this.getPlan(tripId);
  }

  // changes a transport leg
  async updateTransport(
    tripId: string,
    id: string,
    dto: UpdateTransportDto,
  ): Promise<TripPlan> {
    const leg = await this.findOr404(this.transports, tripId, id, 'Transport');
    // turning a round trip off also clears the way back
    const changes =
      dto.roundTrip === false
        ? { ...dto, returnDate: null, returnTime: null }
        : dto;
    assertReturn({
      roundTrip: patched(changes.roundTrip, leg.roundTrip),
      departureDate: patched(changes.departureDate, leg.departureDate),
      returnDate: patched(changes.returnDate, leg.returnDate),
      returnTime: patched(changes.returnTime, leg.returnTime),
    });
    await this.patch(this.transports, leg.id, changes);
    return this.getPlan(tripId);
  }

  // removes a transport leg
  async removeTransport(tripId: string, id: string): Promise<TripPlan> {
    const leg = await this.findOr404(this.transports, tripId, id, 'Transport');
    await this.transports.delete(leg.id);
    return this.getPlan(tripId);
  }

  // adds a place to stay
  async addStay(tripId: string, dto: CreateStayDto): Promise<TripPlan> {
    assertStayDates(dto.checkIn, dto.checkOut);
    await this.stays.save(this.stays.create({ ...dto, tripId }));
    return this.getPlan(tripId);
  }

  // changes a stay; dates are checked as they will be after the change
  async updateStay(
    tripId: string,
    id: string,
    dto: UpdateStayDto,
  ): Promise<TripPlan> {
    const stay = await this.findOr404(this.stays, tripId, id, 'Accommodation');
    assertStayDates(
      patched(dto.checkIn, stay.checkIn),
      patched(dto.checkOut, stay.checkOut),
    );
    await this.patch(this.stays, stay.id, dto);
    return this.getPlan(tripId);
  }

  // removes a stay
  async removeStay(tripId: string, id: string): Promise<TripPlan> {
    const stay = await this.findOr404(this.stays, tripId, id, 'Accommodation');
    await this.stays.delete(stay.id);
    return this.getPlan(tripId);
  }

  // adds planned spending (with a day it is on the itinerary)
  async addSpending(tripId: string, dto: CreateSpendingDto): Promise<TripPlan> {
    assertSchedule(dto);
    await this.spending.save(this.spending.create({ ...dto, tripId }));
    return this.getPlan(tripId);
  }

  // changes planned spending; day and times are checked as they will be after the change
  async updateSpending(
    tripId: string,
    id: string,
    dto: UpdateSpendingDto,
  ): Promise<TripPlan> {
    const item = await this.findOr404(this.spending, tripId, id, 'Plan item');
    // per field, not a spread: unsent dto fields are undefined and would hide stored values
    assertSchedule({
      date: patched(dto.date, item.date),
      startTime: patched(dto.startTime, item.startTime),
      endTime: patched(dto.endTime, item.endTime),
    });
    await this.patch(this.spending, item.id, dto);
    return this.getPlan(tripId);
  }

  // removes planned spending
  async removeSpending(tripId: string, id: string): Promise<TripPlan> {
    const item = await this.findOr404(this.spending, tripId, id, 'Plan item');
    await this.spending.delete(item.id);
    return this.getPlan(tripId);
  }

  // sets the budget per person for each spending category
  async setAllocations(
    tripId: string,
    dto: SetAllocationsDto,
  ): Promise<TripPlan> {
    const rows = SPENDING_CATEGORIES.filter((c) => dto[c] !== undefined).map(
      (category) => ({ tripId, category, amountPerPerson: dto[category]! }),
    );
    if (rows.length)
      await this.allocations.upsert(rows, ['tripId', 'category']);
    return this.getPlan(tripId);
  }

  // sets one budget for everyone; it must cover the whole plan per person
  async setBudget(tripId: string, dto: SetBudgetDto): Promise<TripPlan> {
    const plan = await this.getPlan(tripId);
    if (dto.budgetPerPerson < plan.plannedPerPerson) {
      throw new BadRequestException([
        `The budget per person must be at least ${rupiah(plan.plannedPerPerson)}, the planned cost per person`,
      ]);
    }
    await this.trips.update(tripId, { budgetPerPerson: dto.budgetPerPerson });
    return this.getPlan(tripId);
  }

  // a plan row of this trip, or 404
  private async findOr404<T extends { id: string; tripId: string }>(
    repo: Repository<T>,
    tripId: string,
    id: string,
    what: string,
  ): Promise<T> {
    const row = await repo.findOne({ where: { id, tripId } as never });
    if (!row) throw new NotFoundException(`${what} not found`);
    return row;
  }

  // updates only the fields that were sent; an empty patch is a no-op
  private async patch<T extends object>(
    repo: Repository<T>,
    id: string,
    dto: object,
  ): Promise<void> {
    const changes = definedOnly(dto);
    if (Object.keys(changes).length) await repo.update(id, changes);
  }
}
