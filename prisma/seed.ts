// ข้อมูลตัวอย่างสำหรับ dev · รัน: npx prisma db seed
// รันซ้ำได้ไม่ซ้ำ (upsert) — รถใช้ id คงที่ และตั้ง option / ประเทศใหม่ทั้งชุดทุกครั้ง
import 'dotenv/config';
import { PasswordHasher } from '@nestjs/authentication';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const COUNTRY_CODES = ['TH', 'LA', 'MY', 'KH'];

// เงินเป็นหน่วยย่อย (สตางค์): 150000 = 1,500.00 บาท
const CARS = [
  {
    id: '5eed0000-0000-4000-8000-000000000001',
    brand: 'Toyota',
    model: 'Yaris Ativ',
    year: 2024,
    seats: 5,
    transmission: 'auto',
    fuelType: 'petrol',
    hourlyRate: 15000,
    dailyRate: 120000,
    currency: 'THB',
    timezone: 'Asia/Bangkok',
    descriptionTh: 'รถเก๋งขนาดเล็ก ประหยัดน้ำมัน เหมาะกับขับในเมือง',
    descriptionEn: 'Compact sedan, fuel efficient, great for city driving',
    countries: ['TH', 'LA', 'MY'],
    options: [
      { labelTh: 'กล้องถอยหลัง', labelEn: 'Rear camera' },
      { labelTh: 'Apple CarPlay', labelEn: 'Apple CarPlay' },
      { labelTh: 'บลูทูธ', labelEn: 'Bluetooth' },
    ],
    // path ของไฟล์ใน uploads/cars/ · รูปแรก = รูปปก
    images: ['/uploads/cars/yaris-ativ-1.jpg'],
  },
  {
    id: '5eed0000-0000-4000-8000-000000000002',
    brand: 'Toyota',
    model: 'Fortuner',
    year: 2023,
    seats: 7,
    transmission: 'auto',
    fuelType: 'diesel',
    hourlyRate: 30000,
    dailyRate: 250000,
    currency: 'THB',
    timezone: 'Asia/Bangkok',
    descriptionTh: 'SUV 7 ที่นั่ง ขับเคลื่อน 4 ล้อ เหมาะกับเดินทางไกลและครอบครัว',
    descriptionEn: '7-seat 4WD SUV, ideal for long trips and families',
    countries: ['TH', 'LA'],
    options: [
      { labelTh: 'ขับเคลื่อน 4 ล้อ', labelEn: '4WD' },
      { labelTh: 'เบาะเด็ก', labelEn: 'Child seat' },
      { labelTh: 'กล้องรอบคัน', labelEn: '360° camera' },
    ],
    images: ['/uploads/cars/fortuner-1.jpg'],
  },
  // รถ 3–15 ยังไม่มีไฟล์รูปใน uploads/cars/ → images ว่าง
  {
    id: '5eed0000-0000-4000-8000-000000000003',
    brand: 'Honda',
    model: 'City',
    year: 2024,
    seats: 5,
    transmission: 'auto',
    fuelType: 'petrol',
    hourlyRate: 16000,
    dailyRate: 130000,
    currency: 'THB',
    timezone: 'Asia/Bangkok',
    descriptionTh: 'รถเก๋งขนาดเล็ก ห้องโดยสารกว้าง ขับง่าย',
    descriptionEn: 'Subcompact sedan with a roomy cabin, easy to drive',
    countries: ['TH', 'MY'],
    options: [
      { labelTh: 'กล้องถอยหลัง', labelEn: 'Rear camera' },
      { labelTh: 'บลูทูธ', labelEn: 'Bluetooth' },
    ],
    images: [],
  },
  {
    id: '5eed0000-0000-4000-8000-000000000004',
    brand: 'Honda',
    model: 'HR-V e:HEV',
    year: 2024,
    seats: 5,
    transmission: 'auto',
    fuelType: 'hybrid',
    hourlyRate: 22000,
    dailyRate: 180000,
    currency: 'THB',
    timezone: 'Asia/Bangkok',
    descriptionTh: 'ครอสโอเวอร์ไฮบริด ประหยัดน้ำมัน นั่งสบาย',
    descriptionEn: 'Hybrid crossover, efficient and comfortable',
    countries: ['TH', 'LA', 'MY'],
    options: [
      { labelTh: 'Apple CarPlay', labelEn: 'Apple CarPlay' },
      { labelTh: 'ครูซคอนโทรลอัจฉริยะ', labelEn: 'Adaptive cruise control' },
      { labelTh: 'ซันรูฟ', labelEn: 'Sunroof' },
    ],
    images: [],
  },
  {
    id: '5eed0000-0000-4000-8000-000000000005',
    brand: 'Mazda',
    model: 'CX-5',
    year: 2023,
    seats: 5,
    transmission: 'auto',
    fuelType: 'petrol',
    hourlyRate: 25000,
    dailyRate: 200000,
    currency: 'THB',
    timezone: 'Asia/Bangkok',
    descriptionTh: 'SUV ขนาดกลาง ห้องโดยสารเงียบ ดีไซน์พรีเมียม',
    descriptionEn: 'Mid-size SUV with a quiet, premium cabin',
    countries: ['TH', 'KH'],
    options: [
      { labelTh: 'กล้องรอบคัน', labelEn: '360° camera' },
      { labelTh: 'เบาะหนัง', labelEn: 'Leather seats' },
      { labelTh: 'บลูทูธ', labelEn: 'Bluetooth' },
    ],
    images: [],
  },
  {
    id: '5eed0000-0000-4000-8000-000000000006',
    brand: 'Isuzu',
    model: 'D-Max Cab4',
    year: 2023,
    seats: 5,
    transmission: 'manual',
    fuelType: 'diesel',
    hourlyRate: 20000,
    dailyRate: 160000,
    currency: 'THB',
    timezone: 'Asia/Bangkok',
    descriptionTh: 'กระบะ 4 ประตู บรรทุกของได้ ลุยทางต่างจังหวัด',
    descriptionEn: '4-door pickup, good for cargo and rural roads',
    countries: ['TH', 'LA', 'KH'],
    options: [
      { labelTh: 'ขับเคลื่อน 4 ล้อ', labelEn: '4WD' },
      { labelTh: 'บลูทูธ', labelEn: 'Bluetooth' },
    ],
    images: [],
  },
  {
    id: '5eed0000-0000-4000-8000-000000000007',
    brand: 'Toyota',
    model: 'Hilux Revo',
    year: 2022,
    seats: 5,
    transmission: 'auto',
    fuelType: 'diesel',
    hourlyRate: 21000,
    dailyRate: 170000,
    currency: 'THB',
    timezone: 'Asia/Bangkok',
    descriptionTh: 'กระบะแข็งแรง ทนทาน เหมาะกับงานและการเดินทาง',
    descriptionEn: 'Tough, durable pickup for work and travel',
    countries: ['TH', 'LA'],
    options: [
      { labelTh: 'ขับเคลื่อน 4 ล้อ', labelEn: '4WD' },
      { labelTh: 'กล้องถอยหลัง', labelEn: 'Rear camera' },
    ],
    images: [],
  },
  {
    id: '5eed0000-0000-4000-8000-000000000008',
    brand: 'Toyota',
    model: 'Commuter',
    year: 2022,
    seats: 12,
    transmission: 'manual',
    fuelType: 'diesel',
    hourlyRate: 35000,
    dailyRate: 280000,
    currency: 'THB',
    timezone: 'Asia/Bangkok',
    descriptionTh: 'รถตู้ 12 ที่นั่ง เหมาะกับกรุ๊ปทัวร์และงานสัมมนา',
    descriptionEn: '12-seat van for group tours and company trips',
    countries: ['TH', 'LA', 'KH'],
    options: [
      { labelTh: 'แอร์ด้านหลัง', labelEn: 'Rear air conditioning' },
      { labelTh: 'ช่องเก็บสัมภาระขนาดใหญ่', labelEn: 'Large luggage space' },
    ],
    images: [],
  },
  {
    id: '5eed0000-0000-4000-8000-000000000009',
    brand: 'Hyundai',
    model: 'Staria',
    year: 2024,
    seats: 11,
    transmission: 'auto',
    fuelType: 'diesel',
    hourlyRate: 38000,
    dailyRate: 300000,
    currency: 'THB',
    timezone: 'Asia/Bangkok',
    descriptionTh: 'รถตู้พรีเมียม 11 ที่นั่ง ประตูสไลด์ไฟฟ้า',
    descriptionEn: 'Premium 11-seat van with power sliding doors',
    countries: ['TH', 'MY'],
    options: [
      { labelTh: 'ประตูสไลด์ไฟฟ้า', labelEn: 'Power sliding doors' },
      { labelTh: 'ช่อง USB ทุกแถว', labelEn: 'USB ports in every row' },
      { labelTh: 'เบาะเด็ก', labelEn: 'Child seat' },
    ],
    images: [],
  },
  {
    id: '5eed0000-0000-4000-8000-000000000010',
    brand: 'BYD',
    model: 'Atto 3',
    year: 2024,
    seats: 5,
    transmission: 'auto',
    fuelType: 'ev',
    hourlyRate: 20000,
    dailyRate: 160000,
    currency: 'THB',
    timezone: 'Asia/Bangkok',
    descriptionTh: 'SUV ไฟฟ้า 100% วิ่งได้ราว 410 กม. ต่อการชาร์จ',
    descriptionEn: 'Fully electric SUV, about 410 km per charge',
    countries: ['TH'],
    options: [
      { labelTh: 'สายชาร์จ Type 2', labelEn: 'Type 2 charging cable' },
      { labelTh: 'กล้องรอบคัน', labelEn: '360° camera' },
      { labelTh: 'Apple CarPlay', labelEn: 'Apple CarPlay' },
    ],
    images: [],
  },
  {
    id: '5eed0000-0000-4000-8000-000000000011',
    brand: 'Tesla',
    model: 'Model 3',
    year: 2024,
    seats: 5,
    transmission: 'auto',
    fuelType: 'ev',
    hourlyRate: 40000,
    dailyRate: 320000,
    currency: 'THB',
    timezone: 'Asia/Bangkok',
    descriptionTh: 'ซีดานไฟฟ้า อัตราเร่งดี พร้อมระบบช่วยขับ',
    descriptionEn: 'Electric sedan with quick acceleration and driver assist',
    countries: ['TH', 'MY'],
    options: [
      { labelTh: 'ระบบช่วยขับ Autopilot', labelEn: 'Autopilot' },
      { labelTh: 'สายชาร์จ Type 2', labelEn: 'Type 2 charging cable' },
    ],
    images: [],
  },
  {
    id: '5eed0000-0000-4000-8000-000000000012',
    brand: 'Mitsubishi',
    model: 'Xpander',
    year: 2023,
    seats: 7,
    transmission: 'auto',
    fuelType: 'petrol',
    hourlyRate: 18000,
    dailyRate: 140000,
    currency: 'THB',
    timezone: 'Asia/Bangkok',
    descriptionTh: 'MPV 7 ที่นั่ง ราคาประหยัด เหมาะกับครอบครัว',
    descriptionEn: 'Affordable 7-seat MPV for families',
    countries: ['TH', 'LA', 'KH'],
    options: [
      { labelTh: 'เบาะเด็ก', labelEn: 'Child seat' },
      { labelTh: 'บลูทูธ', labelEn: 'Bluetooth' },
    ],
    images: [],
  },
  {
    id: '5eed0000-0000-4000-8000-000000000013',
    brand: 'Suzuki',
    model: 'Swift',
    year: 2021,
    seats: 5,
    transmission: 'manual',
    fuelType: 'petrol',
    hourlyRate: 12000,
    dailyRate: 90000,
    currency: 'THB',
    timezone: 'Asia/Bangkok',
    descriptionTh: 'อีโคคาร์คันเล็ก ราคาถูก จอดง่าย',
    descriptionEn: 'Small budget hatchback, easy to park',
    countries: ['TH'],
    options: [
      { labelTh: 'บลูทูธ', labelEn: 'Bluetooth' },
    ],
    images: [],
  },
  {
    id: '5eed0000-0000-4000-8000-000000000014',
    brand: 'Perodua',
    model: 'Myvi',
    year: 2024,
    seats: 5,
    transmission: 'auto',
    fuelType: 'petrol',
    hourlyRate: 14000,
    dailyRate: 110000,
    currency: 'THB',
    timezone: 'Asia/Bangkok',
    descriptionTh: 'แฮทช์แบ็กยอดนิยมของมาเลเซีย ประหยัดน้ำมัน',
    descriptionEn: "Malaysia's popular hatchback, fuel efficient",
    countries: ['MY'],
    options: [
      { labelTh: 'กล้องถอยหลัง', labelEn: 'Rear camera' },
      { labelTh: 'บลูทูธ', labelEn: 'Bluetooth' },
    ],
    images: [],
  },
  {
    id: '5eed0000-0000-4000-8000-000000000015',
    brand: 'Proton',
    model: 'X70',
    year: 2023,
    seats: 5,
    transmission: 'auto',
    fuelType: 'petrol',
    hourlyRate: 26000,
    dailyRate: 210000,
    currency: 'THB',
    timezone: 'Asia/Bangkok',
    // ปิดใช้งานไว้ 1 คัน ไว้ทดสอบว่ารถ inactive ไม่โผล่ในหน้าค้นหา / จองไม่ได้
    status: 'inactive',
    descriptionTh: 'SUV ขนาดกลาง (ปิดให้เช่าชั่วคราว อยู่ระหว่างซ่อมบำรุง)',
    descriptionEn: 'Mid-size SUV (temporarily unavailable for maintenance)',
    countries: ['MY'],
    options: [
      { labelTh: 'ซันรูฟ', labelEn: 'Sunroof' },
      { labelTh: 'เบาะหนัง', labelEn: 'Leather seats' },
    ],
    images: [],
  },
] as const;

