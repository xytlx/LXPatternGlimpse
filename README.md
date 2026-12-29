# LXPatternGlimpse

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Find words, identifiers and digit sequences with four simple patterns. Use the
toolbar popup on the current web page, or practice and search local text in a
standalone offline file.

[Read the Simplified Chinese guide](README.zh-CN.md) · [Tests and rebuild](docs/testing.md) · [Privacy and rights](RIGHTS.md)

![Offline search for vessel codes in a fictional harbor dispatch log](docs/preview.png)

## Start with the offline workspace

1. Double-click **LXPatternGlimpse.html** in a recent desktop Chrome or Edge browser. No server or account is needed.
2. The sample opens with five matches for `HX-4??`. Select a match or use the arrows. **Sample text** restores the example at any time.
3. Choose **Paste text** or **Open files** to replace the preview. Select one or several UTF-8 files together. Enter a pattern, choose **Find matches**, then **Export JSON** for a local copy of the results.

Both interfaces start in English. Use **English** or **简体中文** in the top bar.
Each interface remembers its own choice locally when storage is available.
Language switching keeps the query and current match. A sample passage can stay
in its previous language to preserve a match. Your own text is never translated.

## Search the current browser tab

The extension is a separate Manifest V3 source package for trusted local
development. It requires manual unpacked loading. It has no build step,
store installer or automatic updates.

1. Extract **LXPatternGlimpse-Extension.zip** into a folder you will keep. Check that `manifest.json` is directly inside. From a source checkout, use `extension/` instead.
2. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge. Turn on **Developer mode** if allowed. Click **Load unpacked** and select that folder. Review the source and permissions first.
3. Open an ordinary HTTP or HTTPS page. Select **LXPatternGlimpse** from the Extensions menu. Pin it for quicker access. Pick a pattern type, enter a value and press **Enter**.
4. Keep the popup open while stepping through results. Close it to remove highlights. To uninstall, use **Remove** in the browser's extensions manager.

If your browser or administrator blocks local extensions, use the offline workspace
with text you can copy. Follow [Chrome distribution guidance](https://developer.chrome.com/docs/extensions/how-to/distribute)
and [Edge local testing guidance](https://learn.microsoft.com/en-us/microsoft-edge/extensions/getting-started/extension-sideloading).

## Choose a pattern

| Mode | Example | What it finds |
| --- | --- | --- |
| Starts with | `HX-` | Complete identifiers starting with HX- |
| Ends with | `-428` | Complete identifiers ending in -428 |
| Digit count | `4` | Exactly four consecutive ASCII digits, including 7314 inside a code |
| Wildcard | `HX-4??` or `HX-*` | Each `?` takes one character. A `*` takes zero or more characters. |

Words and identifiers are runs of letters, combining marks, numbers, underscores
and hyphens. Continuous Chinese text can be one token. Wildcards stay inside
one token and match it in full. Case is ignored unless **Aa** is selected.
Digit count accepts lengths 1 through 32. Other patterns allow up to 64 Unicode
code points. Regular expressions, phrase matching and typo correction are outside
this version's scope.

With the search box focused, **Enter** runs a changed query or advances to the
next result. **Shift + Enter** steps back after a search. The arrows wrap at
either end. Use the **×** beside the query to clear.

## Limits and files

- The popup searches eligible text nodes in the main HTML document, including words split across inline elements. It skips form controls, forms, common editors, explicitly hidden regions and frames. It cannot inspect browser pages, protected stores, PDF viewers, shadow roots or unloaded text. If a page changes, search again. Some custom layouts or dynamic pages may affect visibility or scroll position.
- Only the current tab receives the injected script. The popup uses `activeTab` and `scripting`. It does not request permanent site access. Closing the popup clears its temporary highlighting and keeps your reading position.
- A scan accepts up to 1,000,000 UTF-16 text units. Page traversal is capped at 24,000 nodes. Offline batches allow 20 files and 4,000,000 bytes combined. Files are treated as text, including any markup. The first 1,000 matches are returned in order. A limit message indicates partial results.
- The offline download **LXPatternGlimpse.json** records the rule, `partial` flag and an array of matches. Source number, line and column start at one. Columns count UTF-16 units. File numbers distinguish identical names. The export includes file names and matching text, so check it before sharing.
- **LXPatternGlimpse-Source.zip** contains the project for developers. **SHA256SUMS.txt** covers the three artifacts. Keep a previous copy when updating. Restore the earlier HTML or remove and reload the earlier extension folder to roll back.

## License

[MIT](LICENSE) · Independent project by xytlx.
