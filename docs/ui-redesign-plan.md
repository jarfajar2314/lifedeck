---
date: 2026-12-11
project: lifedeck
status: draft
---

# LifeDeck UI Assessment & Hybrid Liquid Glass Redesign Plan

## 1. Overview & Context

This document captures the UI/UX audit of **LifeDeck** and outlines a phased execution plan to fix existing theme, accessibility, and convention issues while redesigning the interface with a performance-conscious **Hybrid Liquid Glass + Glassmorphism** aesthetic inspired by [liquidglass.onemorethink.dev](https://liquidglass.onemorethink.dev/docs).

## 2. Current UI Assessment (Findings)

### Strengths
- **Thumb-zone ergonomics & quick capture:** Sticky bottom command bar (`components/command-bar.tsx:100-104`) with `safe-area-inset-bottom`, inline `@account` autocomplete, custom keypad (`components/expense-keypad.tsx:50-59`) with haptic feedback, and swipe-to-complete/delete (`components/task-row.tsx:21-59`).
- **Numeric typography & transitions:** Consistent `tabular-nums` usage on amounts, balances, and chart tooltips, alongside skeleton loaders and `AnimatePresence` transitions.
- **Token foundation:** OKLCH CSS variables supporting `dark`, `light`, `oled`, accent presets (`emerald`, `violet`, `cyan`, `pink`), and predefined themes (`pink-power`, `royal-purple`).

### Verified Issues
- **Theme & contrast bugs:**
  - `components/theme-provider.tsx:254` calls `root.classList.remove("dark", "oled")` without re-adding `"dark"` / `"oled"`, disabling Tailwind `dark:*` variants across Shadcn UI components after mount.
  - `bg-accent-color text-white` fails WCAG AA contrast on high-lightness accents like Emerald (`oklch(0.72 0.18 160)`) and Cyan (`oklch(0.72 0.18 195)`) in `components/command-bar.tsx:177`, `components/expense-keypad.tsx:128`, and `components/user-menu.tsx:136`.
  - Predefined themes `pink-power` (`components/theme-provider.tsx:149-150`) and `royal-purple` (`components/theme-provider.tsx:181-182`) set `--secondary` to bright cyan/yellow, making keypad buttons, inactive chips, and hover states visually overpowering.
  - `CommandBar` `hintColor` (`components/command-bar.tsx:92-97`) maps `expense` to `text-success` and `income` to hardcoded `text-blue-500`, contradicting `TransactionList` and `ExpenseKeypad`.
- **Accessibility & mobile ergonomics:**
  - `app/layout.tsx:39-40` locks pinch-to-zoom (`maximumScale: 1, userScalable: false`), violating WCAG 2.1 AA (SC 1.4.4).
  - `app/globals.css:175-179` applies a blanket `@media (pointer: coarse)` rule (`button, a, [role="button"], input, select, textarea { min-height: 48px; }`), stretching small controls such as filter chip `X` buttons (`app/transactions/page.tsx:214-221`), task delete icons (`components/task-row.tsx:82-88`), and inline links (`app/(auth)/sign-in/page.tsx:80`).
  - `components/space-selector.tsx:35-92` implements a manual dropdown overlay instead of Radix/Base-UI `DropdownMenu`, lacking `aria-expanded`, `Escape` dismissal, and keyboard navigation.
- **Visual hierarchy & navigation:**
  - `components/dashboard.tsx:218-315` stacks 4 visually identical `<Card>` sections (Transactions, Accounts, Tasks, Notes) with no glanceable hero summary at the top.
  - `/reports` is hidden inside `UserMenu` with an `ExternalLink` icon (`components/user-menu.tsx:87-95`), and `app/reports/page.tsx:76-97` omits the `UserMenu` avatar button present in `app/transactions/page.tsx:112-147`.
  - `CommandBar` placeholder (`components/command-bar.tsx:155`) overflows ~375px viewports, and the hint badge at `right-12` (`components/command-bar.tsx:167`) collides with `Input` `pr-10` (`components/command-bar.tsx:156`); `@account` popover lacks keyboard navigation.
  - `Drawer` defaults to `showSwipeHandle = false` (`components/ui/drawer.tsx:29`), while transfer detail uses `Sheet side="bottom"` (`components/transaction-list.tsx:351-352`) instead of `Drawer`.
- **Currency, bundle & convention gaps:**
  - `"Rp"` and `toLocaleString("id-ID")` are hardcoded across 11 UI/page files despite `profile.currency` existing in `UserMenu`.
  - `components/transaction-list.tsx:14` uses `import * as Phosphor from "@phosphor-icons/react"`, pulling the entire icon set into the client bundle and conflicting with `AGENTS.md` §9.2.
  - `components/reports/summary-cards.tsx:58-60` uses a template literal `className` instead of `cn()` (`AGENTS.md` §9.1).

## 3. Hybrid 2-Tier Liquid Glass Architecture (Performance Strategy)

`liquidglass.onemorethink.dev` renders real-time optical refraction via **WebGL2 fragment shaders** and **DOM-to-texture capture**. Applying WebGL2 lenses to scrollable lists or many cards on mobile PWAs risks frame drops, high GPU/battery usage, and adds `@ui-sdk/core` + `@ui-sdk/react` dependencies.

To balance fluid aesthetics with 60fps mobile performance, the redesign uses a **2-tier hybrid approach**:

- **Tier 1 — Lightweight CSS Glassmorphism (~90% of UI):**
  - Applied to `Card`, `AppHeader`, floating `CommandBar`, and `Drawer` surfaces.
  - **Static ambient backdrop:** Two subtle, non-animated radial gradients behind `body` derived from `--accent-color` (8–12% opacity) so translucent glass surfaces show depth; automatically disabled in `oled` mode to preserve true `#000000`.
  - **Specular rim lighting:** `bg-card/65` + `backdrop-blur-md` (avoiding `blur-2xl`/`3xl` in scroll containers) + `border-white/12` + `shadow-[inset_0_1px_0_0_rgba(255,255,255,0.14)]`.
  - **No nested blur:** Rows inside cards never apply their own `backdrop-filter`, using lightweight translucent hover fills (`hover:bg-foreground/5`) instead.

- **Tier 2 — Selective Liquid Glass (max 2–3 focal elements per screen):**
  - Reserved for high-impact interactive focal points:
    - Segmented controls (`GlassTabs` / `GlassLens`) for Expense/Income in `ExpenseKeypad` and Monthly/Weekly `PeriodToggle` in `/reports`.
    - Primary action triggers (`GlassButton`) for `CommandBar` submit and the Dashboard `+` keypad trigger.
    - *(Optional)* `GlassCard` for the single Hero Summary card on the Dashboard.
  - **Performance guardrails:** Automatically falls back to Tier 1 CSS glass when `prefers-reduced-motion: reduce` is active, when `oled` mode is selected, or when a user enables **"Lite Glass"** in `UserMenu`.

## 4. Implementation Plan (4 Atomic Phases)

### Phase 1 — Foundation: Theme, Glass Tokens & A11y Fixes *(Done — `3874a6e`)*
- **Files:** `components/theme-provider.tsx`, `app/globals.css`, `app/layout.tsx`, `components/ui/card.tsx`, `components/space-selector.tsx`
- Re-apply `dark` (and `oled`) root classes in `ThemeProvider` `useEffect` so Tailwind `dark:*` variants work reliably.
- Add `--accent-color-foreground` in `@theme inline` (`app/globals.css`) and `ThemeProvider` (dark foreground for bright `L=0.72` Emerald/Cyan accents, or darken accent lightness to pass WCAG AA ≥ 4.5:1), and replace `bg-accent-color text-white` across components.
- Change `--secondary` in `pink-power` and `royal-purple` (`components/theme-provider.tsx`) to neutral tinted surfaces so keypad buttons and chips maintain visual hierarchy.
- Add CSS glass tokens (`--glass-bg`, `--glass-border`, `--glass-specular`, `.glass-surface`, `.glass-floating`) and static ambient radial backdrop (disabled in `oled`).
- Upgrade base `Card` (`components/ui/card.tsx`) to `.glass-surface` with `rounded-2xl` and top specular highlight.
- Remove `maximumScale: 1` and `userScalable: false` from `app/layout.tsx`.
- Remove the blanket `min-height: 48px` coarse-pointer selector in `app/globals.css` and apply explicit `min-h-12` to primary touch controls.
- Refactor `components/space-selector.tsx` to use `components/ui/dropdown-menu.tsx` for full keyboard and ARIA support.

### Phase 2 — Floating Chrome: AppHeader, CommandBar, Drawers & UserMenu *(Done — `3f844aa`)*
- **Files:** `components/app-header.tsx` (new), `components/command-bar.tsx`, `components/ui/drawer.tsx`, `components/user-menu.tsx`, `app/transactions/page.tsx`, `app/reports/page.tsx`
- Convert `CommandBar` into a floating glass pill above `safe-area-inset-bottom` using `.glass-floating`.
- Fix `CommandBar` `hintColor` (`expense` → `text-destructive`, `income` → `text-success`, `transfer` → `text-muted-foreground`, `task` → `text-accent-color`, `note` → `text-foreground`), adjust hint badge positioning (`right-3` with `Input` `pr-20`), shorten placeholder for 375px screens, and add `ArrowUp`/`ArrowDown`/`Tab`/`Escape` navigation to the `@account` popover.
- Create shared `components/app-header.tsx` (optional `showBack`, `SpaceSelector`, `/reports` quick shortcut, and `UserMenu` avatar) and adopt it in `Dashboard`, `/transactions`, and `/reports`.
- Enable `showSwipeHandle = true` by default for bottom `Drawer` in `components/ui/drawer.tsx`.
- Replace `ExternalLink` with `ChevronRight` for internal links in `components/user-menu.tsx`, and add a **"Lite Glass"** toggle persisted to local storage/preferences.

### Phase 3 — Dashboard Hero, Account Card Deck & Selective Liquid Glass *(Done — `ff49577`)*
- **Files:** `components/dashboard-summary.tsx` (new), `components/account-card-deck.tsx` (new), `components/dashboard.tsx`, `app/settings/space/accounts/page.tsx`, `components/expense-keypad.tsx`, `components/reports/period-toggle.tsx`, `components/transaction-list.tsx`
- Add `DashboardSummary` hero card above the Dashboard feed displaying **Total Balance** across space accounts plus current-month **Income** / **Spent** and a `/reports` link, creating clear visual hierarchy above the Transactions, Accounts, Tasks, and Notes cards.
- Add **Procedural Glass Account Card Deck** (`AccountCardDeck`):
  - Full Apple Wallet-style stacked card deck (`-mt-10` / `-mt-12` overlap, Framer Motion spring tap/expand) on `/settings/space/accounts`.
  - Compact version (horizontal swipeable glass cards or mini-stack max 3 cards + `See All`) on `Dashboard` so Tasks & Notes remain reachable without excessive vertical scroll.
  - Procedural glass card design driven by existing `account.color` and `account.icon` (subtle color-tinted mesh gradient + `.glass-surface` specular rim + subtle `opacity-[0.08]` bottom-right icon watermark + high-contrast top-right `tabular-nums` balance pill; no external bank artwork).
- Integrate Tier 2 focal controls (`GlassButton`, `GlassTabs`, or pure CSS spring-lens equivalent per decision in Section 6) with automatic CSS fallback on OLED / reduced-motion / Lite Glass.
- Migrate the transfer detail bottom sheet in `components/transaction-list.tsx:351-394` from `Sheet` to `Drawer`.

### Phase 3.5 — Button System Unification *(Done)*
- **Files:** `components/ui/button.tsx`, `components/command-bar.tsx`, `components/dashboard.tsx`, `components/expense-keypad.tsx`, `components/app-header.tsx`, `components/account-card-deck.tsx`, `components/user-menu.tsx`, `app/settings/space/accounts/page.tsx`
- Upgrade `buttonVariants` with Liquid Glass / Glassmorphism variants (`default` accent glass + specular sheen, `glass`, `outline`, `secondary`, `ghost`, `destructive`) and mobile-first sizes (`default` `h-10`, `lg` `h-11`, `icon` `size-11`, `icon-lg` `size-12`).
- Migrate primary action buttons, keypad keys, header actions, deck actions, and theme selector chips to unified `<Button>` primitives.

### Phase 4 — Currency Formatter & Bundle/Convention Cleanup *(Done)*
- **Files:** `lib/currency.ts` (new), `lib/phosphor-icons.ts`, `components/reports/summary-cards.tsx`, plus 11 files currently hardcoding `"Rp"` (`dashboard.tsx`, `command-bar.tsx`, `transaction-list.tsx`, `transaction-detail.tsx`, `expense-keypad.tsx`, `account-detail.tsx`, `reports/*`, `settings/space/accounts/page.tsx`)
- Create `formatCurrency(amount, currency, opts)` in `lib/currency.ts` backed by `Intl.NumberFormat` and wire it to `profile.currency` across all 11 files.
- Replace `import * as Phosphor` in `components/transaction-list.tsx` (and badge/browser usages) with an explicit named-import map in `lib/phosphor-icons.ts` so icons tree-shake cleanly without breaking stored DB icon names.
- Replace the template literal `className` in `components/reports/summary-cards.tsx:58-60` with `cn()`.

## 5. Verification Checklist
- Run `npx tsc --noEmit` after each phase and resolve all TypeScript errors (never run `next build` or `next dev` per `AGENTS.md` §4).
- Visually inspect mobile (~375px) and desktop viewports across all 5 themes (`dark`, `light`, `oled`, `pink-power`, `royal-purple`).
- Verify keyboard navigation (`SpaceSelector`, `CommandBar` `@account` popover, `Drawer` focus trap) and contrast ratios on accented buttons.

## 6. Decision on Tier 2 Focal Controls

- **Selected: Option B — 100% Pure CSS Liquid-Glassmorphism + Framer Motion spring lens** (prioritizing mobile performance and zero extra dependencies).
- Option A (Hybrid WebGL2 via `liquidglass.onemorethink.dev`) remains deferred unless optical refraction on focal controls is explicitly desired later.

## 7. Backlog / Follow-up Revisions

- **Account Card Drawer Revision:** Revisit the Wallet Drawer UI/UX (`components/dashboard.tsx` + `components/account-card-deck.tsx`) after Phase 4 based on user feedback.
