/**
 * Shared look of every Gimme email (the password reset email was the original; all others reuse it):
 * brand look of the favicon (charcoal tile, cream gift box, gold ribbon), dark by design.
 * Gmail's apps recolour LIGHT emails in dark mode (often badly) but leave dark ones alone, so a dark email
 * looks the same in Gmail's light and dark themes. A gold button stays readable in both.
 * Email HTML rules: table layout, inline styles only, web-safe font fallbacks, no external images
 * (the gift icon is built from coloured table cells so it shows in every client, including Gmail),
 * a "bulletproof" table button, and a plain-text version for clients that don't show HTML.
 * Fonts: Onest + Yeseva One like the app; both cover Cyrillic (nicknames and wish names often are).
 */

export const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

/** Favicon palette */
export const c = {
  charcoal: '#1c1b19',
  gold: '#c9a25f',
  cream: '#f3ede1',
  beige: '#e3d8c4',
  page: '#141311',
  card: '#1c1b19',
  header: '#242320',
  text: '#f3ede1',
  muted: '#b3aa98',
  line: '#3a3833',
}

export const sans = `'Onest', 'Segoe UI', Helvetica, Arial, sans-serif`
export const serif = `'Yeseva One', Georgia, 'Times New Roman', serif`

/** The favicon gift (bow dot, lid, box, ribbon) as table cells on a charcoal tile */
const giftIcon = `
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="56" height="56" style="background:${c.charcoal};border-radius:12px;border:1px solid #3a3833;">
  <tr>
    <td align="center" valign="middle">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
        <tr>
          <td colspan="2" style="font-size:0;line-height:0;">&nbsp;</td>
          <td align="center" style="font-size:0;line-height:0;padding-bottom:1px;"><div style="width:6px;height:6px;border-radius:3px;background:${c.gold};margin:0 auto;"></div></td>
          <td colspan="2" style="font-size:0;line-height:0;">&nbsp;</td>
        </tr>
        <tr>
          <td colspan="2" width="15" height="8" style="background:${c.cream};border-radius:2px 0 0 2px;font-size:0;line-height:0;">&nbsp;</td>
          <td width="5" height="8" style="background:${c.gold};font-size:0;line-height:0;">&nbsp;</td>
          <td colspan="2" width="15" height="8" style="background:${c.cream};border-radius:0 2px 2px 0;font-size:0;line-height:0;">&nbsp;</td>
        </tr>
        <tr>
          <td width="3" height="14" style="font-size:0;line-height:0;">&nbsp;</td>
          <td width="12" height="14" style="background:${c.beige};border-radius:0 0 0 2px;font-size:0;line-height:0;">&nbsp;</td>
          <td width="5" height="14" style="background:${c.gold};font-size:0;line-height:0;">&nbsp;</td>
          <td width="12" height="14" style="background:${c.beige};border-radius:0 0 2px 0;font-size:0;line-height:0;">&nbsp;</td>
          <td width="3" height="14" style="font-size:0;line-height:0;">&nbsp;</td>
        </tr>
      </table>
    </td>
  </tr>
</table>`

type LayoutInput = {
  /** <html lang> */
  language: string
  /** "wishlists made simple" in the email's language */
  tagline: string
  /** Plain text, also the <title> */
  subject: string
  /** Preview text shown next to the subject in the inbox (plain text) */
  preview: string
  /** Big serif line at the top of the card (HTML) */
  heading: string
  /** Paragraph(s) under the heading (HTML) */
  intro: string
  /** Optional block between the intro and the button, e.g. a list of wish names (HTML) */
  details?: string
  /** The one gold button */
  button?: { label: string, href: string }
  /** Small muted line under the button (HTML) */
  note?: string
  /** Under the card (HTML) */
  footer: string
}

/**
 * Phone layout for both email looks. Inline styles are the desktop/tablet design (max 520px wide);
 * below 480px these classes tighten padding and shrink headings. Clients without <style> support
 * simply keep the inline (still fluid) layout.
 */
