const FONT_FILE = /\.(woff2?|ttf|otf|eot)$/i;

/**
 * `build.assetsInlineLimit`: font files always stay separate files, so the Content Security
 * Policy can keep `font-src 'self'` without `data:`. Other assets use Vite's default limit.
 */
export function inlineAssetsExceptFonts(filePath: string): false | undefined {
  return FONT_FILE.test(filePath) ? false : undefined;
}
