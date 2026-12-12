// Bounded market-intelligence capabilities (first tranche).
// Every tool is deterministic, works only on caller-supplied OHLCV bars, makes no
// network calls, and returns normalized MarketEvidence. No tool returns an order.

export const MARKET_EVIDENCE_SCHEMA = "agentropolis.market-evidence.v1";
export const MARKET_CAPABILITY_VERSION = "0.1.0";
export const MAX_BARS = 1000;
export const MIN_BARS = 2;
export const MAX_PRICE = 1e15;
const ISO_8601 = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})?)?$/;

const ANNOTATIONS = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

const BAR_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    t: { type: ["string", "number"], description: "Bar open time: ISO-8601 string or epoch milliseconds." },
    o: { type: "number" },
    h: { type: "number" },
    l: { type: "number" },
    c: { type: "number" },
    v: { type: "number", minimum: 0 }
  },
  required: ["t", "o", "h", "l", "c"]
};

const COMMON_PROPERTIES = {
  instrument: { type: "string", minLength: 1, maxLength: 64, description: "Caller label for the instrument, e.g. BTC-USD." },
  candles: { type: "array", minItems: MIN_BARS, maxItems: MAX_BARS, items: BAR_SCHEMA, description: "OHLCV bars in strictly increasing time order." }
};

export const MARKET_TOOLS = [
  {
    name: "market.ma.compute",
    title: "Compute Moving Average",
    description: "Compute a simple or exponential moving average of closes over caller-supplied bars. Returns MarketEvidence, never an order.",
    annotations: ANNOTATIONS,
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        ...COMMON_PROPERTIES,
        period: { type: "integer", minimum: 2, maximum: 500, default: 20 },
        kind: { type: "string", enum: ["sma", "ema"], default: "sma" }
      },
      required: ["candles"]
    }
  },
  {
    name: "market.momentum.compute",
    title: "Compute Momentum",
    description: "Compute Wilder RSI and rate of change of closes over caller-supplied bars. Returns MarketEvidence, never an order.",
    annotations: ANNOTATIONS,
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        ...COMMON_PROPERTIES,
        period: { type: "integer", minimum: 2, maximum: 200, default: 14 }
      },
      required: ["candles"]
    }
  },
  {
    name: "market.heikin_ashi.transform",
    title: "Transform to Heikin-Ashi",
    description: "Transform caller-supplied OHLC bars into Heikin-Ashi bars. Returns MarketEvidence, never an order.",
    annotations: ANNOTATIONS,
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: { ...COMMON_PROPERTIES },
      required: ["candles"]
    }
  },
  {
    name: "market.support_resistance.detect",
    title: "Detect Support and Resistance",
    description: "Find swing-pivot price levels in caller-supplied bars and cluster them into support and resistance zones. Returns MarketEvidence, never an order.",
    annotations: ANNOTATIONS,
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        ...COMMON_PROPERTIES,
        lookback: { type: "integer", minimum: 1, maximum: 50, default: 2, description: "Bars on each side a pivot must exceed." },
        tolerancePct: { type: "number", exclusiveMinimum: 0, maximum: 10, default: 0.5, description: "Pivots within this percent are merged into one level." },
        maxLevels: { type: "integer", minimum: 1, maximum: 20, default: 6 }
      },
      required: ["candles"]
    }
  }
];

const MARKET_TOOL_NAMES = new Set(MARKET_TOOLS.map((tool) => tool.name));

export function isMarketTool(name) {
  return MARKET_TOOL_NAMES.has(name);
}

function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

function barTime(t) {
  if (typeof t === "number") return Number.isFinite(t) ? t : NaN;
  if (typeof t === "string" && t.length <= 40 && ISO_8601.test(t)) return Date.parse(t);
  return NaN;
}

function validateCandles(candles) {
  if (!Array.isArray(candles)) return "candles must be an array";
  if (candles.length < MIN_BARS || candles.length > MAX_BARS) return `candles must contain ${MIN_BARS} to ${MAX_BARS} bars`;
  let previous = -Infinity;
  for (let i = 0; i < candles.length; i += 1) {
    const bar = candles[i];
    if (!bar || typeof bar !== "object" || Array.isArray(bar)) return `candles[${i}] must be an object`;
    for (const key of Object.keys(bar)) if (!["t", "o", "h", "l", "c", "v"].includes(key)) return `candles[${i}] has unexpected field: ${key}`;
    for (const key of ["o", "h", "l", "c"]) {
      if (!isFiniteNumber(bar[key])) return `candles[${i}].${key} must be a finite number`;
      if (bar[key] <= 0 || bar[key] > MAX_PRICE) return `candles[${i}].${key} must be above 0 and at most ${MAX_PRICE}`;
    }
    if (bar.v !== undefined && (!isFiniteNumber(bar.v) || bar.v < 0 || bar.v > MAX_PRICE)) return `candles[${i}].v must be a non-negative finite number up to ${MAX_PRICE}`;
    if (bar.h < Math.max(bar.o, bar.c, bar.l) || bar.l > Math.min(bar.o, bar.c, bar.h)) return `candles[${i}] high/low do not bound open/close`;
    const time = barTime(bar.t);
    if (!Number.isFinite(time)) return `candles[${i}].t must be an ISO-8601 time or epoch milliseconds`;
    if (time <= previous) return `candles must be in strictly increasing time order (index ${i})`;
    previous = time;
  }
  return null;
}

