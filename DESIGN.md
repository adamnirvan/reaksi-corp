# REAKSI CORP — Design Direction

This document records the interface system currently present in `apps/web`. It is a reference for preserving the product's existing visual identity.

## Product character

The interface presents REAKSI CORP as a practical project operations and monitoring workspace. It pairs a deep green navigation frame with a quiet, light neutral canvas, clear project status and financial summaries, and orange emphasis for primary actions and attention states. The product uses light mode only. Indonesian labels and Rupiah formatting are used throughout operational screens.

## Color tokens

The source of truth is `apps/web/src/app/globals.css` (`@theme`). Use these existing tokens:

- `g1` `#064e2b`: primary deep green; sidebar, strong links, selected navigation.
- `g2` `#0a6b3a`: secondary green for buttons and active states.
- `g3` `#009a49`: green accent and success emphasis.
- `gsoft` `#e6f3ea`: subtle success/selected backgrounds.
- `brand` `#f08300`: orange primary action and focus accent.
- `brand-dark` `#d97500`: darker orange hover/emphasis.
- `osoft` `#fdeedb`: pale warning/error background.
- `ink` `#14211a`: primary text and readable text on orange actions.
- `mute` `#5d6b63`: supporting text and table headings.
- `surface` `#f5f8f4`: page and secondary surface background.
- `line` `#dbe5dd`: borders, separators, and table rules.

## Typography

- Display headings use `font-display`, backed by Fraunces with a Georgia/serif fallback.
- Body copy, controls, tables, navigation, and labels use `font-sans`, backed by Public Sans with a system sans-serif fallback.
- Common hierarchy: page title around `text-3xl`; project title `text-2xl`/`md:text-3xl`; section heading `text-xl`; supporting copy `text-sm` or `text-xs`; uppercase metric labels are small, semibold, and tracked.
- Main text uses `ink`; secondary labels and explanatory copy use `mute`.

## Layout and spacing

- The authenticated shell uses a fixed-width desktop sidebar (`236px`) and a flexible main column. On smaller screens, sidebar navigation wraps into a horizontal, scrollable row.
- Main content uses responsive padding (`p-5`, `md:p-8`) and centered content widths, commonly `max-w-[1150px]`.
- Content groups use CSS grid with `gap-4` to `gap-6`. White cards use consistent thin `line` borders, `rounded-[14px]`, and padding around `p-5` to `p-6`.
- Dense form rows and repeated items use `rounded-xl` surfaces and smaller `gap-3`/`p-4` spacing.

## Navigation

- The left sidebar is deep green with a white logo panel, light navigation text, and a brighter green active item marked by an inset orange leading stripe.
- Director and Supervisor menus are role-specific and sourced from `apps/web/src/config/navigation.ts`.
- Project workspace navigation is role-specific: operational tabs for Supervisor and project monitoring context for Director. Preserve route guards and role ownership when changing navigation.
- Breadcrumbs sit above project workspace content and use muted links with the current project in stronger text.

## Components and surfaces

- Cards: white backgrounds, `line` border, rounded corners; use `surface` for nested/subtle panels.
- Buttons: primary actions are orange (`brand`) or green (`g2`/`g1`) depending on the established workflow; secondary actions are white with a `line` border. Hover states darken the corresponding brand or move to `gsoft`.
- Badges: compact rounded pills. Green indicates active/success; pale orange indicates attention; neutral surface indicates completed/inactive states.
- Alerts: left border accent with pale green success or pale orange error/warning fill.
- Dialogs: fixed dimmed backdrop, centered white rounded panel, and clear cancel/submit actions. Tall forms constrain height and scroll internally.

## Tables, forms, and accessibility

- Tables are full width with collapsed borders, muted semibold headers, `line` row separators, compact `text-sm` content, and subtle green row hover.
- Numeric values are commonly right-aligned and formatted with the shared `idr` helper.
- Form controls use white backgrounds, `line` borders, about `10px` corner radius, and compact `px-3 py-2` sizing. Labels are small and semibold; related fields form responsive grids.
- Date filters sit beside the relevant list/report action. Validation and request feedback render inline through alert/status panels.
- Provide visible hover and focus states. Global `:focus-visible` uses a 3px orange outline with offset.
- Preserve loading skeletons, empty states, inline errors, and success messages used by the existing data-driven pages.
- Keep role-based access, API contracts, lifecycle rules, and payroll/cashflow calculations intact when changing UI.
