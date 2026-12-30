# Heme Patent Claims

> **The US and Japanese tools now ship separately.** Choose [Heme US Patent](https://github.com/Ameyanagi/heme-us-patent-lsp) for `.uspat` drafts or [Heme JP Patent](https://github.com/Ameyanagi/heme-jp-patent-lsp) for `.jppat` drafts. You can install either extension or both.
>
> Disable or uninstall `heme-local.heme-patent` before installing its successors to avoid duplicate results. Reload VS Code. The language IDs `heme-patent-us` and `heme-patent-jp` are unchanged. Existing drafts need no conversion.
>
> 米国向けと日本向けの拡張機能を分けました。旧版を無効化してから、必要な方をインストールしてください。両方を併用できます。

## Previous combined version

Press **Ctrl+Shift+P** and choose **Heme Patent: Open US Example** or
**Heme Patent: Open Japanese Example**. Each command opens a new unsaved copy.
The last claim contains a deliberate broken reference. Place the caret on
the underlined `9` or `９`, press **Ctrl+.** for **Quick Fix**, and read the
excerpts. For this exercise, choose **Change reference to Claim 2** or
**引用を請求項２に変更**. Follow the new reference with F12. Press **Ctrl+Z**
once to restore the original text and warning.

Use `.uspat` for a local US draft or `.jppat` for Japanese. In a new editor
or a local `.txt` file, press **Ctrl+K**, **M** and choose **US Patent Claims**
or **Japanese Patent Claims**. Plain text remains inactive by default.

日本語のサンプルは、コマンドパレットで
**Heme Patent: 日本の請求項のサンプルを開く** を選択すると開けます。
最後の「請求項９」の「９」にカーソルを置き、**Ctrl+.** を押します。
抜粋を確認し、練習として **引用を請求項２に変更** を選ぶと、番号だけが変わります。
**Ctrl+Z** を１回押すと、元の文章と警告が戻ります。

Each draft has a separate index. In the Outline, choose a claim
number to jump to its heading. Hover over a number for a preview. Use **Go to
Definition** and **Find All References** to follow it in either direction.

```text
1. A collector with a removable tray.
2. The collector of claim 1, wherein the tray has two guides.
```

```text
【請求項１】取り外し可能な受け皿を備える集露器。
【請求項２】前記受け皿が２本の案内レールを有する、請求項１に記載の集露器。
```

Quick Fixes cover single missing numbers and preserve digit width. They show
up to four structurally eligible earlier headings in document order. You
decide which reference is appropriate. Ranges, groups, status labels and
ambiguous references can suppress these choices.

Use **Trigger Suggest** after `claim ` or `請求項` for earlier numbers.
Hover over **Language Status** next to the language name to see whether local
checks are starting, active or stopped. Both language modes wrap text. In
Restricted Mode, the Japanese defaults allow the ideographic space and retain
warnings for other invisible characters and bidirectional controls.

The extension starts its bundled Linux x64 server over standard I/O. It takes
no server command from the workspace. The server has no file or network access.

This is a structural draft aid. Warnings cover a limited set of explicit
numeric references. The tool gives no legal advice or assessment of patent
validity. See the [project guide](https://github.com/Ameyanagi/heme-patent-lsp)
for the supported forms and limitations.
