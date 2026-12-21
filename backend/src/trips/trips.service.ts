import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { paginated, Paginated } from '../common/dto/pagination-query.dto';
import { deleteUpload } from '../common/upload/upload.options';
import { Contribution } from '../finance/entities/contribution.entity';
import { Expense } from '../finance/entities/expense.entity';
import { User } from '../users/entities/user.entity';
import { CreateTripDto, ListTripsQueryDto, UpdateTripDto } from './dto/trip.dto';
import { TripMember, TripRole } from './entities/trip-member.entity';
import { Trip, TripStatus } from './entities/trip.entity';

/** A trip as shown in lists: the trip plus the caller's role and the member count. */
export interface TripListItem extends Omit<Trip, 'members' | 'myMembership'> {
  myRole: TripRole;
  memberCount: number;
}

/** A trip as shown on its own page: the trip, its members and the caller's role. */
export interface TripDetail extends Trip {
  myRole: TripRole;
}

@Injectable()
export class TripsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Trip) private readonly trips: Repository<Trip>,
    @InjectRepository(TripMember) private readonly members: Repository<TripMember>,
  ) {}

  /**
   * Creates the trip and makes the creator its OWNER, in one transaction:
   * either both rows are saved or neither is.
   */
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

  /** Trips the user is a member of, with search, filters, sorting and pagination (AR-07). */
  async findAllForUser(
    userId: string,
    query: ListTripsQueryDto,
  ): Promise<Paginated<TripListItem>> {
    const qb = this.trips
      .createQueryBuilder('trip')
      // Only trips where the caller is a member; also loads that membership for "myRole".
      .innerJoinAndMapOne(
        'trip.myMembership',
        'trip.members',
        'me',
        'me.userId = :userId',
        { userId },
      )
      .loadRelationCountAndMap('trip.memberCount', 'trip.members');

    if (query.search) {
      // Parameters (":search") are escaped by the driver, so user input can't inject SQL.
      // % and _ are escaped too, so they are searched for literally.
      const pattern = `%${query.search.replace(/[\\%_]/g, '\\$&')}%`;
      qb.andWhere(
        '(trip.title ILIKE :search OR trip.destination ILIKE :search OR trip.origin ILIKE :search)',
        { search: pattern },
      );
    }
    if (query.status) qb.andWhere('trip.status = :status', { status: query.status });
    if (query.from) qb.andWhere('trip.startDate >= :from', { from: query.from });
    if (query.to) qb.andWhere('trip.startDate <= :to', { to: query.to });

    if (query.sort === 'startDate') {
      qb.orderBy('trip.startDate', 'ASC', 'NULLS LAST');
    } else if (query.sort === 'title') {
      // Case-insensitive A-Z. TypeORM can only order paginated queries by a selected alias, not an expression.
      qb.addSelect('LOWER(trip.title)', 'title_sort').orderBy('title_sort', 'ASC');
    } else {
      qb.orderBy('trip.createdAt', 'DESC');
    }
    qb.addOrderBy('trip.id', 'ASC'); // stable order across pages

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

  /** Number of the user's trips in each status, for the home page. */
  async countByStatus(userId: string): Promise<Record<TripStatus, number> & { total: number }> {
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

  /** One trip with all its members. Access was already checked by TripRoleGuard. */
  async findOne(tripId: string, myRole: TripRole): Promise<TripDetail> {
    const trip = await this.trips.findOne({
      where: { id: tripId },
      relations: { members: true },
      order: { members: { joinedAt: 'ASC' } },
    });
    if (!trip) throw new NotFoundException('Trip not found');
    return Object.assign(trip, { myRole });
  }

  async update(tripId: string, myRole: TripRole, dto: UpdateTripDto): Promise<TripDetail> {
    const trip = await this.trips.findOneByOrFail({ id: tripId });
    // Check the dates as they will be after the update, e.g. a new end date against the old start date.
    assertDateOrder(
      dto.startDate !== undefined ? dto.startDate : trip.startDate,
      dto.endDate !== undefined ? dto.endDate : trip.endDate,
    );
    Object.assign(trip, dto);
    await this.trips.save(trip);
    return this.findOne(tripId, myRole);
  }

  async remove(tripId: string): Promise<void> {
    const trip = await this.trips.findOneByOrFail({ id: tripId });
    const receipts = await this.dataSource
      .getRepository(Expense)
      .find({ where: { tripId }, select: { receiptUrl: true } });

    await this.dataSource.transaction(async (manager) => {
      // Money rows first: they point at members, and the database refuses to delete a member
      // that still has them. Expense shares go with their expense (ON DELETE CASCADE).
      await manager.delete(Expense, { tripId });
      await manager.delete(Contribution, { tripId });
      // Members and invitations are deleted with the trip by ON DELETE CASCADE.
      await manager.delete(Trip, { id: tripId });
    });

    await deleteUpload(trip.coverUrl);
    for (const { receiptUrl } of receipts) await deleteUpload(receiptUrl);
  }

  async setCover(tripId: string, myRole: TripRole, coverUrl: string): Promise<TripDetail> {
    const trip = await this.trips.findOneByOrFail({ id: tripId });
    const oldCover = trip.coverUrl;
    trip.coverUrl = coverUrl;
    await this.trips.save(trip);
    await deleteUpload(oldCover);
    return this.findOne(tripId, myRole);
  }
}

/** The return date can't be before the departure date (AR-21). */
function assertDateOrder(start?: string | null, end?: string | null): void {
  if (start && end && end < start) {
    throw new BadRequestException(['endDate must be on or after startDate']);
  }
}
