# Design system

Atalaya uses `@jsisques/ui-kit`. Source of every value: [JSisques/ui-kit](https://github.com/JSisques/ui-kit), released commit `39febb7` plus the unreleased branch `feat/data-table` at commit `bdaa001` (13 open pull requests): `src/theme.css` and `src/*/*.tsx`. The components marked unreleased can still change. Do not change values here: change them in the kit.

## Colors

| Token | Light | Dark |
|---|---|---|
| `--background` | `oklch(1 0 0)` | `oklch(0.145 0 0)` |
| `--foreground` | `oklch(0.145 0 0)` | `oklch(0.985 0 0)` |
| `--card` | `oklch(1 0 0)` | `oklch(0.205 0 0)` |
| `--card-foreground` | `oklch(0.145 0 0)` | `oklch(0.985 0 0)` |
| `--popover` | `oklch(1 0 0)` | `oklch(0.205 0 0)` |
| `--popover-foreground` | `oklch(0.145 0 0)` | `oklch(0.985 0 0)` |
| `--primary` | `oklch(0.205 0 0)` | `oklch(0.922 0 0)` |
| `--primary-foreground` | `oklch(0.985 0 0)` | `oklch(0.205 0 0)` |
| `--secondary` | `oklch(0.955 0 0)` | `oklch(0.269 0 0)` |
| `--secondary-foreground` | `oklch(0.205 0 0)` | `oklch(0.985 0 0)` |
| `--muted-foreground` | `oklch(0.5 0 0)` | `oklch(0.708 0 0)` |
| `--accent` | `oklch(0.955 0 0)` | `oklch(0.269 0 0)` |
| `--accent-foreground` | `oklch(0.205 0 0)` | `oklch(0.985 0 0)` |
| `--destructive` | `oklch(0.55 0.22 27)` | `oklch(0.704 0.191 22)` |
| `--destructive-foreground` | `oklch(0.985 0 0)` | `oklch(0.145 0 0)` |
| `--success` | `oklch(0.52 0.13 150)` | `oklch(0.72 0.17 150)` |
| `--success-foreground` | `oklch(0.985 0 0)` | `oklch(0.145 0 0)` |
| `--warning` | `oklch(0.53 0.12 65)` | `oklch(0.8 0.15 80)` |
| `--warning-foreground` | `oklch(0.985 0 0)` | `oklch(0.145 0 0)` |
| `--border` | `oklch(0.922 0 0)` | `oklch(0.3 0 0)` |
| `--input` | `oklch(0.63 0 0)` | `oklch(0.55 0 0)` |
| `--ring` | `oklch(0.55 0 0)` | `oklch(0.65 0 0)` |

A `-foreground` token is the text over the color of the same name. `success`, `warning` and `destructive` are never the only sign: an icon or a text says the same. In Atalaya, `success` is Done and lines added, `warning` is blocked work and breaking changes, and `destructive` is a failure (and lines deleted, in Metrics).

## Radius

| Token | Value |
|---|---|
| `--radius` | `0.5rem` |

Small controls use 0.5 of it, buttons and inputs 0.75, cards of the kit and dialogs 1.5.

## Typography

System sans-serif. Text and controls 14px, 16px in inputs on mobile; dialog titles 18px semibold.

## Spacing

Steps of 4px. Buttons and inputs are 36px high; `sm` buttons, 32px. Cards and dialogs have 24px of padding.

## Shadows

Only dialogs have one: `shadow-lg` of Tailwind.

## Motion

Color and opacity transitions with the defaults of Tailwind (150ms). None with reduced motion.

## Components

| Need of the board | In ui-kit |
|---|---|
| Buttons, inputs, selects, text areas, fields, dialogs | Yes: `src/button`, `src/input`, `src/select`, `src/textarea`, `src/field`, `src/dialog` |
| Sync button with a spinner | Yes, unreleased: Button `loading` and `src/spinner` |
| Alert, AlertDialog, Badge, Checkbox | Yes, unreleased: `src/alert`, `src/alert-dialog`, `src/badge`, `src/checkbox` |
| Table, DataTable | Yes, unreleased: `src/table`, `src/data-table` |
| Toast, Skeleton, Empty, Tabs, DropdownMenu | Yes, unreleased: `src/toast`, `src/skeleton`, `src/empty`, `src/tabs`, `src/dropdown-menu` |
| An action in a toast (Undo) | Missing: `IToast` has only `title`, `description` and `variant` |
| Side panel (`Sheet`) for the issue | Missing: waits for a real case in its ADR-0004, this is one |
| Issue card, board, status icon, charts | No: they belong to Atalaya |
