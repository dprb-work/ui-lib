# Private-information scanning

The push hook refuses added lines, commit messages, and changed file names that
contain tailnet hosts, tailnet addresses, or user home paths. The `aggregate` job
also refuses those shapes in ready pull-request titles and descriptions.

## Setup and local checks

Install [gitleaks 8.30.1](https://github.com/gitleaks/gitleaks/releases/tag/v8.30.1)
on `PATH`. Verify the release archive against its published SHA-256 checksum.
The hook never installs tools and refuses a missing or different scanner version.

```sh
python3 -B scripts/scan_private.py commits --remote origin
```

The hook passes Git's push destination through `--remote`. The scan excludes
commits already reachable from that destination's tracking refs, not another
remote's refs. Configured fetch and push URLs, including Git URL rewrites, resolve
to the same tracking namespace. An unmatched destination scans all `HEAD` history.
Without `--remote`, standalone invocation excludes all remote-tracking refs.
Deletion-only pushes skip scanning.

The scan includes merge-introduced file names and resolution lines absent from
every parent. Output is redacted. Inline `gitleaks:allow` comments and repository
`.gitleaksignore` files cannot suppress findings.

## Rules and ownership

[`security/private-info.toml`](../security/private-info.toml) matches shapes,
not private values: names ending in `.ts.net`, addresses in `100.64.0.0/10`, and
case-insensitive user paths under `/home/` or `/Users/`. The range's network
address and generic accounts `runner`, `user`, `username`, and `example` are
allowed. Narrow an overbroad rule upstream rather than suppressing findings.

The rules and [`scripts/scan_private.py`](../scripts/scan_private.py) are
byte-identical ports from project-template revision
`89f391d82c00b2a0ae1ac2a93e7811bc2b54f82e`. Project-template owns scanner changes;
ui-lib has no automatic template sync.

## Hosted checks and limits

The `aggregate` job provisions the pinned Linux x64 scanner after verifying
its archive digest, then runs the hook's guard tests. On ready `pull_request`
events it also scans the title and description through `GITHUB_EVENT_PATH`:

```sh
python3 -B scripts/scan_private.py pull-request
```

PR text is already public when CI checks it. A failure requires editing that
text; it does not prevent initial exposure. Later title and description edits
do not trigger this workflow. Push a new commit to re-evaluate corrected text.
Issue text and comments are not scanned. The rules detect these shapes, not all
possible private information or secrets.

## Dependency advisory fixes

The security-only update for [#129](https://github.com/dprb-work/ui-lib/issues/129)
added vulnerable-range overrides in `pnpm-workspace.yaml` without changing direct
dependency ranges. The separate Vite 8 upgrade supersedes its Vite 7 lockfile fix
and retains all seven overrides. The Storybook docgen chain requires patched major
versions of glob and minimatch; rehype-katex requires a patched KaTeX minor
outside its declared range. KaTeX uses the same version already installed for
the library's math renderer.

| Package | Pinned fix | Advisories |
| --- | --- | --- |
| brace-expansion | 5.1.2 via minimatch | [GHSA-q2hr-2g5m-vwhr](https://github.com/advisories/GHSA-q2hr-2g5m-vwhr), [GHSA-qhr7-859c-m2p7](https://github.com/advisories/GHSA-qhr7-859c-m2p7), [GHSA-6j4f-fj2g-mc7p](https://github.com/advisories/GHSA-6j4f-fj2g-mc7p); first fully fixed in 5.0.12 |
| cross-spawn | 7.1.1 | [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m), [GHSA-m6qr-m48x-3xhh](https://github.com/advisories/GHSA-m6qr-m48x-3xhh), [GHSA-w3gc-668g-rf8f](https://github.com/advisories/GHSA-w3gc-668g-rf8f) |
| glob | 14.0.6 | [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4), [GHSA-qxr8-q827-836c](https://github.com/advisories/GHSA-qxr8-q827-836c), [GHSA-c6wh-w8c3-cv3g](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g) |
| katex | 0.18.7 | [GHSA-238p-pmpm-9mq7](https://github.com/advisories/GHSA-238p-pmpm-9mq7); first fixed in 0.18.2 |
| minimatch | 11.0.10 | [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249), [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4), [GHSA-3924-r96c-gp9w](https://github.com/advisories/GHSA-3924-r96c-gp9w) |
| source-map-js | 1.2.2 | [GHSA-68fv-2mgg-jv7q](https://github.com/advisories/GHSA-68fv-2mgg-jv7q) |
| ws | 8.23.0 | [GHSA-37g9-w4hg-h9qr](https://github.com/advisories/GHSA-37g9-w4hg-h9qr) |
| zod | 4.6.6 | [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) |
| vite | 8.4.1 | [GHSA-698v-4r3x-3vcv](https://github.com/advisories/GHSA-698v-4r3x-3vcv), [GHSA-r825-w8mm-5pxw](https://github.com/advisories/GHSA-r825-w8mm-5pxw), [GHSA-587h-7wmj-h5pm](https://github.com/advisories/GHSA-587h-7wmj-h5pm), [GHSA-9jrq-w75r-8gcw](https://github.com/advisories/GHSA-9jrq-w75r-8gcw), [GHSA-rq7h-c2jc-7f22](https://github.com/advisories/GHSA-rq7h-c2jc-7f22); first fixed in 7.3.7 |

All pinned releases were published more than 72 hours before this update on
December 7, 2026. No cooldown exception is needed; `minimumReleaseAge: 4320`
remains active. Regenerate the lockfile when integrating other dependency
upgrades, retaining each override until every parent's declared range excludes
the vulnerable versions. Verify with `pnpm audit` and the full
`pnpm run verify` suite.