export const responsiveCss = `<style>
  @media only screen and (max-width: 480px) {
    .m-outer { padding: 16px 10px !important; }
    .m-body { padding: 26px 18px 24px !important; }
    .m-head { padding: 22px 18px 18px !important; }
    .m-h1 { font-size: 22px !important; }
    .m-h1-script { font-size: 28px !important; }
    .m-intro { font-size: 15px !important; padding-bottom: 20px !important; }
    .m-btn { display: block !important; padding: 14px 18px !important; }
    .m-btn-wrap { width: 100% !important; }
    .m-card { padding: 14px !important; }
  }
</style>`

export function renderEmail({ language, tagline, subject, preview, heading, intro, details, button, note, footer }: LayoutInput): string {
  const row = (content: string, style: string, className = '') => `
                <tr>
                  <td align="center"${className ? ` class="${className}"` : ''} style="${style}">
                    ${content}
                  </td>
                </tr>`

  const buttonHtml = button
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td align="center" bgcolor="${c.gold}" style="border-radius:10px;">
                          <a href="${escapeHtml(button.href)}" target="_blank" style="display:inline-block;padding:14px 30px;font-family:${sans};font-size:16px;font-weight:700;color:${c.charcoal};text-decoration:none;border-radius:10px;">
                            ${escapeHtml(button.label)}
                          </a>
                        </td>
                      </tr>
                    </table>`
    : ''

  return `<!doctype html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${escapeHtml(subject)}</title>
<!-- Loaded by clients that allow web fonts (Apple Mail, iOS); others (e.g. Gmail) use the fallbacks -->
<link href="https://fonts.googleapis.com/css2?family=Onest:wght@400;700&family=Yeseva+One&display=swap" rel="stylesheet">
${responsiveCss}
</head>
<body style="margin:0;padding:0;background:${c.page};">
  <!-- preview text shown next to the subject in the inbox -->
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preview)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${c.page};">
    <tr>
      <td align="center" class="m-outer" style="padding:32px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;border-radius:18px;overflow:hidden;border:1px solid ${c.line};box-shadow:0 14px 34px -18px rgba(28,27,25,0.45);">

          <!-- dark header with the gift icon -->
          <tr>
            <td align="center" class="m-head" style="background:${c.header};padding:28px 24px 24px;border-bottom:1px solid ${c.line};">
              ${giftIcon}
              <div style="font-family:${serif};font-size:28px;line-height:1.2;color:${c.cream};padding-top:12px;">Gimme!</div>
              <div style="width:36px;height:2px;background:${c.gold};margin:12px auto 0;font-size:0;line-height:0;">&nbsp;</div>
            </td>
          </tr>

          <!-- body -->
          <tr>
            <td class="m-body" style="background:${c.card};padding:36px 32px 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${
                row(heading, `font-family:${serif};font-size:26px;line-height:1.25;color:${c.text};padding:0 0 12px;`, 'm-h1')
              }${
                row(intro, `font-family:${sans};font-size:16px;line-height:1.6;color:${c.text};padding:0 0 28px;`, 'm-intro')
              }${
                details ? row(details, 'padding:0 0 28px;') : ''
              }${
                button ? row(buttonHtml, 'padding:0 0 24px;') : ''
              }${
                note ? row(note, `font-family:${sans};font-size:14px;line-height:1.5;color:${c.muted};padding:0;`) : ''
              }
              </table>
            </td>
          </tr>
        </table>

        <!-- footer -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;">
          <tr>
            <td align="center" style="padding:24px 16px 0;font-family:${sans};font-size:13px;line-height:1.6;color:${c.muted};">
              ${footer}
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:12px 16px 0;font-family:${serif};font-size:14px;color:${c.cream};">
              Gimme <span style="color:${c.gold};">&middot;</span> <span style="font-family:${sans};font-size:12px;color:${c.muted};">${escapeHtml(tagline)}</span>
            </td>
          </tr>
        </table>

      </td>
    </tr>
  </table>
</body>
</html>`
}

/** Plain-text version: lines joined, with the sign-off every email ends with */
export const plainText = (lines: string[], tagline: string) => [...lines, '', `— Gimme, ${tagline}`].join('\n')
