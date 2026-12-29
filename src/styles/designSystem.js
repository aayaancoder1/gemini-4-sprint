// Three-layer Design System (Primitives -> Semantics -> Components) and consistent SVG icon set.
// Served at GET /assets/design-system.css and reusable across /, /login, /asha, /doctor, /district, and 403.

export const FONT_LINK_TAGS = `<link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400&display=swap" rel="stylesheet" />`;

export const ICONS = Object.freeze({
  brand: `<svg class="icon icon-brand" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-4.35-7-10a4.5 4.5 0 0 1 8.1-2.7A4.5 4.5 0 0 1 19 11c0 5.65-7 10-7 10z"/><path d="M12 8v5"/><path d="M9.5 10.5h5"/></svg>`,
  user: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
  stethoscope: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 3v5a4 4 0 0 0 8 0V3"/><path d="M8 12v4a4 4 0 0 0 8 0v-2"/><circle cx="18" cy="12" r="2"/></svg>`,
  building: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h2m4 0h4M7 12h2m4 0h4M7 16h10"/></svg>`,
  clipboard: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2"/><path d="M9 11h6M9 15h4"/></svg>`,
  check: `<svg class="icon icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`,
  clock: `<svg class="icon icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
  alert: `<svg class="icon icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>`,
  search: `<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>`,
  logout: `<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></svg>`,
  switchUser: `<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3h5v5"/><path d="M4 20 21 3"/><path d="M21 16v5h-5"/><path d="M15 15l6 6"/><path d="M4 4l5 5"/></svg>`,
  activity: `<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h4l3-7 4 14 3-7h4"/></svg>`,
  eye: `<svg class="icon icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>`,
  close: `<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>`,
  shield: `<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
});

export const DESIGN_SYSTEM_CSS = `/* ==========================================================================
   MatriRaksha Copilot — Three-Layer Design System
   Layer 1: Primitives -> Layer 2: Semantics -> Layer 3: Components
   ========================================================================== */

:root {
  /* Layer 1: Primitives */
  --p-white: #ffffff;
  --p-slate-50: #f6f8f9;
  --p-slate-100: #eef3f5;
  --p-slate-200: #d8e2e8;
  --p-slate-300: #b6c7d1;
  --p-slate-500: #526b7a;
  --p-slate-600: #3d5665;
  --p-slate-900: #0e222d;

  --p-teal-50: #e6f3f4;
  --p-teal-100: #c8e5e8;
  --p-teal-700: #0f6a74;
  --p-teal-800: #0b535b;
  --p-teal-900: #083d44;

  --p-red-50: #fef2f2;
  --p-red-100: #fee2e2;
  --p-red-600: #dc2626;
  --p-red-900: #7f1d1d;

  --p-orange-50: #fff7ed;
  --p-orange-100: #ffedd5;
  --p-orange-600: #ea580c;
  --p-orange-900: #7c2d12;

  --p-amber-50: #fefce8;
  --p-amber-100: #fef3c7;
  --p-amber-600: #ca8a04;
  --p-amber-900: #713f12;

  --p-green-50: #f0fdf4;
  --p-green-100: #dcfce7;
  --p-green-600: #16a34a;
  --p-green-900: #14532d;

  /* Layer 2: Semantic Tokens */
  --surface-canvas: var(--p-slate-50);
  --surface-chrome: var(--p-slate-100);
  --surface-card: var(--p-white);
  --surface-subtle: #f9fbfc;
  --border-subtle: var(--p-slate-200);
  --border-strong: var(--p-slate-300);

  --ink-primary: var(--p-slate-900);
  --ink-secondary: var(--p-slate-600);
  --ink-muted: var(--p-slate-500);

  --brand-primary: var(--p-teal-700);
  --brand-hover: var(--p-teal-800);
  --brand-active: var(--p-teal-900);
  --brand-tint: var(--p-teal-50);
  --brand-tint-border: var(--p-teal-100);

  --risk-critical-bg: var(--p-red-100);
  --risk-critical-border: var(--p-red-600);
  --risk-critical-ink: var(--p-red-900);

  --risk-high-bg: var(--p-orange-100);
  --risk-high-border: var(--p-orange-600);
  --risk-high-ink: var(--p-orange-900);

  --risk-moderate-bg: var(--p-amber-100);
  --risk-moderate-border: var(--p-amber-600);
  --risk-moderate-ink: var(--p-amber-900);

  --risk-low-bg: var(--p-green-100);
  --risk-low-border: var(--p-green-600);
  --risk-low-ink: var(--p-green-900);

  /* Typography & Scale */
  --font-sans: 'Atkinson Hyperlegible', system-ui, -apple-system, 'Segoe UI', sans-serif;
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 14px;
  --radius-pill: 999px;
  --shadow-sm: 0 1px 2px rgba(14, 34, 45, 0.05);
  --shadow-md: 0 6px 20px rgba(14, 34, 45, 0.08);
  --transition-fast: 160ms cubic-bezier(0.2, 0.8, 0.2, 1);

  /* Spacing Scale (Dense Operate Mode) */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
}

/* Base & Browser Surface Polish */
*, *::before, *::after { box-sizing: border-box; }
html { font-size: 16px; -webkit-font-smoothing: antialiased; }
body {
  margin: 0;
  font-family: var(--font-sans);
  font-size: 0.9375rem;
  line-height: 1.5;
  color: var(--ink-primary);
  background: var(--surface-canvas);
  caret-color: var(--brand-primary);
}
::selection { background: var(--brand-tint-border); color: var(--ink-primary); }
a { color: var(--brand-primary); text-underline-offset: 3px; }
a:hover { color: var(--brand-hover); }
:focus-visible {
  outline: 2px solid var(--brand-primary);
  outline-offset: 2px;
}
.tabular { font-variant-numeric: tabular-nums; }

.skip-link {
  position: absolute;
  left: -9999px;
  top: 0;
  z-index: 100;
  padding: 10px 16px;
  background: var(--brand-primary);
  color: var(--p-white);
  font-weight: 700;
  border-radius: 0 0 var(--radius-sm) 0;
}
.skip-link:focus { left: 0; }

.sr-only {
  position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
  overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0;
}

/* Icons */
.icon { width: 18px; height: 18px; flex-shrink: 0; vertical-align: -3px; }
.icon-brand { width: 22px; height: 22px; color: var(--brand-primary); }
.icon-sm { width: 16px; height: 16px; }
.icon-xs { width: 13px; height: 13px; vertical-align: -2px; }

/* ==========================================================================
   Layer 3: App Shell (Sidebar + Main Workspace)
   ========================================================================== */
.app-shell {
  min-height: 100vh;
  display: grid;
  grid-template-columns: 248px minmax(0, 1fr);
}

.sidebar {
  background: var(--surface-chrome);
  border-right: 1px solid var(--border-subtle);
  padding: var(--space-5) var(--space-4);
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  position: sticky;
  top: 0;
  height: 100vh;
}

.brand-lockup {
  display: flex;
  align-items: center;
  gap: 10px;
  text-decoration: none;
  color: var(--ink-primary);
  padding: 4px 6px;
}
.brand-mark {
  width: 36px;
  height: 36px;
  border-radius: var(--radius-md);
  background: var(--p-white);
  border: 1px solid var(--border-subtle);
  display: grid;
  place-items: center;
  box-shadow: var(--shadow-sm);
}
.brand-name { font-weight: 700; font-size: 1rem; line-height: 1.2; display: block; }
.brand-sub { font-size: 0.78rem; color: var(--ink-secondary); display: block; }

.nav-group { display: flex; flex-direction: column; gap: 4px; }
.nav-link {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  border-radius: var(--radius-sm);
  text-decoration: none;
  color: var(--ink-secondary);
  font-weight: 700;
  font-size: 0.88rem;
  min-height: 40px;
  transition: background var(--transition-fast), color var(--transition-fast);
}
.nav-link:hover { background: var(--p-white); color: var(--ink-primary); }
.nav-link.is-active {
  background: var(--brand-tint);
  color: var(--brand-active);
  border: 1px solid var(--brand-tint-border);
}

.sidebar-footer {
  margin-top: auto;
  padding-top: var(--space-4);
  border-top: 1px solid var(--border-subtle);
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}
.session-card {
  background: var(--p-white);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  padding: 10px 12px;
}
.session-name { font-weight: 700; font-size: 0.9rem; display: block; color: var(--ink-primary); }
.role-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-top: 4px;
  padding: 2px 9px;
  border-radius: var(--radius-pill);
  background: var(--brand-tint);
  color: var(--brand-active);
  border: 1px solid var(--brand-tint-border);
  font-size: 0.76rem;
  font-weight: 700;
}

.workspace-main {
  padding: var(--space-6) var(--space-8);
  max-width: 1280px;
  width: 100%;
  min-width: 0;
}

.page-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-end;
  gap: var(--space-4);
  margin-bottom: var(--space-6);
}
.page-header h1 {
  margin: 0;
  font-size: 1.5rem;
  line-height: 1.25;
  letter-spacing: -0.02em;
  text-wrap: balance;
}
.page-header p {
  margin: 4px 0 0;
  color: var(--ink-secondary);
  max-width: 68ch;
}
.live-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 12px;
  border-radius: var(--radius-pill);
  background: var(--p-white);
  border: 1px solid var(--border-subtle);
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--ink-secondary);
}
.live-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--p-green-600);
}

