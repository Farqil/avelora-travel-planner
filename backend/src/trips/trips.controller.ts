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
import {
  IMAGE_TYPES,
  MB,
  publicPath,
  uploadOptions,
} from '../common/upload/upload.options';
import {
  CreateTripDto,
  ListTripsQueryDto,
  UpdateTripDto,
} from './dto/trip.dto';
import { TripMember, TripRole } from './entities/trip-member.entity';
import { MinTripRole, TripRoleGuard } from './trip-role.guard';
import { TripsService } from './trips.service';

/** trip crud: members read, editors edit, only the owner deletes */
@Controller('trips')
export class TripsController {
  constructor(private readonly tripsService: TripsService) {}

  /** post /api/trips: the creator becomes the owner */
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateTripDto) {
    return this.tripsService.create(user.id, dto);
  }

  /** get /api/trips: my trips with search, filters and pages */
  @Get()
  findAll(@CurrentUser() user: AuthUser, @Query() query: ListTripsQueryDto) {
    return this.tripsService.findAllForUser(user.id, query);
  }

  /** get /api/trips/stats: my trips per status, for the home page */
  @Get('stats')
  stats(@CurrentUser() user: AuthUser) {
    return this.tripsService.countByStatus(user.id);
  }

  /** get /api/trips/:tripId: one trip with its members */
  @Get(':tripId')
  @UseGuards(TripRoleGuard)
  findOne(@CurrentMember() me: TripMember) {
    return this.tripsService.findOne(me.tripId, me.role);
  }

  /** patch /api/trips/:tripId */
  @Patch(':tripId')
  @UseGuards(TripRoleGuard)
  @MinTripRole(TripRole.EDITOR)
  update(@CurrentMember() me: TripMember, @Body() dto: UpdateTripDto) {
    return this.tripsService.update(me.tripId, me.role, dto);
  }

  /** delete /api/trips/:tripId: owner only */
  @Delete(':tripId')
  @UseGuards(TripRoleGuard)
  @MinTripRole(TripRole.OWNER)
  async remove(@CurrentMember() me: TripMember) {
    await this.tripsService.remove(me.tripId);
    return { message: 'Trip deleted' };
  }

  /** post /api/trips/:tripId/cover: field "file", jpg/png/webp up to 5 mb */
  @Post(':tripId/cover')
  @UseGuards(TripRoleGuard)
  @MinTripRole(TripRole.EDITOR)
  @UseInterceptors(
    FileInterceptor('file', uploadOptions('covers', IMAGE_TYPES, 5 * MB)),
  )
  uploadCover(
    @CurrentMember() me: TripMember,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    if (!file) {
      throw new BadRequestException('Send the image in the "file" field');
    }
    return this.tripsService.setCover(
      me.tripId,
      me.role,
      publicPath('covers', file),
    );
  }
}
