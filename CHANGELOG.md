# Release notes

## 0.1.0

First release of LXPatternGlimpse.

- Look up prefixes, suffixes, exact digit counts and wildcard patterns in the active page using an unpacked Manifest V3 extension for local development.
- Search pasted text or up to 20 local text files in the standalone HTML workspace. Inspect matches in context and download JSON with file names and positions.
- Switch between English and Simplified Chinese while keeping the active search.

Open **LXPatternGlimpse.html** for the offline workspace. For trusted local
extension testing, extract **LXPatternGlimpse-Extension.zip** and follow the
[setup guide](README.md#search-the-current-browser-tab). The extension requires
developer mode. **LXPatternGlimpse-Source.zip** contains the sources and tests.
Use **SHA256SUMS.txt** to check the files.

Only the first 1,000 results are shown. The extension skips forms, editing areas,
frames and restricted pages. Dynamic pages may need another search.
