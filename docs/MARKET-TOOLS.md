# Market intelligence tools (first tranche)

Four capabilities from the proposed `market.*` family (see PR #99) are live on `/api/tools` and `/mcp`.

| Tool | Classification | What it returns |
| --- | --- | --- |
| `market.ma.compute` | deterministic | SMA or EMA of closes, latest value, close above/below |
| `market.momentum.compute` | deterministic | Wilder RSI with zone, rate of change |
| `market.heikin_ashi.transform` | deterministic | Heikin-Ashi bars, latest direction and streak |
| `market.support_resistance.detect` | heuristic | Swing-pivot levels clustered into support/resistance zones |

Rules every tool follows:

- Input is caller-supplied OHLCV bars only: 2 to 1,000 bars, strictly increasing time (ISO-8601 or epoch milliseconds), prices above 0 and at most 1e15, high/low must bound open/close. The server fetches no market data and calls no venue.
- Output is `agentropolis.market-evidence.v1`: capability id/version/classification, input summary, observation, provenance (`fetchedByServer: false`), freshness, `authority: READ_ONLY`, `executable: false`.
- No tool returns an order, side or quantity. Execution stays a separate adapter class behind policy, approval, simulation and receipts.
- Every call writes the usual hashed execution receipt.

Source: `src/market.js`. Tests: `tests/market.test.mjs` (unit maths, validation, `/api/tools`, `/mcp` tools/call).
