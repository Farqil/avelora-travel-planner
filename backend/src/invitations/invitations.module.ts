import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TripsModule } from '../trips/trips.module';
import { UsersModule } from '../users/users.module';
import { TripInvitation } from './entities/trip-invitation.entity';
import { InvitationsController } from './invitations.controller';
import { InvitationsService } from './invitations.service';

@Module({
  // TripsModule gives the Trip/TripMember repositories and TripRoleGuard; MailService is global.
  imports: [TypeOrmModule.forFeature([TripInvitation]), TripsModule, UsersModule],
  controllers: [InvitationsController],
  providers: [InvitationsService],
})
export class InvitationsModule {}
