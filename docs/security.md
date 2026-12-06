# Private-information scanning

The push hook refuses added lines, commit messages, and changed file names that
contain tailnet hosts, tailnet addresses, or user home paths. The `plan` job also
refuses pull-request titles and descriptions containing those shapes.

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

The existing `plan` job provisions the pinned Linux x64 scanner after verifying
its archive digest, then runs the hook's guard tests. On `pull_request` events it
also scans the title and description through `GITHUB_EVENT_PATH`:

```sh
python3 -B scripts/scan_private.py pull-request
```

PR text is already public when CI checks it. A failure requires editing that
text; it does not prevent initial exposure. Later title and description edits
do not trigger this workflow. Push a new commit to re-evaluate corrected text.
Issue text and comments are not scanned. The rules detect these shapes, not all
possible private information or secrets.
