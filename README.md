# Car Rental API

Backend ของระบบเช่ารถยนต์ ให้บริการ REST API สำหรับดูรถ คำนวณราคา จองรถ และงานหลังบ้านของแอดมิน (อนุมัติการจอง จัดการสมาชิก และดูรายงาน)

หน้าเว็บ (Next.js) อยู่ใน repo `car_rental_web`

## Tech stack

| ส่วน | ที่ใช้ |
| --- | --- |
| Framework | NestJS 12 (TypeScript, ESM) |
| Database | PostgreSQL 16 (รันผ่าน Docker Compose) |
| ORM | Prisma 7 + `@prisma/adapter-pg` |
| Auth | `@nestjs/authentication` (JWT access token) + `@nestjs/authorization` (policy) |
| Validation | `class-validator` + `class-transformer` ผ่าน `ValidationPipe` |
| API docs | Swagger (`@nestjs/swagger`) |
| Test / Lint | Vitest, oxlint |

## เริ่มต้นใช้งาน

ต้องมี Node.js 22 ขึ้นไป และ Docker

```bash
# 1. ติดตั้ง dependencies
npm install

# 2. สร้างไฟล์ .env แล้วกรอกค่า (ดูหัวข้อ Environment variables)
cp .env.example .env

# 3. เปิด PostgreSQL (port 5434 บนเครื่อง)
docker compose up -d

# 4. สร้างตารางและ Prisma Client
npx prisma migrate deploy
npx prisma generate

# 5. ใส่ข้อมูลตัวอย่าง: ประเทศ 4 ประเทศ, รถ 2 คัน, บัญชี admin
npx prisma db seed

# 6. รัน API (watch mode)
npm run start:dev
```

API จะรันที่ `http://localhost:3001` และเปิดเอกสาร Swagger ได้ที่ `http://localhost:3001/docs` (OpenAPI JSON อยู่ที่ `/docs-json`)

ตั้งค่า Prisma อยู่ในไฟล์ `prisma7.config.ts` (ตำแหน่ง schema, migrations และคำสั่ง seed)

## Environment variables

| ตัวแปร | คำอธิบาย |
| --- | --- |
| `PORT` | port ของ API (ใน `.env.example` ตั้งไว้ 3001 ซึ่งตรงกับค่าที่หน้าเว็บใช้ ถ้าไม่ตั้งจะใช้ 3001 เหมือนกัน) |
| `CORS_ORIGIN` | origin ที่อนุญาตให้เรียก API ใส่หลายค่าได้โดยคั่นด้วย `,` ถ้าไม่ใส่จะอนุญาตทุก origin |
| `DATABASE_URL` | connection string ของ PostgreSQL (ค่าใน `.env.example` ตรงกับ `docker-compose.yml`) |
| `JWT_ACCESS_SECRET` | secret สำหรับเซ็น access token |
| `JWT_REFRESH_SECRET` | secret สำหรับเซ็น refresh token ต้องไม่ซ้ำกับ access |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | บัญชี admin ที่ seed จะสร้างให้ (รหัสผ่านอย่างน้อย 8 ตัวอักษร) |

สร้าง secret ได้ด้วย `openssl rand -base64 32` โดยต้องยาวอย่างน้อย 32 bytes

## Scripts

| คำสั่ง | ใช้ทำอะไร |
| --- | --- |
| `npm run start:dev` | รันแบบ watch |
| `npm run start:debug` | รันแบบ watch พร้อมเปิด debugger |
| `npm run build` / `npm run start:prod` | build แล้วรันจาก `dist` |
| `npm test` | unit test (Vitest) |
| `npm run test:cov` | unit test พร้อมรายงาน coverage |
| `npm run test:e2e` | e2e test ใน `test/` (ต้องเปิด database และมี `.env`) |
| `npm run lint` | ตรวจโค้ดด้วย oxlint |
| `npm run format` | จัดรูปแบบโค้ดด้วย Prettier |

## API

ทุกเส้นต้องส่ง `Authorization: Bearer <accessToken>` ยกเว้นเส้นที่ระบุว่า Public รายละเอียด request และ response ทั้งหมดอยู่ใน Swagger (`/docs`)