/* Cards & Panels */
.panel {
  background: var(--surface-card);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  padding: var(--space-5);
  box-shadow: var(--shadow-sm);
  margin-bottom: var(--space-5);
}
.panel-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-3);
  margin-bottom: var(--space-4);
}
.panel-head h2 {
  margin: 0;
  font-size: 1.125rem;
  line-height: 1.3;
}
.panel-note { margin: 2px 0 0; color: var(--ink-secondary); font-size: 0.84rem; }

/* KPI Telemetry Strip */
.kpi-strip {
  display: grid;
  gap: var(--space-3);
  grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
  margin-bottom: var(--space-5);
}
.kpi-item {
  background: var(--surface-card);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  padding: 14px 16px;
  box-shadow: var(--shadow-sm);
}
.kpi-label { font-size: 0.8rem; color: var(--ink-secondary); font-weight: 700; }
.kpi-value {
  font-size: 1.65rem;
  font-weight: 700;
  line-height: 1.2;
  margin-top: 4px;
  color: var(--ink-primary);
  font-variant-numeric: tabular-nums;
}
.kpi-value.is-brand { color: var(--brand-primary); }
.kpi-value.is-alert { color: var(--risk-critical-ink); }
.kpi-value.is-ok { color: var(--risk-low-ink); }
.kpi-sub { font-size: 0.78rem; color: var(--ink-muted); margin-top: 3px; }

