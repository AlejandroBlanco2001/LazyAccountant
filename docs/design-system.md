# LazyAccountant design system

The frontend (`web/`) uses a single, opinionated look: **warm paper / neo-brutalist**. Cream
background, ink-black text, terracotta + olive accents, chunky 2px borders, and hard offset
shadows. It's built on **daisyUI 5** (component classes) over **Tailwind v4**, with a custom
daisyUI theme and a few brutalist utilities.

This doc is the reference for building new components so they match. The source of truth for
tokens is `web/src/index.css`; this document explains how to use them.

## Principles

- **Cream, not white.** Surfaces are shades of cream; text is ink. Never `bg-white` / `text-black`.
- **Flat + hard shadows.** No soft/blurred shadows or gradients. Depth comes from a solid offset
  shadow (`brutal` / `brutal-sm`) and a 2px ink border.
- **Chunky and tactile.** Bold weights for anything interactive or titular; buttons/tabs visibly
  "press" on click.
- **Low noise, no placeholders.** Labels carry meaning — don't add placeholder text to inputs.
  Empty states say what to do, not "N/A".
- **Experimental over corporate.** Favor the distinctive treatment over a safe, generic one.

## Theme tokens

Defined as the daisyUI theme `warmpaper` in `web/src/index.css` (set as the default; `<html>` also
carries `data-theme="warmpaper"`). Use the daisyUI semantic classes (`bg-base-200`, `text-primary`,
`btn-secondary`, …) rather than raw hex so the theme stays swappable.

| Token                  | Hex       | Use                                         |
| ---------------------- | --------- | ------------------------------------------- |
| `base-100`             | `#f4ecd8` | Page background, resting inputs/cards        |
| `base-200`             | `#ece1c6` | Raised panels (forms, stat tiles, toolbars)  |
| `base-300`             | `#e0d2ac` | Hairlines / subtle borders                   |
| `base-content`         | `#2b2420` | Ink — all body text                          |
| `primary`              | `#c75b39` | Terracotta — primary actions, credit badge   |
| `secondary`            | `#7a7f3a` | Olive — secondary actions, debit badge       |
| `accent`               | `#d9a441` | Mustard — sparingly, highlights              |
| `neutral`              | `#2b2420` | Ink fills — active tab, selected toggle      |
| `info` / `success` / `warning` / `error` | `#5b7a8a` / `#5f7a3a` / `#d9a441` / `#b23a2a` | Status |

Text hierarchy uses opacity on ink: `text-base-content/60` for secondary text, `/50` for faint
labels. Shape tokens: `--radius-box: 0.375rem`, `--radius-field/selector: 0.25rem`, `--border: 2px`,
`--depth: 0`, `--noise: 0` (near-sharp corners, thick borders, no daisyUI depth/noise effects).

## Typography

- Font: system UI sans (`body` in `index.css`); numbers use `font-mono`.
- **Headings / titles / interactive labels:** `font-black tracking-tight` (page title `text-4xl`,
  section headings `text-lg`). Field labels: `text-sm font-bold`.
- **Numbers** (amounts, last-4, rates): `font-mono`; identifiers like last-4 add `tracking-widest`.
- **Micro-labels** (stat tile captions): `text-xs font-bold uppercase tracking-wide
  text-base-content/50`.
- Money is always formatted via `money()` in `web/src/format.ts` (COP, `es-CO`); null → `—`.

## Brutalist utilities

Custom Tailwind `@utility`s in `web/src/index.css`. Compose them with daisyUI classes.

- **`brutal`** — 2px ink border + `4px 4px 0` ink shadow. For primary surfaces: cards, the tab bar.
- **`brutal-sm`** — 2px ink border + `2px 2px 0` ink shadow. For controls and nested elements:
  buttons, inputs, selects, badges, stat tiles.
- **`press`** — add to clickable elements; on `:active` it translates `3px,3px` and drops the
  shadow so the element appears pressed into the page. Always pair with a `brutal*` class.

## Component recipes

Copy these class strings; they encode the look. All use daisyUI base classes + a `brutal*` + the
theme colors.

```tsx
// Card / panel
<div className="card brutal bg-base-200"> <div className="card-body">…</div> </div>

// Primary button (terracotta). Use btn-secondary (olive) for the lower-emphasis action.
<button className="btn btn-primary brutal-sm press font-bold">Create account</button>

// Text input (no placeholder — label above it)
<label className="form-control">
  <span className="mb-1 block text-sm font-bold">Name</span>
  <input className="input input-bordered brutal-sm w-full bg-base-100" />
</label>

// Select / file input — same pattern, swap `input input-bordered` for
// `select select-bordered` or `file-input file-input-bordered`.

// Segmented toggle (binary choice) — daisyUI join; selected item gets btn-neutral
<div className="join brutal-sm w-full">
  <button className={`btn join-item press flex-1 font-bold ${on ? "btn-neutral" : "bg-base-100"}`}>…</button>
</div>

// Badge (status/kind) — primary=credit, secondary=debit
<span className="badge brutal-sm font-bold badge-primary">credit</span>

// Tabs (horizontal). Active tab is an ink fill.
<div role="tablist" className="tabs tabs-box brutal bg-base-200 p-1">
  <button role="tab" className={`tab press font-bold ${active ? "tab-active bg-neutral text-neutral-content" : ""}`}>…</button>
</div>

// Table — wrap in a brutal card; header gets a 2px ink rule; rows carry `tx-row`
<div className="card brutal overflow-x-auto bg-base-100">
  <table className="table table-sm">
    <thead><tr className="border-b-2 border-neutral">…</tr></thead>
    <tbody><tr className="tx-row border-base-300">…</tr></tbody>
  </table>
</div>
```

Layout: the app is centered in `mx-auto max-w-5xl px-6 py-10`. Prefer CSS grid/flex with `gap-*`
(e.g. `grid gap-6 lg:grid-cols-5`) over margins between siblings.

## Conventions (enforced where possible)

- **`data-testid` on every element a test needs to find.** Tests select by `getByTestId`, never by
  visible text. This is enforced by an oxlint rule (`no-restricted-properties` in
  `web/.oxlintrc.json`) that bans `*ByText` queries in `*.test.tsx`. Naming: `feature-role`, e.g.
  `new-account-submit`, `account-card-name`, `upload-preview`.
- **Table rows use a class** (`tx-row`), not a testid — tests select rows with
  `table.querySelectorAll("tr.tx-row")`.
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
    AccountCard.tsx         # one account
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

## Tooling

- **Format:** `oxfmt` (`npm run format`, check with `npm run format:check`). Config in
  `.oxfmtrc.json` (printWidth 100).
- **Lint:** `oxlint` (`npm run lint`). Config in `.oxlintrc.json`.
- **Test:** Vitest + React Testing Library (`npm run test`).
- All three run on commit via the `web-*` pre-commit hooks when `web/` files are staged.

## Checklist for a new component

1. New file, one component, in the right feature folder (or a new one).
2. Cream surfaces + ink text via `base-*` / `base-content`; accents via `primary` / `secondary`.
3. `brutal` on cards/panels, `brutal-sm` on controls; `press` on anything clickable.
4. Bold/mono typography per the rules above; money via `money()`.
5. `data-testid` on anything a test selects; `tx-row`-style class for repeated table rows.
6. No placeholders; actionable empty states.
7. `npm run lint && npm run format:check && npm run test` all green.
