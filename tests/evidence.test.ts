/**
 * The receipt book.
 *
 * `docs/EVIDENCE.md` is what a judge reads to check that the product talked to
 * the real API. It has one job that cannot be fudged: it must say plainly which
 * receipts were observed and which were reconstructed offline, and it must
 * carry the hash of the bytes that came back.
 */

import { describe, expect, it } from 'vitest';
import { buildEvidenceDoc } from '../scripts/evidence.ts';
import type { Snapshot } from '../src/lib/types.ts';

function snapshot(overrides: Partial<Snapshot> = {}): Snapshot {
  return {
    generatedAt: '2026-11-25T08:36:12.279Z',
    source: 'fixture',
    universe: { counts: {} as never },
    assets: [],
    issuers: [],
    deployments: {},
    quotes: {},
    pools: {},
    calls: [],
    apiIssues: [],
    scope: {
      assetsRequested: 5,
      depthScannedWrappers: 17,
      depthSelectionRule: 'every wrapper',
      sizeUsd: 100_000,
      credits: 24,
      calls: 28,
    },
    ...overrides,
  };
}

const PROBE = {
  endpoint: '/public-api/v1/dex/platform/list',
  url: 'https://pro-api.coinmarketcap.com/public-api/v1/dex/platform/list',
  httpStatus: 200,
  errorCode: 0,
  errorMessage: null,
  credits: 1,
  elapsedMs: 18,
  at: '2026-11-29T17:29:41.844Z',
  sha256: 'a'.repeat(64),
  bytes: 67_068,
  platforms: 249,
  keys: ['id', 'n', 'pltA'],
  hasNetworkSlug: false,
  first: { id: 14, n: 'BNB Smart Chain (BEP20)' },
  raw: '{}',
};

describe('the receipt book', () => {
  it('says out loud that the fixture bodies are reconstructions', () => {
    const doc = buildEvidenceDoc(snapshot(), new Map(), null);
    expect(doc).toMatch(/offline fixture/);
    expect(doc).toMatch(/not the ones\nthe server returned/);
    expect(doc).toMatch(/there is no\nSHA-256 for any of them/);
  });

  it('carries the live observation with its hash when there is one', () => {
    const doc = buildEvidenceDoc(snapshot(), new Map(), PROBE);
    expect(doc).toMatch(/## One call, observed live/);
    expect(doc).toContain(PROBE.sha256);
    expect(doc).toContain(PROBE.url);
    expect(doc).toMatch(/HTTP 200/);
    expect(doc).toMatch(/249 platforms/);
    // The whole point of the observation: the field is missing.
    expect(doc).toMatch(/`network_slug` is \*\*not\*\* among them/);
  });

  it('does not claim a live observation it does not have', () => {
    const doc = buildEvidenceDoc(snapshot(), new Map(), { ...PROBE, httpStatus: 0, sha256: null });
    expect(doc).not.toMatch(/## One call, observed live/);
    expect(doc).toMatch(/reconstruction/);
  });
});