/* Buttons */
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 8px 14px;
  min-height: 38px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-strong);
  background: var(--p-white);
  color: var(--ink-primary);
  font-family: inherit;
  font-size: 0.86rem;
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
  transition: background var(--transition-fast), border-color var(--transition-fast), color var(--transition-fast);
}
.btn:hover:not(:disabled) { background: var(--surface-chrome); border-color: var(--ink-muted); }
.btn:disabled { opacity: 0.55; cursor: not-allowed; }
.btn-primary {
  background: var(--brand-primary);
  border-color: var(--brand-primary);
  color: var(--p-white);
}
.btn-primary:hover:not(:disabled) { background: var(--brand-hover); border-color: var(--brand-hover); color: var(--p-white); }
.btn-sm { padding: 5px 10px; min-height: 32px; font-size: 0.8rem; }
.btn-ghost { border-color: transparent; background: transparent; color: var(--ink-secondary); }
.btn-ghost:hover:not(:disabled) { background: var(--surface-chrome); color: var(--ink-primary); }
.btn-block { width: 100%; }

/* Two-Column Triage Grid */
.triage-grid {
  display: grid;
  gap: var(--space-5);
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
  align-items: start;
  margin-bottom: var(--space-5);
}

/* Forms */
.vitals-form .field, .field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-bottom: var(--space-3);
}
.vitals-form label, .field label {
  font-weight: 700;
  font-size: 0.86rem;
  color: var(--ink-primary);
}
.vitals-form input, .vitals-form textarea, .field input, .field select, .search-input {
  width: 100%;
  padding: 9px 12px;
  min-height: 40px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-sm);
  background: var(--p-white);
  color: var(--ink-primary);
  font-family: inherit;
  font-size: 0.92rem;
  transition: border-color var(--transition-fast), box-shadow var(--transition-fast);
}
.vitals-form input:focus, .vitals-form textarea:focus, .field input:focus, .field select:focus, .search-input:focus {
  outline: none;
  border-color: var(--brand-primary);
  box-shadow: 0 0 0 3px var(--brand-tint);
}
.vitals-form input[aria-invalid="true"], .vitals-form textarea[aria-invalid="true"] {
  border-color: var(--risk-critical-border);
  background: var(--p-red-50);
}
.vitals-form button[type="submit"] {
  width: 100%;
  padding: 11px 16px;
  min-height: 44px;
  border: 0;
  border-radius: var(--radius-sm);
  background: var(--brand-primary);
  color: var(--p-white);
  font-family: inherit;
  font-size: 0.94rem;
  font-weight: 700;
  cursor: pointer;
  transition: background var(--transition-fast);
}
.vitals-form button[type="submit"]:hover { background: var(--brand-hover); }
.field-error { color: var(--risk-critical-ink); font-size: 0.82rem; font-weight: 700; min-height: 0.9em; }

