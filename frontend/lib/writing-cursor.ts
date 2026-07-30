/**
 * The cursor used by every handwriting and drawing surface.
 *
 * A drawn crosshair rather than the system `crosshair` keyword. The system one
 * is monochrome, and Windows tints it against a sample of the pixels
 * underneath. On a surface whose content changes as you write, that sample goes
 * stale: draw a dark stroke and the pointer turns white for a second or two,
 * which on white paper means it vanishes exactly while you are trying to write.
 * An image cursor has fixed colours and is never re-tinted.
 *
 * The dark core is deliberately not much thinner than the white halo. An
 * earlier hand-written version of this used a 3px white outline under a 1px
 * black line, which read as a white cross on white paper.
 *
 * The gap at the centre leaves the nib position unobscured, and the 12,12
 * hotspot puts the pointer exactly where the two lines would meet.
 */
const CROSSHAIR_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">` +
  `<g fill="none" stroke-linecap="round">` +
  `<path d="M12 2.5v6.5M12 15v6.5M2.5 12h6.5M15 12h6.5" stroke="#ffffff" stroke-width="3.5"/>` +
  `<path d="M12 2.5v6.5M12 15v6.5M2.5 12h6.5M15 12h6.5" stroke="#1a1a2e" stroke-width="1.5"/>` +
  `</g></svg>`;

/**
 * Ready to assign to a `cursor` style. Keep the `crosshair` fallback last so a
 * browser that rejects the image still gets a usable pointer.
 *
 * Set this inline rather than through a utility class, so the writing surface
 * has the right cursor on first paint instead of after the route's stylesheet
 * loads.
 */
export const WRITING_CURSOR =
  `url("data:image/svg+xml,${encodeURIComponent(CROSSHAIR_SVG)}") 12 12, crosshair`;
