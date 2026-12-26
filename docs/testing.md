# Building and testing 0.1.0

Use a current Node.js installation. The HTML builder and core tests require only
Node.js built-ins. Browser tests use Playwright resolved by Node, for example
through an existing NODE_PATH. Install desktop browsers separately. No npm
dependencies are needed by the application. The extension folder loads as-is.

## Rebuild and run

From the project root, run the following commands.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs LXPatternGlimpse.html chrome
node tests/browser.cjs LXPatternGlimpse.html msedge
node tests/extension.cjs extension chrome
node tests/extension.cjs extension msedge
```

The builder accepts a different output path as its first argument. The browser
tests accept an absolute path to a downloaded HTML file. For the extension suite,
pass the extracted folder containing manifest.json. Use an existing empty folder
as the optional LX_CAPTURE_DIR to capture the three standalone UI states.

The PNG files are included. To regenerate them after editing icon.svg, run
`node icons.cjs` in a development environment with sharp available.
The standalone file embeds the SVG directly.

## Coverage

- Core tests verify identifier boundaries, case, variable-length patterns, Unicode
  code points, exact numeric runs, malformed input, truncation, UTF-16 offsets,
  repeated file names and language fallback.
- Standalone tests use an offline browser context with a Chinese browser locale.
  They verify first launch in English, both languages, selection and cursor
  retention, reload and a new page, invalid preferences, unavailable storage,
  keyboard navigation, all modes, errors, literal markup, file switching,
  actual downloaded JSON and widths of 960, 1280 and 1440 CSS pixels.
- The unpacked extension runs in a fresh temporary browser profile. The tests
  use the browser's experimental DevTools Extensions commands over Playwright's
  pipe to load the real package and trigger the toolbar action. This requires a
  browser that supports Extensions.loadUnpacked and Extensions.triggerAction.
  No debugging port or everyday user profile is used. Browser test flags are
  confined to this process. All fixture URLs are intercepted locally offline.
- Tests inspect the actual popup and highlight registry on two separate tabs.
  They cover inline splits, block boundaries, forms, editable and hidden text,
  excluded frames, all four patterns, forward and reverse wrap, re-opening,
  text mutation, switching to an editor, a scrollable code block, preservation
  of existing highlights, close cleanup, excessive text and node counts, a
  protected browser page and language storage failure.

## Recorded environment

Windows 11, Node.js 24.22.3, Playwright 1.62.1 and sharp 0.35.5.
The offline workspace and unpacked extension were exercised in desktop
Chrome 158.0.8127.108 and Edge 159.0.4402.78 using headless automation.
Manual developer-mode setup, assistive technology and macOS hardware were
not tested. The popup is a separate interface from the standalone preview.

## Check release files

Check the three SHA-256 values against SHA256SUMS.txt before extracting.
The extension ZIP must have manifest.json at its root. Its files should match
the extension folder in the source archive. Extract the source to a fresh
directory, rebuild the standalone HTML and compare its bytes to the download.
Run the commands above against those files. Use the release source tree only
for development and the extracted extension directory for local loading.
