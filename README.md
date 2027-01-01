# Heme Patent Claims

> **The US and Japanese tools now ship separately.** Choose [Heme US Patent](https://github.com/Ameyanagi/heme-us-patent-lsp) for `.uspat` drafts or [Heme JP Patent](https://github.com/Ameyanagi/heme-jp-patent-lsp) for `.jppat` drafts. You can install either extension or both.
>
> Disable or uninstall `heme-local.heme-patent` before installing its successors to avoid duplicate results. Reload VS Code. The language IDs `heme-patent-us` and `heme-patent-jp` are unchanged. Existing drafts need no conversion.
>
> 米国向けと日本向けの拡張機能を分けました。旧版を無効化してから、必要な方をインストールしてください。両方を併用できます。

## Previous combined version

Follow numbered references while editing a US or Japanese patent claim draft in VS Code. The [Blood](https://github.com/anomalyco/blood) server uses [Heme](https://github.com/Ameyanagi/heme-lsp) for LSP over standard I/O. It keeps a separate in-memory index for each open document.

| Plain-text draft | Heading | Reference | VS Code language ID |
| --- | --- | --- | --- |
| [US example](examples/dew.uspat) | `1. A dew collector …` | `the collector of claim 1` | `heme-patent-us` |
| [Japanese example](examples/dew.jppat) | `【請求項１】` | `請求項１に記載の集露器` | `heme-patent-jp` |

This is an experimental editing aid. It does not give legal advice, assess patent validity or check filing requirements. A quiet editor only means the supported checks found no issue.

## Try it in VS Code

Use Linux x64, Blood 0.0.30, Clang 16+, Git, Node.js 22+ with npm, Bash, unzip and desktop VS Code. CI pins Node 24.13.1 and VS Code 1.151.1. The first build fetches the locked dependencies. Run the following from the repository root.

```sh
scripts/package.sh
code --install-extension "$PWD/dist/heme-patent-linux-x64.vsix"
```

The first command builds the native server and packages a **local, unsigned Linux x64 VSIX**. The second installs it in the selected VS Code profile. There is no Marketplace publishing step.

Press **Ctrl+Shift+P**, type **Heme Patent**, and choose **Heme Patent: Open US Example** or **Heme Patent: Open Japanese Example**. Each command opens a fresh, unsaved copy of its bundled sample in the right language. It works in Restricted Mode. Try editing the sample and pressing **Ctrl+Z** to undo a change.

For your own draft, open a `.uspat` or `.jppat` file. You can also press **Ctrl+N** or open a local text file, then press **Ctrl+K**, **M** and select **US Patent Claims** or **Japanese Patent Claims**. A regular `.txt` stays plain text unless you choose a draft language. Switching back to **Plain Text** clears the draft's warnings. These commands leave the files and your settings unchanged.

Hover over the **Language Status** icon near the language name to see whether Heme Patent is starting, active or stopped. The checks run locally on the current draft. Both patent languages wrap prose by default. The Japanese mode allows ordinary Japanese text and the ideographic space (U+3000) while retaining highlighting for other invisible characters and bidirectional controls.

Both examples are synthetic. Each contains one deliberate broken link in its last claim.

1. Open **Outline** and select the second claim. **Find All References** (Shift+F12) includes the range in claim 4, even though 2 appears only implicitly in `1–3`.
2. Hover over the printed number in a reference to see the heading's line number, first nonempty body line and count of direct references. **Go to Definition** (F12) opens the heading. A duplicate number lists all matching headings. Keyboard navigation works on the number or immediately after its last digit.
3. Place the caret on the underlined `9` or `９` in the last claim and press **Ctrl+.** for **Quick Fix**. Review the excerpts and choose **Change reference to Claim 2** or **引用を請求項２に変更**. Only the reference number changes, the warning clears and F12 now leads to the second heading.
4. Press **Ctrl+Z** once to restore the original number and warning. To try completion, delete that number, press **Ctrl+Space** just after `claim ` or `請求項` and choose the second claim.

コマンドパレットで **Heme Patent: 日本の請求項のサンプルを開く** を選ぶと、未保存のコピーで練習できます。日本語の草稿には `.jppat` を使用します。新規ファイルや `.txt` では **Ctrl+K**、**M** の順に押して **Japanese Patent Claims** を選びます。請求項番号にカーソルを置くと、F12 で見出しに移動し、Shift+F12 で引用箇所を一覧表示できます。

サンプルの最後にある「請求項９」の「９」にカーソルを置き、**Ctrl+.** を押します。各候補の抜粋を確認し、練習として **引用を請求項２に変更** を選びます。「９」だけが「２」に変わり、警告が消えます。**Ctrl+Z** を１回押すと、元の文章と警告が戻ります。候補は文書順で最大４件表示され、引用先の妥当性を判断するものではありません。

To try the development extension without installing it, build the server and copy the samples into the extension directory with the script below.

```sh
scripts/build.sh
code --extensionDevelopmentPath="$PWD/editors/vscode" examples/dew.uspat examples/dew.jppat
```

## What the server recognizes

- **Scope.** Start a claim on its own line. Indentation is optional. A body may continue for several lines. A reference can wrap before a number if the preceding line ends in a claim keyword, list separator or range operator. Blank lines, comments, named headings such as `Claim 3.` and numeric headings with body text stop the continuation.
- **Sections.** Headings such as `Claims`, `What is claimed:`, `What is claimed is:`, `In the Claims:`, `Listing of Claims:` or `【書類名】特許請求の範囲` start a claim section. If one exists, earlier numbered text is ignored. Otherwise the file is treated as a claim extract. `Abstract of the Disclosure`, `Summary of the Invention`, `Remarks` and `【書類名】図面` are examples of closing headings. See [index.blood](src/index.blood) for the full vocabulary.
- **US headings.** Use `1.`, `Claim 1.` or `Claim 1:` followed by whitespace or a line break. A deeper numbered list after a colon or `steps of` is treated as method steps until a less indented numbered line or a named heading appears. A bare `Claim 2` on its own line is treated as an unfinished heading unless the preceding line ends with a connector such as `of` or `according to`.
- **US references.** Within the body, `claim` and `claims` ignore ASCII case. Examples include `claim 1 or 2`, `claims 1, 2, or 4–6`, `claims 1; 2; or 9`, `claims 1 and/or 2`, `claims 1 through 3` and `claims 1 to 3 characterized in that …`. The scanner looks ahead up to 32 items to identify short lists such as `claim 1, 2, or 3`. A matching opening quote within 256 bytes on the same line helps distinguish a quoted citation from an inch measurement.
- **US lists.** A final conjunction can wrap to the following line after a comma, as in `claim 1, 2,` followed by `or 3`. After a conjunction the scanner requires another conjunction or keyword to accept a further number. In the plural form `claims 1/9` a slash separates two alternatives. Measurements such as `claim 1 and 3 or more screws` leave only 1 as a target.
- **US listing rows.** The parser recognizes labels such as `Claim 3 (original):` and `Claim 4 (withdrawn – currently amended):`. A standalone row such as `Claims 4, 5 and 7–9 (canceled)`, `4. - 6. (canceled)` or `Claim 7 (not entered)` supplies no link target. See the examples in [USPTO MPEP §714, subsection II.C](https://www.uspto.gov/web/offices/pac/mpep/s714.html). For draft text the parser also skips rows such as `1. [Canceled]` or `2. Canceled.` It makes no determination about any claim's status.
- **Japanese.** Use `【請求項１】` or `【請求項1】`. A heading can immediately follow a body or section marker, as in `【特許請求の範囲】【請求項１】灯。`. References include `請求項１又は２`, `請求項１、２、又は３`, `請求項１及び／又は２・３`, `請求項１～３いずれか一項` and `請求項１から３まで、又は９`. ASCII and full-width digits share an identity. Completion after `請求項` defaults to full-width digits. It preserves mixed-width prefixes and continues in the width of the last typed digit.
- **Numbers and notes.** Positive IDs may contain up to six ASCII or full-width decimal digits. Kanji identifiers such as `請求項一` are outside this grammar. In a Japanese numeric range both `請求項１―９` and `請求項１ー９` are recognized. The long vowel mark `ー` must be directly between digits. Figure labels, component numbers and standalone measurements do not start links. Use `//` at line start or after whitespace for comments. A leading `#` after optional indentation also starts a note unless followed by a digit, as in `#8 screw`. These comments and file extensions are conventions of this editor.
- **External references.** Nearby publication identifiers can keep an external citation out of the local index. Examples include `U.S. Pat. No. 9,123,456 claim 9`, `claim 9 of U.S. Patent No. 9,123,456` and `特許第１２３４５６７号の請求項９`. This is a local text check. Unfamiliar formats, intervening words or a line break can still make the scope ambiguous.
- **Completions.** Only earlier, unambiguous headings are offered in recognized citation positions. Existing numbers use the whole indexed reference, including a later conjunction. Forward links can still resolve.

The scanner uses punctuation and nearby words to distinguish unlabelled targets from quantities. In `claim 1 and 20–30 mm spacing` and `請求項１および２０～３０℃で加熱する`, only 1 is a target. A measurement split across lines, an unfamiliar phrase after a range or an ambiguous quotation can still confuse it. Repeating `claim` or `請求項` before each number makes a link explicit.

The source formats are informed by the examples in [USPTO MPEP §608.01(n)](https://www.uspto.gov/web/offices/pac/mpep/s608.html), the [Japan Patent Office electronic filing guide](https://www.pcinfo.jpo.go.jp/guide/Content/Guide/Patent/SeikyuNoHanni/Kyotsu/PSeikyuKou.htm) and [JPO examples of numeric ranges, page 6](https://www.jpo.go.jp/system/patent/shinsa/letter/document/multimultichecker/multichecker.pdf#page=6). Support describes what the parser can read. It makes no judgment about which forms to use in an application.

## Warnings and limits

| Code | Meaning |
| --- | --- |
| `missing-claim` | The target has no heading here. The warning names the referring claim when its heading is unique. Ranges report the first absent number. |
| `duplicate-claim` | A heading number occurred earlier in the draft. The warning links to the first heading in VS Code. |
| `repeated-reference` | The same printed number occurs in separate entries of one list. |
| `self-reference` | A claim references its own number, directly or in a range. |
| `reversed-range` | A range's first endpoint exceeds its last. |

The server reports at most one warning per citation entry and shows the first 100 warnings. Larger results carry a summary. Hover omits a missing-claim message already shown by a warning at the same position. If a range warning names a different missing number, hover still describes the selected endpoint.

**Quick Fix** works on a visible `missing-claim` warning for a single explicit reference. Select exactly its digits or place the caret on or just after them. You choose among up to four earlier headings in document order. The last choice shows the number of additional eligible headings omitted. No choice is preferred. One edit preserves the original ASCII or full-width digits and leaves headings untouched.

The choices use a narrower grammar than navigation. Ranges, lists, duplicate headings, status markers, wrapped or partially deleted references, mixed-width digits and leading zeroes can suppress them. A target must have an excerpt, come earlier in the document, have a lower number, and have either no apparent dependencies or a single resolved chain of earlier references. This structural check cannot determine which claim you intended. Completion remains available for a wider range of drafts.

Overlapping intervals trigger a duplicate warning only when a printed endpoint repeats. Gaps alone, implied relationships such as “any preceding claim,” legal dependency rules, amendment status and cross-file links are outside the checks. Use one claim set per document. There is no PDF, DOCX or XML importer.

For local edits, the server uses Heme's changed lines to rescan from the preceding heading through the next unchanged heading. It shifts later positions and rechecks diagnostics across the draft, so adding a heading can clear warnings elsewhere. A changed section label, an ambiguous boundary or a lost heading at the end of that scan triggers a full rebuild.

A range occupies one index entry. Documents above 4,096 headings or 16,384 citation entries get an informational message and no partial index. Heme limits LSP payloads to 16 MiB.

The VS Code client activates on a draft language or example command. Only `file` and `untitled` documents in the two patent languages are sent to the server. The client starts a fixed extension-local executable in its own binary directory and accepts no workspace command or download URL. The server declares only `.Stdio` and uses the editor's text. Analysis works offline after installation. This describes this extension's behavior, independently of other editor features or extensions.

## Verify a clean checkout

```sh
scripts/fetch.sh
blood check --frozen
blood lint --frozen
blood test --frozen --engine native
blood test --frozen --engine native --seeds 4096
blood test --frozen --release
blood test --frozen --asan
scripts/package.sh
scripts/test-vscode.sh
scripts/test-vscode.sh --packaged
```

The seed sweep runs the randomized tests, including comparisons with a fresh parse after each edit. The ordinary run covers the remaining regressions and the public Heme session. [CI](.github/workflows/ci.yml) also checks the shell scripts. Install Xvfb and xauth for the isolated editor tests. Set `VSCODE_BIN` to the VS Code executable if it is outside PATH.

To compare update costs, run `blood bench --frozen --samples 15 --warmup-ms 25 --min-ms 100`. The [paired Blood benchmarks](src/benchmark_tests.blood) alternate a reference edit and undo in 32- and 512-claim drafts. The `lines` pairs insert and remove a continuation in 512-claim drafts. The `full` and `edit` paths both compute diagnostics. The timings exclude snapshot creation and editor communication.

Both editor tests use disposable profiles and synthetic files in Restricted Mode. The first links the built source extension and starts with the US language. The second installs the VSIX with the VS Code CLI and starts with Japanese. Each tests two cold starts, one by filename and one by example command. A separate development extension containing only metadata hosts the tests. They apply the second Quick Fix on files and unsaved samples, follow the updated links and undo once. They also check scoped defaults, activation, mode changes, unchanged files and settings, the child executable, its working directory and recovery after stopping the test server.

[VS Code caches the Outline by model version and provider identity](https://github.com/microsoft/vscode/blob/5333c1dd678257d8b3d71cbd683e0923ad2d3d0d/src/vs/editor/contrib/documentSymbols/browser/outlineModel.ts#L414-L425). A direct language change can leave the version untouched. The [client](editors/vscode/extension.cjs) registers separate symbol providers for US and Japanese with a single language server. This keeps the Outline in sync when switching languages without editing the draft.

For a different LSP client, use `scripts/fetch.sh` followed by `blood build --frozen --release -o heme-patent-lsp`. Start that executable over stdio with one of the language IDs above. The Heme API is experimental. The [manifest](package.blood) and [lock](package.lock) pin an exact public Git revision.

Quick Fixes require [Heme's versioned edit support](https://github.com/Ameyanagi/heme-lsp/blob/70396398deb96905ba6fb223763d5fe6eb5f3915/docs/actions.md). The client must advertise `textDocument.codeAction.codeActionLiteralSupport` and `workspace.workspaceEdit.documentChanges`. The VS Code client discards a pending response if the document closes, its language or version changes, or the request is canceled.

## License

You may use the original code under either the [MIT License](LICENSE-MIT) or the [Apache License, Version 2.0](LICENSE-APACHE), at your option. The SPDX expression is `MIT OR Apache-2.0`. Third-party components retain their own licenses. See [third-party notices](THIRD-PARTY-NOTICES.md).
