/** Where a link inside a Learn doc goes. Pack docs use the web app's hash routes. */
export type DocLink =
  | { kind: 'section'; code: string; section: string }
  | { kind: 'mock'; code: string; exam: string }
  | { kind: 'external'; url: string }
  | { kind: 'none' }

/**
 * `#/learn/<id>` and `#/c/<CODE>/docs/<id>` open a section (of this or another course),
 * `#/mocks/<id>` opens a mock exam, http(s) and mailto links leave the app. In-page anchors and
 * anything else do nothing.
 */
export function parseDocLink(href: string, code: string): DocLink {
  const h = href.trim()
  if (/^(https?:|mailto:)/i.test(h)) return { kind: 'external', url: h }
  let m = h.match(/^#\/learn\/([a-z0-9][a-z0-9-]*)/)
  if (m?.[1]) return { kind: 'section', code, section: m[1] }
  m = h.match(/^#\/c\/([A-Z]{2,4}[0-9]{3,4})\/docs\/([a-z0-9][a-z0-9-]*)/)
  if (m?.[1] && m[2]) return { kind: 'section', code: m[1], section: m[2] }
  m = h.match(/^#\/(?:c\/([A-Z]{2,4}[0-9]{3,4})\/)?mocks\/([a-z0-9][a-z0-9-]*)/)
  if (m?.[2]) return { kind: 'mock', code: m[1] ?? code, exam: m[2] }
  return { kind: 'none' }
}
