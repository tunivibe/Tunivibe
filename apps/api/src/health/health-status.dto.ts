import { ApiProperty } from '@nestjs/swagger';

export class HealthStatusDto {
  @ApiProperty({
    enum: ['ok', 'degraded'],
    description: '`ok` when everything works, `degraded` when the database is down',
  })
  status: 'ok' | 'degraded';

  @ApiProperty({ enum: ['up', 'down'], description: 'Whether the API can reach PostgreSQL' })
  database: 'up' | 'down';
}
