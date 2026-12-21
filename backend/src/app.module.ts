import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { FinanceModule } from './finance/finance.module';
import { InvitationsModule } from './invitations/invitations.module';
import { ItineraryModule } from './itinerary/itinerary.module';
import { MailModule } from './mail/mail.module';
import { MembersModule } from './members/members.module';
import { PlacesModule } from './places/places.module';
import { PlanningModule } from './planning/planning.module';
import { TripsModule } from './trips/trips.module';
import { UsersModule } from './users/users.module';

/** root module: config, database and every feature module */
@Module({
  imports: [
    // jest sets NODE_ENV=test, so tests read .env.test and use their own database
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: process.env.NODE_ENV === 'test' ? '.env.test' : '.env',
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        url: config.getOrThrow<string>('DATABASE_URL'),
        autoLoadEntities: true,
        // builds tables from the entities; production would use migrations instead
        synchronize: process.env.NODE_ENV !== 'production',
      }),
    }),
    MailModule,
    UsersModule,
    AuthModule,
    TripsModule,
    MembersModule,
    InvitationsModule,
    PlanningModule,
    PlacesModule,
    ItineraryModule,
    FinanceModule,
  ],
  providers: [
    // every route needs a valid access token unless it is marked @Public()
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AppModule {}
