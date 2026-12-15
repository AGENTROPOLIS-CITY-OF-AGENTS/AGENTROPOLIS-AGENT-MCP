# Deploy readiness for `254e2ed593`

Candidate: `main` at `254e2ed593e5e251533ff1f9a9f422b302223285` (`feat: expose AGENTROPOLIS loop engineering baseline`, 2026-10-14 09:03:23 -0700).

Live Worker: `https://agentropolis-agent-mcp.chaoswired.workers.dev`.

This packet is an investigation and a draft record. It does not deploy, dispatch a workflow, change secrets, or merge.

Evidence labels: **OBSERVED** (command or file output captured here), **INFERRED** (follows from that evidence), **UNKNOWN** (not available).

## Verdict

The in-repo production path is `.github/workflows/cloudflare-deploy.yml` ("Cloudflare Production Deploy"). Every recorded run of that workflow failed before `wrangler deploy`. The newest production-environment record is GitHub deployment `6033935287` for `e77a2c68221bf4ca4f8729d48f82ab6cbe1b951c`, and its status is `failure`.

HEAD is a valid local candidate: `npm test` (110/110), `npm run validate`, and `npm run deploy:dry` all exited 0 on this machine. A production dispatch stays blocked until NEURO restores the production-environment credentials and a reviewer accepts the candidate.

PR #99 is not the path that ships market tools. Its branch was not modified.

## Which workflow deploys production

**OBSERVED.** Workflow name `Cloudflare Production Deploy`, file `.github/workflows/cloudflare-deploy.yml`, Actions workflow id `335226393`, state `active`.

Triggers:

- `push` to `main`, and only when the push touches one of:
  - `src/**`
  - `scripts/verify-jspace-production.mjs`
  - `migrations/**`
  - `wrangler.jsonc`
  - `package.json`
  - `package-lock.json`
  - `.github/workflows/cloudflare-deploy.yml`
- `workflow_dispatch` (no path filter, no inputs)

Job `deploy`:

- runner `ubuntu-latest`, timeout 15 minutes, concurrency group `cloudflare-production`, `cancel-in-progress: false`
- GitHub environment name `production`
- Node 22, then `npm ci`
- fail-closed check that `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` are non-empty (exit 2)
- `npm run check` (validate + unit tests + `wrangler deploy --dry-run`)
- `npx --yes wrangler@4.114.0 d1 migrations apply DB --remote`
- `npx --yes wrangler@4.114.0 deploy`
- public fetches of `/health`, `/api/jspace?view=manifest`, `/api/jspace?view=projection`
- `npm run jspace:verify-production`

`JSPACE_BASE_URL` is a plain workflow env value, `https://agentropolis-agent-mcp.chaoswired.workers.dev`. It is not a secret and not a GitHub variable.

Other workflows do not publish this Worker. `cloudflare-ci.yml` validates pull requests and pushes to `main` and runs `deploy:dry`. `github-pages.yml` publishes `github-pages/` to the `github-pages` environment. `validate-unreal-mcp-pilot.yml` and `waste-provider.yml` are path-scoped tests.

## Secrets and variables

Names only. No values were read or printed.

| Name | Referenced as | Required for this prod job | Status |
| --- | --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | `${{ secrets.CLOUDFLARE_API_TOKEN }}` | Yes. The job exits 2 when it is empty. Wrangler uses it for remote D1 migrations and `wrangler deploy`. | The credential step failed on all 18 runs (**VERIFIED**). Whether this name was the empty one is **UNKNOWN**. Presence in GitHub settings is **UNKNOWN**. |
| `CLOUDFLARE_ACCOUNT_ID` | `${{ secrets.CLOUDFLARE_ACCOUNT_ID }}` | Yes. Same exit-2 check, after the API token check. | **UNKNOWN** whether this one was empty. The script returns on the first miss, and the log line that names the variable is gone. |
| `JSPACE_BASE_URL` | hardcoded `env` | Yes for the post-deploy fetches. Not a secret. | **OBSERVED** set in the workflow file. |
| `MCP_API_TOKEN` | Worker secret. Not referenced by this workflow. `src/execution-beta-index.js` requires it for operator routes. | Not required for the GitHub Actions deploy job. Required for operator routes on the Worker. | **UNKNOWN** whether the live Worker has it. This packet did not call operator routes and did not run `wrangler secret`. |

