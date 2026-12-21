import { Module } from '@nestjs/common';
import { TripsModule } from '../trips/trips.module';
import { MembersController } from './members.controller';
import { MembersService } from './members.service';

/** guests, roles and removing members; trips gives the repositories and guard */
@Module({
  imports: [TripsModule],
  controllers: [MembersController],
  providers: [MembersService],
})
export class MembersModule {}
