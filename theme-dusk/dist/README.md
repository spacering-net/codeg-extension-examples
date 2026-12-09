# Dusk (`codeg.theme-dusk`)

An interface theme for dark and light mode, and a matching terminal color
scheme for both.

What it demonstrates: a **purely declarative** extension. It has no
`runtime`, runs no code, and is not a code extension: its consent covers only
what it declares, so changing a file does not ask the user again.

Everything is in `codeg-extension.json` (`contributes.themes`,
`contributes.terminalThemes`), with the strict value syntax Codeg accepts
(`oklch(…)` colors, `#rrggbb` terminal colors).
