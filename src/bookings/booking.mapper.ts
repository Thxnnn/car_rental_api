import type { Prisma } from '../generated/prisma/client.js';
import type {
  AdminBookingResponseDto,
  BookingResponseDto,
} from './dto/booking-response.dto.js';

// ข้อมูลที่ดึงมาพร้อมการจอง เพื่อทำ response (ไม่ส่ง row จาก DB ตรง ๆ)
export const bookingInclude = {
  car: { select: { id: true, brand: true, model: true, year: true } },
  destinationCountry: { select: { code: true } },
} satisfies Prisma.BookingInclude;

export type BookingWithRelations = Prisma.BookingGetPayload<{
  include: typeof bookingInclude;
}>;

// ฝั่งแอดมินเห็นข้อมูลผู้จองด้วย (ไม่มี passwordHash)
export const adminBookingInclude = {
  ...bookingInclude,
  user: { select: { id: true, email: true, fullName: true, phone: true } },
} satisfies Prisma.BookingInclude;

export type AdminBookingWithRelations = Prisma.BookingGetPayload<{
  include: typeof adminBookingInclude;
}>;

export function toResponse(b: BookingWithRelations): BookingResponseDto {
  return {
    id: b.id,
    code: b.code,
    status: b.status,
    car: b.car,
    destinationCountry: b.destinationCountry.code,
    pickupAt: b.pickupAt,
    returnAt: b.returnAt,
    timezone: b.timezone,
    days: b.days,
    hours: b.hours,
    currency: b.currency,
    totalAmount: b.totalAmount,
    breakdown: { dailyRate: b.dailyRate, hourlyRate: b.hourlyRate },
    customerNote: b.customerNote,
    rejectReason: b.rejectReason,
    approvedAt: b.approvedAt,
    cancelledAt: b.cancelledAt,
    cancelReason: b.cancelReason,
    createdAt: b.createdAt,
  };
}

export function toAdminResponse(
  b: AdminBookingWithRelations,
): AdminBookingResponseDto {
  return Object.assign(toResponse(b), { customer: b.user });
}
