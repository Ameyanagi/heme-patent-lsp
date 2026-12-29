# Heme Patent Claims

Follow numbered references while editing a US or Japanese patent claim draft in VS Code. The [Blood](https://github.com/anomalyco/blood) server uses [Heme](https://github.com/Ameyanagi/heme-lsp) for LSP over standard I/O. It keeps a separate in-memory index for each open document.

| Plain-text draft | Heading | Reference | VS Code language ID |
| --- | --- | --- | --- |
| [US example](examples/dew.uspat) | `1. A dew collector …` | `the collector of claim 1` | `heme-patent-us` |
| [Japanese example](examples/dew.jppat) | `【請求項１】` | `請求項１に記載の集露器` | `heme-patent-jp` |

This is an experimental editing aid. It does not give legal advice, assess patent validity or check filing requirements. A quiet editor only means the supported checks found no issue.

## Try it in VS Code

Use Linux x64, Blood 0.0.26, Clang 16+, Git, Node.js 22+ with npm, Bash, unzip and desktop VS Code. CI pins Node 24.13.1 and VS Code 1.151.1. The first build fetches the locked dependencies. Run the following from the repository root.

```sh
scripts/package.sh
code --install-extension "$PWD/dist/heme-patent-linux-x64.vsix"
code examples/dew.uspat examples/dew.jppat
```

The first command builds the native server and packages a **local, unsigned Linux x64 VSIX**. The second installs it in the selected VS Code profile. There is no Marketplace publishing step. To try the development extension without installing it, use the following commands instead.

```sh
scripts/build.sh
code --extensionDevelopmentPath="$PWD/editors/vscode" examples/dew.uspat examples/dew.jppat
```

Both examples are synthetic. Each contains one deliberate broken link in its last claim.

1. Open **Outline** and select the second claim. **Find All References** (Shift+F12) includes the range in claim 4, even though 2 appears only implicitly in `1–3`.
2. Hover over the printed number in a reference to see the heading's line number, first nonempty body line and count of direct references. **Go to Definition** (F12) opens the heading. A duplicate number lists all matching headings. Keyboard navigation works on the number or immediately after its last digit.
3. Delete the last reference's `9` or `９`. Run **Trigger Suggest** (Ctrl+Space) just after `claim ` or `請求項` and choose the second claim. Completion replaces the digits and leaves the surrounding text alone. The warning clears as you edit.

日本語の草稿には `.jppat` を使用します。請求項番号にカーソルを置き、F12 で見出しに、Shift+F12 で引用箇所の一覧に移動できます。サンプルの末尾にある「請求項９」の「９」を削除し、「請求項」の直後で入力候補を表示すると、前にある請求項を選べます。

## What the server recognizes

- **Scope.** Start a claim on its own line. Indentation is optional. A body may continue for several lines. Japanese headings may also follow the preceding body on the same line. A reference can wrap before a number if the preceding line ends in a claim keyword, list separator or range operator. A blank line, a comment or a new heading with body text stops the continuation.
- **Sections.** Standalone headings such as `Claims`, `What is claimed is:`, `The invention claimed is:`, `What I claim is:`, `I/We claim:`, `Listing of Claims:` or `【書類名】特許請求の範囲` start a claim section. If one exists, earlier numbered text is ignored. Otherwise the file is treated as a claim extract. `Abstract of the Disclosure`, `Summary of the Invention`, `Remarks` and `【書類名】図面` are examples of closing headings. See [index.blood](src/index.blood) for the full vocabulary.
- **US.** Use `1.`, `Claim 1.` or `Claim 1:` followed by whitespace or a line break. A deeper numbered list after a colon is treated as method steps until the indentation decreases or a named heading starts. A bare `Claim 2` on its own line is treated as an unfinished heading.
- **US references.** Within the body, `claim` and `claims` ignore ASCII case. Examples include `claim 1 or 2`, `claims 1, 2, or 4–6`, `claims 1; 2; or 9`, `claims 1 and/or 2` and `claims 1 through 3`. A final conjunction can identify a short list after singular `claim`. The scanner looks ahead up to 32 items for this case. It uses punctuation and nearby words to distinguish numbers from quantities such as `claim 1 and 12 screws`. For ambiguous prose, repeat `claim` before each number to make the link explicit.
- **US listing rows.** The parser recognizes parenthesized labels such as `Claim 3 (original):` and skips standalone rows such as `Claims 4–6 (canceled)` or `Claim 7 (not entered)`. Skipped rows supply no link targets. The labels follow examples in [USPTO MPEP §714, subsection II.C](https://www.uspto.gov/web/offices/pac/mpep/s714.html). The parser makes no determination about any claim's status.
- **Japanese.** Use `【請求項１】` or `【請求項1】`. References include `請求項１又は２`, `請求項１、２、又は３`, `請求項１および２`, `請求項１あるいは２`, `請求項１～３` and `請求項１から３まで、又は９`. ASCII and full-width digits share an identity. Completion after `請求項` defaults to full-width digits. It preserves mixed-width prefixes and continues in the width of the last typed digit.
- **Numbers and notes.** Positive IDs may contain up to six digits. Figure labels, component numbers and standalone measurements do not start links. Use `//` at line start or after whitespace for comments. A leading `#` after optional indentation also starts a note unless followed by a digit, as in `#8 screw`. These comments and file extensions are conventions of this editor.
- **Completions.** Only earlier, unambiguous headings are offered in recognized citation positions. Forward links can still resolve. An unsupported or unfinished phrase can produce no result. The scanner cannot distinguish every numbered list, quotation or unit from claim syntax.

The source formats are informed by the examples in [USPTO MPEP §608.01(n)](https://www.uspto.gov/web/offices/pac/mpep/s608.html), the [Japan Patent Office electronic filing guide](https://www.pcinfo.jpo.go.jp/guide/Content/Guide/Patent/SeikyuNoHanni/Kyotsu/PSeikyuKou.htm) and [JPO examples of numeric ranges, page 6](https://www.jpo.go.jp/system/patent/shinsa/letter/document/multimultichecker/multichecker.pdf#page=6). Support describes what the parser can read. It makes no judgment about which forms to use in an application.

## Warnings and limits

| Code | Meaning |
| --- | --- |
| `missing-claim` | The target has no heading here. Ranges report the first absent number. |
| `duplicate-claim` | A heading number occurred earlier in the draft. The warning links to the first heading in VS Code. |
| `repeated-reference` | The same printed number occurs in separate entries of one list. |
| `self-reference` | A claim references its own number, directly or in a range. |
| `reversed-range` | A range's first endpoint exceeds its last. |

The server reports at most one warning per citation entry and shows the first 100 warnings. Larger results carry a summary. Overlapping intervals trigger a duplicate warning only when a printed endpoint repeats. Gaps alone, implied relationships such as “any preceding claim,” legal dependency rules, amendment status and cross-file links are outside the checks. Use one claim set per document. There is no PDF, DOCX or XML importer.

The server accepts Heme's incremental changes and rebuilds the affected draft's index on each committed edit. A range occupies one index entry. Documents above 4,096 headings or 16,384 citation entries get an informational message and no partial index. Heme limits LSP payloads to 16 MiB.

The VS Code client activates on either draft language and sends only local files matching the corresponding language ID and suffix. It starts a fixed extension-local executable in its own binary directory and accepts no workspace command or download URL. The server declares only `.Stdio` and uses the editor's text. Analysis works offline after installation. This describes this extension's behavior, independently of other editor features or extensions.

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

The seed sweep runs just the randomized tests. The ordinary run covers the remaining regressions and the public Heme session. [CI](.github/workflows/ci.yml) also checks the shell scripts. On headless Linux, install Xvfb and xauth. Set `VSCODE_BIN` to the VS Code executable if it is outside PATH.

Both editor tests use disposable profiles and open synthetic files in Restricted Mode. The first links the built source extension into an empty extension directory and opens the US draft first. The second uses the VS Code CLI to install the VSIX into a fresh profile and opens the Japanese draft first. The tests check automatic activation, the server's executable and working directory, the outline and navigation, and live repairs to both drafts. A separate development extension containing only metadata hosts the tests.

For a different LSP client, use `scripts/fetch.sh` followed by `blood build --frozen --release -o heme-patent-lsp`. Start that executable over stdio with one of the language IDs above. The Heme API is experimental. The [manifest](package.blood) and [lock](package.lock) pin an exact public Git revision.

## License

You may use the original code under either the [MIT License](LICENSE-MIT) or the [Apache License, Version 2.0](LICENSE-APACHE), at your option. The SPDX expression is `MIT OR Apache-2.0`. Third-party components retain their own licenses. See [third-party notices](THIRD-PARTY-NOTICES.md).