function integerInRange(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

export function validateMarketArguments(tool, args) {
  if (!tool || !isMarketTool(tool.name)) return "unknown market tool";
  if (!args || typeof args !== "object" || Array.isArray(args)) return "arguments must be an object";
  const allowed = new Set(Object.keys(tool.inputSchema.properties || {}));
  for (const key of Object.keys(args)) if (!allowed.has(key)) return `unexpected argument: ${key}`;
  for (const key of tool.inputSchema.required || []) if (!(key in args)) return `missing required argument: ${key}`;
  if (args.instrument !== undefined && (typeof args.instrument !== "string" || !args.instrument.trim() || args.instrument.length > 64)) return "instrument must be a non-empty string up to 64 characters";
  const candleProblem = validateCandles(args.candles);
  if (candleProblem) return candleProblem;
  const bars = args.candles.length;

  if (tool.name === "market.ma.compute") {
    const period = args.period ?? 20;
    if (!integerInRange(period, 2, 500)) return "period must be an integer from 2 to 500";
    if (args.kind !== undefined && !["sma", "ema"].includes(args.kind)) return "kind must be sma or ema";
    if (period > bars) return "period cannot exceed the number of bars";
  }
  if (tool.name === "market.momentum.compute") {
    const period = args.period ?? 14;
    if (!integerInRange(period, 2, 200)) return "period must be an integer from 2 to 200";
    if (period >= bars) return "momentum needs more bars than the period";
  }
  if (tool.name === "market.support_resistance.detect") {
    const lookback = args.lookback ?? 2;
    if (!integerInRange(lookback, 1, 50)) return "lookback must be an integer from 1 to 50";
    if (args.tolerancePct !== undefined && (!isFiniteNumber(args.tolerancePct) || args.tolerancePct <= 0 || args.tolerancePct > 10)) return "tolerancePct must be a number above 0 and up to 10";
    if (args.maxLevels !== undefined && !integerInRange(args.maxLevels, 1, 20)) return "maxLevels must be an integer from 1 to 20";
    if (bars < lookback * 2 + 1) return "support/resistance needs at least 2 x lookback + 1 bars";
  }
  return null;
}

// Round to significant figures so micro-priced instruments keep their precision.
function round(value, significant = 12) {
  if (value === null || !Number.isFinite(value)) return null;
  return Number(value.toPrecision(significant));
}

export function simpleMovingAverage(values, period) {
  const out = new Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0; i < values.length; i += 1) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

export function exponentialMovingAverage(values, period) {
  const out = new Array(values.length).fill(null);
  if (values.length < period) return out;
  const alpha = 2 / (period + 1);
  let ema = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  out[period - 1] = ema;
  for (let i = period; i < values.length; i += 1) {
    ema = alpha * values[i] + (1 - alpha) * ema;
    out[i] = ema;
  }
  return out;
}

export function wilderRsi(values, period) {
  const out = new Array(values.length).fill(null);
  if (values.length <= period) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i += 1) {
    const change = values[i] - values[i - 1];
    if (change > 0) gain += change; else loss -= change;
  }
  let avgGain = gain / period;
  let avgLoss = loss / period;
  const rsi = () => (avgLoss === 0 ? (avgGain === 0 ? 50 : 100) : 100 - 100 / (1 + avgGain / avgLoss));
  out[period] = rsi();
  for (let i = period + 1; i < values.length; i += 1) {
    const change = values[i] - values[i - 1];
    avgGain = (avgGain * (period - 1) + Math.max(change, 0)) / period;
    avgLoss = (avgLoss * (period - 1) + Math.max(-change, 0)) / period;
    out[i] = rsi();
  }
  return out;
}

export function heikinAshi(candles) {
  const out = [];
  for (let i = 0; i < candles.length; i += 1) {
    const { t, o, h, l, c } = candles[i];
    const haClose = (o + h + l + c) / 4;
    const haOpen = i === 0 ? (o + c) / 2 : (out[i - 1].o + out[i - 1].c) / 2;
    out.push({ t, o: haOpen, h: Math.max(h, haOpen, haClose), l: Math.min(l, haOpen, haClose), c: haClose });
  }
  return out;
}

export function swingPivots(candles, lookback) {
  const pivots = [];
  for (let i = lookback; i < candles.length - lookback; i += 1) {
    let isHigh = true;
    let isLow = true;
    for (let j = i - lookback; j <= i + lookback; j += 1) {
      if (j === i) continue;
      if (candles[j].h >= candles[i].h) isHigh = false;
      if (candles[j].l <= candles[i].l) isLow = false;
    }
    if (isHigh) pivots.push({ index: i, t: candles[i].t, price: candles[i].h, type: "high" });
    if (isLow) pivots.push({ index: i, t: candles[i].t, price: candles[i].l, type: "low" });
  }
  return pivots;
}

