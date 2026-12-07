import { icon } from "./icons.js";
import { densityOf } from "./grade.js";

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Product image, or an emoji in a tinted tile when there is none. */
export function thumb(product, band, size = "md") {
  if (product.image) {
    return `<div class="thumb thumb-${size}"><img src="${esc(product.image)}" alt="" loading="lazy"></div>`;
  }
  return `<div class="thumb thumb-${size}" style="background:${band.tint}"><span>${product.emoji || "🥫"}</span></div>`;
}

export function scoreBadge(ev) {
  const b = ev.band;
  return `<div class="badge" style="background:${b.tint};color:${b.ink}">
    <i class="dot" style="background:${b.color}"></i>${ev.score == null ? "?" : ev.score}<small>/100</small>
  </div>`;
}

/** A tappable product row, used on home, history, search and top picks. */
export function productRow(ev, { rank, sub } = {}) {
  const p = ev.product;
  const density = densityOf(p);
  const densityNote = density ? `<span class="prow-density">· ${density.pct}% cal from protein</span>` : "";
  const medal = rank ? `<div class="rank rank-${rank <= 3 ? rank : "n"}">${rank}</div>` : "";
  return `<button type="button" class="prow" data-pid="${esc(p.id)}">
    ${medal}
    ${thumb(p, ev.band)}
    <div class="prow-txt">
      <div class="prow-name">${esc(p.name || "Unnamed product")}</div>
      <div class="prow-sub">${esc(sub ?? p.brand ?? "")}</div>
      <div class="prow-label" style="color:${ev.band.ink}"><i class="dot" style="background:${ev.band.color}"></i>${ev.band.label}${densityNote}</div>
    </div>
    ${scoreBadge(ev)}
  </button>`;
}

/**
 * Circular gauge, 0 to 100. The pale arc behind the main arc is the honest
 * range: the score under each blend assumption the engine tries.
 */
export function ring({ value, color, range, suffix = "/100", size = 120 }) {
  const r = 56, c = 2 * Math.PI * r;
  const v = value ?? 0;
  const [lo, hi] = range || [v, v];
  const rangeArc = hi > lo
    ? `<circle cx="70" cy="70" r="${r}" fill="none" stroke="${color}" stroke-opacity=".25" stroke-width="12"
         stroke-dasharray="${(c * (hi - lo)) / 100} ${c}" stroke-dashoffset="${(-c * lo) / 100}" stroke-linecap="round"/>`
    : "";
  return `<div class="ring" style="width:${size}px;height:${size}px">
    <svg viewBox="0 0 140 140" width="${size}" height="${size}">
      <g transform="rotate(-90 70 70)">
        <circle cx="70" cy="70" r="${r}" fill="none" stroke="#EEF1F4" stroke-width="12"/>
        ${rangeArc}
        <circle class="ring-arc" cx="70" cy="70" r="${r}" fill="none" stroke="${color}" stroke-width="12"
          stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c}" data-target="${c * (1 - v / 100)}"/>
      </g>
    </svg>
    <div class="ring-num">
      <b data-count="${value ?? ""}">${value == null ? "?" : 0}</b>
      <span>${suffix}</span>
    </div>
  </div>`;
}

export const emptyState = (ico, title, body) => `
  <div class="empty">
    <div class="empty-ico">${icon(ico, 30)}</div>
    <b>${title}</b>
    <p>${body}</p>
  </div>`;
