/**
 * A `.env` loader, in twenty lines, with no dependency.
 *
 * `tsx` does not read `.env`, and `node --env-file` is not available on every
 * Node version the `engines` field allows. The documented flow — copy
 * `.env.example` to `.env`, put your key in `CMC_API_KEY`, run `npm run
 * snapshot` — has to actually work, so the file is read here, once, before
 * anything asks for a key.
 *
 * The rules are the ones people expect:
 *
 *   - a real environment variable always wins over the file, so CI can set
 *     the key with no file at all;
 *   - `#` starts a comment;
 *   - a value may be quoted, and the quotes are stripped;
 *   - `export KEY=value` is accepted, because that is what people write.
 *
 * Nothing here ever prints a value. The key is a request header and it stays
 * in the process.
 */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Read a `.env` file and put its values into the environment.
 *
 * Returns what was read, so a caller can report on it without reading the
 * environment back — the values are the key, and they must not be logged.
 */
export function loadDotEnv(path: string = join(process.cwd(), '.env')): Record<string, string> {
  const loaded: Record<string, string> = {};
  if (!existsSync(path)) return loaded;

  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch {
    return loaded;
  }

  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const withoutExport = trimmed.startsWith('export ') ? trimmed.slice(7).trim() : trimmed;
    const eq = withoutExport.indexOf('=');
    if (eq <= 0) continue;

    const key = withoutExport.slice(0, eq).trim();
    if (!key || key in loaded) continue;

    let value = withoutExport.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"') && value.length > 1) ||
      (value.startsWith("'") && value.endsWith("'") && value.length > 1)
    ) {
      value = value.slice(1, -1);
    }

    loaded[key] = value;
    if (process.env[key] === undefined) process.env[key] = value;
  }

  return loaded;
}
