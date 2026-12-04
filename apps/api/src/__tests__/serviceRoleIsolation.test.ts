import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

function walkTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '__tests__') {
        continue;
      }
      results.push(...walkTsFiles(fullPath));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

describe('Service-role key isolation', () => {
  it('allows SUPABASE_SERVICE_ROLE_KEY only in apps/api/src/modules/admin/adminClient.ts', () => {
    const apiSrc = path.resolve(import.meta.dirname, '..');
    const webSrc = path.resolve(import.meta.dirname, '../../../web/src');

    const offenders: string[] = [];

    for (const file of [...walkTsFiles(apiSrc), ...walkTsFiles(webSrc)]) {
      const normalized = file.replace(/\\/g, '/');
      if (normalized.endsWith('/apps/api/src/modules/admin/adminClient.ts')) {
        continue;
      }
      const content = fs.readFileSync(file, 'utf8');
      if (normalized.endsWith('/apps/api/src/core/env.ts')) {
        // env.ts may declare SUPABASE_SERVICE_ROLE_KEY in Zod envSchema,
        // but must never read process.env.SUPABASE_SERVICE_ROLE_KEY directly or call createClient.
        if (
          content.includes('process.env.SUPABASE_SERVICE_ROLE_KEY') ||
          content.includes('createClient')
        ) {
          offenders.push(normalized);
        }
        continue;
      }
      if (content.includes('SUPABASE_SERVICE_ROLE_KEY')) {
        offenders.push(normalized);
      }
    }

    expect(offenders).toEqual([]);
  });
});
