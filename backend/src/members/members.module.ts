import { Module } from '@nestjs/common';
import { TripsModule } from '../trips/trips.module';
import { MembersController } from './members.controller';
import { MembersService } from './members.service';

@Module({
  // TripsModule gives the Trip/TripMember repositories and TripRoleGuard; MailService is global.
  imports: [TripsModule],
  controllers: [MembersController],
  providers: [MembersService],
})
export class MembersModule {}
