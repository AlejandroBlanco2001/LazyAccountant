# LazyAccountant design system

The frontend (`web/`) uses a single, opinionated look: **glassmorphism on a dark, vibrant
backdrop** — a finance-dashboard aesthetic (trust blue + profit green on dark) with frosted,
translucent panels floating over a colorful gradient. It's built on **daisyUI 5** (component
classes) over **Tailwind v4**, with a custom daisyUI theme and a few glass utilities.

This doc is the reference for building new components so they match. The source of truth for
tokens is `web/src/index.css`; this document explains how to use them.

## Principles

- **Dark + vibrant, never flat.** The page sits on a fixed multi-color radial gradient over
  `#0f172a`. Panels are frosted glass that refract it. Never a plain solid or pure-white surface.
- **Glass for grouping.** Group related content in a frosted panel (`glass` + `rounded-2xl`):
  translucent white fill, `backdrop-filter: blur(15px)`, a 1px light border, soft drop shadow.
  Layer panels for depth; keep blur in the 10–20px range.
- **Depth through light, not hard edges.** Elevation reads via blur + translucency + a subtle
  shadow and a `lift` on hover — not heavy borders or offset shadows.
- **Content first, type steps down.** Only the page title and primary buttons are heavy; labels and
  scaffolding recede (see Typography). Numbers are mono.
- **Low noise, no placeholders.** Labels carry meaning — don't add placeholder text. Empty states
  say what to do.
- **SVG icons only** (Lucide/Heroicons) if/when icons are added — never emoji.

## Theme tokens

Defined as the daisyUI theme `glass` in `web/src/index.css` (default; `<html>` carries
`data-theme="glass"`, `color-scheme: dark`). Use daisyUI semantic classes (`text-primary`,
`btn-secondary`, …) rather than raw hex so the theme stays swappable.

| Token            | Hex       | Use                                             |
| ---------------- | --------- | ----------------------------------------------- |
| `base-100`       | `#0f172a` | App background (beneath the gradient)            |
| `base-200`       | `#192134` | Opaque card fallback                             |
| `base-300`       | `#243049` | Opaque borders                                   |
| `base-content`   | `#f8fafc` | Near-white text                                  |
| `primary`        | `#1e40af` | Trust blue — primary CTA, active tab fill        |
| `secondary`      | `#3b82f6` | Bright blue — secondary action, title accent     |
| `accent`         | `#059669` | Profit green — fills                             |
| `neutral`        | `#192134` | Ink fill — selected toggle                       |
| `success` / `warning` / `error` / `info` | `#059669` / `#d97706` / `#dc2626` / `#3b82f6` | Status (as fills) |

Glass variables (in `:root`): `--glass-bg: rgba(255,255,255,0.08)`,
`--glass-border: rgba(255,255,255,0.14)`, `--glass-blur: 15px`. Shape: `--radius-box: 1rem`,
`--radius-field: 0.625rem`, `--border: 1px`.

**Colored text on dark:** the saturated theme colors are tuned as *fills* (button/background), not
as text on the dark/glass surface — several fail contrast as small text (e.g. `text-error` #dc2626
is only ~3:1). For colored **text**, use the lighter Tailwind shades: `text-emerald-400`,
`text-sky-400`, `text-red-400` (all ≥ 5:1 on glass). See Accessibility.

## Typography

Font: system UI sans (`body` in `index.css`); numbers use `font-mono`. (Recommended upgrade if you
want to add a webfont: **Outfit** for headings + **Work Sans** for body — kept off by default to
avoid a runtime CDN fetch in this local-only app.)

Weight carries the hierarchy — content louder than scaffolding. Loudest → quietest:

- **Page title:** `text-4xl font-black tracking-tight` (accent word in `text-secondary`).
- **Tabs (nav):** `text-sm font-semibold`; active tab is a solid `bg-primary` pill.
- **Record / content name** (e.g. account name): `font-semibold tracking-tight`, full near-white.
- **Section header / eyebrow:** `text-xs font-semibold uppercase tracking-wider text-base-content/70`.
- **Field label:** `text-sm font-medium text-base-content/70` — quiet; the value matters more.
- **Micro-label / stat caption:** `text-xs font-bold uppercase tracking-wide text-base-content/70`,
  or a lighter accent shade (`text-emerald-400` / `text-sky-400`) when it encodes a value.
- **Numbers:** `font-mono`; identifiers like last-4 add `tracking-widest`.

Money is formatted via `money()` in `web/src/format.ts` (COP, `es-CO`); null → `—`.

## Glass utilities

Custom bits in `web/src/index.css`:

- **`glass`** — the frosted panel: `--glass-bg` fill, `backdrop-filter: blur(15px) saturate(140%)`,
  1px `--glass-border`, soft drop shadow. Pair with `rounded-2xl` and padding.
- **`lift`** — hover interaction for glass tiles/buttons: translates up 1px and deepens the shadow
  on hover. Disabled under `prefers-reduced-motion`.

## Component recipes

Copy these class strings; they encode the look.

