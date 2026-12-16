This repository is a downstream fork of https://github.com/yutthaphon/NadaEQ.

## Automated upstream synchronization

The `Sync upstream NadaEQ` workflow checks upstream `main` daily and can also be started manually. It merges upstream commits into the dedicated `automation/upstream-sync` branch and opens or updates a pull request against this repository's `main`.

The workflow never pushes upstream changes directly to `main`. A clean merge is presented for CI and review. If upstream changes conflict with downstream customizations, the merge fails and leaves `main` untouched; resolve the conflict on the sync branch before merging.

## Downstream-only behavior

Keep Russian localization, fork branding, and other NadaEQ RU-specific behavior in downstream commits. Avoid rewriting upstream history or force-pushing `main`. Review changes to shared files carefully, especially Tauri configuration, installer resources, updater endpoints, and UI localization.

## Release policy

NadaEQ RU releases are built and published from this fork only. Upstream releases are inputs to the sync process; they are not installed directly by NadaEQ RU clients. After an upstream sync PR is merged and verified, publish a new monotonically increasing NadaEQ RU version with its own Windows installer. This keeps the in-app updater pointed at `Kolya-YT/NadaEQ-RU`.