| Method | Path | สิทธิ์ | คำอธิบาย |
| --- | --- | --- | --- |
| GET | `/` | Public | เช็คว่า server ทำงาน (ไม่แสดงใน Swagger) |
| POST | `/auth/register` | Public | สมัครสมาชิก ได้ token กลับมาเลย |
| POST | `/auth/login` | Public | เข้าสู่ระบบ ได้ access token และ refresh token |
| POST | `/auth/refresh` | Public | แลก refresh token เป็น token คู่ใหม่ |
| GET | `/auth/me` | ผู้ใช้ที่ login | ข้อมูลผู้ใช้ปัจจุบัน |
| GET | `/cars` | Public | รายการรถ ค้นหา กรอง (ประเทศ ราคา ที่นั่ง เกียร์) เรียง และแบ่งหน้า |
| GET | `/cars/:id` | Public | รายละเอียดรถ พร้อม option รูป และประเทศที่ขับไปได้ |
| GET | `/countries` | Public | รายการประเทศ สำหรับตัวกรอง |
| POST | `/bookings/quote` | Public | คำนวณราคาโดยไม่บันทึก |
| POST | `/bookings` | ผู้ใช้ที่ login | จองรถ ได้สถานะ `pending` |
| POST | `/bookings/with-registration` | Public | สมัครสมาชิกและจองในคำขอเดียว |
| GET | `/me/bookings` | ผู้ใช้ที่ login | การจองของฉัน กรองตามสถานะ และแบ่งหน้า |
| GET | `/me/bookings/:id` | ผู้ใช้ที่ login | รายละเอียดการจองของฉัน |
| PATCH | `/me/bookings/:id/cancel` | ผู้ใช้ที่ login | ยกเลิกการจองของฉัน (`pending` → `cancelled`) ใส่เหตุผลได้ |
| GET | `/admin/bookings` | admin | รายการการจอง ค้นหา กรองตามสถานะ ประเทศ รถ ช่วงวันที่ และแบ่งหน้า |
| GET | `/admin/bookings/:id` | admin | รายละเอียดการจองพร้อมข้อมูลผู้จอง |
| POST | `/admin/bookings/:id/approve` | admin | อนุมัติ (`pending` → `approved`) |
| POST | `/admin/bookings/:id/reject` | admin | ปฏิเสธพร้อมเหตุผล (`pending` → `rejected`) |
| GET | `/admin/cars` | admin | รายการรถทุกสถานะ ค้นหา กรองตามสถานะ และแบ่งหน้า |
| GET | `/admin/cars/:id` | admin | รายละเอียดรถ (รวม `inactive`) |
| POST | `/admin/cars` | admin | เพิ่มรถ (ใส่ประเทศและ option มาพร้อมกันได้) |
| PATCH | `/admin/cars/:id` | admin | แก้ไขรถ รวมถึงเปิด/ปิดให้เช่า (`status`) |
| DELETE | `/admin/cars/:id` | admin | ลบรถ ถ้าเคยมีการจองจะตั้งเป็น `inactive` แทน |
| PUT | `/admin/cars/:id/countries` | admin | ตั้งประเทศที่ขับไปได้ใหม่ทั้งชุด |
| PUT | `/admin/cars/:id/options` | admin | ตั้ง option ใหม่ทั้งชุด |
| POST | `/admin/cars/:id/images` | admin | อัปโหลดรูป (multipart field `files`) |
| DELETE | `/admin/cars/:id/images/:imageId` | admin | ลบรูป |
| GET | `/admin/members` | admin | รายการสมาชิก ค้นหา กรองตาม role และสถานะ และแบ่งหน้า |
| GET | `/admin/members/:id` | admin | รายละเอียดสมาชิกพร้อมประวัติการจอง |
| POST | `/admin/members` | admin | สร้างบัญชีแอดมินใหม่ |
| PATCH | `/admin/members/:id/status` | admin | ระงับหรือเปิดใช้งานสมาชิก (`active` / `inactive`) |
| GET | `/admin/reports/summary` | admin | รายงานสรุป (default ทั้งหมด · กรองด้วย `from` / `to` ได้): จำนวนการจองแยกสถานะ รายได้ และรถยอดนิยม 5 อันดับ |

รูปรถเปิดดูได้ที่ `/uploads/...` โดยไม่ต้อง login

## โครงสร้างโปรเจกต์

