# LazyAccountant design system

The frontend (`web/`) uses a single, opinionated look: **cool paper / editorial-brutalist**. A
neutral off-white background, ink-black text, teal + slate accents, generous whitespace, and hard
offset shadows used sparingly as an accent on interactive elements. It's built on **daisyUI 5**
(component classes) over **Tailwind v4**, with a custom daisyUI theme and a few brutalist utilities.

This doc is the reference for building new components so they match. The source of truth for
tokens is `web/src/index.css`; this document explains how to use them.

## Principles

- **Cool paper, not white — and not cream.** Surfaces are shades of a cool, neutral off-white; text
  is ink. Never `bg-white` / `text-black`, and avoid warm/cream tints (they read as someone else's
  brand).
- **Free-form over boxed.** Prefer whitespace and thin hairline rules (`border-base-300`) to
  separate sections rather than wrapping everything in cards. Reach for a bordered/boxed container
  only when grouping genuinely needs it — most views are just headings, rules, and spacing.
- **Hard shadows are an accent, not a frame.** The offset shadow (`brutal-sm` + `press`) lives on
  buttons (and optionally a selected toggle), not on containers, inputs, or panels.
- **Chunky, tactile type.** Bold/black weights for anything titular; buttons visibly "press" on
  click.
- **Low noise, no placeholders.** Labels carry meaning — don't add placeholder text to inputs.
  Empty states say what to do, not "N/A".
- **Experimental over corporate.** Favor the distinctive treatment over a safe, generic one.

## Theme tokens

Defined as the daisyUI theme `paper` in `web/src/index.css` (set as the default; `<html>` also
carries `data-theme="paper"`). Use the daisyUI semantic classes (`bg-base-200`, `text-primary`,
`btn-secondary`, …) rather than raw hex so the theme stays swappable.

| Token                  | Hex       | Use                                              |
| ---------------------- | --------- | ------------------------------------------------ |
| `base-100`             | `#eceeea` | Page background                                   |
| `base-200`             | `#e2e4df` | Fields (inputs/selects), unselected toggle        |
| `base-300`             | `#cfd2cb` | Hairline rules & borders                          |
| `base-content`         | `#1e201d` | Ink — all body text                               |
| `primary`              | `#2f6a62` | Teal — primary actions, credit marker             |
| `secondary`            | `#44577b` | Slate blue — secondary actions, debit marker      |
| `accent`               | `#7d9a88` | Sage — sparingly, highlights                      |
| `neutral`              | `#1e201d` | Ink fills — selected toggle                       |
| `info` / `success` / `warning` / `error` | `#3f6b86` / `#3f7a52` / `#c2922f` / `#b23a44` | Status |

Muted text uses opacity on ink, but **never below the contrast floor** (see Accessibility):
`text-base-content/70` (≈5.6:1) is the lightest allowed for normal text; `/60` only for large bold
text such as an inactive tab. Don't reach for lighter opacity to make something quieter — use size,
weight, and uppercase instead. Shape tokens: `--radius-box: 0.375rem`,
`--radius-field/selector: 0.25rem`, `--border: 2px`, `--depth: 0`, `--noise: 0`.

## Typography

Font: system UI sans (`body` in `index.css`); numbers use `font-mono`. The weight scale carries the
hierarchy — only the page title and primary buttons are heavy; everything else steps down so the
**content** (record names, values) reads louder than its scaffolding (section headers, field
labels). Avoid making a whole screen bold.

The scale, loudest to quietest:

- **Page title:** `text-4xl font-black tracking-tight`.
- **Tabs (nav):** `text-lg font-black tracking-tight`.
- **Record / content name** (e.g. an account name — the thing the user came to read):
  `font-semibold tracking-tight`, full-ink.
- **Section header / eyebrow** (e.g. "New account", "Your accounts" — scaffolding, not content):
  `text-xs font-semibold uppercase tracking-wider text-base-content/70`. Deliberately quieter than
  the records beneath it.
- **Field label:** `text-sm font-medium text-base-content/70` — quiet; the input value matters more.
- **Micro-label** (stat captions, kind markers): `text-xs font-bold uppercase tracking-wide`, faint
  via `text-base-content/70`, or colored (`text-primary` / `text-secondary`) when it encodes a value.
