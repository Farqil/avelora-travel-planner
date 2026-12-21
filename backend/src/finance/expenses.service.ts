import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { paginated, Paginated } from '../common/dto/pagination-query.dto';
import { deleteUpload } from '../common/upload/upload.options';
import { MailService, rupiah } from '../mail/mail.service';
import { TripMember } from '../trips/entities/trip-member.entity';
import { Trip } from '../trips/entities/trip.entity';
import { CreateExpenseDto, ListExpensesQueryDto, UpdateExpenseDto } from './dto/finance.dto';
import { ExpenseShare } from './entities/expense-share.entity';
import { Expense, ExpenseType } from './entities/expense.entity';
import { assertCanManage, assertMembersOfTrip, canActForOthers } from './finance.rules';
import { splitEvenly } from './finance.math';

@Injectable()
export class ExpensesService {
  private readonly webUrl: string;

  constructor(
    private readonly dataSource: DataSource,
    private readonly mail: MailService,
    @InjectRepository(Expense) private readonly expenses: Repository<Expense>,
    @InjectRepository(TripMember) private readonly members: Repository<TripMember>,
    @InjectRepository(Trip) private readonly trips: Repository<Trip>,
    config: ConfigService,
  ) {
    this.webUrl = config.get<string>('WEB_URL', 'http://localhost:5173');
  }

