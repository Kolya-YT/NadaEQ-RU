# Localization workflow

NadaEQ RU uses a small typed translation dictionary in `ui/src/i18n.ts`.

- Add new labels to both `ru` and `en` dictionaries.
- Use `translate(language, 'key')` instead of hard-coding visible copy in shared UI.
- Keep audio-engine identifiers, IPC event names, enum values, presets, file formats, and protocol values untranslated.
- Preserve the original license and copyright notice.

The language preference is stored in WebView local storage. If WebView storage is unavailable, the selected language still applies for the current session.
