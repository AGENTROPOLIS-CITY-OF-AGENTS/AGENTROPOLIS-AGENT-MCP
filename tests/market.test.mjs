import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/execution-beta-index.js';
import { buildExtendedManifest, classifyMcpIntercept } from '../src/observatory-index.js';
import {
  MARKET_TOOLS,
  MARKET_EVIDENCE_SCHEMA,
  clusterLevels,
  exponentialMovingAverage,
  heikinAshi,
  runMarketTool,
  simpleMovingAverage,
  swingPivots,
  validateMarketArguments,
  wilderRsi
} from '../src/market.js';

const tool = (name) => MARKET_TOOLS.find((item) => item.name === name);
const bars = (closes) => closes.map((c, i) => ({
  t: Date.UTC(2026, 0, 1) + i * 86_400_000,
  o: i === 0 ? c : closes[i - 1],
  h: Math.max(c, i === 0 ? c : closes[i - 1]) + 1,
  l: Math.min(c, i === 0 ? c : closes[i - 1]) * 0.9,
  c,
  v: 100
}));

test('registers four read-only market tools that never execute', () => {
  assert.deepEqual(MARKET_TOOLS.map((t) => t.name), [
    'market.ma.compute',
    'market.momentum.compute',
    'market.heikin_ashi.transform',
    'market.support_resistance.detect'
  ]);
  for (const t of MARKET_TOOLS) {
    assert.equal(t.annotations.readOnlyHint, true);
    assert.equal(t.annotations.destructiveHint, false);
    assert.equal(t.annotations.openWorldHint, false);
    assert.match(t.name, /^[A-Za-z0-9_.-]{1,64}$/);
    assert.equal(t.inputSchema.additionalProperties, false);
    assert.deepEqual(t.inputSchema.required, ['candles']);
  }
});

test('SMA and EMA match hand-computed values', () => {
  assert.deepEqual(simpleMovingAverage([1, 2, 3, 4, 5], 3), [null, null, 2, 3, 4]);
  const ema = exponentialMovingAverage([1, 2, 3, 4, 5], 3);
  assert.deepEqual(ema.slice(0, 2), [null, null]);
  assert.equal(ema[2], 2);
  assert.equal(ema[3], 3);
  assert.equal(ema[4], 4);
});

test('Wilder RSI is 100 on a steady rise, 0 on a steady fall, 50 when flat', () => {
  assert.equal(wilderRsi([1, 2, 3, 4, 5, 6], 3).at(-1), 100);
  assert.equal(wilderRsi([6, 5, 4, 3, 2, 1], 3).at(-1), 0);
  assert.equal(wilderRsi([5, 5, 5, 5, 5], 3).at(-1), 50);
  // StockCharts' published Wilder RSI example (it rounds averages, so allow 0.1).
  const r = wilderRsi([44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.1, 45.42, 45.84, 46.08, 45.89, 46.03, 45.61, 46.28, 46.28, 46.0], 14);
  assert.ok(Math.abs(r[14] - 70.53) < 0.1, `first RSI, got ${r[14]}`);
  assert.ok(Math.abs(r[15] - 66.32) < 0.1, `second RSI, got ${r[15]}`);
});

test('Heikin-Ashi follows the standard recurrence', () => {
  const ha = heikinAshi([{ t: 1, o: 10, h: 12, l: 9, c: 11 }, { t: 2, o: 11, h: 13, l: 10, c: 12 }]);
  assert.deepEqual(ha[0], { t: 1, o: 10.5, h: 12, l: 9, c: 10.5 });
  assert.equal(ha[1].o, 10.5);
  assert.equal(ha[1].c, 11.5);
  assert.equal(ha[1].h, 13);
  assert.equal(ha[1].l, 10);
});