The workflow file references no `${{ vars.* }}` names. GitHub variables are not required by the job as written.

Repo-settings access is denied. Exact errors:

```text
failed to get secrets: HTTP 403: Resource not accessible by integration (https://api.github.com/repos/AGENTROPOLIS-CITY-OF-AGENTS/AGENTROPOLIS-AGENT-MCP/actions/secrets?per_page=100)
```

```text
failed to get secrets: HTTP 403: Resource not accessible by integration (https://api.github.com/repos/AGENTROPOLIS-CITY-OF-AGENTS/AGENTROPOLIS-AGENT-MCP/environments/production/secrets?per_page=100)
```

```text
failed to get variables: HTTP 403: Resource not accessible by integration (https://api.github.com/repos/AGENTROPOLIS-CITY-OF-AGENTS/AGENTROPOLIS-AGENT-MCP/actions/variables?per_page=100)
```

```text
failed to get variables: HTTP 403: Resource not accessible by integration (https://api.github.com/repos/AGENTROPOLIS-CITY-OF-AGENTS/AGENTROPOLIS-AGENT-MCP/environments/production/variables?per_page=100)
```

What is known about the `production` environment (**OBSERVED**, `GET /repos/AGENTROPOLIS-CITY-OF-AGENTS/AGENTROPOLIS-AGENT-MCP/environments`):

- environment id `19956698619`, created `2026-08-15T20:54:07Z` (the same minute as the first deploy run)
- `protection_rules: []`
- `deployment_branch_policy: null`
- `can_admins_bypass: true`

Deployment objects for that environment report `production_environment: false` (**OBSERVED**). The job still starts and reaches the credential step, so that flag is not what stops the deploy.

### Why the credential check is the failure

**OBSERVED** on run `32556451683` (job `96991297986`, SHA `e77a2c68221bf4ca4f8729d48f82ab6cbe1b951c`):

| Step | Result |
| --- | --- |
| checkout, setup-node, `npm ci` | success |
| Require sealed deployment credentials | failure |
| Validate production candidate, Apply D1 migrations, Deploy Worker, Verify public health, Verify JSpace production semantics | skipped |

Check-run annotation on that job: `Process completed with exit code 2.` The workflow's credential step is the only step that exits 2, and it does so when either required secret is empty.

**OBSERVED** on the oldest run, `31907944584` (SHA `995ddea65a51452a71c375d3d473b7aa1374243d`, the commit that added this workflow): the same step failed and `Deploy Worker` was skipped.

Log bodies are gone:

```text
failed to get run log: HTTP 410: Server Error (https://api.github.com/repos/AGENTROPOLIS-CITY-OF-AGENTS/AGENTROPOLIS-AGENT-MCP/actions/runs/32556451683/logs)
```

**UNKNOWN:** which of `CLOUDFLARE_API_TOKEN` or `CLOUDFLARE_ACCOUNT_ID` was empty. The run logs return HTTP 410, so the echo line that names the variable is gone. Settings visibility is denied, so a secret can exist in the UI and still be invisible to this token.

A Node.js 20 deprecation warning for `actions/checkout@v4` and `actions/setup-node@v4` was also annotated. It is a warning. The failing annotation is exit code 2.

## Why no production deploy has landed since 21 Aug 2026

Two separate facts.

