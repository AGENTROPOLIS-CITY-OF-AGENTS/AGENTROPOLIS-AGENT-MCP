# Deploy readiness for `4d7f5e1047`

Candidate: `main` at `4d7f5e1047a02fd8becf6049db3499a1561430be` (`fix: vendor QRAG baseline locally (#128)`, 2026-12-12 08:44:54 -0800).

This file replaces `docs/deploy-readiness-254e2ed.md`. Commit `5d4880cda9cd97f15a3b8dec5fe5a360cc90974e` deleted the old path and added this one. `git show --name-status` records `D` and `A`, not a rename. The filename is the candidate id. A note inside the old filename would still present `254e2ed593` as the target.

Prior candidate: `254e2ed593e5e251533ff1f9a9f422b302223285`. **VERIFIED:** it is the parent of `4d7f5e1047a02fd8becf6049db3499a1561430be`. PR #128 is the only commit between them.

Live Worker: `https://agentropolis-agent-mcp.chaoswired.workers.dev`.

This packet does not deploy, dispatch a workflow, create a tag, change secrets, or merge.

Evidence labels: **VERIFIED** (command or API output captured for this update), **SUPPORTED** (follows from verified evidence), **UNKNOWN** (not available), **NOT TESTED** (not executed).

## Verdict

**WATCH.** The production workflow is still `.github/workflows/cloudflare-deploy.yml`. It has 18 recorded runs and 0 successes. The newest of those runs, on `e77a2c68221bf4ca4f8729d48f82ab6cbe1b951c`, failed before `Deploy Worker`. GitHub deployment `6033935287` for that SHA has status `failure`. That record is not a successful production deploy. Credentials are still the gate. This candidate passed local `npm test` (116/116), `npm run validate`, and `npm run deploy:dry` on 2026-12-15, and GitHub already recorded success for validation and GitHub Pages on this SHA. That is not deploy approval.

PR #99 stays **IGNORE** as a ship path for market tools. Its branch was not modified.

## What #128 changed

**VERIFIED** from `gh pr view 128` and `git diff 254e2ed593..4d7f5e1047`.

- https://github.com/AGENTROPOLIS-CITY-OF-AGENTS/AGENTROPOLIS-AGENT-MCP/pull/128
- Merged 2026-12-12T16:44:54Z. Merge commit `4d7f5e1047a02fd8becf6049db3499a1561430be`.
- 7 files, +608 / −1.
- Vendors the QRAG loop baseline (`agentropolis-loop-baseline.js` and `github-pages/agentropolis-loop-baseline.js`), points the Pages launcher and root `index.html` at the local script, adds `scripts/smoke-github-pages-loop-baseline.mjs` and `tests/loop-baseline-vendor.test.mjs`, and adds a `Vendored loop baseline regression` step to `.github/workflows/cloudflare-ci.yml`.

`git diff` of `wrangler.jsonc`, `src/`, `migrations/`, and `.github/workflows/cloudflare-deploy.yml` between the two SHAs is empty. **VERIFIED.** The Worker bundle inputs and the production workflow file are unchanged. `SERVICE_VERSION` remains `1.2.0-jspace-projection-beta`.

#128 does not match the production path filter. **VERIFIED:** the only Actions runs on this SHA are the two below. Neither is Cloudflare Production Deploy.

