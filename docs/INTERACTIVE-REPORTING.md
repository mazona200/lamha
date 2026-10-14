# Interactive reporting update — 14 October 2026

## Included

- Click any tracked KPI card or secondary metric to open a performance explorer.
- Switch metrics and compare current and previous period totals.
- Explore source and campaign breakdowns; agency users can also open client dashboards.
- Click a source to filter the campaign breakdown to that source.
- Select two to four campaigns for a side-by-side comparison. Selections persist across table pagination and search; remove individual selections or clear them all.
- Click a chart day or drag across dates to inspect aggregated performance and existing notes. Select dates using arrow keys, Enter, or Shift + arrows; Escape clears the selection.
- Open campaigns for selected dates while retaining client and source filters.
- Arabic labels, RTL-compatible spacing, keyboard controls, native modal focus management, and responsive layouts.

## Data and deployment

This update uses the existing authenticated report queries and their workspace/client scope. No database migration, additional API permissions, environment variables, or package changes are required.

Campaign queries retain the existing 500-row limit. The explorer explicitly indicates when this limit may apply. Narrow the dashboard filters to investigate additional campaigns. Cost per result, ROAS, and CTR for selected dates are calculated from totals rather than averages of daily ratios. Campaign comparisons preserve each client's configured result definition; the interface states this.

Deploy the source to the existing Vercel project with its existing environment variables and integrations. This archive contains source only, without credentials, dependencies, or build output.

## Verification completed

- TypeScript: `npx tsc --noEmit` passed.
- Production build: `npm run build` passed. An initial Google Fonts fetch failed; an unchanged retry succeeded.
- Component interaction tests in a simulated DOM passed: metric modal, source drill-down, nested comparison close, two-to-four selection rules, clear selection, selection across pagination, keyboard date selection, pointer date-range selection, filter-preserving navigation, and Arabic labels.
- Metric checks passed for weighted ratios, zero denominators, and reversed date ranges.

Live authenticated data and browser visual QA were not available in this environment. Vercel publication requires the user's connected Vercel account; no deployment was made during preparation of this archive.
