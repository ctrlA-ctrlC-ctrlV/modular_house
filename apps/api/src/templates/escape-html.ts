/**
 * HTML Escaping for Email Templates
 * =============================================================================
 *
 * PURPOSE:
 * Single escaping helper shared by every email that inserts dynamic text into
 * HTML. Customer input must pass through this function so that any markup it
 * contains is displayed as plain text rather than interpreted by the email
 * client.
 *
 * USAGE:
 * Escape a value before adding markup to it. Converting line breaks to <br>
 * first would cause the generated tags to be escaped as well.
 *
 * =============================================================================
 */

/**
 * Escapes the five characters that are significant in HTML markup. The result
 * is safe in element content and in quoted attribute values.
 *
 * @param text - Raw string potentially containing HTML-special characters.
 * @returns Escaped string safe for insertion into HTML.
 */
export function escapeHtml(text: string): string {
  // The ampersand is replaced first so that the entities produced by the
  // later replacements are not escaped a second time.
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