- **Numbers** (amounts, last-4, rates): `font-mono`; identifiers like last-4 add `tracking-widest`.

Money is always formatted via `money()` in `web/src/format.ts` (COP, `es-CO`); null → `—`.

## Brutalist utilities

Custom Tailwind `@utility`s in `web/src/index.css`, used sparingly on **interactive** elements —
not on containers.

- **`brutal-sm`** — 2px ink border + `2px 2px 0` ink shadow. The default for buttons.
- **`brutal`** — 2px ink border + `4px 4px 0` ink shadow. Heavier; reserve for a rare emphasis
  moment, not general layout.
- **`press`** — add to clickable elements; on `:active` it translates `3px,3px` and drops the
  shadow so the element appears pressed into the page. Always pair with a `brutal*` class.

## Component recipes

Copy these class strings; they encode the look.

```tsx
// Tabs — boxless, underline indicator (no surrounding box)
<nav role="tablist" className="flex gap-8 border-b-2 border-base-300">
  <button role="tab" className={`-mb-0.5 border-b-2 pb-2 text-lg font-black tracking-tight ${
    active ? "border-primary text-base-content" : "border-transparent text-base-content/60 hover:text-base-content/70"
  }`}>…</button>
</nav>

// Primary button (teal). Use btn-secondary (slate) for the lower-emphasis action.
// Buttons are the one place the hard shadow lives.
<button className="btn btn-primary brutal-sm press font-bold">Create account</button>

// Section header / eyebrow — quiet, above a group of records or fields
<h2 className="text-xs font-semibold uppercase tracking-wider text-base-content/70">Your accounts</h2>

// Text input — bordered field, no shadow, no placeholder (quiet label above it)
<label className="form-control">
  <span className="mb-1 block text-sm font-medium text-base-content/70">Name</span>
  <input className="input input-bordered w-full border-base-300 bg-base-200" />
</label>
// Select / file input: swap `input input-bordered` for `select select-bordered`
// or `file-input file-input-bordered`; same border/bg.

// Segmented toggle (binary choice) — daisyUI join; selected item is an ink fill
<div className="join w-full">
  <button className={`btn join-item flex-1 border-base-300 font-bold ${on ? "btn-neutral" : "bg-base-200"}`}>…</button>
</div>

// Kind / status marker — colored micro-label, NOT a badge box
<span className={`text-xs font-bold uppercase tracking-wide ${credit ? "text-primary" : "text-secondary"}`}>credit</span>

// List of records — boxless rows separated by hairlines
<ul className="divide-y-2 divide-base-300 border-y-2 border-base-300">
  <li className="flex items-baseline justify-between py-3">…</li>
</ul>

// Stat group (e.g. statement summary) — boxless grid between two rules
<div className="grid grid-cols-2 gap-x-8 gap-y-5 border-y-2 border-base-300 py-5 sm:grid-cols-4">
  <div>
    <div className="text-xs font-bold uppercase tracking-wide text-base-content/70">Label</div>
    <div className="mt-0.5 font-black tracking-tight">Value</div>
  </div>
</div>

// Table — no card wrapper; header gets a 2px ink rule; rows carry `tx-row`
<div className="overflow-x-auto">
  <table className="table table-sm">
    <thead><tr className="border-b-2 border-neutral">…</tr></thead>
    <tbody><tr className="tx-row border-base-300">…</tr></tbody>
  </table>
</div>
```

Layout: the app is centered in `mx-auto max-w-5xl px-6 py-10`. Prefer CSS grid/flex with `gap-*`
(e.g. `grid gap-6 lg:grid-cols-5`) over margins between siblings; separate stacked sections with a
hairline (`border-base-300`) rather than a card.

## Conventions (enforced where possible)

- **`data-testid` on every element a test needs to find.** Tests select by `getByTestId`, never by
  visible text. This is enforced by an oxlint rule (`no-restricted-properties` in
  `web/.oxlintrc.json`) that bans `*ByText` queries in `*.test.tsx`. Naming: `feature-role`, e.g.
  `new-account-submit`, `account-card-name`, `upload-preview`.
- **Repeated rows use a class** (`tx-row`), not a testid — tests select them with
  `querySelectorAll("tr.tx-row")`.
