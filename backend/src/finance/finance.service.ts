import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PlanningService } from '../planning/planning.service';
import { TripMember } from '../trips/entities/trip-member.entity';
import { CreateContributionDto } from './dto/finance.dto';
import { Contribution } from './entities/contribution.entity';
import {
  Expense,
  ExpenseCategory,
  ExpenseType,
  FIXED_CATEGORIES,
} from './entities/expense.entity';
import { settle, Transfer } from './finance.math';
import {
  assertCanManage,
  assertMembersOfTrip,
  canActForOthers,
} from './finance.rules';

/** an amount per category */
export type ByCategory = Record<ExpenseCategory, number>;

/** every category at 0 */
function emptyByCategory(): ByCategory {
  return Object.fromEntries(
    Object.values(ExpenseCategory).map((c) => [c, 0]),
  ) as ByCategory;
}

/** one traveller's money, in rupiah (ar-40) */
export interface MemberSummary {
  memberId: string;
  displayName: string;
  isGuest: boolean;
  // personal expenses + their part of shared ones
  cost: number;
  personalCost: number;
  sharedCost: number;
  // their part of everything but transport and accommodation
  flexibleSpent: number;
  // spendable budget - flexibleSpent; negative = over budget (ar-35); null without a budget
  flexibleLeft: number | null;
  overBudget: boolean;
  // what they paid out of pocket, for anyone
  paid: number;
  // paid - cost: positive gets money back, negative owes (ar-41)
  balance: number;
  // money they prepared or deposited (ar-36)
  contributed: number;
  costByCategory: ByCategory;
}

/** get /trips/:tripId/finance */
export interface FinanceSummary {
  // the same for every traveller (ar-32); 0 = not set
  budgetPerPerson: number;
  // transport + accommodation per person from the plan (ar-34)
  fixedPerPerson: number;
  // budget - fixed: what each traveller may spend; null without a budget
  flexiblePerPerson: number | null;
  totals: {
    spent: number;
    shared: number;
    personal: number;
    contributed: number;
    byCategory: ByCategory;
  };
  members: MemberSummary[];
  // transfers that bring every balance to 0, with names for display
  settlements: (Transfer & { fromName: string; toName: string })[];
}

@Injectable()
export class FinanceService {
  constructor(
    @InjectRepository(Contribution)
    private readonly contributions: Repository<Contribution>,
    @InjectRepository(Expense) private readonly expenses: Repository<Expense>,
    @InjectRepository(TripMember)
    private readonly members: Repository<TripMember>,
    private readonly planning: PlanningService,
  ) {}

  /** a trip's contributions, newest first */
  listContributions(tripId: string): Promise<Contribution[]> {
    return this.contributions.find({
      where: { tripId },
      order: { paidOn: 'DESC', createdAt: 'DESC' },
    });
  }

  /** records a contribution; viewers only for themselves */
  async addContribution(
    me: TripMember,
    dto: CreateContributionDto,
  ): Promise<Contribution> {
    if (!canActForOthers(me) && dto.memberId !== me.id) {
      throw new ForbiddenException(
        'Viewers can only record their own contributions',
      );
    }
    await assertMembersOfTrip(this.members, me.tripId, [dto.memberId]);
    const { id } = await this.contributions.save(
      this.contributions.create({
        ...dto,
        tripId: me.tripId,
        createdById: me.userId!,
      }),
    );
    return this.contributions.findOneByOrFail({ id });
  }

  /** deletes a contribution; viewers only their own */
  async removeContribution(
    me: TripMember,
    contributionId: string,
  ): Promise<void> {
    const contribution = await this.contributions.findOneBy({
      id: contributionId,
      tripId: me.tripId,
    });
    if (!contribution) throw new NotFoundException('Contribution not found');
    assertCanManage(me, contribution);
    await this.contributions.delete(contribution.id);
  }

  /** the trip's money in one view, added up in memory */
  async summary(tripId: string): Promise<FinanceSummary> {
    // no eager joins: only ids and amounts are needed here
    const lean = { loadEagerRelations: false };
    const [members, expenses, contributions, plan] = await Promise.all([
      this.members.find({
        where: { tripId },
        order: { joinedAt: 'ASC' },
        ...lean,
      }),
      this.expenses.find({
        where: { tripId },
        relations: { shares: true },
        ...lean,
      }),
      this.contributions.find({ where: { tripId }, ...lean }),
      this.planning.getPlan(tripId),
    ]);
    const flexible = plan.flexiblePerPerson;

    // one row per member, all zero to start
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
    const totals = {
      spent: 0,
      shared: 0,
      personal: 0,
      contributed: 0,
      byCategory: emptyByCategory(),
    };

    // the payer paid the whole amount; each share is that person's cost
    for (const expense of expenses) {
      rows.get(expense.paidById)!.paid += expense.amount;
      totals.spent += expense.amount;
      totals.byCategory[expense.category] += expense.amount;
      const shared = expense.type === ExpenseType.SHARED;
      if (shared) totals.shared += expense.amount;
      else totals.personal += expense.amount;
      const fixed = FIXED_CATEGORIES.includes(expense.category);

      for (const share of expense.shares) {
        const row = rows.get(share.memberId)!;
        row.cost += share.amount;
        row.costByCategory[expense.category] += share.amount;
        if (!fixed) row.flexibleSpent += share.amount;
        if (shared) row.sharedCost += share.amount;
        else row.personalCost += share.amount;
      }
    }
    for (const contribution of contributions) {
      rows.get(contribution.memberId)!.contributed += contribution.amount;
      totals.contributed += contribution.amount;
    }
    for (const row of rows.values()) {
      row.flexibleLeft =
        flexible === null ? null : flexible - row.flexibleSpent;
      row.overBudget = row.flexibleLeft !== null && row.flexibleLeft < 0;
      row.balance = row.paid - row.cost;
    }

    const balances = new Map(
      [...rows.values()].map((r) => [r.memberId, r.balance]),
    );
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
