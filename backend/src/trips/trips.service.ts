import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Not, IsNull, Repository } from 'typeorm';
import { paginated, Paginated } from '../common/dto/pagination-query.dto';
import { deleteUpload } from '../common/upload/upload.options';
import { Contribution } from '../finance/entities/contribution.entity';
import { Expense } from '../finance/entities/expense.entity';
import { User } from '../users/entities/user.entity';
import {
  CreateTripDto,
  ListTripsQueryDto,
  UpdateTripDto,
} from './dto/trip.dto';
import { TripMember, TripRole } from './entities/trip-member.entity';
import { Trip, TripStatus } from './entities/trip.entity';

/** a trip in a list: plus my role and the member count */
export interface TripListItem extends Omit<Trip, 'members' | 'myMembership'> {
  myRole: TripRole;
  memberCount: number;
}

/** a trip on its own page: plus its members and my role */
export interface TripDetail extends Trip {
  myRole: TripRole;
}

/** the return date can't be before the departure date (ar-21) */
function assertDateOrder(start?: string | null, end?: string | null): void {
  if (start && end && end < start) {
    throw new BadRequestException(['endDate must be on or after startDate']);
  }
}

/** escapes % and _ so a search looks for them literally */
const likePattern = (text: string) => `%${text.replace(/[\\%_]/g, '\\$&')}%`;

@Injectable()
export class TripsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Trip) private readonly trips: Repository<Trip>,
  ) {}

  /** creates the trip and makes the creator its owner, in one transaction */
  async create(userId: string, dto: CreateTripDto): Promise<TripDetail> {
    assertDateOrder(dto.startDate, dto.endDate);

    const tripId = await this.dataSource.transaction(async (manager) => {
      const user = await manager.findOneByOrFail(User, { id: userId });
      const trip = await manager.save(
        manager.create(Trip, { ...dto, createdById: userId }),
      );
      await manager.save(
        manager.create(TripMember, {
          tripId: trip.id,
          userId,
          displayName: user.name,
          role: TripRole.OWNER,
        }),
      );
      return trip.id;
    });

    return this.findOne(tripId, TripRole.OWNER);
  }

  /** my trips with search, filters, sorting and pages (ar-07) */
  async findAllForUser(
    userId: string,
    query: ListTripsQueryDto,
  ): Promise<Paginated<TripListItem>> {
    const qb = this.trips
      .createQueryBuilder('trip')
      // only trips i'm in; also loads my membership for "myRole"
      .innerJoinAndMapOne(
        'trip.myMembership',
        'trip.members',
        'me',
        'me.userId = :userId',
        { userId },
      )
      .loadRelationCountAndMap('trip.memberCount', 'trip.members');

    // parameters are escaped by the driver, so search text can't inject sql
    if (query.search) {
      qb.andWhere(
        '(trip.title ILIKE :search OR trip.destination ILIKE :search OR trip.origin ILIKE :search)',
        { search: likePattern(query.search) },
      );
    }
    if (query.status) {
      qb.andWhere('trip.status = :status', { status: query.status });
    }
    if (query.from) {
      qb.andWhere('trip.startDate >= :from', { from: query.from });
    }
    if (query.to) qb.andWhere('trip.startDate <= :to', { to: query.to });

    if (query.sort === 'startDate') {
      qb.orderBy('trip.startDate', 'ASC', 'NULLS LAST');
    } else if (query.sort === 'title') {
      // case-insensitive a-z; paginated queries can only order by a selected alias
      qb.addSelect('LOWER(trip.title)', 'title_sort').orderBy(
        'title_sort',
        'ASC',
      );
    } else {
      qb.orderBy('trip.createdAt', 'DESC');
    }
    // a tie-breaker keeps the order stable across pages
    qb.addOrderBy('trip.id', 'ASC');

    const [trips, total] = await qb
      .skip((query.page - 1) * query.limit)
      .take(query.limit)
      .getManyAndCount();

    const data = trips.map(({ myMembership, members: _members, ...trip }) => ({
      ...trip,
      memberCount: trip.memberCount ?? 0,
      myRole: myMembership!.role,
    }));
    return paginated(data, total, query);
  }

  /** how many of my trips are in each status, in one grouped query */
  async countByStatus(
    userId: string,
  ): Promise<Record<TripStatus, number> & { total: number }> {
    const rows = await this.trips
      .createQueryBuilder('trip')
      .innerJoin('trip.members', 'me', 'me.userId = :userId', { userId })
      .select('trip.status', 'status')
      .addSelect('COUNT(*)::int', 'count')
      .groupBy('trip.status')
      .getRawMany<{ status: TripStatus; count: number }>();

    const counts = Object.fromEntries(
      Object.values(TripStatus).map((status) => [status, 0]),
    ) as Record<TripStatus, number>;
    for (const row of rows) counts[row.status] = row.count;
    const total = rows.reduce((sum, row) => sum + row.count, 0);
    return { ...counts, total };
  }

  /** one trip with its members, oldest member first (access checked by the guard) */
  async findOne(tripId: string, myRole: TripRole): Promise<TripDetail> {
    const trip = await this.trips.findOne({
      where: { id: tripId },
      relations: { members: true },
      order: { members: { joinedAt: 'ASC' } },
    });
    if (!trip) throw new NotFoundException('Trip not found');
    return Object.assign(trip, { myRole });
  }

  /** updates a trip; dates are checked as they will be after the change */
  async update(
    tripId: string,
    myRole: TripRole,
    dto: UpdateTripDto,
  ): Promise<TripDetail> {
    const trip = await this.trips.findOneByOrFail({ id: tripId });
    assertDateOrder(
      dto.startDate !== undefined ? dto.startDate : trip.startDate,
      dto.endDate !== undefined ? dto.endDate : trip.endDate,
    );
    Object.assign(trip, dto);
    await this.trips.save(trip);
    return this.findOne(tripId, myRole);
  }

  /** deletes a trip with everything in it, then its files */
  async remove(tripId: string): Promise<void> {
    const trip = await this.trips.findOneByOrFail({ id: tripId });
    // only expenses that have a receipt file
    const receipts = await this.dataSource.getRepository(Expense).find({
      where: { tripId, receiptUrl: Not(IsNull()) },
      select: { receiptUrl: true },
    });

    await this.dataSource.transaction(async (manager) => {
      // money first: it points at members; the rest cascades with the trip
      await manager.delete(Expense, { tripId });
      await manager.delete(Contribution, { tripId });
      await manager.delete(Trip, { id: tripId });
    });

    // files last: the rows are gone even if a file can't be removed
    await Promise.all([
      deleteUpload(trip.coverUrl),
      ...receipts.map(({ receiptUrl }) => deleteUpload(receiptUrl)),
    ]);
  }

  /** stores a new cover and deletes the old file */
  async setCover(
    tripId: string,
    myRole: TripRole,
    coverUrl: string,
  ): Promise<TripDetail> {
    const trip = await this.trips.findOneByOrFail({ id: tripId });
    const oldCover = trip.coverUrl;
    trip.coverUrl = coverUrl;
    await this.trips.save(trip);
    await deleteUpload(oldCover);
    return this.findOne(tripId, myRole);
  }
}