- **No placeholder attributes.** Use a `<label>` with a bold caption above the control.
- **Empty states are actionable** (“Nothing here yet — create your first account.”), not blank.

## File & component organization

Keep files small — **one component per file**, grouped by feature folder. Current layout:

```
web/src/
  App.tsx                  # shell only: header, tab bar, view switch
  types.ts                 # shared TS types (Account, Transaction, …)
  format.ts                # money() and other pure formatters
  accounts/
    AccountsView.tsx        # composes the form + list
    NewAccountForm.tsx      # owns its form state, POSTs, calls onCreated
    AccountList.tsx         # list + empty state
    AccountCard.tsx         # one account row
  upload/
    UploadView.tsx          # owns upload state + parse/import calls
    StatementForm.tsx       # controlled selectors (account/provider/kind/file)
    SummaryCard.tsx
    TransactionTable.tsx
```

Rules of thumb:

- A file that holds a view (owns state, data fetching) composes smaller presentational components;
  keep presentational pieces stateless and prop-driven (e.g. `StatementForm`, `AccountCard`).
- Shared types live in `types.ts`; shared pure helpers in their own module (`format.ts`). Don't
  re-declare types per file.
- Derive values during render instead of syncing state in `useEffect` (oxlint's
  react/set-state-in-effect will flag it — see `UploadView`'s `accountId`).
- **Tests colocate** with the component: `AccountsView.test.tsx` next to `AccountsView.tsx`, etc.
  Shared fetch mocks and fixtures live in `src/test/helpers.ts`; global test setup (jest-dom,
  cleanup, unstub) in `src/test/setup.ts`. Render the specific component under test, not the whole
  `App`, unless you're testing shell navigation.

## Accessibility

Non-negotiables, verified against the `paper` palette:

- **Contrast.** Normal text ≥ 4.5:1, large/bold text and meaningful non-text (markers, the active
  tab rule) ≥ 3:1. Our ink on paper is ~14:1; teal/slate/error accents all clear 5:1; `/70` muted
  text clears 4.5:1. `/50` and lighter **fail** — don't use them for text. Re-check with a ratio
  calc if you introduce a new color pairing.
- **Visible focus.** Every control shows a focus ring. daisyUI `.btn`/`.input`/`.select` bring their
  own; custom buttons (tabs) are covered by the global `:focus-visible` outline in `index.css`.
  Never `outline-none` without a replacement.
- **Reduced motion.** The `press` transform/transition is disabled under
  `@media (prefers-reduced-motion: reduce)`. Any new motion must do the same.
- **Forms.** Each field has a visible `<label>` (no placeholder-only). Inline errors sit next to the
  field, set `role="alert"`, carry an `id`, and are linked from the input via `aria-describedby`
  with `aria-invalid` (see `NewAccountForm`'s last-4 field).
- **Pointer + target.** `cursor-pointer` on every clickable element; keep clickable controls
  comfortably tappable and `gap`-separated (no 0-gap clickable clusters). No emoji as icons.

## Tooling

- **Format:** `oxfmt` (`npm run format`, check with `npm run format:check`). Config in
  `.oxfmtrc.json` (printWidth 100).
- **Lint:** `oxlint` (`npm run lint`). Config in `.oxlintrc.json`.
- **Test:** Vitest + React Testing Library (`npm run test`).
- All three run on commit via the `web-*` pre-commit hooks when `web/` files are staged.

## Checklist for a new component

1. New file, one component, in the right feature folder (or a new one).
2. Cool-paper surfaces + ink text via `base-*` / `base-content`; accents via `primary` / `secondary`
   (no warm/cream tints).
3. Default to whitespace + hairline rules; only box something when grouping truly needs it.
4. Hard shadow (`brutal-sm press`) only on buttons; bold/mono typography per the rules; money via
   `money()`.
5. `data-testid` on anything a test selects; `tx-row`-style class for repeated rows.
6. No placeholders; actionable empty states.
7. Accessibility: muted text ≥ `/70`, visible focus, `cursor-pointer`, inline form errors wired with
   `aria-describedby` / `role="alert"`, reduced-motion respected.
8. `npm run lint && npm run format:check && npm run test` all green.
