// The cards' own CSS, on top of what ui-sdk gives its parts.
//
// WebKit misplaces some elements of an HTML-in-SVG image once the image is
// scaled, which is what a phone does to it: anything with `position`, `opacity`
// or `transform`. So nothing here uses them, and the parts of ui-sdk that are
// positioned are put back in the flow.

export const STYLES = `
.card {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  padding: 18px 20px 16px;
  border: 1px solid var(--edge);
  border-radius: 12px;
  background: var(--ui-background);
  color: var(--ui-foreground);
  font: 400 13px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif;
  --serif: "Card Figures", "Iowan Old Style", Charter, ui-serif, Georgia, "Times New Roman", serif;
  --mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;
}
.card * { box-sizing: border-box; margin: 0; padding: 0; }
b { font-weight: 600; }
i { display: block; font-style: normal; }
code { font: 400 0.92em var(--mono); }

[data-slot="meter"] { min-width: 0; }
[data-slot="meter-track"] { position: static; }
[data-slot="meter-indicator"] { position: static; height: 100%; }
[data-slot="avatar"] { position: static; }

.head { display: flex; flex: none; align-items: center; justify-content: space-between; gap: 12px; height: 12px; }
.kicker { font: 500 10.5px/12px var(--mono); letter-spacing: 0.08em; text-transform: uppercase; white-space: nowrap; color: var(--ui-muted-foreground); }
.note { font-size: 11px; line-height: 12px; white-space: nowrap; color: var(--ui-muted-foreground); }
.note b, .key b { color: var(--ui-foreground); }
.keys { display: flex; gap: 14px; }
.key { display: flex; align-items: center; gap: 5px; font-size: 11px; line-height: 12px; white-space: nowrap; color: var(--ui-muted-foreground); }
.key i { flex: none; width: 8px; height: 8px; border-radius: 2px; }
.figure { font: 400 46px/1 var(--serif); letter-spacing: -0.02em; font-variant-numeric: lining-nums; }
.public { background: var(--public); }
.private { background: var(--private); }
.months { display: flex; flex: none; margin-top: 5px; font: 400 9px/10px var(--mono); color: var(--ui-muted-foreground); }
.months span { flex-basis: 0; }

[data-slot="segmented-meter"] { display: flex; flex: none; gap: 2px; }
[data-slot="segmented-meter-segment"] { flex: var(--segmented-meter-value) 1 0px; min-width: 3px; border-radius: 3px; background: var(--segmented-meter-color, var(--ui-muted-foreground)); }
[data-slot="segmented-meter-segment"][data-empty] { display: none; }

[data-slot="column-chart-segment"][data-series="public"] { background: var(--public); }
[data-slot="column-chart-segment"][data-series="private"] { background: var(--private); }
[data-slot="column-chart-label"] { font-size: 11px; line-height: 12px; white-space: nowrap; }

[data-slot="heatmap-cell"][data-level="1"], [data-slot="streak-day"][data-level="1"] { background: var(--heat-1); }
[data-slot="heatmap-cell"][data-level="2"], [data-slot="streak-day"][data-level="2"] { background: var(--heat-2); }
[data-slot="heatmap-cell"][data-level="3"], [data-slot="streak-day"][data-level="3"] { background: var(--heat-3); }
[data-slot="heatmap-cell"][data-level="4"], [data-slot="streak-day"][data-level="4"] { background: var(--heat-4); }
[data-slot="heatmap-cell"][data-level="5"], [data-slot="streak-day"][data-level="5"] { background: var(--heat-5); }

.year .figure { margin-top: 14px; }
.split { height: 8px; margin-top: 12px; }
.split [data-slot="segmented-meter-segment"] { min-width: 5px; border-radius: 4px; }
.year .keys { margin-top: 9px; gap: 18px; }
.year [data-slot="separator"] { flex: none; margin: auto 0 11px; }
.tiles { display: flex; flex: none; justify-content: space-between; }
.tiles [data-slot="stat"] { display: flex; flex-direction: column; gap: 3px; white-space: nowrap; }
.tiles [data-slot="stat-value"] { font-size: 16px; line-height: 18px; }
.tiles [data-slot="stat-label"] { font-size: 11px; line-height: 12px; color: var(--ui-muted-foreground); }

.history [data-slot="column-chart"] { display: flex; flex: none; height: 115px; margin-top: auto; }
[data-slot="column-chart-axis"] { display: flex; flex-direction: column; justify-content: space-between; width: 32px; height: 114px; padding-right: 8px; text-align: right; font-size: 11px; color: var(--ui-muted-foreground); }
[data-slot="column-chart-tick"] { height: 0; line-height: 0; }
.history [data-slot="column-chart-plot"] { display: flex; flex: 1; border-bottom: 1px solid var(--ui-muted-foreground); background-image: linear-gradient(to bottom, var(--ui-border) 1px, transparent 1px); background-size: 100% calc(100% / var(--column-chart-steps)); }
.history [data-slot="column-chart-column"] { display: flex; flex: 1; flex-direction: column; align-items: center; justify-content: flex-end; min-width: 0; }
.history [data-slot="column-chart-segment"] { flex: none; width: 56%; min-width: 4px; max-width: 24px; height: var(--column-chart-size); min-height: 1px; }
.history [data-slot="column-chart-segment"]:first-of-type { border-radius: 4px 4px 0 0; }
.history [data-slot="column-chart-segment"]:not(:last-child) { min-height: 3px; border-bottom: 2px solid var(--ui-background); }
.history [data-slot="column-chart-label"] { margin-bottom: 2px; font-weight: 600; }
.years { display: flex; flex: none; margin: 6px 0 0 32px; }
.years span { display: flex; flex: 1 1 0; justify-content: center; min-width: 0; font-size: 11px; line-height: 12px; white-space: nowrap; color: var(--ui-muted-foreground); }

.heatmap [data-slot="heatmap"] { display: flex; flex: 1; flex-direction: column; min-height: 0; }
[data-slot="heatmap-grid"] { display: flex; flex: 1; flex-direction: column; justify-content: center; gap: 2px; min-height: 0; margin-top: 12px; }
[data-slot="heatmap-row"] { display: flex; flex: 1; align-items: stretch; gap: 1px; min-height: 3px; max-height: 10px; }
[data-slot="heatmap-header"] { flex: none; align-self: center; width: 30px; font: 400 9px/0 var(--mono); color: var(--ui-muted-foreground); }
[data-slot="heatmap-cell"] { flex: 1; border-radius: 1.5px; background: var(--ui-muted); }
[data-slot="heatmap-cell"][data-pending] { background: none; }
.heatmap .months { margin-left: 30px; }
[data-slot="heatmap-legend"] { gap: 2px; }
[data-slot="heatmap-legend"] [data-slot="heatmap-cell"] { flex: none; }
[data-slot="heatmap-legend"] [data-slot="heatmap-cell"]:first-of-type { margin-left: 3px; }
[data-slot="heatmap-legend"] [data-slot="heatmap-cell"]:last-of-type { margin-right: 3px; }

.skyline [data-slot="column-chart"] { display: flex; flex: 1; min-height: 0; margin-top: 16px; }
.skyline [data-slot="column-chart-plot"] { display: flex; flex: 1; align-items: flex-end; gap: 2px; border-bottom: 1px solid var(--ui-muted-foreground); }
.skyline [data-slot="column-chart-column"] { flex: 1; height: var(--column-chart-size); min-height: 1px; border-radius: 2px 2px 0 0; background: var(--heat-3); }
.skyline [data-slot="column-chart-column"][data-empty] { min-height: 0; }
.skyline [data-slot="column-chart-column"][data-highlighted] { background: var(--heat-5); }

.rhythm [data-slot="column-chart"] { display: flex; flex: 1; min-height: 0; margin-top: 12px; }
.rhythm [data-slot="column-chart-plot"] { display: flex; flex: 1; gap: 14px; border-bottom: 1px solid var(--ui-muted-foreground); }
.rhythm [data-slot="column-chart-column"] { display: flex; flex: 1; flex-direction: column; align-items: center; justify-content: flex-end; gap: 4px; }
.rhythm [data-slot="column-chart-segment"] { flex: none; width: 24px; height: var(--column-chart-size); min-height: 1px; border-radius: 4px 4px 0 0; background: var(--heat-3); }
.rhythm [data-highlighted] [data-slot="column-chart-segment"] { background: var(--heat-5); }
.rhythm [data-slot="column-chart-label"] { color: var(--ui-muted-foreground); }
.rhythm [data-highlighted] [data-slot="column-chart-label"] { font-weight: 600; color: var(--ui-foreground); }
.days { display: flex; flex: none; gap: 14px; margin-top: 6px; }
.days span { flex: 1; text-align: center; font-size: 11px; line-height: 12px; color: var(--ui-muted-foreground); }

.tally { display: flex; flex: 1; flex-wrap: wrap; align-content: space-between; margin-top: 16px; }
.tally [data-slot="stat"] { display: flex; flex-direction: column; width: 50%; }
.tally [data-slot="stat-label"] { font: 500 9.5px/10px var(--mono); letter-spacing: 0.08em; text-transform: uppercase; color: var(--ui-muted-foreground); }
.tally [data-slot="stat-value"] { display: flex; align-items: baseline; gap: 6px; margin-top: 6px; font: 400 28px/28px var(--serif); letter-spacing: -0.01em; font-variant-numeric: lining-nums; white-space: nowrap; }
.tally small { font: 400 11px/12px -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif; letter-spacing: 0; color: var(--ui-muted-foreground); }
.tally [data-slot="stat-note"] { display: flex; align-items: center; gap: 5px; margin-top: 5px; font-size: 11px; line-height: 12px; white-space: nowrap; color: var(--ui-muted-foreground); }
.tally [data-slot="meter"] { display: block; width: 120px; margin-top: 9px; }
.tally [data-slot="meter-track"] { height: 4px; border-radius: 2px; }
[data-slot="stat-change"] { display: flex; align-items: center; gap: 4px; font-weight: 600; color: var(--ui-foreground); }
[data-slot="stat-change"]::before { content: ""; display: block; width: 0; height: 0; border: 4px solid transparent; }
[data-slot="stat-change"][data-trend="up"]::before { border-top-width: 0; border-bottom: 6px solid currentColor; }
[data-slot="stat-change"][data-trend="down"]::before { border-bottom-width: 0; border-top: 6px solid currentColor; }
[data-slot="stat-change"][data-trend="flat"]::before { display: none; }

.ranks { display: flex; flex: 1; flex-direction: column; justify-content: space-between; min-height: 0; margin-top: 16px; }
.ranks [data-slot="meter"] { grid-template-columns: 132px 1fr 40px; align-items: center; gap: 10px; }
.ranks [data-slot="meter-label"] { overflow: hidden; font-size: 12px; font-weight: 500; line-height: 16px; white-space: nowrap; text-overflow: ellipsis; }
.ranks [data-slot="meter-track"] { grid-row: 1; grid-column: 2; height: 8px; border-radius: 0 4px 4px 0; background: none; }
.ranks [data-slot="meter-indicator"] { min-width: 2px; border-radius: 0 4px 4px 0; }
.ranks [data-slot="meter-value"] { grid-row: 1; grid-column: 3; text-align: right; font-size: 12px; font-weight: 600; line-height: 16px; color: var(--ui-foreground); }

.mix { height: 12px; margin-top: 16px; }
.shares { display: flex; flex: 1; flex-direction: column; justify-content: flex-start; gap: 8px; margin-top: 16px; }
.shares li { display: flex; align-items: center; gap: 8px; font-size: 12px; line-height: 16px; list-style: none; }
.shares i { flex: none; width: 10px; height: 10px; border-radius: 5px; background: var(--ui-muted-foreground); }
.shares span { flex: 1; font-weight: 500; }
.shares em { font-style: normal; color: var(--ui-muted-foreground); }
.shares b { width: 40px; text-align: right; }

[data-slot="treemap"] { display: flex; flex: 1; min-height: 0; margin-top: 14px; }
[data-slot="treemap-branch"] { display: flex; flex: var(--treemap-value) 1 0px; gap: 2px; min-width: 0; min-height: 0; }
[data-slot="treemap-branch"][data-orientation="vertical"] { flex-direction: column; }
[data-slot="treemap-leaf"] { display: flex; flex: var(--treemap-value) 1 0px; flex-direction: column; justify-content: space-between; min-width: 0; min-height: 0; padding: 5px 7px; overflow: hidden; border-radius: 4px; background: color-mix(in srgb, var(--heat-2) var(--treemap-share), var(--heat-1)); }
[data-slot="treemap-leaf"].bare { padding: 0; }
[data-slot="treemap-label"] { overflow: hidden; font-size: 11px; font-weight: 500; line-height: 13px; white-space: nowrap; text-overflow: ellipsis; }
[data-slot="treemap-value"] { font: 400 20px/20px var(--serif); font-variant-numeric: lining-nums; }

.streak [data-slot="streak"] { display: flex; flex: 1; flex-direction: column; min-height: 0; }
.streak .figure { display: flex; align-items: baseline; gap: 8px; margin-top: 14px; }
.streak .figure small { font: 400 12px/14px -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif; letter-spacing: 0; color: var(--ui-muted-foreground); }
.strip { display: flex; flex: 1; align-items: flex-end; gap: 3px; min-height: 0; margin-top: 14px; }
[data-slot="streak-day"] { flex: 1; height: 60%; border-radius: 3px; background: var(--ui-muted); }
[data-slot="streak-day"][data-current] { height: 100%; }
.ends { display: flex; flex: none; justify-content: space-between; margin-top: 6px; font: 400 9px/10px var(--mono); color: var(--ui-muted-foreground); }

.clock { display: flex; flex: 1; align-items: center; gap: 20px; min-height: 0; margin-top: 8px; }
[data-slot="dial"] { display: grid; flex: none; grid-template-columns: 12px 124px 12px; grid-template-rows: 12px 124px 12px; align-items: center; justify-items: center; --dial-track: var(--ui-muted); --dial-fill: var(--public); }
[data-slot="dial"] > [data-slot="dial-ring"] { grid-area: 2 / 2; width: 124px; height: 124px; }
[data-slot="dial-ring"] { display: flex; flex: 1; padding: 3.5px; border: 1.5px solid var(--ui-background); border-radius: 50%; background: var(--dial-arc, var(--dial-track)); background-clip: padding-box; }
[data-slot="dial-hole"] { display: flex; flex: 1; flex-direction: column; align-items: center; justify-content: center; gap: 2px; border: 1.5px solid var(--ui-background); border-radius: 50%; background: var(--ui-background); }
[data-slot="dial-hole"] b { font: 400 15px/15px var(--serif); font-variant-numeric: lining-nums; }
[data-slot="dial-hole"] span { font: 500 7px/8px var(--mono); letter-spacing: 0.08em; text-transform: uppercase; color: var(--ui-muted-foreground); }
[data-slot="dial-tick"] { font: 400 9px/10px var(--mono); color: var(--ui-muted-foreground); }
[data-slot="dial-tick"][data-side="top"] { grid-area: 1 / 2; }
[data-slot="dial-tick"][data-side="left"] { grid-area: 2 / 1; }
[data-slot="dial-tick"][data-side="right"] { grid-area: 2 / 3; }
[data-slot="dial-tick"][data-side="bottom"] { grid-area: 3 / 2; }
.dial [data-series="1"] { --dial-fill: var(--series-1); }
.dial [data-series="2"] { --dial-fill: var(--series-2); }
.dial [data-series="3"] { --dial-fill: var(--series-3); }
.dial [data-series="4"] { --dial-fill: var(--series-4); }
.dial [data-series="5"] { --dial-fill: var(--series-5); }
.dial [data-series="6"] { --dial-fill: var(--series-6); }
.dial [data-series="7"] { --dial-fill: var(--series-7); }
.dial [data-series] [data-slot="meter-indicator"] { background: var(--dial-fill); }
.dial .ranks { align-self: stretch; min-width: 0; margin: 0; padding: 8px 0; }
.dial .ranks [data-slot="meter"] { grid-template-columns: 116px 1fr 32px; gap: 6px; }
.dial .ranks [data-slot="meter-label"], .dial .ranks [data-slot="meter-value"] { font-size: 11px; line-height: 14px; }
.dial .ranks [data-slot="meter-track"] { height: 6px; }
.dial .ranks .rest [data-slot="meter-label"] { font-weight: 400; color: var(--ui-muted-foreground); }
.dial .ranks .rest [data-slot="meter-indicator"] { background: var(--ui-muted-foreground); }

[data-slot="waterfall"] { display: flex; flex: 1; flex-direction: column; justify-content: center; min-height: 0; margin-top: 12px; }
[data-slot="waterfall-row"] { display: flex; flex: 1; align-items: center; min-height: 0; max-height: 16px; }
[data-slot="waterfall-row-header"] { flex: none; width: 118px; padding-right: 10px; overflow: hidden; font: 400 9.5px/10px var(--mono); white-space: nowrap; text-overflow: ellipsis; }
[data-slot="waterfall-bar"] { display: flex; flex: 1; align-items: center; align-self: stretch; border-left: 1px solid var(--ui-border); }
[data-slot="waterfall-bar"]::before { content: ""; display: block; flex: none; width: var(--waterfall-size); min-width: 5px; height: 5px; margin-inline-start: var(--waterfall-start); border-radius: 2.5px; background: var(--public); }
.spans .months { margin-left: 118px; }

.row { flex-direction: row; align-items: center; gap: 14px; padding: 0 18px; }
.row [data-slot="avatar"] { width: 40px; height: 40px; border-radius: 8px; background: none; }
.row .text { display: flex; flex: 1; flex-direction: column; gap: 4px; min-width: 0; }
.row .name { display: flex; align-items: baseline; gap: 8px; font-size: 14px; line-height: 18px; white-space: nowrap; }
.row .name b { overflow: hidden; text-overflow: ellipsis; }
.row .name span { font-size: 11px; color: var(--ui-muted-foreground); }
.row p { overflow: hidden; font-size: 12px; line-height: 16px; white-space: nowrap; text-overflow: ellipsis; color: var(--ui-muted-foreground); }
.row .count { display: flex; flex: none; flex-direction: column; align-items: center; gap: 2px; min-width: 44px; }
.row .count b { font: 400 26px/26px var(--serif); font-variant-numeric: lining-nums; }
.row .count span { font: 500 9px/10px var(--mono); letter-spacing: 0.08em; text-transform: uppercase; color: var(--ui-muted-foreground); }

.repo { gap: 0; padding: 14px 18px 13px; }
.repo .name { display: flex; flex: none; align-items: baseline; justify-content: space-between; gap: 10px; font-size: 14px; line-height: 18px; white-space: nowrap; }
.repo .name b { overflow: hidden; text-overflow: ellipsis; }
.repo .name span { font-size: 11px; color: var(--ui-muted-foreground); }
.repo p { display: -webkit-box; margin-top: 5px; overflow: hidden; font-size: 12px; line-height: 16px; color: var(--ui-muted-foreground); -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.repo .meta { display: flex; flex: none; align-items: center; gap: 6px; margin-top: auto; font-size: 11px; line-height: 12px; white-space: nowrap; color: var(--ui-muted-foreground); }
.repo .meta > i { flex: none; width: 8px; height: 8px; border-radius: 4px; }
.repo .meta em { margin-left: auto; font-style: normal; }
[data-slot="sparkline"] { display: flex; flex: 1 1 0px; align-items: flex-end; min-width: 0; max-width: 106px; height: 14px; margin-left: auto; }
[data-slot="sparkline-point"] { flex: 1; height: var(--sparkline-size); min-height: 1px; background: var(--heat-3); }
[data-slot="sparkline-point"][data-empty] { height: 1px; background: var(--ui-border); }
[data-slot="sparkline-point"][data-peak] { background: var(--heat-5); }
.repo [data-slot="sparkline"] + em { margin-left: 2px; }
`;
