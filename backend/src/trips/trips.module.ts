import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TripMember } from './entities/trip-member.entity';
import { Trip } from './entities/trip.entity';
import { TripRoleGuard } from './trip-role.guard';
import { TripsController } from './trips.controller';
import { TripsService } from './trips.service';

/** trips and memberships; other modules reuse the repositories and the role guard */
@Module({
  imports: [TypeOrmModule.forFeature([Trip, TripMember])],
  controllers: [TripsController],
  providers: [TripsService, TripRoleGuard],
  exports: [TypeOrmModule, TripRoleGuard, TripsService],
})
export class TripsModule {}