.preset-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-bottom: var(--space-3);
  padding-bottom: var(--space-3);
  border-bottom: 1px solid var(--border-subtle);
}
.preset-label { font-size: 0.78rem; color: var(--ink-secondary); font-weight: 700; margin-right: 2px; }

/* Triage Result & Skeleton */
.triage-output { padding: 4px 0; }
.triage-output h2 { margin: 0 0 6px; font-size: 1.06rem; }
.triage-output h3 { margin: 14px 0 4px; font-size: 0.86rem; color: var(--ink-secondary); }
.triage-output p { margin: 0; max-width: 68ch; }
.triage-output--error {
  padding: 14px;
  border-radius: var(--radius-md);
  background: var(--p-red-50);
  border: 1px solid var(--risk-critical-border);
  color: var(--risk-critical-ink);
}
.triage-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--border-subtle);
}
.guideline-list {
  list-style: none;
  padding: 0;
  margin: 4px 0 0;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.guideline-tag {
  background: var(--surface-chrome);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  padding: 3px 9px;
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--ink-secondary);
}

.skeleton-stack { display: flex; flex-direction: column; gap: 10px; padding: 6px 0; }
.skeleton-line {
  height: 14px;
  border-radius: 6px;
  background: linear-gradient(90deg, var(--surface-chrome) 25%, #e2ebf0 50%, var(--surface-chrome) 75%);
  background-size: 200% 100%;
  animation: shimmer 1.2s infinite linear;
}
.skeleton-line.w-40 { width: 40%; height: 22px; }
.skeleton-line.w-90 { width: 92%; }
.skeleton-line.w-75 { width: 75%; }
@keyframes shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }

/* Badges */
.risk-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: var(--radius-pill);
  font-weight: 700;
  font-size: 0.75rem;
  letter-spacing: 0.02em;
  border: 1px solid var(--border-strong);
  background: var(--surface-chrome);
  color: var(--ink-primary);
  white-space: nowrap;
}
.risk-badge::before {
  content: "";
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}
.risk-critical, .risk-badge--critical {
  background: var(--risk-critical-bg);
  border-color: var(--risk-critical-border);
  color: var(--risk-critical-ink);
}
.risk-high, .risk-badge--high {
  background: var(--risk-high-bg);
  border-color: var(--risk-high-border);
  color: var(--risk-high-ink);
}
.risk-moderate, .risk-medium, .risk-badge--moderate {
  background: var(--risk-moderate-bg);
  border-color: var(--risk-moderate-border);
  color: var(--risk-moderate-ink);
}
.risk-low, .risk-badge--low {
  background: var(--risk-low-bg);
  border-color: var(--risk-low-border);
  color: var(--risk-low-ink);
}

.visit-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: var(--radius-pill);
  font-size: 0.76rem;
  font-weight: 700;
  white-space: nowrap;
}
.visit-visited { background: var(--risk-low-bg); color: var(--risk-low-ink); border: 1px solid #86efac; }
.visit-pending { background: var(--risk-moderate-bg); color: var(--risk-moderate-ink); border: 1px solid #fcd34d; }

/* Filter Toolbar */
.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  margin-bottom: var(--space-4);
  padding: 10px 12px;
  background: var(--surface-subtle);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
}
.search-wrap {
  position: relative;
  flex: 1 1 220px;
  max-width: 340px;
}
.search-wrap .icon {
  position: absolute;
  left: 11px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--ink-muted);
  pointer-events: none;
}
.search-wrap .search-input { padding-left: 34px; min-height: 36px; font-size: 0.86rem; }
.filter-pills { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.filter-pill {
  padding: 5px 11px;
  min-height: 32px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border-strong);
  background: var(--p-white);
  color: var(--ink-secondary);
  font-family: inherit;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  transition: background var(--transition-fast), color var(--transition-fast), border-color var(--transition-fast);
}
.filter-pill:hover { background: var(--surface-chrome); color: var(--ink-primary); }
.filter-pill.is-active {
  background: var(--brand-primary);
  border-color: var(--brand-primary);
  color: var(--p-white);
}

