// Commentator: one line per lap, plus event lines. The race owns the current
// line and its timer; this module only formats what the HUD shows.

import { DIALOG } from './config.js';

/** The line to show for a lap number (1-based). */
export function lapLine(lap) {
  return DIALOG.lap[Math.min(lap, DIALOG.lap.length) - 1] ?? DIALOG.lap[0];
}

export { DIALOG };