  /** Expenses of a trip with search, filters and pagination, newest spending first. */
  async list(tripId: string, query: ListExpensesQueryDto): Promise<Paginated<Expense>> {
    const qb = this.expenses
      .createQueryBuilder('expense')
      .leftJoinAndSelect('expense.paidBy', 'paidBy')
      .leftJoinAndSelect('expense.shares', 'share')
      .leftJoinAndSelect('share.member', 'shareMember')
      .where('expense.tripId = :tripId', { tripId });

    if (query.search) {
      const pattern = `%${query.search.replace(/[\\%_]/g, '\\$&')}%`;
      qb.andWhere('expense.title ILIKE :search', { search: pattern });
    }
    if (query.category) qb.andWhere('expense.category = :category', { category: query.category });
    if (query.type) qb.andWhere('expense.type = :type', { type: query.type });
    if (query.from) qb.andWhere('expense.spentOn >= :from', { from: query.from });
    if (query.to) qb.andWhere('expense.spentOn <= :to', { to: query.to });
    if (query.memberId) {
      // A subquery, so the join above still loads every share of the matching expenses.
      qb.andWhere(
        `(expense.paidById = :memberId OR EXISTS (
          SELECT 1 FROM expense_shares s WHERE s."expenseId" = expense.id AND s."memberId" = :memberId
        ))`,
        { memberId: query.memberId },
      );
    }

    const [data, total] = await qb
      .orderBy('expense.spentOn', 'DESC')
      .addOrderBy('expense.createdAt', 'DESC')
      .addOrderBy('expense.id', 'ASC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit)
      .getManyAndCount();
    return paginated(data, total, query);
  }

  async findOne(tripId: string, expenseId: string): Promise<Expense> {
    const expense = await this.expenses.findOne({
      where: { id: expenseId, tripId },
      relations: { shares: true },
    });
    if (!expense) throw new NotFoundException('Expense not found');
    return expense;
  }

  /**
   * Records an expense and its shares in one save (shares cascade).
   * Viewers may only record what they paid themselves; editors and owners record for anyone.
   * Participants of a shared expense get an email with their share.
   */
  async create(me: TripMember, dto: CreateExpenseDto): Promise<Expense> {
    if (!canActForOthers(me) && dto.paidById !== me.id) {
      throw new ForbiddenException('Viewers can only record expenses they paid themselves');
    }
    const parts = buildShares(dto.type, dto.amount, dto.paidById, dto.participantIds ?? []);
    await assertMembersOfTrip(this.members, me.tripId, [dto.paidById, ...parts.keys()]);

    const { id } = await this.expenses.save(
      this.expenses.create({
        tripId: me.tripId,
        title: dto.title,
        category: dto.category,
        type: dto.type,
        amount: dto.amount,
        spentOn: dto.spentOn,
        paidById: dto.paidById,
        createdById: me.userId!,
        shares: [...parts].map(([memberId, amount]) => ({ memberId, amount })),
      }),
    );

    const expense = await this.findOne(me.tripId, id);
    if (expense.type === ExpenseType.SHARED) await this.notifyParticipants(me, expense);
    return expense;
  }

  /** Changes an expense and recalculates its shares, in one transaction. */
  async update(me: TripMember, expenseId: string, dto: UpdateExpenseDto): Promise<Expense> {
    const expense = await this.findOne(me.tripId, expenseId);
    assertCanManage(me, expense);

    const type = dto.type ?? expense.type;
    const amount = dto.amount ?? expense.amount;
    const paidById = dto.paidById ?? expense.paidById;
    const participantIds = dto.participantIds ?? expense.shares.map((s) => s.memberId);
    if (!canActForOthers(me) && paidById !== me.id) {
      throw new ForbiddenException('Viewers can only record expenses they paid themselves');
    }
    const parts = buildShares(type, amount, paidById, participantIds);
    await assertMembersOfTrip(this.members, me.tripId, [paidById, ...parts.keys()]);

    await this.dataSource.transaction(async (manager) => {
      await manager.update(Expense, expense.id, {
        title: dto.title ?? expense.title,
        category: dto.category ?? expense.category,
        spentOn: dto.spentOn ?? expense.spentOn,
        type,
        amount,
        paidById,
      });
      await manager.delete(ExpenseShare, { expenseId: expense.id });
      await manager.insert(
        ExpenseShare,
        [...parts].map(([memberId, part]) => ({ expenseId: expense.id, memberId, amount: part })),
      );
    });
    return this.findOne(me.tripId, expense.id);
  }

  async remove(me: TripMember, expenseId: string): Promise<void> {
    const expense = await this.findOne(me.tripId, expenseId);
    assertCanManage(me, expense);
    await this.expenses.delete(expense.id); // shares go with it (ON DELETE CASCADE)
    await deleteUpload(expense.receiptUrl);
  }

  /** Attaches the uploaded receipt. Multer already saved the file, so it is removed again if not allowed. */
  async setReceipt(me: TripMember, expenseId: string, receiptUrl: string): Promise<Expense> {
    let expense: Expense;
    try {
      expense = await this.findOne(me.tripId, expenseId);
      assertCanManage(me, expense);
    } catch (error) {
      await deleteUpload(receiptUrl);
      throw error;
    }
    await this.expenses.update(expense.id, { receiptUrl });
    await deleteUpload(expense.receiptUrl);
    return this.findOne(me.tripId, expense.id);
  }

  /** Emails every participant with an account, except the person who recorded it (AR-46). */
  private async notifyParticipants(me: TripMember, expense: Expense): Promise<void> {
    const trip = await this.trips.findOneByOrFail({ id: expense.tripId });
    const participants = await this.members.find({
      where: { id: In(expense.shares.map((s) => s.memberId)) },
    });

    for (const member of participants) {
      if (!member.user || member.userId === me.userId) continue;
      const share = expense.shares.find((s) => s.memberId === member.id)!;
      await this.mail.send({
        to: member.user.email,
        subject: `New shared expense in "${trip.title}": ${expense.title}`,
        text: [
          `${me.displayName} added "${expense.title}" (${rupiah(expense.amount)}), paid by ${expense.paidBy.displayName}.`,
          `Your share: ${rupiah(share.amount)}.`,
          '',
          `See the trip's expenses: ${this.webUrl}/trips/${trip.id}/expenses`,
        ].join('\n'),
      });
    }
  }
}

/**
 * Who carries how much (AR-38, AR-39):
 * PERSONAL -> the payer carries everything; SHARED -> split equally between the participants.
 */
function buildShares(
  type: ExpenseType,
  amount: number,
  paidById: string,
  participantIds: string[],
): Map<string, number> {
  if (type === ExpenseType.PERSONAL) return new Map([[paidById, amount]]);
  // The DTO guarantees at least one participant for a SHARED expense.
  return splitEvenly(amount, participantIds);
}
