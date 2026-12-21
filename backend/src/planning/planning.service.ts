import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { rupiah } from '../mail/mail.service';
import { TripMember } from '../trips/entities/trip-member.entity';
import { Trip } from '../trips/entities/trip.entity';
import {
  CreateSpendingDto,
  CreateStayDto,
  CreateTransportDto,
  SetBudgetDto,
  UpdateSpendingDto,
  UpdateStayDto,
  UpdateTransportDto,
} from './dto/planning.dto';
import { SPENDING_CATEGORIES, SpendingCategory, SpendingPlan } from './entities/spending-plan.entity';
import { StayPlan } from './entities/stay-plan.entity';
import { TransportPlan } from './entities/transport-plan.entity';
import { nightsBetween, stayPerPerson, stayTotal, pricePerPerson } from './planning.math';

export type TransportView = TransportPlan & { perPerson: number };
export type StayView = StayPlan & { nights: number; total: number; perPerson: number };
export type SpendingView = SpendingPlan & { perPerson: number };

/** Everything the Planning tab shows. Amounts in rupiah, per traveller unless named otherwise. */
export interface TripPlan {
  transports: TransportView[];
  stays: StayView[];
  /** Planned food, activities, souvenirs and other costs. */
  spending: SpendingView[];
  travellers: number;
  /** Transport + accommodation: the trip's fixed cost (AR-34). */
  fixedPerPerson: { transport: number; accommodation: number; total: number };
  /** Planned food, activities, souvenirs and other costs, by category (AR-33). */
  spendingPerPerson: Record<SpendingCategory, number> & { total: number };
  /** Fixed + spending: the whole plan. The budget can't be lower (AR-32, AR-34). */
  plannedPerPerson: number;
  /** The same budget for every traveller (AR-32). 0 = not set yet. */
  budgetPerPerson: number;
  /**
   * budget - fixed: what each traveller may actually spend, on food, activities, souvenirs and
   * the rest. Transport and accommodation are fixed, so they are not part of it. Null without a budget.
   */
  flexiblePerPerson: number | null;
  /** flexible - planned spending: room left that nothing is planned for yet. Null without a budget. */
  unplannedPerPerson: number | null;
  /** True when the plan grew after the budget was set: the budget should be raised (AR-35). */
  budgetBelowPlan: boolean;
}

@Injectable()
export class PlanningService {
  constructor(
    @InjectRepository(TransportPlan) private readonly transports: Repository<TransportPlan>,
    @InjectRepository(StayPlan) private readonly stays: Repository<StayPlan>,
    @InjectRepository(SpendingPlan) private readonly spending: Repository<SpendingPlan>,
    @InjectRepository(Trip) private readonly trips: Repository<Trip>,
    @InjectRepository(TripMember) private readonly members: Repository<TripMember>,
  ) {}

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
      this.stays.find({ where: { tripId }, order: { checkIn: 'ASC', createdAt: 'ASC' } }),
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

    const transport = transportViews.reduce((sum, leg) => sum + leg.perPerson, 0);
    const accommodation = stayViews.reduce((sum, stay) => sum + stay.perPerson, 0);
    const fixed = transport + accommodation;
    const byCategory = Object.fromEntries(SPENDING_CATEGORIES.map((c) => [c, 0])) as Record<SpendingCategory, number>;
    for (const item of spendingViews) byCategory[item.category] += item.perPerson;
    const planned = SPENDING_CATEGORIES.reduce((sum, c) => sum + byCategory[c], 0);
    const budget = trip.budgetPerPerson;
    const flexible = budget > 0 ? budget - fixed : null;

