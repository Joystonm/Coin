/**
 * One real call, without a key.
 *
 * Everything else in this project needs a CoinMarketCap key — except this
 * endpoint, which is also served on the public path. That makes the fourth
 * finding observable from a clean checkout with nothing configured: the DEX
 * platform list answers 200, and what it answers with is a list of platforms
 * under single-letter keys and no `network_slug` — the field the other two DEX
 * endpoints require.
 *
 * So this script produces a receipt that is not a reconstruction: a real HTTP
 * status, a real body, and the SHA-256 of the exact bytes that came back. The
 * bytes are committed with the receipt, so the hash can be re-derived from this
 * repository, offline, by anyone.
 *
 * Run it with:
 *
 *     npm run probe
 *
 * It writes `public/data/probe.json`. It never throws: the endpoint answers
 * 500 every so often, and a refusal is a fact about the endpoint, not a
 * failure of this script.
 */

import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BASE_URL = 'https://pro-api.coinmarketcap.com';
const ENDPOINT = '/public-api/v1/dex/platform/list';
const OUT_PATH = join(process.cwd(), 'public', 'data', 'probe.json');
const MAX_ATTEMPTS = 4;

/** The shape the public path returns: a list of platforms, plus a status. */
interface PublicEnvelope {
  data?: Record<string, unknown>[];
  status?: {
    timestamp?: string;
    error_code?: number | string;
    error_message?: string | null;
    elapsed?: number;
    credit_count?: number;
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main(): Promise<void> {
  const url = `${BASE_URL}${ENDPOINT}`;
  let lastError = 'request failed';

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const started = Date.now();
    try {
      const res = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(30_000),
      });
      const raw = Buffer.from(await res.arrayBuffer());
      const elapsedMs = Date.now() - started;

      let body: PublicEnvelope | null = null;
      try {
        body = JSON.parse(raw.toString('utf8')) as PublicEnvelope;
      } catch {
        body = null;
      }
      const status = body?.status ?? {};

      // The endpoint answers 500 intermittently. That is worth waiting out, but
      // not worth failing over.
      if (res.status >= 500 && attempt < MAX_ATTEMPTS - 1) {
        lastError = `HTTP ${res.status}`;
        await sleep(4_000 * 2 ** attempt);
        continue;
      }

      const platforms = body?.data ?? [];
      const keys = [...new Set(platforms.flatMap((p) => Object.keys(p)))].sort();

      const record = {
        kind: 'cmc-public-probe',
        /**
         * What this is: one observed call to a CoinMarketCap endpoint that
         * needs no key, recorded separately from the pull's receipts because
         * it was made outside the pull.
         */
        note:
          'One live observation, made on the public path so it needs no key. It is the evidence ' +
          'for the finding that the DEX platform list carries no network_slug.',
        endpoint: ENDPOINT,
        url,
        httpStatus: res.status,
        errorCode: Number(status.error_code ?? (res.ok ? 0 : res.status)),
        errorMessage: status.error_message || null,
        credits: Number(status.credit_count ?? 0),
        elapsedMs: Number(status.elapsed ?? elapsedMs),
        at: status.timestamp ?? new Date().toISOString(),
        /** The SHA-256 of the exact bytes received, so the receipt can be re-checked. */
        sha256: createHash('sha256').update(raw).digest('hex'),
        bytes: raw.length,
        /** How many platforms came back. */
        platforms: platforms.length,
        /** Every key that appeared on any platform. */
        keys,
        /** The finding: the field the DEX endpoints need is not here. */
        hasNetworkSlug: keys.includes('network_slug'),
        /** The first platform, trimmed for reading. */
        first: platforms[0] ?? null,
        /**
         * The exact bytes, committed with the receipt so the SHA-256 above can
         * be re-derived from this repository without a network.
         */
        raw: raw.toString('utf8'),
      };

      writeFileSync(OUT_PATH, `${JSON.stringify(record, null, 2)}\n`);
      process.stdout.write(
        `probe written: public/data/probe.json — HTTP ${record.httpStatus} · ` +
          `${record.platforms} platforms · network_slug present: ${record.hasNetworkSlug} · ` +
          `sha256 ${record.sha256.slice(0, 12)}…\n`,
      );
      return;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      if (attempt < MAX_ATTEMPTS - 1) {
        await sleep(4_000 * 2 ** attempt);
        continue;
      }
    }
  }

  // A failure here is still a fact about the endpoint. Record it rather than
  // crashing: the point of the file is the receipt.
  const failure = {
    kind: 'cmc-public-probe',
    note: 'The probe did not get an answer. The receipt records the failure.',
    endpoint: ENDPOINT,
    url,
    httpStatus: 0,
    errorCode: -1,
    errorMessage: lastError,
    credits: 0,
    elapsedMs: 0,
    at: new Date().toISOString(),
    sha256: null,
    bytes: 0,
    platforms: 0,
    keys: [],
    hasNetworkSlug: null,
    first: null,
    raw: '',
  };
  writeFileSync(OUT_PATH, `${JSON.stringify(failure, null, 2)}\n`);
  process.stdout.write(`probe failed: ${lastError}\n`);
}

await main();
