Automated upstream synchronization for NadaEQ RU.

- Source: https://github.com/yutthaphon/NadaEQ
- Source branch: `main`
- Target: this fork's `main`
- The sync workflow opens this PR only after a clean merge.
- Conflicts stop the workflow; downstream `main` is never modified automatically.

Review the diff, especially Russian localization, autostart, updater, Tauri configuration, and installer behavior. Merge only after Windows CI passes.