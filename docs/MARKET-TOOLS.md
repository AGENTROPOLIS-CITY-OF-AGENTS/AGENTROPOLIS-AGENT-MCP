# Market intelligence tools (first tranche)

Four capabilities from the proposed `market.*` family (see PR #99) are live on `/api/tools` and `/mcp`.

| Tool | Classification | What it returns |
| --- | --- | --- |
| `market.ma.compute` | deterministic | SMA or EMA of closes, latest value, close above/below |
| `market.momentum.compute` | deterministic | Wilder RSI with zone, rate of change |
| `market.heikin_ashi.transform` | deterministic | Heikin-Ashi bars, latest direction and streak |
| `market.support_resistance.detect` | heuristic | Swing-pivot levels clustered into support/resistance zones |

Rules every tool follows:

- Input is caller-supplied OHLCV bars only: 2 to 1,000 bars, strictly increasing time, prices from 1e-15 to 1e15, high/low must bound open/close. The server fetches no market data and calls no venue.
- Times are epoch milliseconds, a date alone (read as UTC midnight), or a date and time with an explicit `Z` or offset. Impossible calendar dates such as February 30 are rejected.
- Each tool needs enough bars for its window: `market.ma.compute` at least `period` (20 by default), `market.momentum.compute` more than `period` (15 by default), `market.support_resistance.detect` at least 2 x `lookback` + 1 (5 by default).
- The whole request body is capped at 128 KiB (131,072 bytes), about 900 bars with ISO times and eight-decimal prices.
- Labels such as above/below, RSI zone, Heikin-Ashi direction and support/resistance are worked out from the rounded values the tool returns, so they always agree with them.
- Output is `agentropolis.market-evidence.v1`: capability id/version/classification, input summary, observation, provenance (`fetchedByServer: false`), freshness, `authority: READ_ONLY`, `executable: false`.
- No tool returns an order, side or quantity. Execution stays a separate adapter class behind policy, approval, simulation and receipts.
- Every successful call returns receipt metadata. The capability version is in `marketEvidence.capability.version`, and the stored receipt records the same version. Storing the receipt is best effort: if the database write fails, the call still succeeds and `receipt.persisted` is `false`, so check it before relying on a stored audit record.

Source: `src/market.js`. Tests: `tests/market.test.mjs` (unit maths, validation, `/api/tools`, `/mcp` tools/call).
