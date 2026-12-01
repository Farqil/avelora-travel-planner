import { Injectable, NotFoundException } from '@nestjs/common'
import { Prisma, TripStatus } from '../generated/prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { CreateTripDto } from './dto/create-trip.dto'
import { ListTripsQueryDto } from './dto/list-trips-query.dto'
import { UpdateTripDto } from './dto/update-trip.dto'

@Injectable()
export class TripsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(ownerId: string, query: ListTripsQueryDto) {
    const page = query.page || 1
    const limit = query.limit || 10
    const term = query.search?.trim()
    const where: Prisma.TripWhereInput = {
      ownerId,
      ...(query.status ? { status: query.status } : {}),
      ...(term ? {
        OR: [
          { title: { contains: term, mode: 'insensitive' } },
          { origin: { contains: term, mode: 'insensitive' } },
          { destination: { contains: term, mode: 'insensitive' } },
        ],
      } : {}),
    }

    const [items, total] = await Promise.all([
      this.prisma.trip.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          title: true,
          status: true,
          origin: true,
          destination: true,
          departDate: true,
          returnDate: true,
          travelers: true,
          currency: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      this.prisma.trip.count({ where }),
    ])

    return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }
  }

  create(ownerId: string, dto: CreateTripDto) {
    return this.prisma.trip.create({
      data: {
        ownerId,
        title: dto.title.trim(),
        status: dto.status ?? TripStatus.DRAFT,
      },
    })
  }

  async get(ownerId: string, id: string) {
    const trip = await this.prisma.trip.findFirst({ where: { id, ownerId } })
    if (!trip) throw new NotFoundException('Trip not found.')
    return trip
  }

  async update(ownerId: string, id: string, dto: UpdateTripDto) {
    const result = await this.prisma.trip.updateMany({
      where: { id, ownerId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
    })
    if (result.count === 0) throw new NotFoundException('Trip not found.')
    return this.get(ownerId, id)
  }

  async remove(ownerId: string, id: string) {
    const result = await this.prisma.trip.deleteMany({ where: { id, ownerId } })
    if (result.count === 0) throw new NotFoundException('Trip not found.')
    return { deleted: true }
  }

  async savePlan(ownerId: string, id: string, plan: Record<string, unknown>) {
    const result = await this.prisma.trip.updateMany({
      where: { id, ownerId },
      data: this.planFields(plan),
    })
    if (result.count === 0) throw new NotFoundException('Trip not found.')
    const trip = await this.prisma.trip.findFirst({
      where: { id, ownerId },
      select: { updatedAt: true, planData: true },
    })
    if (!trip) throw new NotFoundException('Trip not found.')
    return { version: 1, savedAt: trip.updatedAt.toISOString(), plan: trip.planData }
  }

  async loadCurrent(ownerId: string) {
    const trip = await this.prisma.trip.findFirst({
      where: { ownerId },
      orderBy: { createdAt: 'asc' },
    })
    if (!trip?.planData) return null
    return { version: 1, savedAt: trip.updatedAt.toISOString(), plan: trip.planData }
  }

  async saveCurrent(ownerId: string, plan: Record<string, unknown>) {
    const current = await this.prisma.trip.findFirst({ where: { ownerId }, orderBy: { createdAt: 'asc' } })
    const data = this.planFields(plan)
    const trip = current
      ? await this.prisma.trip.update({ where: { id: current.id }, data })
      : await this.prisma.trip.create({ data: { ...data, ownerId, title: 'My first trip' } })

    return { version: 1, savedAt: trip.updatedAt.toISOString(), plan: trip.planData }
  }

  private planFields(plan: Record<string, unknown>) {
    const origin = this.stringField(plan, 'from')
    const destination = this.stringField(plan, 'to')
    const departDate = this.dateField(plan, 'departDate')
    const returnDate = this.dateField(plan, 'returnDate')
    const travelers = this.numberField(plan, 'travelers', 1, 50) ?? 1
    const currency = (this.stringField(plan, 'currency') || 'IDR').toUpperCase()
    return {
      planData: plan as Prisma.InputJsonValue,
      origin,
      destination,
      departDate,
      returnDate,
      travelers,
      currency: /^[A-Z]{3}$/.test(currency) ? currency : 'IDR',
    }
  }

  private stringField(value: Record<string, unknown>, key: string): string | null {
    const field = value[key]
    return typeof field === 'string' && field.trim() ? field.trim().slice(0, 120) : null
  }

  private dateField(value: Record<string, unknown>, key: string): Date | null {
    const field = value[key]
    if (typeof field !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(field)) return null
    const date = new Date(`${field}T00:00:00.000Z`)
    return Number.isNaN(date.getTime()) ? null : date
  }

  private numberField(value: Record<string, unknown>, key: string, min: number, max: number): number | null {
    const field = Number(value[key])
    return Number.isInteger(field) && field >= min && field <= max ? field : null
  }
}