```
src/
  auth/        สมัคร, login, refresh token, AdminPolicy
  users/       จัดการข้อมูลผู้ใช้
  cars/        รายการและรายละเอียดรถ, จัดการรถและรูปของ admin
  countries/   รายการประเทศ
  pricing/     กฎคำนวณราคา (ไม่ยุ่งกับ DB)
  bookings/    จองรถ, การจองของฉัน, การจัดการของ admin
  members/     จัดการสมาชิกของ admin (ดู, สร้างแอดมิน, ระงับ)
  reports/     รายงานสรุปของ admin
  prisma/      PrismaService
  generated/   Prisma Client ที่สร้างจาก `npx prisma generate` (ไม่เก็บใน git)
prisma/
  schema.prisma, migrations/, seed.ts
uploads/cars/  ไฟล์รูปรถ (git เก็บแค่รูปตัวอย่างของ seed รูปที่อัปโหลดไม่ขึ้น git)
test/          e2e test
doc/           เอกสาร API เพิ่มเติม
```

แต่ละ module แบ่งเป็น controller (รับ request) → service (business logic และ query) → DTO (รูปแบบและกฎของข้อมูลเข้าออก)

## การออกแบบที่สำคัญ

### Authentication และสิทธิ์
- ตั้ง guard ไว้ทั้งแอป เส้นที่ไม่ได้ใส่ `@Public()` ต้องมี access token เสมอ (deny by default)
- เส้นที่ไม่ได้ระบุสิทธิ์ด้วย `@Can(...)` หรือ `@Can.Anyone()` จะถูกปฏิเสธทั้งหมด
- โหลด role จาก database ทุก request ถ้าเปลี่ยน role หรือลบผู้ใช้ จะมีผลทันที
- ไม่มี token หรือ token ผิดจะได้ `401` ส่วน login แล้วแต่ไม่ใช่ admin จะได้ `403`
- access token อายุ 15 นาที refresh token อายุ 7 วัน
- รหัสผ่านเก็บเป็น hash ตอน login ผิด ระบบตอบข้อความเดียวกันไม่ว่า email จะมีอยู่หรือไม่

### ระงับสมาชิกแทนการลบ
- ตาราง `users` มีคอลัมน์ `status` (`active` / `inactive`) แอดมินระงับสมาชิกได้ แต่ไม่ลบข้อมูลจริง
- เหตุผลคือการจองอ้างถึงผู้ใช้ (foreign key แบบ `RESTRICT`) ถ้าลบจริง database จะไม่ยอม หรือต้องลบประวัติการจองทิ้ง การระงับเก็บประวัติไว้ครบ และเปิดใช้งานกลับได้
- คนที่ถูกระงับ login ไม่ได้ (`403` ตอบหลังรหัสผ่านถูกเท่านั้น คนที่ไม่รู้รหัสจึงไม่รู้ว่าบัญชีถูกระงับ) และขอ token ใหม่ผ่าน refresh ไม่ได้
- token ที่ถืออยู่ใช้ไม่ได้ทันที (`401`) เพราะทุก request โหลดผู้ใช้จาก database และรับเฉพาะคนที่ `active`
- การจองที่มีอยู่ไม่ถูกเปลี่ยน แอดมินยังอนุมัติหรือปฏิเสธต่อได้
- แอดมินเปลี่ยนสถานะของตัวเองไม่ได้ จึงไม่มีทางระงับตัวเองจนเข้าหลังบ้านไม่ได้ ถ้าแอดมินทุกคนถูกระงับ รัน `npx prisma db seed` จะเปิดใช้งานบัญชี `ADMIN_EMAIL` กลับมา
- แอดมินใหม่สร้างผ่าน `POST /admin/members` ใช้กฎและการ hash รหัสผ่านเดียวกับการสมัครสมาชิก