test('swing pivots and clustering find repeated levels', () => {
  const c = [
    { t: 1, o: 10, h: 11, l: 9, c: 10 }, { t: 2, o: 10, h: 15, l: 10, c: 14 }, { t: 3, o: 14, h: 14, l: 12, c: 13 },
    { t: 4, o: 13, h: 13, l: 8, c: 9 }, { t: 5, o: 9, h: 12, l: 9, c: 11 }, { t: 6, o: 11, h: 15.02, l: 11, c: 14 },
    { t: 7, o: 14, h: 14, l: 12, c: 12 }
  ];
  const pivots = swingPivots(c, 1);
  assert.deepEqual(pivots.map((p) => [p.index, p.type, p.price]), [[1, 'high', 15], [3, 'low', 8], [5, 'high', 15.02]]);
  const clusters = clusterLevels(pivots, 0.5);
  assert.equal(clusters.length, 2);
  assert.equal(clusters[1].members.length, 2);
});

test('every tool returns non-executable MarketEvidence', () => {
  const candles = bars([10, 11, 12, 11, 13, 12, 14, 13, 15, 14, 16, 15, 17, 16, 18, 17]);
  for (const t of MARKET_TOOLS) {
    const args = { instrument: 'TEST-USD', candles, ...(t.name.includes('ma.') ? { period: 5 } : {}) };
    assert.equal(validateMarketArguments(t, args), null, t.name);
    const out = runMarketTool(t.name, args);
    assert.equal(out.schema, MARKET_EVIDENCE_SCHEMA);
    assert.equal(out.capability.id, t.name);
    assert.equal(out.authority, 'READ_ONLY');
    assert.equal(out.executable, false);
    assert.equal(out.provenance.fetchedByServer, false);
    assert.equal(out.input.bars, candles.length);
    const text = JSON.stringify(out).toLowerCase();
    for (const banned of ['"side"', '"order"', '"buy"', '"sell"', 'quantity']) assert.ok(!text.includes(banned), `${t.name} leaks ${banned}`);
  }
});

test('keeps precision for micro-priced instruments', () => {
  const tiny = [3e-11, 3.1e-11, 3.3e-11, 3.2e-11, 3.4e-11].map((c, i) => ({ t: i + 1, o: c, h: c * 1.01, l: c * 0.99, c: c * 1.001 }));
  const ha = runMarketTool('market.heikin_ashi.transform', { candles: tiny });
  assert.ok(ha.observation.bars.every((b) => b.c > 0));
  assert.notEqual(ha.observation.latestDirection, 'flat');
  const ma = runMarketTool('market.ma.compute', { candles: tiny, period: 2 });
  assert.ok(Math.abs(ma.observation.latest - (3.2e-11 * 1.001 + 3.4e-11 * 1.001) / 2) < 1e-22);
});

test('rejects malformed or oversized input', () => {
  const ma = tool('market.ma.compute');
  const ok = bars([1, 2, 3, 4, 5]);
  assert.match(validateMarketArguments(ma, { candles: ok, extra: 1 }), /unexpected argument/);
  assert.match(validateMarketArguments(ma, {}), /missing required/);
  assert.match(validateMarketArguments(ma, { candles: [ok[0]] }), /2 to 1000/);
  assert.match(validateMarketArguments(ma, { candles: bars(Array.from({ length: 1001 }, (_, i) => i + 1)) }), /2 to 1000/);
  assert.match(validateMarketArguments(ma, { candles: [ok[1], ok[0]] }), /increasing time/);
  assert.match(validateMarketArguments(ma, { candles: [{ ...ok[0], h: ok[0].c - 0.5 }, ok[1]] }), /high\/low/);
  assert.match(validateMarketArguments(ma, { candles: [{ ...ok[0], c: Number.NaN }, ok[1]] }), /finite/);
  assert.match(validateMarketArguments(ma, { candles: [{ ...ok[0], x: 1 }, ok[1]] }), /unexpected field/);
  assert.match(validateMarketArguments(ma, { candles: [{ t: 1, o: 0, h: 1, l: 0, c: 1 }, ok[1]] }), /must be from 1e-15/);
  assert.match(validateMarketArguments(ma, { candles: [{ t: 1, o: -5, h: -4, l: -6, c: -5 }, ok[1]] }), /must be from 1e-15/);
  assert.match(validateMarketArguments(ma, { candles: [{ t: 1, o: 1e300, h: 1e300, l: 1e300, c: 1e300 }, ok[1]] }), /must be from 1e-15/);
  assert.match(validateMarketArguments(ma, { candles: [{ t: 1, o: 1e-310, h: 1, l: 1e-310, c: 1 }, ok[1]] }), /must be from 1e-15/);
  assert.match(validateMarketArguments(ma, { candles: [{ ...ok[0], t: 'Jan 1 2024' }, ok[1]] }), /ISO-8601/);
  assert.equal(validateMarketArguments(ma, { candles: [{ ...ok[0], t: '2025-12-31T00:00:00Z' }, { ...ok[1], t: '2026-01-01' }, { ...ok[2], t: '2026-01-02T00:00:00.000+00:00' }], period: 2 }), null);
  assert.match(validateMarketArguments(ma, { candles: ok, period: 6 }), /cannot exceed/);
  assert.match(validateMarketArguments(ma, { candles: ok, kind: 'wma' }), /sma or ema/);
  assert.match(validateMarketArguments(tool('market.momentum.compute'), { candles: ok, period: 5 }), /more bars/);
  assert.match(validateMarketArguments(tool('market.support_resistance.detect'), { candles: ok, lookback: 3 }), /2 x lookback/);
  assert.match(validateMarketArguments(tool('market.support_resistance.detect'), { candles: ok, tolerancePct: 0 }), /tolerancePct/);
});

