# Dusk (`codeg.theme-dusk`)

A dark interface theme and a matching terminal color scheme.

What it demonstrates: a **purely declarative** extension. It has no
`runtime`, runs no code, and is not a code extension: its consent covers only
what it declares, so changing a file does not ask the user again.

Everything is in `codeg-extension.json` (`contributes.themes`,
`contributes.terminalThemes`), with the strict value syntax Codeg accepts
(`oklch(…)` colors, `#rrggbb` terminal colors).