### จัดการรถ
- ลบรถได้เฉพาะคันที่ไม่เคยมีการจอง (ทุกสถานะ) ถ้าเคยมี `DELETE` จะตั้งเป็น `inactive` แทน เพราะประวัติการจองและรายงานอ้างถึงรถคันนั้น response บอกผลเป็น `result: deleted` หรือ `deactivated`
- แก้เรทหรือ timezone มีผลกับการจองครั้งต่อไปเท่านั้น การจองเดิมเก็บ snapshot ไว้แล้ว ปิดรถ (`inactive`) ก็ไม่เปลี่ยนการจองที่มีอยู่
- คำสั่งที่แก้รถคันเดียวกัน (ประเทศ, option, รูป, ลบ) lock แถวรถด้วย `SELECT ... FOR UPDATE` จึงทำทีละคำสั่งแม้กดพร้อมกัน
- รูป: รับ jpg / png / webp โดยดูจาก byte แรกของไฟล์ ไม่เชื่อนามสกุลหรือ Content-Type ไฟล์ละไม่เกิน 5 MB ครั้งละไม่เกิน 10 ไฟล์ รถหนึ่งคันไม่เกิน 20 รูป บันทึกเป็น `uploads/cars/<ยี่ห้อ_รุ่น>/<ยี่ห้อ_รุ่น>_<เลข>.<ext>` เช่น `uploads/cars/Toyota_Yaris_Ativ/Toyota_Yaris_Ativ_1.jpg` (ช่องว่างเป็น `_` เลขต่อจากเลขมากสุดในโฟลเดอร์)
- รถที่ยังไม่มีรูปปก รูปแรกที่อัปโหลดเป็นรูปปก ลบรูปปกแล้วรูปถัดไปตามลำดับเป็นรูปปกแทน
- ลบรูปหรือลบรถจะลบไฟล์ด้วย และลบโฟลเดอร์ของรถเมื่อว่าง ยกเว้นรูปตัวอย่างของ seed ที่อยู่ใน `uploads/cars/` ตรง ๆ

### เวลา login ล่าสุด
- คอลัมน์ `users.last_login_at` แสดงใน `/admin/members` เป็น `lastLoginAt`
- อัปเดตเมื่อ login ด้วยรหัสผ่านสำเร็จ และตอนสมัคร (ระบบ login ให้ทันที) ไม่นับ refresh token ค่านี้จึงเป็นเวลาที่ใส่รหัสผ่านครั้งล่าสุดจริง ๆ
- เป็น `null` ถ้ายังไม่เคย login หลังเพิ่มคอลัมน์นี้ หรือเป็นบัญชีที่แอดมินสร้างให้แล้วเจ้าของยังไม่เคยเข้า

### Validation
`ValidationPipe({ whitelist: true, transform: true })` ทำงานกับทุก request:
- แปลงชนิดข้อมูลตาม DTO เช่น `page` จาก query string เป็น number
- ตัด field ที่ไม่มีใน DTO ทิ้ง เช่น ส่ง `role` มาตอนสมัครจะไม่มีผล
- ข้อมูลผิดกฎได้ `400`

### กันการจองซ้อน
- database มี `EXCLUDE` constraint (`bookings_no_overlap`) กันไม่ให้รถคันเดียวกันมีการจองสถานะ `pending` หรือ `approved` ที่ช่วงเวลาทับกัน
- กันได้แม้มีสองคำขอเข้ามาพร้อมกัน ถ้าชนจะได้ `409`
- ช่วงเวลาที่ต่อกันพอดี (คืน 10:00 แล้วอีกคนรับ 10:00) ไม่นับว่าชน
- `CHECK` constraint บังคับว่าเวลาคืนต้องหลังเวลารับ

### อนุมัติพร้อมกัน
การอนุมัติและปฏิเสธใช้ `updateMany` ที่มีเงื่อนไข `status = pending` อยู่ในคำสั่งเดียว ถ้าแอดมินสองคนกดพร้อมกัน จะสำเร็จได้แค่คนเดียว อีกคนได้ `409`

### ลูกค้ายกเลิกการจอง
- ยกเลิกได้เฉพาะการจองของตัวเองที่ยัง `pending` ใช้ `updateMany` ที่มีเงื่อนไข `userId` และ `status = pending` ในคำสั่งเดียว เหมือนการอนุมัติ
- ถ้าลูกค้ากดยกเลิกพร้อมกับที่แอดมินกดอนุมัติ จะสำเร็จแค่ฝั่งเดียว อีกฝั่งได้ `409`
- การจองของคนอื่นตอบ `404` เหมือนไม่มีอยู่
- บันทึกผู้ยกเลิก เวลา และเหตุผล (`cancelled_by`, `cancelled_at`, `cancel_reason`)
- การจองที่ `cancelled` ไม่ถือรถแล้ว ช่วงเวลานั้นจึงว่างให้คนอื่นจองได้ทันที