/* Tables */
.table-wrap { width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; }
.patient-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.88rem;
}
.patient-table th, .patient-table td {
  text-align: left;
  padding: 11px 10px;
  border-bottom: 1px solid var(--border-subtle);
  vertical-align: top;
}
.patient-table th {
  color: var(--ink-secondary);
  font-weight: 700;
  font-size: 0.78rem;
  background: var(--surface-subtle);
  white-space: nowrap;
}
.patient-table tbody tr { transition: background var(--transition-fast); }
.patient-table tbody tr:hover { background: #f8fbfc; }
.patient-table tbody tr[hidden] { display: none; }
.vitals-line { font-variant-numeric: tabular-nums; font-weight: 700; color: var(--ink-primary); white-space: nowrap; }
.meta-note { color: var(--ink-secondary); font-size: 0.8rem; }
.row-actions { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.empty-state { color: var(--ink-secondary); padding: 24px 12px; text-align: center; }

/* Proportion Bars (District Analytics) */
.bar-track {
  display: flex;
  height: 10px;
  border-radius: var(--radius-pill);
  overflow: hidden;
  background: var(--surface-chrome);
  margin: 10px 0 8px;
}
.bar-seg-critical { background: var(--p-red-600); }
.bar-seg-high { background: var(--p-orange-600); }
.bar-seg-moderate { background: var(--p-amber-600); }
.bar-seg-low { background: var(--p-green-600); }
.bar-seg-visited { background: var(--brand-primary); }
.risk-legend {
  list-style: none;
  padding: 0;
  margin: 8px 0 0;
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
}
.risk-legend li { display: inline-flex; align-items: center; gap: 6px; font-size: 0.84rem; font-variant-numeric: tabular-nums; }
.progress-cell { display: flex; align-items: center; gap: 10px; min-width: 140px; }
.progress-mini { flex: 1; height: 8px; border-radius: var(--radius-pill); background: var(--surface-chrome); overflow: hidden; }
.progress-fill { height: 100%; background: var(--brand-primary); border-radius: var(--radius-pill); }

/* Patient Detail Dialog */
dialog.detail-dialog {
  width: min(560px, calc(100vw - 32px));
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  padding: 0;
  box-shadow: var(--shadow-md);
  color: var(--ink-primary);
  background: var(--p-white);
}
dialog.detail-dialog::backdrop { background: rgba(14, 34, 45, 0.45); }
.dialog-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border-subtle);
}
.dialog-head h2 { margin: 0; font-size: 1.125rem; }
.dialog-body { padding: 18px 20px; display: flex; flex-direction: column; gap: 14px; }
.detail-kv {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  background: var(--surface-subtle);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  padding: 12px;
}
.detail-kv dt { font-size: 0.76rem; color: var(--ink-secondary); font-weight: 700; }
.detail-kv dd { margin: 2px 0 0; font-weight: 700; font-variant-numeric: tabular-nums; }

/* Toast Feedback */
.toast {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 60;
  background: var(--ink-primary);
  color: var(--p-white);
  padding: 10px 16px;
  border-radius: var(--radius-md);
  font-size: 0.86rem;
  font-weight: 700;
  box-shadow: var(--shadow-md);
  opacity: 0;
  transform: translateY(8px);
  pointer-events: none;
  transition: opacity var(--transition-fast), transform var(--transition-fast);
}
.toast.is-visible { opacity: 1; transform: translateY(0); }