test('rejects impossible dates, offset-free times and explicit null options', () => {
  const ma = tool('market.ma.compute');
  const ok = bars([1, 2, 3]);
  const at = (t) => ({ candles: [{ ...ok[0], t }, { ...ok[1], t: '2030-01-01T00:00:00Z' }], period: 2 });
  for (const t of ['2026-02-29T00:00:00Z', '2026-02-30', '2026-04-31', '2026-13-01', '2026-01-01T24:00:00Z', '2026-01-01T00:60Z', '2026-01-01T00:00:00+24:00', '2026-01-01T00:00:00', '1900-02-29', '0099-02-29']) {
    assert.match(validateMarketArguments(ma, at(t)), /ISO-8601/, t);
  }
  for (const t of ['2024-02-29', '2024-02-29T23:59:59Z', '2026-06-30T12:00:00.5-07:00', '2000-02-29', '0000-02-29', '0000-02-29T12:00:00+01:00']) {
    assert.equal(validateMarketArguments(ma, at(t)), null, t);
  }
  assert.match(validateMarketArguments(ma, { candles: ok, period: null }), /period must be/);
  assert.match(validateMarketArguments(tool('market.support_resistance.detect'), { candles: bars([1, 2, 3, 4, 5]), lookback: null }), /lookback must be/);
});

test('SMA keeps small prices after a large price leaves the window', () => {
  assert.deepEqual(simpleMovingAverage([1e15, 0.01, 0.01, 0.01], 2).slice(2), [0.01, 0.01]);
  const sma = simpleMovingAverage([1e8, 1e-11, 2e-11, 3e-11], 2);
  assert.ok(Math.abs(sma[2] - 1.5e-11) < 1e-24);
  assert.ok(Math.abs(sma[3] - 2.5e-11) < 1e-24);
  const flat = [1e15, 0.01, 0.01].map((c, i) => ({ t: i + 1, o: c, h: c, l: c, c }));
  assert.equal(runMarketTool('market.ma.compute', { candles: flat, period: 2 }).observation.closeVsAverage, 'equal');
});