### รายงานสรุป
- ไม่ส่ง `from` / `to` จะสรุปการจองทั้งหมด (response ได้ `from: null`, `to: null`)
- ส่งช่วงวันที่ จะนับการจองที่ **วันรับรถ** อยู่ในช่วง `from`–`to` (รูปแบบ `YYYY-MM-DD`) โดยตีความเป็นเวลาไทย (`Asia/Bangkok`) และนับรวมทั้งวันแรกและวันสุดท้าย
- ส่งแค่ฝั่งเดียวได้ เช่น ส่งแค่ `from` = ตั้งแต่วันนั้นเป็นต้นไป ถ้า `from` อยู่หลัง `to` ได้ `400`
- จำนวนการจองแยกตามทุกสถานะ (`pending` / `approved` / `rejected` / `cancelled`)
- รายได้และรถยอดนิยมนับเฉพาะการจองที่ `approved` รายได้แยกตามสกุลเงิน

### สมัครพร้อมจอง
`/bookings/with-registration` สร้างบัญชีและการจองใน transaction เดียวกัน ถ้าการจองไม่สำเร็จ บัญชีจะไม่ถูกสร้าง

### รหัสการจอง
รหัสมีรูปแบบ `BK-2026-000001` นับแยกตามปีด้วยตาราง `booking_counters` ใช้ `INSERT ... ON CONFLICT DO UPDATE` ใน transaction เดียวกับการสร้างการจอง จึงไม่ได้เลขซ้ำแม้จองพร้อมกัน

### เงินและเวลา
- เงินเก็บเป็นจำนวนเต็มหน่วยย่อย (สตางค์) เช่น `150000` = 1,500.00 บาท เพื่อเลี่ยงปัญหาทศนิยมของ float
- เวลาเก็บเป็น `timestamptz` (UTC) ส่วน request ต้องส่งเวลาแบบ ISO 8601 ที่มี offset
- ตอนจอง ระบบบันทึกเรทราคาลงในการจองไว้ (snapshot) ถ้าแก้เรทรถทีหลัง ราคาของการจองเก่าจะไม่เปลี่ยน

### กฎคำนวณราคา
server เป็นคนคำนวณราคาเสมอ ใช้ `PricingService` ตัวเดียวกันทั้งตอน quote และตอนจองจริง และคิดตามเวลาท้องถิ่นของรถ

1. นับจำนวนวันเต็มทีละ 24 ชั่วโมงจากเวลารับรถ
2. ถ้าเศษที่เหลือเกิน 8 ชั่วโมง หรือเวลาคืนเลย 14:00 จะคิดเป็น 1 วัน ไม่อย่างนั้นคิดรายชั่วโมง โดยปัดเศษนาทีขึ้น
3. ถ้าค่ารายชั่วโมงของเศษแพงกว่าราคา 1 วัน จะคิดเป็น 1 วันแทน
4. เช่าขั้นต่ำ 1 ชั่วโมง และเลือกเวลาได้ทีละ 30 นาที

## ข้อจำกัดและสิ่งที่จะทำต่อ

- **refresh token**: ยังเพิกถอนไม่ได้ เพราะไม่ได้เก็บไว้ใน database ถ้าทำต่อจะเก็บ hash ของ token และหมุน token ใหม่ทุกครั้งที่ refresh (rotation)
- **จัดการรถ**: ยังเลือกรูปปกเองหรือเรียงลำดับรูปใหม่ไม่ได้ (รูปปก = รูปแรกที่อัปโหลด)
- **การยกเลิกการจอง**: ลูกค้ายกเลิกได้เฉพาะตอนรออนุมัติ ยังไม่รองรับการยกเลิกหลังอนุมัติ (ต้องกำหนดนโยบายเรื่องค่าปรับก่อน) และแอดมินยังยกเลิกแทนลูกค้าไม่ได้
- **การเก็บรูป**: ตอนนี้เก็บในโฟลเดอร์ `uploads/` บนเครื่อง ถ้าขึ้น production จะย้ายไป object storage เช่น S3 หรือ Cloudflare R2
- **สกุลเงิน**: ข้อมูลตอนนี้เป็น THB ทั้งหมด schema มีคอลัมน์ `currency` เผื่อไว้
- **ความปลอดภัยเพิ่มเติม**: ยังไม่มี rate limiting และ security headers (helmet) และหน้า Swagger เปิดอยู่ตลอด ถ้าขึ้น production ควรปิดหรือจำกัดสิทธิ์
- **รูปตัวอย่าง**: รูปรถใน `uploads/cars/` เป็นภาพตัวอย่างสำหรับ dev (`yaris-ativ-1.jpg`, `fortuner-1.jpg`) รูปที่แอดมินอัปโหลดถูก `.gitignore` ไว้