// admin เริ่มต้น · อ่านจาก env (ไม่ hardcode รหัสผ่านในโค้ด) · ไม่ตั้งไว้ = ข้าม
// รันซ้ำ: ถ้ามี email นี้แล้ว แค่ตั้ง role เป็น admin และเปิดใช้งาน ไม่ทับรหัสผ่านเดิม
// (ใช้กู้คืนได้ ถ้าแอดมินทุกคนถูกระงับจนเข้าหลังบ้านไม่ได้)
async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.log('ADMIN_EMAIL / ADMIN_PASSWORD not set — skipped admin');
    return;
  }
  if (password.length < 8) throw new Error('ADMIN_PASSWORD must be at least 8 characters');

  // hasher ตัวเดียวกับแอป → login ผ่าน /auth/login ได้
  const passwordHash = await new PasswordHasher().hash(password);
  await prisma.user.upsert({
    where: { email },
    update: { role: 'admin', status: 'active' },
    create: { email, passwordHash, fullName: process.env.ADMIN_NAME ?? 'Admin', role: 'admin' },
  });
  console.log(`Seeded admin ${email}`);
}

async function main() {
  await seedAdmin();

  for (const code of COUNTRY_CODES) {
    await prisma.country.upsert({ where: { code }, update: {}, create: { code } });
  }
  const countries = await prisma.country.findMany({
    where: { code: { in: COUNTRY_CODES } },
  });
  const countryId = new Map(countries.map((c) => [c.code, c.id]));

  for (const { countries: codes, options, images, ...car } of CARS) {
    await prisma.$transaction([
      prisma.car.upsert({ where: { id: car.id }, update: car, create: car }),
      prisma.carOption.deleteMany({ where: { carId: car.id } }),
      prisma.carOption.createMany({
        data: options.map((o) => ({ ...o, carId: car.id })),
      }),
      prisma.carCountry.deleteMany({ where: { carId: car.id } }),
      prisma.carCountry.createMany({
        data: codes.map((code) => ({ carId: car.id, countryId: countryId.get(code)! })),
      }),
      prisma.carImage.deleteMany({ where: { carId: car.id } }),
      prisma.carImage.createMany({
        data: images.map((path, index) => ({ carId: car.id, path, isCover: index === 0, sortOrder: index })),
      }),
    ]);
  }

  console.log(`Seeded ${countries.length} countries, ${CARS.length} cars`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