export function clusterLevels(pivots, tolerancePct) {
  const sorted = [...pivots].sort((a, b) => a.price - b.price || a.index - b.index);
  const clusters = [];
  for (const pivot of sorted) {
    const current = clusters[clusters.length - 1];
    if (current && Math.abs(pivot.price - current.price) / current.price * 100 <= tolerancePct) {
      current.members.push(pivot);
      current.price = current.members.reduce((sum, m) => sum + m.price, 0) / current.members.length;
    } else {
      clusters.push({ price: pivot.price, members: [pivot] });
    }
  }
  return clusters;
}

function evidence(toolName, args, observation, classification = "deterministic") {
  const first = args.candles[0];
  const last = args.candles[args.candles.length - 1];
  return {
    schema: MARKET_EVIDENCE_SCHEMA,
    capability: { id: toolName, version: MARKET_CAPABILITY_VERSION, classification },
    instrument: args.instrument ?? null,
    input: { bars: args.candles.length, firstBarTime: first.t, lastBarTime: last.t },
    observation,
    provenance: { source: "caller_supplied_bars", fetchedByServer: false, venue: null },
    freshness: { asOf: last.t, staleDataBehavior: "The server does not judge freshness. Callers own the age of the bars they send." },
    authority: "READ_ONLY",
    executable: false,
    boundary: "Evidence, not an order. Execution needs its own adapter, policy, approval and receipt."
  };
}

export function runMarketTool(name, args) {
  const candles = args.candles;
  const closes = candles.map((bar) => bar.c);

  if (name === "market.ma.compute") {
    const period = args.period ?? 20;
    const kind = args.kind ?? "sma";
    const series = kind === "ema" ? exponentialMovingAverage(closes, period) : simpleMovingAverage(closes, period);
    const latest = series[series.length - 1];
    const lastClose = closes[closes.length - 1];
    return evidence(name, args, {
      indicator: kind.toUpperCase(),
      period,
      latest: round(latest),
      lastClose,
      closeVsAverage: latest === null ? null : lastClose > latest ? "above" : lastClose < latest ? "below" : "equal",
      series: series.map((value, i) => ({ t: candles[i].t, value: round(value) }))
    });
  }

  if (name === "market.momentum.compute") {
    const period = args.period ?? 14;
    const rsi = wilderRsi(closes, period);
    const roc = closes.map((value, i) => (i >= period && closes[i - period] !== 0 ? ((value - closes[i - period]) / closes[i - period]) * 100 : null));
    const latestRsi = rsi[rsi.length - 1];
    return evidence(name, args, {
      period,
      rsi: { latest: round(latestRsi, 8), zone: latestRsi === null ? null : latestRsi >= 70 ? "overbought" : latestRsi <= 30 ? "oversold" : "neutral", method: "Wilder smoothing" },
      rateOfChangePct: { latest: round(roc[roc.length - 1]) },
      series: candles.map((bar, i) => ({ t: bar.t, rsi: round(rsi[i], 8), rocPct: round(roc[i]) }))
    });
  }

  if (name === "market.heikin_ashi.transform") {
    const raw = heikinAshi(candles);
    const bars = raw.map((bar) => ({ t: bar.t, o: round(bar.o), h: round(bar.h), l: round(bar.l), c: round(bar.c) }));
    const last = raw[raw.length - 1];
    let streak = 0;
    const direction = last.c > last.o ? "up" : last.c < last.o ? "down" : "flat";
    for (let i = raw.length - 1; i >= 0; i -= 1) {
      const d = raw[i].c > raw[i].o ? "up" : raw[i].c < raw[i].o ? "down" : "flat";
      if (d !== direction) break;
      streak += 1;
    }
    return evidence(name, args, { bars, latestDirection: direction, latestStreak: streak });
  }

  if (name === "market.support_resistance.detect") {
    const lookback = args.lookback ?? 2;
    const tolerancePct = args.tolerancePct ?? 0.5;
    const maxLevels = args.maxLevels ?? 6;
    const lastClose = closes[closes.length - 1];
    const pivots = swingPivots(candles, lookback);
    const levels = clusterLevels(pivots, tolerancePct)
      .map((cluster) => ({
        price: round(cluster.price),
        touches: cluster.members.length,
        role: cluster.price < lastClose ? "support" : cluster.price > lastClose ? "resistance" : "at_price",
        lastTouch: cluster.members.reduce((a, b) => (b.index > a.index ? b : a)).t,
        pivotTypes: [...new Set(cluster.members.map((m) => m.type))].sort()
      }))
      .sort((a, b) => b.touches - a.touches || Math.abs(a.price - lastClose) - Math.abs(b.price - lastClose))
      .slice(0, maxLevels)
      .sort((a, b) => a.price - b.price);
    return evidence(name, args, { lookback, tolerancePct, lastClose, pivotCount: pivots.length, levels }, "heuristic");
  }

  throw Object.assign(new Error("Unknown market tool"), { status: 400, code: "UNKNOWN_TOOL" });
}
