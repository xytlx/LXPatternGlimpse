# Rights and privacy

The MIT license in [LICENSE](LICENSE) applies to the application, tests, documentation,
sample dispatch log, maritime illustration, icon and preview. The PNG icons are
rasterizations of the original [SVG](icon.svg). The preview shows the offline
workspace with fictional data. System fonts are used without redistribution.

All application logic is local. The HTML and extension contain no third-party runtime
libraries, fonts, remote scripts, analytics or external services. Node.js, Playwright,
sharp and browser binaries are development or testing tools and are not bundled.
Names of browsers and other software identify compatibility only. No vendor endorsement
is claimed.

The extension requests temporary access to the active tab and script injection
following a toolbar action. Only the top document is targeted. Matching runs in the
isolated page world. The popup receives counts, status and limit information.
Closing the popup removes the search ranges. A page can observe visual effects such
as scrolling and highlight ranges. Avoid using search on sensitive pages.

The offline workspace processes chosen files and pasted text in memory. Its JSON
export contains search settings, source names, exact matches and positions. Review
the file before sharing it. Content you supply stays subject to its own rights.
Only your explicit language choice is written to local storage when available.

This is independent software. The unpacked extension folder is provided for review
and local development with trusted code. Follow your browser's distribution rules
and organization policies. No store listing, signed installer or automatic updates
are supplied.