| Run | Workflow | Event | Conclusion |
| --- | --- | --- | --- |
| [48999437678](https://github.com/AGENTROPOLIS-CITY-OF-AGENTS/AGENTROPOLIS-AGENT-MCP/actions/runs/48999437678) | Cloudflare Runtime Validation | push to `main` | success |
| [48999437665](https://github.com/AGENTROPOLIS-CITY-OF-AGENTS/AGENTROPOLIS-AGENT-MCP/actions/runs/48999437665) | Publish HERMES MCP Launcher | push to `main` | success |

The validation job's steps `npm run validate`, `npm test`, `Vendored loop baseline regression`, and `npm run deploy:dry` are each success. **VERIFIED** from `gh run view 48999437678`.

GitHub deployment `8498588567` (2026-12-12T16:44:58Z, environment `github-pages`, sha `4d7f5e1047a0`) is the Pages publish. It is not the Worker.

## Production workflow

**VERIFIED** in `.github/workflows/cloudflare-deploy.yml` at this SHA. Workflow id `335226393`, name `Cloudflare Production Deploy`.

Push to `main` runs it only when the push touches `src/**`, `scripts/verify-jspace-production.mjs`, `migrations/**`, `wrangler.jsonc`, `package.json`, `package-lock.json`, or the workflow file itself.

`workflow_dispatch` has no path filter and no inputs. `actions/checkout@v4` has no `ref`. **VERIFIED.** `workflow_dispatch` checks out the ref it is dispatched on. A tag pins that SHA. A branch such as `main` pins it only until the branch moves, so a merge before the dispatch would change what ships.

Job `deploy` uses environment `production`, Node 22, `npm ci`, then exits 2 when `CLOUDFLARE_API_TOKEN` or `CLOUDFLARE_ACCOUNT_ID` is empty. After that it runs `npm run check`, remote D1 migrations, `wrangler deploy`, public fetches of `/health`, `/api/jspace?view=manifest`, and `/api/jspace?view=projection`, then `npm run jspace:verify-production`.

`JSPACE_BASE_URL` is the hardcoded Worker origin. It is not a secret.

`package.json` `"deploy"` runs `wrangler deploy` and then migrations. The workflow migrates and then deploys. Use the workflow for the production cut.

## Secrets

Names only. No values were read or printed.

The job sets `environment: production` at `.github/workflows/cloudflare-deploy.yml:27`. The step `Require sealed deployment credentials` (line 39) checks exactly two environment variables, which the job maps from GitHub secrets on lines 29 and 30:

- `CLOUDFLARE_API_TOKEN` from `secrets.CLOUDFLARE_API_TOKEN` (line 29). Line 43 exits 2 when it is empty. The script's own message says it is not configured in the production environment.
- `CLOUDFLARE_ACCOUNT_ID` from `secrets.CLOUDFLARE_ACCOUNT_ID` (line 30). Line 44 exits 2 when it is empty, and only if the token check passed.

NEURO sets those two names on the GitHub Environment named `production`. This step does not read `MCP_API_TOKEN` or any other secret. Which of the two names was empty on the failed runs is **UNKNOWN**: the script returns on the first miss.

| Name | Where the workflow names it | Required for the prod job | Status |
| --- | --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | lines 29 and 43, environment `production` (line 27) | Yes. First empty check exits 2. | Step `Require sealed deployment credentials` failed on run `32556451683`. Which name was empty is **UNKNOWN**. Settings list is **UNKNOWN** (HTTP 403 on 2026-12-01). |
| `CLOUDFLARE_ACCOUNT_ID` | lines 30 and 44, same environment | Yes. Second empty check exits 2. | **UNKNOWN** whether this name was the empty one. |
| `MCP_API_TOKEN` | Not referenced by this workflow. Worker secret for operator routes. | Not checked by the credential step. | **UNKNOWN** whether the live Worker has it. **NOT TESTED** this update. |

Repo-settings reads on 2026-12-01 returned:

```text
failed to get secrets: HTTP 403: Resource not accessible by integration (https://api.github.com/repos/AGENTROPOLIS-CITY-OF-AGENTS/AGENTROPOLIS-AGENT-MCP/actions/secrets?per_page=100)
```

The same 403 was returned for the `production` environment secrets and for repository and environment variables. **NOT TESTED** again on 2026-12-15. No secret was read.

Minimum Cloudflare token permission names are **UNVERIFIED**. The workflow does not declare scopes. **SUPPORTED** from the workflow file: the token is used only by `npx --yes wrangler@4.114.0 d1 migrations apply DB --remote` and `npx --yes wrangler@4.114.0 deploy` for Worker `agentropolis-agent-mcp` and D1 database `agentropolis-agent-mcp` (id in `wrangler.jsonc`).

## Why the Worker has not moved

**VERIFIED** on 2026-12-15 from the Actions API for workflow `335226393`:

- `total_count` is 18. A query for `status=success` returns `total_count` 0. All 18 listed runs have conclusion `failure` and event `push`.
- Newest run: `32556451683`, created 2026-08-22T06:14:35Z, sha `e77a2c68221bf4ca4f8729d48f82ab6cbe1b951c`, conclusion `failure`. The commit time is 2026-08-21 23:14:32 -0700. This is a failed attempt, not a successful production deploy.
- On that run, `Require sealed deployment credentials` failed. `Deploy Worker` was skipped, along with migrations and the public health check.
- Deployment `6033935287` has sha `e77a2c68221bf4ca4f8729d48f82ab6cbe1b951c`, environment `production`, and status `failure` (2026-08-22T06:14:51Z).
- Runs on `4d7f5e1047a02fd8becf6049db3499a1561430be` are only `48999437678` and `48999437665`. Neither is this production workflow.

**VERIFIED:** the live Worker was not produced by a successful run of this workflow, because this workflow has 0 successes. **UNKNOWN:** what did publish the live bundle.

**SUPPORTED:** #128 did not start the production workflow because its paths are outside the filter. Which secret was empty stays **UNKNOWN**. The script returns on the first empty check, and the log body for run `32556451683` was HTTP 410 on 2026-12-01. That log fetch was **NOT TESTED** again on 2026-12-15.

## Live Worker

**VERIFIED** at 2026-12-15T00:26:27.477Z:

- `GET /health` HTTP 200 at `2026-12-15T00:38:54.981Z`. Body fields: `version` `1.2.0-jspace-projection-beta`, `checks.worker` `ok`, `checks.assets` `bound`, `checks.d1` `ok`.
- `GET /api/tools` HTTP 200, `tools.length` 14, and none of the names are `market.*`. The names are `route_front_desk`, `list_agentropolis_districts`, `assess_mcp_request_risk`, `get_agentropolis_capability_map`, `get_cloudflare_deployment_manifest`, `get_jspace_manifest`, `get_wikivault_jspace_bridge`, `assemble_cognitive_council`, `get_mind_vault_contract`, `get_agentropolis_topology`, `get_agentropolis_thermodynamics`, `get_agentropolis_memory_evolution`, `get_agentropolis_skill_development`, and `get_agentropolis_observatory_snapshot`.

**VERIFIED** at `4d7f5e1047a02fd8becf6049db3499a1561430be`: `GET /api/tools` returns `ALL_TOOLS` from `src/observatory-index.js` line 16 (`const ALL_TOOLS = [...BASE_TOOLS, ...OBSERVATORY_TOOLS]`), sent at lines 39–40. Live and that list match. Count is 14. `market.*` count is 0. No tool-list change is required for this candidate.

The version string and the 14 names also match `e77a2c6822`, because `src/` and `wrangler.jsonc` did not change after that commit. **SUPPORTED.** They do not identify the deployed SHA. **UNKNOWN:** the origin of the live bundle. It was not a successful run of Cloudflare Production Deploy.

## Pinned-ref options

`workflow_dispatch` checks out the ref selected in the dispatch. It does not take a SHA input today.

### (a) Change the workflow

Add a `workflow_dispatch` input `candidate_sha`, check out that SHA, and refuse the job unless `git merge-base --is-ancestor` says the SHA is reachable from `origin/main`. The draft is `docs/proposals/PROPOSAL-pinned-ref-deploy.md` in a separate commit. It is not applied to `.github/workflows/cloudflare-deploy.yml`.

Tradeoff: a later dispatch on `main` can still select one approved SHA. Cost: it is a behavior change on a file the production path filter watches. Merging it to `main` would itself start Cloudflare Production Deploy for that merge commit. It needs its own review. It is not part of the doc retarget.

### (b) Tag the SHA, or freeze `main`

A tag pointing at `4d7f5e1047a02fd8becf6049db3499a1561430be` pins that commit. Dispatch the workflow with that tag as the ref. Freezing `main` also keeps the branch tip still, but only until someone merges. Creating the tag is NEURO's decision. No tag was created here.

Tradeoff: no workflow edit, so this candidate does not wait on a production-path change. Cost: someone must create the tag and select it. Dispatching `main` after another merge would ship the new tip.

**Recommendation: (b) for this candidate.** Use a tag. Keep (a) as a separate reviewed proposal for later dispatches.

Proposed tag commands, not run:

```bash
git fetch origin main
git tag -a prod-candidate-4d7f5e1047 4d7f5e1047a02fd8becf6049db3499a1561430be -m "Production candidate 4d7f5e1047a02fd8becf6049db3499a1561430be"
git push origin prod-candidate-4d7f5e1047
```

## NEURO checklist

These steps were not run.

1. Confirm the tip you intend is still `4d7f5e1047a02fd8becf6049db3499a1561430be`: `git fetch origin main && git rev-parse origin/main`.
2. Open `AGENTROPOLIS-CITY-OF-AGENTS/AGENTROPOLIS-AGENT-MCP` → Settings → Environments → the environment named `production`. That is the name at `.github/workflows/cloudflare-deploy.yml:27`. The credential step does not check repository secrets under any other environment name.
3. On that environment, set exactly these secret names: `CLOUDFLARE_API_TOKEN` (workflow lines 29 and 43) and `CLOUDFLARE_ACCOUNT_ID` (workflow lines 30 and 44). Keep the values out of the repo, issues, pull requests, logs, and chat. Do not put them only under a different environment. The step `Require sealed deployment credentials` (line 39) is the one that failed on run `32556451683`, and `Deploy Worker` (line 50) was skipped.
4. Treat the minimum token permission names as **UNVERIFIED**. The workflow does not name them. The token must be able to run the two Wrangler commands in the Secrets section against Worker `agentropolis-agent-mcp` and D1 database `agentropolis-agent-mcp`.
5. Verify the secrets are present without revealing values. The environment secrets page shows names and updated dates, not values. `gh secret list --env production` prints names only. If a command prints a value, stop and do not copy it. Do not `echo` either secret. The workflow only tests that each one is non-empty.
6. Leave `MCP_API_TOKEN` as a Worker secret if operator routes must keep working. This workflow does not set it. **UNKNOWN** whether it is already set. **NOT TESTED.**
7. If NEURO chooses the tag, run the proposed tag commands above. If NEURO instead freezes `main`, do that only with the understanding that any merge before dispatch changes the SHA.
8. Dispatch `Cloudflare Production Deploy` on the tag ref.
   - UI: Actions → Cloudflare Production Deploy → Run workflow → choose tag `prod-candidate-4d7f5e1047` → Run workflow.
   - CLI, proposal only, not run: `gh workflow run "Cloudflare Production Deploy" --ref prod-candidate-4d7f5e1047`
9. Watch the job pass, in order: Require sealed deployment credentials, Validate production candidate, Apply D1 migrations, Deploy Worker, Verify public health, Verify JSpace production semantics. Record the run URL. Its head SHA must be `4d7f5e1047a02fd8becf6049db3499a1561430be`.
10. Post-deploy checks:

```bash
curl -fsS https://agentropolis-agent-mcp.chaoswired.workers.dev/health
curl -fsS https://agentropolis-agent-mcp.chaoswired.workers.dev/api/tools
```

Expected version `1.2.0-jspace-projection-beta` and `tools.length` 14. Those same values were already live at 2026-12-15T00:26:27.477Z, so they do not prove the SHA. The proof is the Actions run head SHA and a new GitHub deployment whose environment is `production` and whose sha is `4d7f5e1047a02fd8becf6049db3499a1561430be`.

11. Do not use `npm run deploy` for the cut. That script deploys before migrations.

## Rollback

1. In Cloudflare deployment history for Worker `agentropolis-agent-mcp`, roll the script back to the deployment that was serving before the new one.
2. Do not treat GitHub deployment `6033935287`, or the 2026-08-21 commit `e77a2c68221bf4ca4f8729d48f82ab6cbe1b951c`, as a successful production deploy or as a known-good Worker target. The deployment status is `failure`, and on run `32556451683` the step `Deploy Worker` was skipped.
3. Leave D1 in place. Migrations are forward-only. #128 adds no migration. The latest migration commit remains `c572a0289c03ef9bafea91872db62e73dfb601eb`, an ancestor of this candidate.
4. A JSpace pointer rollback, if a pointer was moved, stays the operator route in `docs/JSPACE_PRODUCTION_BETA_RUNBOOK.md`: `GET /api/jspace/projection/history`, then `POST /api/jspace/projection/activate`. **NOT TESTED** here.
5. Closing draft PR #136 leaves its branch. Do not force-push it from this packet. The Worker is unchanged by this document.

## Local checks at `4d7f5e1047`

Run on 2026-12-15 from a detached worktree at `4d7f5e1047a02fd8becf6049db3499a1561430be`. Node v22.23.4. No doc lint script exists: `package.json` scripts have no lint entry, and no markdownlint, Prettier, or ESLint config was found. Doc lint is **NOT TESTED** because the repo does not have one.

| Command | Exit | Result |
| --- | --- | --- |
| `npm test` | 0 | 116 pass, 0 fail, 0 skipped, `duration_ms` 514.87226 |
| `npm run validate` | 0 | Deployment validation passed: 35 required files. Pre-CANARY validation passed. |
| `npm run deploy:dry` | 0 | Wrangler 4.114.0 printed `--dry-run: exiting now.` Upload 138.81 KiB. No deploy. |

The 116 count is the previous 110 plus 6 tests in `tests/loop-baseline-vendor.test.mjs`. **VERIFIED** by the TAP range `1..116`.

## Receipt notes

Token cost: **UNKNOWN**. No measured input, inference, or output count.

Overall recommendation: **WATCH**. PR #99: **IGNORE** as a ship path.

Independent reviewer for this retarget: Sr. Engineer, **pending**. The 2026-12-01 advisory PASS and the later delta PASS were for `709ee377`, not for this candidate SHA.

## Provenance

`package.json` has no `license` field. There is no `LICENSE` file. `NOTICE.md` says source follows the repository license unless another file says otherwise, and attributes Wired Chaos / AGENTROPOLIS. `package-lock.json` lists no npm dependencies. Wrangler is not vendored. Scripts pin `wrangler@4.114.0` and fetch it with `npx --yes`. The 2026-12-15 dry-run resolved that version.