1. The last attempt failed closed (**VERIFIED**). Workflow id `335226393` has `total_count: 18`. All 18 runs are `event: push`, `conclusion: failure`. Newest: `2026-08-22T06:14:35Z`, SHA `e77a2c68221bf4ca4f8729d48f82ab6cbe1b951c`, run `32556451683`, deployment `6033935287`, status `failure`. Oldest: `2026-08-15T20:54:06Z`, SHA `995ddea65a51`, run `31907944584`. `workflow_dispatch` run list is empty. Sr. Engineer · ML SYSTEMS EVIDENCE REVIEW, on 2026-12-01, verified through the Actions API that all 18 `cloudflare-deploy.yml` runs failed only at `Require sealed deployment credentials`, with `Deploy Worker` skipped each time. Runs 2 through 17 were previously labeled **INFERRED** from the two endpoint jobs. That claim is now **VERIFIED** on the Sr. Engineer Actions API check. Which secret was empty stays **UNKNOWN**, because the logs return HTTP 410.

2. Later `main` commits did not start the workflow (**OBSERVED**). `git log e77a2c6822..254e2ed593` is four commits, and none of them touch the path filter:

| SHA | Date | Subject | Paths |
| --- | --- | --- | --- |
| `e24d0af002113c4507405cdd0271443fd27eb83b` | 2026-08-23 | Activate Agentropolis spatial runtime v1 (#84) | `.github/workflows/github-pages.yml`, `github-pages/spatial-runtime-manifest.json`, `github-pages/spatial-runtime.js` |
| `a99ac1672d0b9a4d2ba43530ec45eecd90f3f90e` | 2026-09-25 | docs: define provider-independent runtime enforcement (#112) | `docs/RUNTIME_GUARD_PROVIDER_CONTRACT.md` |
| `6a1fad7b94615f46812aed72e1bb37b11a054cc7` | 2026-10-06 | AGENT-ENTITY continuity and docking v1 | `docs/AGENT-ENTITY-CONTINUITY-TRANSPORT.md` |
| `254e2ed593e5e251533ff1f9a9f422b302223285` | 2026-10-14 | feat: expose AGENTROPOLIS loop engineering baseline | `index.html` |

There is no `Cloudflare Production Deploy` run after `2026-08-22T06:14:35Z`. The later GitHub Pages deployment `6045988873` (SHA `e24d0af00211`, environment `github-pages`, status `success`, run `32628061336`) is the Pages workflow, not the Worker.

`src/**`, `wrangler.jsonc`, `migrations/**`, `package.json`, and `cloudflare-deploy.yml` did change between the workflow's introduction (`995ddea`) and `e77a2c`. Those pushes are the 18 failed runs. They did not change again after `e77a2c`.

## Live Worker versus this candidate

**OBSERVED** at `2026-12-01T16:25:12Z`:

- `GET /health` → HTTP 200, `version` `1.2.0-jspace-projection-beta`, `environment` `production`, checks `worker` / `assets` / `d1` all `ok`. Header `x-agentropolis-version` matches.
- `GET /api/tools` → HTTP 200, `tools.length` **14**.

Those 14 names match `TOOLS` in `src/core.js` plus `OBSERVATORY_TOOLS` in `src/observatory.js` at HEAD (**OBSERVED**):

`route_front_desk`, `list_agentropolis_districts`, `assess_mcp_request_risk`, `get_agentropolis_capability_map`, `get_cloudflare_deployment_manifest`, `get_jspace_manifest`, `get_wikivault_jspace_bridge`, `assemble_cognitive_council`, `get_mind_vault_contract`, `get_agentropolis_topology`, `get_agentropolis_thermodynamics`, `get_agentropolis_memory_evolution`, `get_agentropolis_skill_development`, `get_agentropolis_observatory_snapshot`.

The Worker entry is `src/execution-beta-index.js`, which delegates ordinary routes, including `/api/tools`, through `jspace-index.js` to `observatory-index.js`.

`SERVICE_VERSION` `1.2.0-jspace-projection-beta` entered `wrangler.jsonc` in `995ddea` (**OBSERVED**, `git log -S`). That commit's Actions deploy failed before `wrangler deploy`. **INFERRED:** the live Worker was published by something other than a green run of this workflow (manual Wrangler, or a Cloudflare dashboard / Workers Builds path). Docs still describe a dashboard Git connection to `wiredchaos/AGENTROPOLIS-AGENT-MCP`. **UNKNOWN:** the exact source SHA of the live bundle. Version and tool-count equality cannot prove it, because `src/` and `wrangler.jsonc` are identical from `e77a2c` through HEAD, and the version string is unchanged since `995ddea`.

Wrangler vars at HEAD (**OBSERVED** in `wrangler.jsonc`, also printed by the local dry-run): `ENVIRONMENT=production`, `MCP_AUTH_MODE=public-read`, `PUBLIC_MCP_ENABLED=true`, `EXECUTION_CORRIDOR_ENABLED=true`, `EXECUTION_MODE=DRY_RUN`, `OPS_SUPERVISION_ENABLED=true`, `CANARY_EXECUTION_ENABLED=false`, canary ceilings `0`. D1 binding `DB`, database name `agentropolis-agent-mcp`, database id `f21afe5f-2c13-4f6b-b7df-c5e1ae85f449` (committed config, not a secret).

`package.json` `"deploy"` is `wrangler deploy` and then remote migrations. The workflow applies migrations and then deploys. NEURO should dispatch the workflow, not `npm run deploy`.

## PR #99

**Decision: do not carry it forward in this packet.** It is not how market tools ship.

**OBSERVED** from `gh pr view 99` and `git show 4d57e1460d`:

- https://github.com/AGENTROPOLIS-CITY-OF-AGENTS/AGENTROPOLIS-AGENT-MCP/pull/99
- title `feat: register governed market intelligence capabilities`
- state OPEN, not draft, base `main`, head branch `feat/market-intelligence-capabilities`
- head `4d57e1460d1b74731fc0d62b7601d759fce6c523`, parent `e24d0af002113c4507405cdd0271443fd27eb83b` (an ancestor of HEAD)
- `mergeable: MERGEABLE`, `mergeStateStatus: BEHIND`
- one file, `docs/MARKET-INTELLIGENCE-CAPABILITIES.md`, +49 / −0
- that path does not exist on HEAD
- validate check on that SHA succeeded: run `34684715364`, job `103529586348`
- the file's own heading for the IDs is "Proposed Capability IDs" (`market.fibonacci.detect` through `market.regime.classify`). It requires `MarketEvidence` and forbids an executable order as the authoritative output. It does not add a tool, a schema, a test, or a Worker route.

HEAD and the live `/api/tools` list contain no `market.*` name. `docs/**` is outside the production path filter, so merging the file would not start Cloudflare Production Deploy.

A successor branch was not created. The original branch was not checked out, pushed, or changed.

## What NEURO does to restore credentials and deploy

These steps were not run.

1. In GitHub, open `AGENTROPOLIS-CITY-OF-AGENTS/AGENTROPOLIS-AGENT-MCP` → Settings → Environments → `production`.
2. Set secret names `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Keep the values out of the repo, issues, pull requests, logs, and chat.
3. The token needs authority to deploy Worker `agentropolis-agent-mcp` and to apply remote D1 migrations for database `agentropolis-agent-mcp` (id committed in `wrangler.jsonc`). The account id must be the account that owns that Worker and database. (**INFERRED** from the workflow commands.)
4. Leave `MCP_API_TOKEN` as a Worker secret if operator routes must keep working. This workflow does not set it. If an operator must create it, the repo's documented command is `npx --yes wrangler@4.114.0 secret put MCP_API_TOKEN`, run from a trusted shell. Do not print the value.
5. Dispatch `Cloudflare Production Deploy` with the ref set to a tag that points at `254e2ed593e5e251533ff1f9a9f422b302223285`. `workflow_dispatch` checks out the ref it is dispatched on. A tag pins that SHA. A branch such as `main` pins it only until the branch moves, so a merge before the dispatch would change what ships. The tag does not exist yet. Creating it is NEURO's decision. These commands are a proposal only. They were not run.

```bash
git tag -a prod-candidate-254e2ed593 254e2ed593e5e251533ff1f9a9f422b302223285 -m "Production candidate 254e2ed593e5e251533ff1f9a9f422b302223285"
git push origin prod-candidate-254e2ed593
gh workflow run "Cloudflare Production Deploy" --ref prod-candidate-254e2ed593
```

A push of this document will not start the workflow. `docs/**` is outside the path filter. `git ls-remote --tags origin` on 2026-12-02 returned no tag named `prod-candidate-254e2ed593` and no tag whose name contains `254e2ed`.
6. Do not use `npm run deploy` for the production cut. That script deploys before migrations; the workflow migrates before deploy.
7. Watch the job pass, in order: Require sealed deployment credentials, Validate production candidate, Apply D1 migrations, Deploy Worker, Verify public health, Verify JSpace production semantics.
8. Run the verification commands below and keep the new Actions run URL. Matching version `1.2.0-jspace-projection-beta` and tool count 14 is the expected result for this SHA. It does not, by itself, prove the SHA changed. The run URL and the Cloudflare deployment id do.

## Rollback

1. Roll the Worker back from Cloudflare's deployment history for `agentropolis-agent-mcp`, to the deployment that was serving before the new one. Do not treat GitHub deployment `6033935287` as a good rollback target: that record failed before `wrangler deploy`.
2. Leave D1 in place. Migrations are forward-only (`docs/CLOUDFLARE_DEPLOYMENT.md`, `docs/JSPACE_PRODUCTION_BETA_RUNBOOK.md`). Latest migration commit is `c572a0289c03ef9bafea91872db62e73dfb601eb` (`migrations/0003` era, 2026-08-21), which is an ancestor of `e77a2c` and of HEAD. HEAD adds no migration. A script rollback must not drop receipt or projection tables.
3. If a JSpace projection pointer was moved, the runbook rollback is operator-only: read `GET /api/jspace/projection/history`, then `POST /api/jspace/projection/activate` for a prior validated revision. That changes `jspace_projection_state.active_revision` only. This packet did not call those routes.
4. `git revert` of `254e2ed593` does not change the live Worker.
5. This branch is the draft record. Closing the draft pull request leaves the commits on the branch. Do not force-push, and do not delete the remote branch from this packet. The Worker is unchanged by this document.

## Post-deploy verification

Baseline already measured on 2026-12-01T16:25:12Z: `/health` 200, version `1.2.0-jspace-projection-beta`, D1 ok; `/api/tools` 200, count 14, names listed above.

```bash
curl -fsS -D - https://agentropolis-agent-mcp.chaoswired.workers.dev/health -o /tmp/health.json
python3 -c 'import json; print(json.load(open("/tmp/health.json"))["version"])'
curl -fsS https://agentropolis-agent-mcp.chaoswired.workers.dev/api/tools -o /tmp/tools.json
python3 -c 'import json; d=json.load(open("/tmp/tools.json")); print(len(d["tools"])); print("\n".join(t["name"] for t in d["tools"]))'
```

Expected immediately after a green deploy of this SHA: health 200, the same version string, tool count 14, the same names. Any other count means the served bundle is not this candidate's registry.

## Local checks on the candidate

Run on 2026-12-01, Node `v22.23.4`, npm `10.9.9`, from a clean `main` worktree at the baseline SHA. No lint script exists in `package.json`. Historical CI for this SHA is separate and was not re-run (write hold).

| Command | Exit |
| --- | --- |
| `npm test` | 0. 110 pass, 0 fail, 0 skipped, `duration_ms` 353.140302 |
| `npm run validate` | 0. "Deployment validation passed: 35 required files…" and "Pre-CANARY validation passed…" |
| `npm run deploy:dry` | 0. Wrangler `4.114.0` printed `--dry-run: exiting now.` Upload size 138.81 KiB. No deploy. |

Repeated on 2026-12-02 UTC, same baseline tree, before the review-note commit. Node `v22.23.4`.

| Command | Exit |
| --- | --- |
| `npm test` | 0. 110 pass, 0 fail, 0 skipped, `duration_ms` 366.035551 |
| `npm run validate` | 0. "Deployment validation passed: 35 required files…" and "Pre-CANARY validation passed…" |
| `npm run deploy:dry` | 0. Wrangler `4.114.0` printed `--dry-run: exiting now.` Upload size 138.81 KiB. No deploy. |

Sr. Engineer · ML SYSTEMS EVIDENCE REVIEW reproduced the same three commands at base `254e2ed593e5e251533ff1f9a9f422b302223285` on 2026-12-01: 110/110, validate, and `deploy:dry`. Advisory PASS. Not deploy approval.

Historical CI used as evidence, not started by this packet:

- Candidate push validation, success: https://github.com/AGENTROPOLIS-CITY-OF-AGENTS/AGENTROPOLIS-AGENT-MCP/actions/runs/38594779793 (`254e2ed593`, `cloudflare-ci.yml`)
- Newest failed production deploy: https://github.com/AGENTROPOLIS-CITY-OF-AGENTS/AGENTROPOLIS-AGENT-MCP/actions/runs/32556451683
- First failed production deploy: https://github.com/AGENTROPOLIS-CITY-OF-AGENTS/AGENTROPOLIS-AGENT-MCP/actions/runs/31907944584
- PR #99 validate, success on the old head: https://github.com/AGENTROPOLIS-CITY-OF-AGENTS/AGENTROPOLIS-AGENT-MCP/actions/runs/34684715364

## Provenance

`package.json` has no `license` field. There is no `LICENSE` file. `NOTICE.md` says source follows the repository license unless another file says otherwise, and attributes Wired Chaos / AGENTROPOLIS. `package-lock.json` lists no npm dependencies. Wrangler is not vendored; CI and the dry-run fetch `wrangler@4.114.0` with `npx --yes`.

## Receipt item 8 — Token cost

**UNKNOWN.** This packet has no measured input, inference, or output token count.

## Receipt item 10 — Recommendation

Overall: **WATCH**. Production dispatch stays blocked until NEURO restores `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` on the `production` environment and a reviewer gives deploy approval. An advisory PASS is not that approval.

PR #99: **IGNORE** as a ship path for market tools. The open pull request is a proposed-capability document. It does not register a Worker tool. Its branch was not modified.

## Receipt item 11 — Independent reviewer and evidence status

Sr. Engineer · ML SYSTEMS EVIDENCE REVIEW reviewed this packet on 2026-12-01 and gave an advisory **PASS**. That review is not deploy approval.

The review reproduced `npm test` (110/110), `npm run validate`, and `npm run deploy:dry` at base `254e2ed593e5e251533ff1f9a9f422b302223285`.

The review verified through the Actions API that all 18 `cloudflare-deploy.yml` runs failed only at `Require sealed deployment credentials`, with `Deploy Worker` skipped each time. Runs 2 through 17 are **VERIFIED** on that check. Which secret was empty stays **UNKNOWN**, because the logs return HTTP 410.

NEURO approved publishing this draft on 2026-12-01 at 5:25 PM PT. The recorded choice was "Both of those sets", which covers this deploy-readiness doc. That approval opens the draft. It does not deploy.

## Publication

The Dec 1 write hold was lifted for this draft. Secret values were not read, set, or printed. PR #99's branch was not touched.
