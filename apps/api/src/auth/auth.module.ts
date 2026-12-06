import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { ENV, type Env } from '../config/env.js';
import { EmailModule } from '../email/email.module.js';
import { TeamModule } from '../team/team.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { SameOriginGuard } from './same-origin.guard.js';
import { TeamMemberGuard } from './team-member.guard.js';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        secret: env.authJwtSecret,
        signOptions: { algorithm: 'HS256', expiresIn: '15m' },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
    // 10 requests a minute per IP address on the sign-in routes
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 10 }]),
    EmailModule,
    TeamModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, TeamMemberGuard, SameOriginGuard],
  exports: [JwtModule, TeamMemberGuard],
})
export class AuthModule {}
