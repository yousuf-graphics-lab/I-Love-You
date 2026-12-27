/**
 * ─────────────────────────────────────────────────────────────────────
 *  CONFIG — every piece of copy, timing and asset you'd want to swap.
 * ─────────────────────────────────────────────────────────────────────
 */

/**
 * Portrait that the text cloud resolves into.
 * Put your image in /public and point this at it. Use a photo of someone
 * who has agreed to be shown. The default is a fictional placeholder.
 */
export const PORTRAIT_SRC = '/portrait.jpg';
export const PORTRAIT_ALT = 'Portrait';

/** Opening sequence copy. */
export const INTRO_LINES = ['before 2026 ends,', 'he sent me this'] as const;
export const INTRO_TITLE = 'I love you';
export const INTRO_SUBTITLE = 'he wrote “I love you” in 60 languages and it turned into me';

/** Overlay that appears once the portrait is clear. */
export const OVERLAY_TEXT = 'until it became you';

/** Code panel + counter. */
export const CODE_FILE = 'for-her.ts';
export const CODE_LINES = [
  "type('I love you')",
  'const words = inEveryLanguage(60)',
  'camera.pullOut({ slowly: true })',
  'words.turnInto(herPhoto)',
  'touch(eyes, smile, pearl).glow()',
  'send(herLink)',
] as const;
export const COUNTER_START = 14442;

/** Final call to action. */
export const CREATE_URL = 'https://github.com/yousuf-graphics-lab/I-Love-You'; // where "Create yours" links to
export const SHARE_TITLE = 'I love you, in 60 languages';

/**
 * Timeline.
 * introEndMs: ms after page load when the intro hands off to the stage.
 * everything else: seconds / ms after the stage starts.
 */
export const TIMING = {
  introEndMs: 7600,
  typingDelayMs: 900,
  portraitRevealS: 11.4, // when the photo fades in and the cloud fades out
  overlayAtMs: 12000,
  ctaAtMs: 17000,
  labelsStopAtMs: 13000,
} as const;
