import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';

/**
 * App-wide HTTP settings, shared by main.ts and the end-to-end tests so both
 * run the API the same way.
 */
export function configureApp(app: INestApplication): void {
  const config = app.get(ConfigService);

  app.setGlobalPrefix('api');
  // The sign-in tokens travel in cookies (features/team-sign-in.md)
  app.use(cookieParser());

  app.enableCors({
    origin: config
      .get<string>('CORS_ORIGINS', '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    credentials: true,
  });

  // Live API reference at /api/docs (JSON at /api/docs-json).
  // Off in production unless API_DOCS=true.
  const docsEnabled =
    config.get<string>('API_DOCS') === 'true' ||
    config.get<string>('NODE_ENV') !== 'production';
  if (docsEnabled) {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('TUNIVIBE API')
        .setDescription('REST API behind the TUNIVIBE web store and dashboard.')
        .setVersion('0.1.0')
        .build(),
    );
    SwaggerModule.setup('api/docs', app, document);
  }
}