test('labels agree with the rounded values that are returned', () => {
  const flat = [0.1, 0.1, 0.1].map((c, i) => ({ t: i + 1, o: c, h: c, l: c, c }));
  for (const kind of ['sma', 'ema']) {
    const ev = runMarketTool('market.ma.compute', { candles: flat, period: 3, kind });
    assert.equal(ev.observation.latest, 0.1);
    assert.equal(ev.observation.closeVsAverage, 'equal', kind);
  }
  const rsi = runMarketTool('market.momentum.compute', { candles: [3.01, 3.08, 3.05].map((c, i) => ({ t: i + 1, o: c, h: c, l: c, c })), period: 2 });
  if (rsi.observation.rsi.latest >= 70) assert.equal(rsi.observation.rsi.zone, 'overbought');
  const same = [0, 1].map((i) => ({ t: i + 1, o: 0.03, h: 0.04, l: 0.02, c: 0.03 }));
  const ha = runMarketTool('market.heikin_ashi.transform', { candles: same });
  const last = ha.observation.bars.at(-1);
  assert.equal(ha.observation.latestDirection, last.c > last.o ? 'up' : last.c < last.o ? 'down' : 'flat');
  for (const level of runMarketTool('market.support_resistance.detect', { candles: bars([5, 3, 5, 3, 5, 3, 5]), lookback: 1 }).observation.levels) {
    const close = 5;
    assert.equal(level.role, level.price < close ? 'support' : level.price > close ? 'resistance' : 'at_price');
  }
});

test('manifest and MCP routing include the market tools', () => {
  const manifest = buildExtendedManifest({ SERVICE_VERSION: 'test', ENVIRONMENT: 'test', MCP_AUTH_MODE: 'public-read' });
  for (const t of MARKET_TOOLS) assert.ok(manifest.tools.some((m) => m.name === t.name));
  assert.equal(manifest.marketIntelligence.executable, false);
  assert.deepEqual(
    classifyMcpIntercept({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'market.ma.compute', arguments: {} } }),
    { kind: 'tools-call' }
  );
});

const env = { ENVIRONMENT: 'test', SERVICE_VERSION: 'test', MCP_AUTH_MODE: 'public-read', MAX_REQUEST_BYTES: '131072' };
const rpc = (body) => worker.fetch(new Request('https://agent-mcp.test/mcp', {
  method: 'POST',
  headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
  body: JSON.stringify(body)
}), env, { waitUntil() {} });

test('GET /api/tools on the production entry lists the market tools', async () => {
  const res = await worker.fetch(new Request('https://agent-mcp.test/api/tools'), env, { waitUntil() {} });
  assert.equal(res.status, 200);
  const { tools } = await res.json();
  assert.equal(tools.length, 18);
  for (const t of MARKET_TOOLS) assert.ok(tools.some((x) => x.name === t.name), t.name);
});

test('tools/call market.ma.compute over /mcp returns evidence and a receipt', async () => {
  const res = await rpc({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'market.ma.compute', arguments: { candles: bars([1, 2, 3, 4, 5]), period: 3 } } });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.result.isError, false);
  const ev = body.result.structuredContent.marketEvidence;
  assert.equal(ev.observation.latest, 4);
  assert.equal(ev.executable, false);
  assert.ok(body.result._meta.receiptId);
});

test('market receipts record the market capability version', async () => {
  const binds = [];
  const stmt = (sql) => ({
    bind(...args) { binds.push({ sql, args }); return this; },
    run: async () => ({ success: true }),
    all: async () => ({ results: [] }),
    first: async () => null,
    raw: async () => []
  });
  const DB = { prepare: stmt, batch: async (list) => list.map(() => ({ success: true })), exec: async () => ({}) };
  const res = await worker.fetch(new Request('https://agent-mcp.test/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'market.ma.compute', arguments: { candles: bars([1, 2, 3]), period: 2 } } })
  }), { ...env, DB }, { waitUntil() {} });
  const body = await res.json();
  assert.equal(body.result.isError, false);
  const insert = binds.find((b) => b.sql.startsWith('INSERT INTO execution_receipts'));
  assert.ok(insert, 'receipt insert ran');
  assert.equal(insert.args[2], 'market.ma.compute');
  assert.equal(insert.args[3], body.result.structuredContent.marketEvidence.capability.version);
});

test('tools/call rejects bad market arguments with -32602', async () => {
  const res = await rpc({ jsonrpc: '2.0', id: 8, method: 'tools/call', params: { name: 'market.momentum.compute', arguments: { candles: 'nope' } } });
  const body = await res.json();
  assert.equal(body.error.code, -32602);
});
