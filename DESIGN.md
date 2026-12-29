# MatriRaksha Copilot — Design System (`DESIGN.md`)

Clinical maternal-health triage & multi-role tracking platform for ASHA workers, Doctors, and District Health Officers.
Synthesized using **Frontend Design (Anthropic)**, **UI/UX Pro Max** (App Shell, Density 8/10, Motion 3/10), **Design System** (3-layer token architecture), **Impeccable** (Operate mode + Craft Floor), and **Web Accessibility (WCAG 2.2 AA)**.

---

## 1. Visual Direction & Surface Modes
- **Physical use scene:** Primary health centers (PHCs), community clinics, and field tablets in bright daylight. Therefore **high-contrast daylight clinical light mode** is chosen deliberately — never dark neon, never warm AI cream, never purple/pink gradients.
- **Public & Auth (`/`, `/login`):** Direct, welcoming clinical entry — clear product purpose and immediate working tool/role sign-in without marketing filler.
- **Workspaces (`/asha`, `/doctor`, `/district`):** **Operate mode** App Shell (`Navigation Sidebar + KPI Telemetry Strip + Search/Filter Toolbar + Scannable Data Table + Clinical Detail Dialog`).

---

## 2. Three-Layer Token Architecture (`src/styles/designSystem.js` → `GET /assets/design-system.css`)

### Layer 1 — Primitives
| Token | Value | Role |
|---|---|---|
| `--p-slate-50` | `#F6F8F9` | Daylight clinical canvas |
| `--p-slate-100` | `#EEF3F5` | Secondary chrome (sidebar, toolbar) |
| `--p-slate-200` | `#D8E2E8` | Hairline structural borders |
| `--p-slate-300` | `#B6C7D1` | Input borders / interactive dividers |
| `--p-slate-600` | `#3D5665` | Secondary text (hue-tinted, ≥7.2:1 on white) |
| `--p-slate-900` | `#0E222D` | Primary ink (≥15:1 on white) |
| `--p-teal-700` | `#0F6A74` | Primary brand action (6.1:1 with white) |
| `--p-teal-800` | `#0B535B` | Primary hover state |
| `--p-teal-50` | `#E6F3F4` | Active nav tint / subtle focus surface |

### Layer 2 — Clinical Semantics (WCAG AA/AAA Contrast + Shape/Icon Redundancy)
- **CRITICAL:** surface `#FEE2E2`, border `#DC2626`, ink `#7F1D1D`
- **HIGH:** surface `#FFEDD5`, border `#EA580C`, ink `#7C2D12`
- **MODERATE / MEDIUM:** surface `#FEF9C3`, border `#CA8A04`, ink `#713F12`
- **LOW:** surface `#DCFCE7`, border `#16A34A`, ink `#14532D`
- **Visited:** surface `#DCFCE7`, ink `#14532D` + SVG check icon
- **Pending:** surface `#FEF3C7`, ink `#78350F` + SVG clock icon

### Layer 3 — Typography & Motion
- **Typeface:** `Atkinson Hyperlegible` (Google Fonts, fallback `system-ui, -apple-system, Segoe UI, sans-serif`) — engineered for clinical & low-vision clarity (`1`/`I`/`l`, `0`/`O` unambiguously distinct in blood pressure readings).
- **Tabular numerals:** `font-variant-numeric: tabular-nums` enforced on all BP values, weights, gestational weeks, urgency scores, and aggregate counts.
- **Scale:** Fixed rem scale (`1.5rem` H1, `1.125rem` H2, `0.9375rem` body, `0.8125rem` metadata). Zero ALL-CAPS eyebrows above headings, zero gradient text, zero one-sided border stripes on rounded cards.
- **Motion:** Functional state transitions (`150ms–220ms` ease-out) and skeleton loading shimmer; respects `@media (prefers-reduced-motion: reduce)`.
- **Accessibility:** Skip-to-main link, visible `2px` `:focus-visible` rings, `44px` minimum interactive touch targets on mobile, `aria-live="polite"` feedback regions, semantic `<dialog>` patient detail drawer, 100% consistent inline SVGs (zero emojis).
