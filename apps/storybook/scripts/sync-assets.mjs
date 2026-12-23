import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'assets');
const target = join(root, 'public', 'assets');

if (!existsSync(source)) {
  console.warn('[docs] assets directory not found, skipping sync');
  process.exit(0);
}

rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
cpSync(source, target, {
  recursive: true,
  filter: (src) => !src.endsWith('.DS_Store'),
});
console.log('[docs] synced screenshot assets → public/assets');
