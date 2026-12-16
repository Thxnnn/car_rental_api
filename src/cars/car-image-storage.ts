import { Injectable, Logger } from '@nestjs/common';
import { mkdir, readdir, rmdir, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

// โฟลเดอร์เดียวกับที่ main.ts เสิร์ฟเป็น /uploads/
const UPLOAD_ROOT = join(process.cwd(), 'uploads');
const CAR_DIR = 'cars';
const PUBLIC_PREFIX = `/uploads/${CAR_DIR}/`;
// ชื่อโฟลเดอร์ / ชื่อไฟล์ที่ carFolderName() สร้างได้: ตัวอักษรทุกภาษา ตัวเลข _ และ -
// (ไม่มี . และ / จึงหลุดออกนอก uploads/cars ไม่ได้)
const SAFE_SEGMENT = /^[\p{L}\p{M}\p{N}_-]+$/u;
const IMAGE_EXT = /\.(jpg|png|webp)$/;

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_FILES_PER_UPLOAD = 10;
export const MAX_IMAGES_PER_CAR = 20;

/** ไฟล์ที่ multer เก็บไว้ในหน่วยความจำ (field ที่ใช้เท่านั้น) */
export interface UploadedImage {
  originalname: string;
  size: number;
  buffer: Buffer;
}

/**
 * ดูชนิดไฟล์จาก byte แรกของไฟล์ ไม่เชื่อ Content-Type หรือนามสกุลที่ client ส่งมา
 * (ไฟล์ถูกเสิร์ฟจาก /uploads โดยไม่ต้อง login จึงรับเฉพาะรูปจริง)
 * @returns นามสกุลที่จะใช้ หรือ null ถ้าไม่ใช่ jpg / png / webp
 */
export function detectImageType(buffer: Buffer): '.jpg' | '.png' | '.webp' | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return '.jpg';
  }
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return '.png';
  }
  if (
    buffer.length >= 12 &&
    buffer.toString('latin1', 0, 4) === 'RIFF' &&
    buffer.toString('latin1', 8, 12) === 'WEBP'
  ) {
    return '.webp';
  }
  return null;
}

/**
 * ชื่อโฟลเดอร์และชื่อไฟล์จากชื่อรถ เช่น "Toyota" + "Yaris Ativ" → Toyota_Yaris_Ativ
 * ช่องว่างเป็น _ · ตัดอักขระที่ใช้ในชื่อไฟล์หรือ URL ไม่ได้ (/ \\ . ? # % ฯลฯ) · ยาวไม่เกิน 80 ตัว
 */
export function carFolderName(brand: string, model: string): string {
  const name = `${brand} ${model}`
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^\p{L}\p{M}\p{N}_-]/gu, '')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
  return name || 'car';
}

/**
 * เก็บ / ลบไฟล์รูปรถบน local disk
 * uploads/cars/<ชื่อรถ>/<ชื่อรถ>_1.jpg, <ชื่อรถ>_2.png, ...
 */
@Injectable()
export class CarImageStorage {
  private readonly logger = new Logger(CarImageStorage.name);
  /** โฟลเดอร์ uploads (test เปลี่ยนเป็นโฟลเดอร์ชั่วคราวได้) */
  uploadRoot = UPLOAD_ROOT;

  /**
   * บันทึกไฟล์ลงโฟลเดอร์ของรถ เลขต่อท้ายต่อจากเลขมากสุดที่มีในโฟลเดอร์
   * (ไม่ใช้เลขที่เคยลบไปซ้ำ รูปเก่าที่ browser cache ไว้จึงไม่ปนกับรูปใหม่)
   * ถ้าเขียนไฟล์ใดไม่สำเร็จ ไฟล์ที่เขียนไปแล้วในครั้งนี้ถูกลบทิ้ง
   * @returns path สาธารณะตามลำดับไฟล์ เช่น /uploads/cars/Toyota_Yaris/Toyota_Yaris_3.jpg
   */
  async saveAll(
    folder: string,
    files: { buffer: Buffer; ext: string }[],
  ): Promise<string[]> {
    const dir = join(this.uploadRoot, CAR_DIR, folder);
    await mkdir(dir, { recursive: true });
    let next = (await this.maxNumber(dir, folder)) + 1;

    const saved: string[] = [];
    try {
      for (const file of files) {
        // รถชื่อเดียวกันใช้โฟลเดอร์เดียวกัน ถ้าอัปพร้อมกันเลขอาจชน → wx ไม่เขียนทับ แล้วขยับไปเลขถัดไป
        for (;;) {
          const name = `${folder}_${next++}${file.ext}`;
          try {
            await writeFile(join(dir, name), file.buffer, { flag: 'wx' });
            saved.push(`${PUBLIC_PREFIX}${folder}/${name}`);
            break;
          } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
          }
        }
      }
    } catch (error) {
      await this.removeAll(saved);
      throw error;
    }
    return saved;
  }

  /**
   * ลบไฟล์ตาม path สาธารณะ แล้วลบโฟลเดอร์ของรถถ้าว่าง · ไฟล์ไม่มีอยู่แล้วถือว่าสำเร็จ
   * ลบเฉพาะไฟล์ในโฟลเดอร์ย่อยของรถ (ที่ API อัปโหลดเอง)
   * รูปตัวอย่างของ seed ที่อยู่ใน uploads/cars/ ตรง ๆ (เช่น yaris-ativ-1.jpg) ไม่ถูกลบ
   * ไม่ throw: ลบ row ใน DB ไปแล้ว ไฟล์ค้างดีกว่าตอบ error
   */
  async remove(publicPath: string): Promise<void> {
    if (!publicPath.startsWith(PUBLIC_PREFIX)) return;
    const parts = publicPath.slice(PUBLIC_PREFIX.length).split('/');
    if (parts.length !== 2) return;
    const [folder, name] = parts;
    if (!SAFE_SEGMENT.test(folder) || !IMAGE_EXT.test(name)) return;
    if (!SAFE_SEGMENT.test(name.replace(IMAGE_EXT, ''))) return;

    const dir = join(this.uploadRoot, CAR_DIR, folder);
    const file = join(dir, name);
    try {
      await unlink(file);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        this.logger.warn(`Could not delete ${file}: ${String(error)}`);
        return;
      }
    }
    // ลบได้เฉพาะโฟลเดอร์ว่าง · ยังมีรูปอื่น (ENOTEMPTY) ก็ปล่อยไว้
    await rmdir(dir).catch(() => undefined);
  }

  async removeAll(publicPaths: string[]): Promise<void> {
    // ทีละไฟล์: ให้ลบโฟลเดอร์ว่างหลังไฟล์สุดท้ายได้ถูกต้อง
    for (const p of publicPaths) await this.remove(p);
  }

  /** เลขต่อท้ายมากสุดของไฟล์ <folder>_<n>.<ext> ในโฟลเดอร์ (ไม่มี = 0) */
  private async maxNumber(dir: string, folder: string): Promise<number> {
    // folder มีแค่ตัวอักษร ตัวเลข _ และ - (carFolderName) ใส่ใน regex ได้ตรง ๆ
    // i: disk ของ macOS ไม่สนตัวพิมพ์ "Toyota" กับ "toyota" เป็นโฟลเดอร์เดียวกัน
    const pattern = new RegExp(`^${folder}_(\\d+)\\.(jpg|png|webp)$`, 'iu');
    let max = 0;
    for (const entry of await readdir(dir)) {
      const match = pattern.exec(entry);
      if (match) max = Math.max(max, Number(match[1]));
    }
    return max;
  }
}
