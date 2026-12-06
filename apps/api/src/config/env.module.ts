import { Global, Module } from '@nestjs/common';
import { ENV, readEnv } from './env.js';

/** Gives every module the checked settings (ConfigModule has already loaded .env). */
@Global()
@Module({
  providers: [{ provide: ENV, useFactory: () => readEnv(process.env) }],
  exports: [ENV],
})
export class EnvModule {}