/* Public Landing & Login Surfaces */
.public-shell {
  max-width: 1140px;
  margin: 0 auto;
  padding: var(--space-6) var(--space-5);
}
.public-nav {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-4);
  padding-bottom: var(--space-5);
  margin-bottom: var(--space-6);
  border-bottom: 1px solid var(--border-subtle);
}
.public-hero {
  display: grid;
  gap: var(--space-5);
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 0.9fr);
  align-items: center;
  margin-bottom: var(--space-6);
}
.public-hero h1 {
  margin: 0 0 10px;
  font-size: 2rem;
  line-height: 1.18;
  letter-spacing: -0.025em;
  text-wrap: balance;
}
.public-hero p { margin: 0 0 16px; color: var(--ink-secondary); max-width: 62ch; font-size: 1rem; }
.hero-actions { display: flex; flex-wrap: wrap; gap: 10px; }
.role-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: var(--p-white);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  padding: var(--space-4);
}
.role-item {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 8px;
  border-radius: var(--radius-sm);
}
.role-icon-box {
  width: 34px;
  height: 34px;
  border-radius: var(--radius-sm);
  background: var(--brand-tint);
  color: var(--brand-primary);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.role-item strong { display: block; font-size: 0.9rem; }
.role-item span { display: block; font-size: 0.82rem; color: var(--ink-secondary); }

/* Login Split Layout */
.login-shell {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: var(--space-6) var(--space-4);
}
.login-layout {
  width: 100%;
  max-width: 880px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  background: var(--p-white);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  overflow: hidden;
  box-shadow: var(--shadow-md);
}
.login-aside {
  background: var(--surface-chrome);
  padding: var(--space-8) var(--space-6);
  border-right: 1px solid var(--border-subtle);
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}
.login-aside h1 { margin: 0; font-size: 1.5rem; letter-spacing: -0.02em; }
.login-aside p { margin: 6px 0 0; color: var(--ink-secondary); font-size: 0.9rem; }
.login-page {
  padding: var(--space-8) var(--space-6);
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
.login-page h2 { margin: 0; font-size: 1.25rem; }
.demo-notice {
  margin: 0;
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  background: var(--brand-tint);
  border: 1px solid var(--brand-tint-border);
  color: var(--brand-active);
  font-size: 0.84rem;
  line-height: 1.45;
}
.session-banner {
  padding: 12px;
  border-radius: var(--radius-sm);
  background: var(--surface-subtle);
  border: 1px solid var(--border-strong);
  font-size: 0.88rem;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.login-error {
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  background: var(--p-red-50);
  border: 1px solid var(--risk-critical-border);
  color: var(--risk-critical-ink);
  font-size: 0.86rem;
  font-weight: 700;
}
.login-form { display: flex; flex-direction: column; gap: 12px; }
.login-form label { font-weight: 700; font-size: 0.88rem; }
.login-form select {
  padding: 10px 12px;
  min-height: 44px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-sm);
  background: var(--p-white);
  font-family: inherit;
  font-size: 0.92rem;
}
.login-form button[type="submit"] {
  padding: 11px 16px;
  min-height: 44px;
  border: 0;
  border-radius: var(--radius-sm);
  background: var(--brand-primary);
  color: var(--p-white);
  font-family: inherit;
  font-size: 0.95rem;
  font-weight: 700;
  cursor: pointer;
}
.login-form button[type="submit"]:hover:not(:disabled) { background: var(--brand-hover); }
.quick-picks {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: var(--space-3);
  border-top: 1px solid var(--border-subtle);
}
.quick-pick-grid { display: flex; flex-wrap: wrap; gap: 6px; }

/* Referral Queue Component Styling (used on /) */
.queue-list, .referral-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 12px; }
.referral-item {
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  padding: 14px;
  background: var(--surface-subtle);
}
.referral-header { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 8px; }
.vitals-summary { display: flex; flex-wrap: wrap; gap: 14px; margin: 0 0 8px; font-size: 0.84rem; font-variant-numeric: tabular-nums; }
.vitals-summary div { display: flex; gap: 5px; }
.vitals-summary dt { color: var(--ink-secondary); font-weight: 700; }
.vitals-summary dd { margin: 0; }
.status-controls, .referral-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 8px; }
.status-btn {
  padding: 5px 11px;
  min-height: 32px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-sm);
  background: var(--p-white);
  color: var(--ink-primary);
  font-family: inherit;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
}
.status-btn.is-active { background: var(--brand-primary); border-color: var(--brand-primary); color: var(--p-white); }

/* Responsive Breakpoints */
@media (max-width: 960px) {
  .app-shell { grid-template-columns: 1fr; }
  .sidebar {
    position: static;
    height: auto;
    border-right: 0;
    border-bottom: 1px solid var(--border-subtle);
    padding: var(--space-4);
    gap: var(--space-3);
  }
  .sidebar-footer { margin-top: 0; flex-direction: row; align-items: center; justify-content: space-between; flex-wrap: wrap; }
  .workspace-main { padding: var(--space-5) var(--space-4); }
  .triage-grid, .public-hero, .login-layout { grid-template-columns: 1fr; }
  .login-aside { border-right: 0; border-bottom: 1px solid var(--border-subtle); padding: var(--space-5); }
  .login-page { padding: var(--space-5); }
}

@media (max-width: 720px) {
  .kpi-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
`;
