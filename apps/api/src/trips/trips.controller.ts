import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentMember } from '../common/decorators/current-member.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/types';
import { IMAGE_TYPES, MB, publicPath, uploadOptions } from '../common/upload/upload.options';
import { CreateTripDto, ListTripsQueryDto, UpdateTripDto } from './dto/trip.dto';
import { TripMember, TripRole } from './entities/trip-member.entity';
import { MinTripRole, TripRoleGuard } from './trip-role.guard';
import { TripsService } from './trips.service';

/**
 * Trip CRUD. Routes with ":tripId" go through TripRoleGuard:
 * any member may read, EDITOR and OWNER may edit, only the OWNER may delete.
 */
@Controller('trips')
export class TripsController {
  constructor(private readonly tripsService: TripsService) {}

  /** POST /api/trips — the creator becomes the trip's owner. */
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateTripDto) {
    return this.tripsService.create(user.id, dto);
  }

  /** GET /api/trips — my trips, with search, filters and pagination. */
  @Get()
  findAll(@CurrentUser() user: AuthUser, @Query() query: ListTripsQueryDto) {
    return this.tripsService.findAllForUser(user.id, query);
  }

  /** GET /api/trips/stats — how many of my trips are in each status. */
  @Get('stats')
  stats(@CurrentUser() user: AuthUser) {
    return this.tripsService.countByStatus(user.id);
  }

  @Get(':tripId')
  @UseGuards(TripRoleGuard)
  findOne(@CurrentMember() me: TripMember) {
    return this.tripsService.findOne(me.tripId, me.role);
  }

  @Patch(':tripId')
  @UseGuards(TripRoleGuard)
  @MinTripRole(TripRole.EDITOR)
  update(@CurrentMember() me: TripMember, @Body() dto: UpdateTripDto) {
    return this.tripsService.update(me.tripId, me.role, dto);
  }

  @Delete(':tripId')
  @UseGuards(TripRoleGuard)
  @MinTripRole(TripRole.OWNER)
  async remove(@CurrentMember() me: TripMember) {
    await this.tripsService.remove(me.tripId);
    return { message: 'Trip deleted' };
  }

  /** POST /api/trips/:tripId/cover — multipart field "file": JPG/PNG/WEBP up to 5 MB. */
  @Post(':tripId/cover')
  @UseGuards(TripRoleGuard)
  @MinTripRole(TripRole.EDITOR)
  @UseInterceptors(FileInterceptor('file', uploadOptions('covers', IMAGE_TYPES, 5 * MB)))
  uploadCover(
    @CurrentMember() me: TripMember,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    if (!file) throw new BadRequestException('Send the image in the "file" field');
    return this.tripsService.setCover(me.tripId, me.role, publicPath('covers', file));
  }
}