```tsx
// Frosted panel (the default container)
<div className="glass rounded-2xl p-5">…</div>

// Tabs — glass pill bar; active tab is a solid primary pill
<nav role="tablist" className="glass inline-flex gap-1 rounded-full p-1">
  <button role="tab" className={`lift cursor-pointer rounded-full px-5 py-1.5 text-sm font-semibold ${
    active ? "bg-primary text-primary-content" : "text-base-content/70 hover:text-base-content"
  }`}>…</button>
</nav>

// Primary button (trust blue). btn-secondary for lower-emphasis.
<button className="btn btn-primary lift font-bold">Create account</button>

// Input — translucent field on glass, no placeholder (quiet label above)
<label className="form-control">
  <span className="mb-1 block text-sm font-medium text-base-content/70">Name</span>
  <input className="input input-bordered w-full border-white/10 bg-white/5" />
</label>
// select / file input: swap the daisyUI base class; keep border-white/10 bg-white/5.

// Segmented toggle — daisyUI join; selected = ink fill, else translucent
<div className="join w-full">
  <button className={`btn join-item flex-1 border-white/10 font-bold ${on ? "btn-neutral" : "bg-white/5"}`}>…</button>
</div>

// Record card — frosted tile in a grid
<li className="glass lift rounded-2xl p-4">…</li>

// Kind / status marker — lighter accent text (NOT the saturated fill color)
<span className={`text-xs font-bold uppercase tracking-wide ${credit ? "text-emerald-400" : "text-sky-400"}`}>credit</span>

// Stat group — frosted tiles
<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
  <div className="glass rounded-2xl p-4">
    <div className="text-xs font-bold uppercase tracking-wide text-base-content/70">Label</div>
    <div className="mt-0.5 font-black tracking-tight">Value</div>
  </div>
</div>

// Table — inside a glass panel; subtle light dividers; rows carry `tx-row`
<div className="glass overflow-x-auto rounded-2xl p-2">
  <table className="table table-sm">
    <thead className="text-base-content/70"><tr className="border-b border-white/15">…</tr></thead>
    <tbody><tr className="tx-row border-white/5">…</tr></tbody>
  </table>
</div>
```

Layout: app centered in `mx-auto max-w-5xl px-6 py-10`. Prefer CSS grid/flex with `gap-*`; separate
groups into their own glass panels rather than one giant panel.

## Conventions (enforced where possible)

- **`data-testid` on every element a test needs.** Tests select by `getByTestId`, never by text —
  enforced by an oxlint rule (`no-restricted-properties`) banning `*ByText` in `*.test.tsx`. Naming:
  `feature-role` (e.g. `new-account-submit`, `account-card-name`, `upload-preview`).
- **Repeated rows use a class** (`tx-row`), not a testid — `querySelectorAll("tr.tx-row")`.
- **No placeholder attributes.** Use a `<label>` above the control.
- **Empty states are actionable**, not blank.

## File & component organization

Keep files small — **one component per file**, grouped by feature folder:

```
web/src/
  App.tsx                  # shell only: header, tab bar, view switch
  types.ts                 # shared TS types
  format.ts                # money() and other pure formatters
  accounts/                # AccountsView, NewAccountForm, AccountList, AccountCard
  upload/                  # UploadView, StatementForm, SummaryCard, TransactionTable
```

Rules of thumb:

- Views own state/data-fetching and compose stateless, prop-driven presentational pieces.
- Shared types in `types.ts`; shared pure helpers in their own module. Don't re-declare per file.
- Derive values during render instead of syncing state in `useEffect` (oxlint flags
  react/set-state-in-effect — see `UploadView`'s `accountId`).
- **Tests colocate** with the component; shared mocks/fixtures in `src/test/helpers.ts`, global
  setup in `src/test/setup.ts`. Render the component under test, not the whole `App`, unless testing
  shell navigation.

## Accessibility

Glass is accessibility-`conditional` — the frosted background makes contrast easy to get wrong, so
verify it. Non-negotiables, checked against the `glass` palette:

- **Contrast.** Normal text ≥ 4.5:1, large/bold & meaningful non-text ≥ 3:1. Near-white on the dark
  base is ~17:1; `/70` muted ~8.7:1; `text-secondary` title 4.85:1 (large). **Colored text must use
  the lighter shades** — `text-emerald-400` (7.5:1), `text-sky-400` (6.7:1), `text-red-400` (5.2:1)
  on glass. Do **not** use `text-error`/`text-primary`/`text-accent` for text on dark (they're
  ~3:1). Re-run a ratio calc for any new pairing.
- **Visible focus.** Every control shows a focus ring: daisyUI components bring their own; custom
  buttons (tabs) use the global `:focus-visible` outline (`--color-secondary`) in `index.css`.
- **Reduced motion.** `lift` transform/transition is disabled under
  `@media (prefers-reduced-motion: reduce)`. Any new motion must do the same.
- **Forms.** Visible `<label>` per field (no placeholder-only). Inline errors sit by the field with
  `role="alert"`, an `id`, and `aria-describedby` + `aria-invalid` on the input (see
  `NewAccountForm`'s last-4 field).
- **Pointer.** `cursor-pointer` on every clickable element; no 0-gap clickable clusters; no emoji.

## Tooling

- **Format:** `oxfmt` (`npm run format`, check `npm run format:check`). Config `.oxfmtrc.json`.
- **Lint:** `oxlint` (`npm run lint`). Config `.oxlintrc.json`.
- **Test:** Vitest + React Testing Library (`npm run test`).
- All three run on commit via the `web-*` pre-commit hooks when `web/` files are staged.

## Checklist for a new component

1. One component per file, in the right feature folder.
2. Group content in a `glass rounded-2xl` panel over the dark gradient — no flat/white surfaces.
3. `lift` on hover for interactive glass/buttons; primary CTA = `btn btn-primary`.
4. Content-first typography; colored text uses the **lighter** accent shades; money via `money()`.
5. `data-testid` on anything a test selects; `tx-row`-style class for repeated rows.
6. No placeholders; actionable empty states.
7. Accessibility: verify contrast on glass, visible focus, `cursor-pointer`, form errors wired with
   `aria-describedby`/`role="alert"`, reduced-motion respected.
8. `npm run lint && npm run format:check && npm run test` all green.
