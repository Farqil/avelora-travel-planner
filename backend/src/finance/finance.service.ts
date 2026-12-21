import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TripMember } from '../trips/entities/trip-member.entity';
import { PlanningService } from '../planning/planning.service';
import { CreateContributionDto } from './dto/finance.dto';
import { Contribution } from './entities/contribution.entity';
import { Expense, ExpenseCategory, ExpenseType, FIXED_CATEGORIES } from './entities/expense.entity';
import { settle, Transfer } from './finance.math';
import { assertCanManage, assertMembersOfTrip, canActForOthers } from './finance.rules';

export type ByCategory = Record<ExpenseCategory, number>;

function emptyByCategory(): ByCategory {
  return Object.fromEntries(Object.values(ExpenseCategory).map((c) => [c, 0])) as ByCategory;
}

/** One traveller's money (AR-40). All amounts in rupiah. */
export interface MemberSummary {
  memberId: string;
  displayName: string;
  isGuest: boolean;
  /** What the trip costs them so far: their personal expenses plus their part of shared ones. */
  cost: number;
  personalCost: number;
  sharedCost: number;
  /**
   * Their part of food, souvenirs, activities and the rest: everything but transport
   * and accommodation, which the fixed part of the budget already covers.
   */
  flexibleSpent: number;
  /** Flexible budget - flexibleSpent; negative means over budget (AR-35). Null without a budget. */
  flexibleLeft: number | null;
  overBudget: boolean;
  /** Money they paid out of their own pocket, for anyone. */
  paid: number;
  /** paid - cost: positive = gets money back, negative = owes money (AR-41). */
  balance: number;
  /** Money they prepared or deposited (AR-36). */
  contributed: number;
  costByCategory: ByCategory;
}

export interface FinanceSummary {
  /** The same for every traveller, set on the Planning tab (AR-32). 0 = not set. */
  budgetPerPerson: number;
  /** Transport + accommodation per person from the plan (AR-34). */
  fixedPerPerson: number;
  /** budget - fixed: what each traveller may spend on everything else. Null without a budget. */
  flexiblePerPerson: number | null;
  totals: {
    spent: number;
    shared: number;
    personal: number;
    contributed: number;
    byCategory: ByCategory;
  };
  members: MemberSummary[];
  /** Fewest-ish transfers that bring every balance to 0, with names for display. */
  settlements: (Transfer & { fromName: string; toName: string })[];
}

@Injectable()
export class FinanceService {
  constructor(
    @InjectRepository(Contribution) private readonly contributions: Repository<Contribution>,
    @InjectRepository(Expense) private readonly expenses: Repository<Expense>,
    @InjectRepository(TripMember) private readonly members: Repository<TripMember>,
    private readonly planning: PlanningService,
  ) {}

  listContributions(tripId: string): Promise<Contribution[]> {
    return this.contributions.find({
      where: { tripId },
      order: { paidOn: 'DESC', createdAt: 'DESC' },
    });
  }

  /** Viewers record only their own contributions; editors and owners for anyone. */
  async addContribution(me: TripMember, dto: CreateContributionDto): Promise<Contribution> {
    if (!canActForOthers(me) && dto.memberId !== me.id) {
      throw new ForbiddenException('Viewers can only record their own contributions');
    }
    await assertMembersOfTrip(this.members, me.tripId, [dto.memberId]);
    const { id } = await this.contributions.save(
      this.contributions.create({ ...dto, tripId: me.tripId, createdById: me.userId! }),
    );
    return this.contributions.findOneByOrFail({ id });
  }

  async removeContribution(me: TripMember, contributionId: string): Promise<void> {
    const contribution = await this.contributions.findOneBy({ id: contributionId, tripId: me.tripId });
    if (!contribution) throw new NotFoundException('Contribution not found');
    assertCanManage(me, contribution);
    await this.contributions.delete(contribution.id);
  }

  /**
   * The trip's money in one view (AR-34, AR-35, AR-40, AR-41).
   * Everything is added up in memory from three small queries: a trip has tens of
   * expenses, not millions, and plain loops are easy to follow.
   */
  async summary(tripId: string): Promise<FinanceSummary> {
    const [members, expenses, contributions, plan] = await Promise.all([
      this.members.find({ where: { tripId }, order: { joinedAt: 'ASC' } }),
      this.expenses.find({ where: { tripId }, relations: { shares: true } }),
      this.contributions.find({ where: { tripId } }),
      this.planning.getPlan(tripId),
    ]);
    const flexible = plan.flexiblePerPerson;

    const rows = new Map<string, MemberSummary>(
      members.map((m) => [
        m.id,
        {
          memberId: m.id,
          displayName: m.displayName,
          isGuest: m.isGuest,
          cost: 0,
          personalCost: 0,
          sharedCost: 0,
          flexibleSpent: 0,
          flexibleLeft: null,
          overBudget: false,
          paid: 0,
          balance: 0,
          contributed: 0,
          costByCategory: emptyByCategory(),
        },
      ]),
    );
    const totals = { spent: 0, shared: 0, personal: 0, contributed: 0, byCategory: emptyByCategory() };

    for (const expense of expenses) {
      rows.get(expense.paidById)!.paid += expense.amount;
      totals.spent += expense.amount;
      totals.byCategory[expense.category] += expense.amount;
      if (expense.type === ExpenseType.SHARED) totals.shared += expense.amount;
      else totals.personal += expense.amount;

      for (const share of expense.shares) {
        const row = rows.get(share.memberId)!;
        row.cost += share.amount;
        row.costByCategory[expense.category] += share.amount;
        if (!FIXED_CATEGORIES.includes(expense.category)) row.flexibleSpent += share.amount;
        if (expense.type === ExpenseType.SHARED) row.sharedCost += share.amount;
        else row.personalCost += share.amount;
      }
    }
    for (const contribution of contributions) {
      rows.get(contribution.memberId)!.contributed += contribution.amount;
      totals.contributed += contribution.amount;
    }
    for (const row of rows.values()) {
      row.flexibleLeft = flexible === null ? null : flexible - row.flexibleSpent;
      row.overBudget = row.flexibleLeft !== null && row.flexibleLeft < 0;
      row.balance = row.paid - row.cost;
    }

    const balances = new Map([...rows.values()].map((r) => [r.memberId, r.balance]));
    const settlements = settle(balances).map((t) => ({
      ...t,
      fromName: rows.get(t.fromMemberId)!.displayName,
      toName: rows.get(t.toMemberId)!.displayName,
    }));

    return {
      budgetPerPerson: plan.budgetPerPerson,
      fixedPerPerson: plan.fixedPerPerson.total,
      flexiblePerPerson: flexible,
      totals,
      members: [...rows.values()],
      settlements,
    };
  }
}
