import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CarImageStorage, carFolderName } from './car-image-storage.js';

describe('carFolderName', () => {
  it('joins brand and model and turns spaces into underscores', () => {
    expect(carFolderName('Toyota', 'Yaris Ativ')).toBe('Toyota_Yaris_Ativ');
    expect(carFolderName('  Honda ', '  City   e:HEV ')).toBe('Honda_City_eHEV');
  });

  it('keeps Thai letters and drops characters unsafe for paths or URLs', () => {
    expect(carFolderName('โตโยต้า', 'ยาริส')).toBe('โตโยต้า_ยาริส');
    expect(carFolderName('../etc', 'a/b?c#d%e.f')).toBe('etc_abcdef');
  });

  it('falls back to "car" when nothing usable is left', () => {
    expect(carFolderName('...', '///')).toBe('car');
  });
});

describe('CarImageStorage', () => {
  let root: string;
  let storage: CarImageStorage;
  const jpg = Buffer.from([0xff, 0xd8, 0xff]);

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'car-images-'));
    storage = new CarImageStorage();
    storage.uploadRoot = root;
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('numbers files 1, 2, 3 inside the car folder', async () => {
    const paths = await storage.saveAll('Toyota_Yaris', [
      { buffer: jpg, ext: '.jpg' },
      { buffer: jpg, ext: '.png' },
      { buffer: jpg, ext: '.jpg' },
    ]);

    expect(paths).toEqual([
      '/uploads/cars/Toyota_Yaris/Toyota_Yaris_1.jpg',
      '/uploads/cars/Toyota_Yaris/Toyota_Yaris_2.png',
      '/uploads/cars/Toyota_Yaris/Toyota_Yaris_3.jpg',
    ]);
    expect((await readdir(join(root, 'cars', 'Toyota_Yaris'))).sort()).toEqual([
      'Toyota_Yaris_1.jpg',
      'Toyota_Yaris_2.png',
      'Toyota_Yaris_3.jpg',
    ]);
  });

  it('continues after the highest number and never reuses a deleted one', async () => {
    await storage.saveAll('Toyota_Yaris', [
      { buffer: jpg, ext: '.jpg' },
      { buffer: jpg, ext: '.jpg' },
    ]);
    await storage.remove('/uploads/cars/Toyota_Yaris/Toyota_Yaris_1.jpg');

    const paths = await storage.saveAll('Toyota_Yaris', [{ buffer: jpg, ext: '.webp' }]);

    expect(paths).toEqual(['/uploads/cars/Toyota_Yaris/Toyota_Yaris_3.webp']);
  });

  it('removes the car folder once its last image is deleted', async () => {
    const paths = await storage.saveAll('Honda_City', [
      { buffer: jpg, ext: '.jpg' },
      { buffer: jpg, ext: '.jpg' },
    ]);

    await storage.removeAll(paths);

    expect(await readdir(join(root, 'cars'))).toEqual([]);
  });

  it('does not delete seed images or paths outside a car folder', async () => {
    await mkdir(join(root, 'cars'), { recursive: true });
    await writeFile(join(root, 'cars', 'yaris-ativ-1.jpg'), jpg);
    await writeFile(join(root, 'secret.jpg'), jpg);

    await storage.remove('/uploads/cars/yaris-ativ-1.jpg');
    await storage.remove('/uploads/cars/../secret.jpg');
    await storage.remove('/uploads/cars/x/../../secret.jpg');

    expect(await readdir(join(root, 'cars'))).toEqual(['yaris-ativ-1.jpg']);
    expect(await readdir(root)).toContain('secret.jpg');
  });
});
