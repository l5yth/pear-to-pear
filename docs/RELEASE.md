<!-- SPDX-FileCopyrightText: 2026-2027 Afri Blanck (@l5yth) -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Release runbook

Steps of SPEC F25, in order. The human runs every `pear` command (SPEC S13).
`<link>` is `pear://brc71wpo4qc3k8baoxxqyzxpu5jjgyey5xukfpfyjgnr8azfe8sy`, the
`upgrade` link in `package.json`. The machine that ran `pear touch` stages.

## 0. Link and seed

1. Done at WP0: `pear touch` printed `<link>`.
2. Seed the link and keep it running:

```sh
pear seed <link>
```

## 1. Upgrade link and version

1. Done at WP0: `package.json` field `upgrade` holds `<link>`.
2. Set the release version (D25), after the WP5 measurement runs:

```sh
npm pkg set version=0.1.0
```

## 2. Standalone

```sh
npm run make
```

Output: `out/make/pear-to-pear`.

## 3. Deployment directory

Run from the folder that contains the repository folder:

```sh
pear build --package=l5y-ttfp-build/package.json --linux-x64-app l5y-ttfp-build/out/make/pear-to-pear --target pear-to-pear-deploy
```

## 4. Stage

```sh
pear stage --dry-run <link> pear-to-pear-deploy
pear stage <link> pear-to-pear-deploy
```

## 5. Install from a second machine

```sh
npx pear-install <link>
```

Then one probe trial against the public seeder:

```sh
pear-to-pear --role probe --target <seeder key> --scenario install-check --storage "$(mktemp -d)" --no-updates
```

## 6. Anchor the submission

At G5, on the submitted commit (D25):

```sh
git tag -a v0.1.0 -m 'pear-to-pear 0.1.0'
```

## Result

| Date       | Second machine OS | Install                                                                          | Probe outcome                               |
| ---------- | ----------------- | -------------------------------------------------------------------------------- | ------------------------------------------- |
| 2026-12-03 | Linux x86_64      | ok, 0.1.0 from `pear://0.3.brc71wpo4qc3k8baoxxqyzxpu5jjgyey5xukfpfyjgnr8azfe8sy` | ok against the public seeder, ttfp 392.1 ms |

Staging machine, same verlink: install ok, probe ok, ttfp 500.7 ms.
