/** The site a link points at, as networks print it: `embercoffee.com` for
 * `https://www.embercoffee.com/menu`. Undefined when `url` isn't a URL. */
export function linkDomain(url: string): string | undefined {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return undefined;
  }
}
