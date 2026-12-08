// The "Off the grid" mark: a 3×3 grid of squares with one stepping out of it.
// Drawn in currentColor. `large` adds the dashed outline where the square used
// to be, which only reads at bigger sizes.
const NS = "http://www.w3.org/2000/svg";
const CELLS = [[8, 8], [26, 8], [8, 26], [26, 26], [44, 26], [8, 44], [26, 44], [44, 44]];

function svgEl(tag, attrs) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

export function logoMark({ size = 18, large = false } = {}) {
  const svg = svgEl("svg", { viewBox: "0 -8 76 80", width: size, height: Math.round(size * 80 / 76),
    fill: "currentColor", "aria-hidden": "true", focusable: "false" });
  for (const [x, y] of CELLS) svg.append(svgEl("rect", { x, y, width: 14, height: 14, rx: 3 }));
  if (large) {
    svg.append(svgEl("rect", { x: 44.75, y: 8.75, width: 12.5, height: 12.5, rx: 3, fill: "none",
      stroke: "currentColor", "stroke-width": 1.5, "stroke-dasharray": "3 2.5", opacity: 0.5 }));
  }
  svg.append(svgEl("rect", { x: 55, y: -5, width: 14, height: 14, rx: 3, transform: "rotate(20 62 2)" }));
  return svg;
}
