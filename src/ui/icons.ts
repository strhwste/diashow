// diashow — crisp 1970s international DIN / Braun / Leitz hardware pictograms.
// Designed to look like embossed / indented molded symbols on bakelite & anodized aluminum keys.

export const ICONS = {
  prev: `<svg viewBox="0 0 24 24" class="hw-ico" aria-hidden="true"><path d="M16 5L7 12L16 19Z" fill="currentColor"/></svg>`,
  next: `<svg viewBox="0 0 24 24" class="hw-ico" aria-hidden="true"><path d="M8 5L17 12L8 19Z" fill="currentColor"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" class="hw-ico" aria-hidden="true"><rect x="6" y="5" width="4" height="14" fill="currentColor"/><rect x="14" y="5" width="4" height="14" fill="currentColor"/></svg>`,
  play: `<svg viewBox="0 0 24 24" class="hw-ico" aria-hidden="true"><path d="M7 5L19 12L7 19Z" fill="currentColor"/></svg>`,
  lamp: `<svg viewBox="0 0 24 24" class="hw-ico" aria-hidden="true"><circle cx="12" cy="12" r="4.5" stroke="currentColor" stroke-width="2" fill="none"/><path d="M12 2V5M12 19V22M2 12H5M19 12H22M4.9 4.9L7 7M17 17L19.1 19.1M19.1 4.9L17 7M7 17L4.9 19.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"/></svg>`,
  soundOn: `<svg viewBox="0 0 24 24" class="hw-ico" aria-hidden="true"><path d="M4 9H8L13 5V19L8 15H4Z" fill="currentColor"/><path d="M16.5 8.5C18 10 18 14 16.5 15.5M19 6C21.5 9 21.5 15 19 18" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>`,
  soundOff: `<svg viewBox="0 0 24 24" class="hw-ico" aria-hidden="true"><path d="M4 9H8L13 5V19L8 15H4Z" fill="currentColor"/><path d="M16 9L21 15M21 9L16 15" stroke="currentColor" stroke-width="2"/></svg>`,
  tray: `<svg viewBox="0 0 24 24" class="hw-ico" aria-hidden="true"><rect x="3" y="6" width="18" height="12" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M7 6V18M11 6V18M15 6V18M19 6V18" stroke="currentColor" stroke-width="1.4"/></svg>`,
  random: `<svg viewBox="0 0 24 24" class="hw-ico" aria-hidden="true"><path d="M4 7H9L15 17H20M4 17H9L15 7H20" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M17 4L20 7L17 10M17 14L20 17L17 20" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>`,
  remote: `<svg viewBox="0 0 24 24" class="hw-ico" aria-hidden="true"><rect x="7" y="3" width="10" height="15" rx="1.5" stroke="currentColor" stroke-width="1.8" fill="none"/><circle cx="12" cy="8.5" r="2" fill="currentColor"/><rect x="10" y="13" width="4" height="2" fill="currentColor"/><path d="M12 18V22" stroke="currentColor" stroke-width="1.8"/></svg>`,
  sliders: `<svg viewBox="0 0 24 24" class="hw-ico" aria-hidden="true"><path d="M4 7H20M4 12H20M4 17H20" stroke="currentColor" stroke-width="1.6"/><rect x="7" y="4.5" width="3.5" height="5" fill="currentColor"/><rect x="14" y="9.5" width="3.5" height="5" fill="currentColor"/><rect x="9" y="14.5" width="3.5" height="5" fill="currentColor"/></svg>`,
  fullscreen: `<svg viewBox="0 0 24 24" class="hw-ico" aria-hidden="true"><path d="M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15" stroke="currentColor" stroke-width="2" fill="none"/></svg>`,
  focus: `<svg viewBox="0 0 24 24" class="hw-ico" aria-hidden="true"><circle cx="12" cy="12" r="7" stroke="currentColor" stroke-width="1.8" fill="none"/><circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M12 2V5M12 19V22M2 12H5M19 12H22" stroke="currentColor" stroke-width="1.6"/></svg>`,
  rotate: `<svg viewBox="0 0 24 24" class="hw-ico" aria-hidden="true"><path d="M4 12A8 8 0 1 1 7.5 18.5" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M4 7V12H9" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>`,
  cast: `<svg viewBox="0 0 24 24" class="hw-ico" aria-hidden="true"><path d="M3 7V5H21V19H14" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M3 16A3 3 0 0 1 6 19M3 12A7 7 0 0 1 10 19" stroke="currentColor" stroke-width="1.8" fill="none"/><circle cx="3.5" cy="18.5" r="1.2" fill="currentColor"/></svg>`,
  auto: `<svg viewBox="0 0 24 24" class="hw-ico" aria-hidden="true"><path d="M4 12A8 8 0 0 1 18.5 7.5M20 12A8 8 0 0 1 5.5 16.5" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M16 4.5L19 7.5L15.5 9M8 19.5L5 16.5L8.5 15" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>`
} as const

/**
 * Format slide counter as `000 / 000` (expanding to 4 digits only at >= 1000).
 */
export function formatSlideCounter(current: number, total: number): string {
  const safeTotal = Math.max(0, Math.floor(total))
  const safeCurrent = safeTotal > 0 ? Math.max(1, Math.floor(current)) : 0
  const digits = safeTotal >= 1000 || safeCurrent >= 1000 ? 4 : 3
  return `${String(safeCurrent).padStart(digits, '0')} / ${String(safeTotal).padStart(digits, '0')}`
}

/**
 * Render an authentic 1970s Nixie tube counter (`000 / 000`, 4 digits at >= 1000)
 * using CSS pseudo-elements for the faint unlit ghost cathode numerals (no extra DOM text!).
 */
export function renderNixieCounter(current: number, total: number): string {
  const safeTotal = Math.max(0, Math.floor(total))
  const safeCurrent = safeTotal > 0 ? Math.max(1, Math.floor(current)) : 0
  const digits = safeTotal >= 1000 || safeCurrent >= 1000 ? 4 : 3
  const curStr = String(safeCurrent).padStart(digits, '0')
  const totStr = String(safeTotal).padStart(digits, '0')

  const renderGroup = (str: string) =>
    str
      .split('')
      .map((ch) => `<span class="nixie-cell"><span class="nixie-lit">${ch}</span></span>`)
      .join('')

  return `<span class="nixie-group">${renderGroup(curStr)}</span><span class="nixie-sep">/</span><span class="nixie-group">${renderGroup(totStr)}</span>`
}
