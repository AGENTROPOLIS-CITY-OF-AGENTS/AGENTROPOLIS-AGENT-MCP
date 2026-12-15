# PROPOSAL: pin Cloudflare Production Deploy to a SHA

Status: **proposal. Not applied.** Needs its own review. Do not treat this file as a merged workflow change.

This draft is separate from the readiness note for `4d7f5e1047a02fd8becf6049db3499a1561430be`. The recommendation for that candidate is a tag dispatch, not this patch. Merging a change to `.github/workflows/cloudflare-deploy.yml` into `main` matches the production path filter and would start Cloudflare Production Deploy for that merge commit.

`workflow_dispatch` checks out the ref it is dispatched on. A tag pins the SHA. A branch such as `main` pins it only until the branch moves. This proposal adds an input so a dispatch can select a full SHA and refuse one that is not reachable from `main`.

The patch below is not applied. It was not run.

```diff
--- a/.github/workflows/cloudflare-deploy.yml
+++ b/.github/workflows/cloudflare-deploy.yml
@@ -11,7 +11,12 @@ on:
       - "package.json"
       - "package-lock.json"
       - ".github/workflows/cloudflare-deploy.yml"
-  workflow_dispatch:
+  workflow_dispatch:
+    inputs:
+      candidate_sha:
+        description: "Full 40-character lowercase SHA to deploy. Must be reachable from origin/main."
+        required: true
+        type: string
 
 permissions:
   contents: read
@@ -30,7 +35,23 @@ jobs:
       CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
       JSPACE_BASE_URL: https://agentropolis-agent-mcp.chaoswired.workers.dev
     steps:
-      - uses: actions/checkout@v4
+      - uses: actions/checkout@v4
+        with:
+          ref: ${{ github.event_name == 'workflow_dispatch' && inputs.candidate_sha || github.sha }}
+          fetch-depth: 0
+      - name: Guard dispatched candidate
+        if: github.event_name == 'workflow_dispatch'
+        shell: bash
+        env:
+          CANDIDATE_SHA: ${{ inputs.candidate_sha }}
+        run: |
+          set -euo pipefail
+          if [[ ! "${CANDIDATE_SHA}" =~ ^[0-9a-f]{40}$ ]]; then
+            echo "candidate_sha must be a full 40-character lowercase hex SHA."
+            exit 2
+          fi
+          git fetch origin main
+          git merge-base --is-ancestor "${CANDIDATE_SHA}" origin/main
+          test "$(git rev-parse HEAD)" = "${CANDIDATE_SHA}"
       - uses: actions/setup-node@v4
         with:
           node-version: 22
```

Push-triggered deploys keep checking out `github.sha`. Only `workflow_dispatch` uses `candidate_sha`. The guard requires a 40-character lowercase hex SHA, `git merge-base --is-ancestor` against `origin/main`, and `HEAD` equal to that SHA.

Review before anyone copies this into `.github/workflows/cloudflare-deploy.yml`.