    return {
      transports: transportViews,
      stays: stayViews,
      spending: spendingViews,
      travellers,
      fixedPerPerson: { transport, accommodation, total: fixed },
      spendingPerPerson: { ...byCategory, total: planned },
      plannedPerPerson: fixed + planned,
      budgetPerPerson: budget,
      flexiblePerPerson: flexible,
      unplannedPerPerson: flexible === null ? null : flexible - planned,
      budgetBelowPlan: budget > 0 && budget < fixed + planned,
    };
  }

  // Plan changes are always saved, even past the budget: the plan stays honest and
  // budgetBelowFixed tells the owner to raise the budget.

  async addTransport(tripId: string, dto: CreateTransportDto): Promise<TripPlan> {
    await this.transports.save(this.transports.create({ ...dto, tripId }));
    return this.getPlan(tripId);
  }

  async updateTransport(tripId: string, id: string, dto: UpdateTransportDto): Promise<TripPlan> {
    const leg = await this.transports.findOneBy({ id, tripId });
    if (!leg) throw new NotFoundException('Transport not found');
    await this.transports.update(leg.id, dto);
    return this.getPlan(tripId);
  }

  async removeTransport(tripId: string, id: string): Promise<TripPlan> {
    const leg = await this.transports.findOneBy({ id, tripId });
    if (!leg) throw new NotFoundException('Transport not found');
    await this.transports.delete(leg.id);
    return this.getPlan(tripId);
  }

  async addStay(tripId: string, dto: CreateStayDto): Promise<TripPlan> {
    assertStayDates(dto.checkIn, dto.checkOut);
    await this.stays.save(this.stays.create({ ...dto, tripId }));
    return this.getPlan(tripId);
  }

  async updateStay(tripId: string, id: string, dto: UpdateStayDto): Promise<TripPlan> {
    const stay = await this.stays.findOneBy({ id, tripId });
    if (!stay) throw new NotFoundException('Accommodation not found');
    // Check the dates as they will be after the update.
    assertStayDates(dto.checkIn ?? stay.checkIn, dto.checkOut ?? stay.checkOut);
    await this.stays.update(stay.id, dto);
    return this.getPlan(tripId);
  }

  async removeStay(tripId: string, id: string): Promise<TripPlan> {
    const stay = await this.stays.findOneBy({ id, tripId });
    if (!stay) throw new NotFoundException('Accommodation not found');
    await this.stays.delete(stay.id);
    return this.getPlan(tripId);
  }

  async addSpending(tripId: string, dto: CreateSpendingDto): Promise<TripPlan> {
    assertSchedule(dto);
    await this.spending.save(this.spending.create({ ...dto, tripId }));
    return this.getPlan(tripId);
  }

  async updateSpending(tripId: string, id: string, dto: UpdateSpendingDto): Promise<TripPlan> {
    const item = await this.spending.findOneBy({ id, tripId });
    if (!item) throw new NotFoundException('Plan item not found');
    // Check the day and times as they will be after the update. Not a spread: the DTO carries
    // every field, undefined when not sent, which would hide the stored value.
    assertSchedule({
      date: dto.date !== undefined ? dto.date : item.date,
      startTime: dto.startTime !== undefined ? dto.startTime : item.startTime,
      endTime: dto.endTime !== undefined ? dto.endTime : item.endTime,
    });
    await this.spending.update(item.id, dto);
    return this.getPlan(tripId);
  }

  async removeSpending(tripId: string, id: string): Promise<TripPlan> {
    const item = await this.spending.findOneBy({ id, tripId });
    if (!item) throw new NotFoundException('Plan item not found');
    await this.spending.delete(item.id);
    return this.getPlan(tripId);
  }

  /**
   * Sets one budget for every traveller. It must cover the whole plan per person. Transport and
   * accommodation are fixed; what is left after them is the part travellers actually spend.
   */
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
}

/** At least one night: check-out must be after check-in. */
function assertStayDates(checkIn: string, checkOut: string): void {
  if (checkOut <= checkIn) {
    throw new BadRequestException(['checkOut must be after checkIn']);
  }
}

/** A time needs a day, an end time needs a start time, and the end comes after the start. */
function assertSchedule(item: { date?: string | null; startTime?: string | null; endTime?: string | null }): void {
  if (item.startTime && !item.date) throw new BadRequestException(['Pick a day before a time']);
  if (item.endTime && !item.startTime) throw new BadRequestException(['endTime needs a startTime']);
  if (item.startTime && item.endTime && item.endTime <= item.startTime) {
    throw new BadRequestException(['endTime must be after startTime']);
  }
}
