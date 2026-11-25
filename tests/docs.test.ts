/**
 * The documentation is part of the product.
 *
 * A judge reads the README before the code, so a number in the README that the
 * engine no longer produces is a defect, not a typo. These tests keep the
 * documented counts honest, and check that every document the submission
 * points at actually exists.
 */

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TESTS_DIR = join(ROOT, 'tests');

function read(file: string): string {
  return readFileSync(join(ROOT, file), 'utf8');
}

/**
 * How many test cases the suite contains.
 *
 * Every case in this suite is a top-level `it(` on its own line, so counting
 * them is the same count vitest reports. The check below is what keeps the
 * number in the README from drifting away from the number vitest prints.
 */
function countTests(): number {
  let total = 0;
  for (const name of readdirSync(TESTS_DIR)) {
    if (!name.endsWith('.test.ts')) continue;
    const source = readFileSync(join(TESTS_DIR, name), 'utf8');
    total += (source.match(/^\s*it\(/gm) ?? []).length;
  }
  return total;
}

describe('the documentation', () => {
  it('states the number of tests that actually exist', () => {
    const count = countTests();
    expect(read('README.md')).toContain(`${count} tests`);
    expect(read('docs/JUDGE.md')).toContain(`${count} tests`);
  });

  it('points at documents that exist', () => {
    const readme = read('README.md');
    const linked = [...readme.matchAll(/\]\((docs\/[^)#]+|README[^)#]*)\)/g)].map((m) => m[1]);
    expect(linked.length).toBeGreaterThan(0);
    for (const target of linked) {
      expect(() => readFileSync(join(ROOT, target), 'utf8')).not.toThrow();
    }
  });

  it('counts four workflows, because there are four', () => {
    const workflows = readdirSync(join(ROOT, '.github', 'workflows')).filter((n) => n.endsWith('.yml'));
    expect(workflows).toHaveLength(4);
    expect(read('README.md')).toContain('Four workflows');
  });
});
