import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { join } from 'node:path';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // รูปรถ: ไฟล์ใน <โฟลเดอร์โปรเจกต์>/uploads → เปิดดูได้ที่ /uploads/... เช่น /uploads/cars/yaris-ativ-1.jpg
  // ทำงานก่อน guard ของ Nest จึงเปิดดูรูปได้โดยไม่ต้อง login
  app.useStaticAssets(join(process.cwd(), 'uploads'), { prefix: '/uploads/' });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  // CORS_ORIGIN ใน .env: ใส่หลาย origin คั่นด้วย , เช่น http://localhost:3000,https://example.com
  // ถ้าไม่ได้ตั้งค่า จะอนุญาตทุก origin (เหมือนเดิม)
  const corsOrigin = process.env.CORS_ORIGIN?.split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  app.enableCors({ origin: corsOrigin?.length ? corsOrigin : true });

  // Swagger: หน้าเอกสาร http://localhost:<PORT>/docs · JSON ที่ /docs-json
  const config = new DocumentBuilder()
    .setTitle('Car Rental API')
    .setDescription(
      'เงินทุกช่องเป็นหน่วยย่อย (สตางค์/cent) · เวลาส่งเป็น ISO 8601 ที่มี offset · เวลาที่ตอบกลับเป็น UTC',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, config), {
    // จำ token ที่ใส่ในปุ่ม Authorize ไว้ แม้ refresh หน้า
    swaggerOptions: { persistAuthorization: true },
  });

  await app.listen(process.env.PORT ?? 3001);
}
await bootstrap();
