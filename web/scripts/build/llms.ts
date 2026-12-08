import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { llmsTxt } from '../../app/lib/llms.ts';

export function writeLlmsTxt(dir: string): void {
  writeFileSync(join(dir, 'llms.txt'), llmsTxt());
}
