const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vscode = require('vscode')
const manifest = require('./package.json')

const run = (name, ...args) => vscode.commands.executeCommand(`vscode.execute${name}Provider`, ...args)
const diagnostics = doc => vscode.languages.getDiagnostics(doc.uri)
const codeOf = warning => warning.code?.value ?? warning.code

async function waitFor(check, message) {
  for (let attempt = 0; attempt < 150; attempt++) {
    if (check()) return
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  assert.fail(message)
}

const samples = [
  {
    ext: 'uspat', id: 'heme-patent-us', name: 'Claim 1', preview: 'sloped plate',
    first: 'of claim 1', missing: '9', range: '1–3', repair: '2', second: 'Claim 2', last: '5'
  },
  {
    ext: 'jppat', id: 'heme-patent-jp', name: '請求項１', preview: '傾斜板',
    first: '請求項１に記載', missing: '９', range: '１～３', repair: '２', second: '請求項２', last: '５'
  }
]

async function exercise(sample, doc) {
  const editor = await vscode.window.showTextDocument(doc, { preview: false })
  const uri = doc.uri
  const edit = async (range, text) => assert.ok(await editor.edit(builder => builder.replace(range, text)))
  const warning = diagnostics(doc)[0]
  assert.equal(warning.source, 'heme-patent')
  assert.equal(warning.severity, vscode.DiagnosticSeverity.Warning)
  assert.equal(codeOf(warning), 'missing-claim')
  assert.equal(doc.getText(warning.range), sample.missing)
  assert.ok(doc.lineAt(warning.range.start.line).text.slice(0, warning.range.start.character).includes('💧'))
  const missing = await run('Hover', uri, warning.range.start)
  assert.equal(missing?.length ?? 0, 0, 'The missing link warning should appear just once')

  const outline = await run('DocumentSymbol', uri)
  assert.equal(outline.length, 5)
  assert.equal(outline[0].name, sample.name)
  assert.ok(outline[0].detail.includes(sample.preview))
  assert.ok(outline[0].range.end.line > outline[0].range.start.line)
  assert.equal(doc.getText(outline[4].selectionRange), sample.last)
  const start = doc.getText().indexOf(sample.first)
  assert.ok(start >= 0)
  const numberAt = sample.first.search(/[1１]/)
  const point = doc.positionAt(start + numberAt)
  // At an adjacent-word boundary VS Code can return the word to the left.
  const word = doc.getWordRangeAtPosition(point.translate(0, 1))
  assert.equal(word && doc.getText(word), sample.first[numberAt], sample.id)
  for (const caret of [point, point.translate(0, 1)]) {
    const hovers = await run('Hover', uri, caret)
    assert.ok(hovers.some(h => h.contents.some(item => item.value.replaceAll('&nbsp;', ' ').includes(sample.preview))))
    const definitions = await run('Definition', uri, caret)
    assert.equal(definitions.length, 1)
    assert.equal(definitions[0].uri.toString(), uri.toString())
    assert.ok(definitions[0].range.isEqual(outline[0].selectionRange))
  }
  const heading = outline[1].selectionRange
  for (const caret of [heading.start, heading.end]) {
    const references = await run('Reference', uri, caret)
    assert.ok(references.some(loc => doc.getText(loc.range) === sample.range))
    assert.ok(references.every(loc => loc.uri.toString() === uri.toString()))
  }

  await edit(warning.range, '')
  await waitFor(() => !diagnostics(doc).length, 'A blank number should clear the missing link')
  const suggestions = await run('CompletionItem', uri, warning.range.start)
  const item = suggestions.items.find(i => i.label === sample.second)
  assert.ok(item, `Expected a completion for ${sample.second}`)
  const replace = item.range?.replacing ?? item.range
  assert.ok(replace.start.isEqual(warning.range.start) && replace.isEmpty)
  assert.equal(item.insertText, sample.repair)
  await edit(replace, item.insertText)
  assert.ok((await run('Definition', uri, warning.range.start))[0].range.isEqual(outline[1].selectionRange))

  await edit(outline[4].selectionRange, sample.repair)
  await waitFor(() => diagnostics(doc).some(d => codeOf(d) === 'duplicate-claim'), 'Expected a duplicate heading warning')
  const duplicate = diagnostics(doc).find(d => codeOf(d) === 'duplicate-claim')
  assert.equal(duplicate.relatedInformation?.length, 1)
  const original = duplicate.relatedInformation[0]
  assert.equal(original.location.uri.toString(), uri.toString())
  assert.ok(original.location.range.isEqual(outline[1].selectionRange))
  assert.equal(original.message, sample.ext === 'jppat' ? '最初の見出し' : 'First heading')
  assert.equal((await run('Definition', uri, warning.range.start)).length, 2)
  await edit(outline[4].selectionRange, sample.last)
  await waitFor(() => diagnostics(doc).length === 0, 'Expected a repaired draft to be quiet')
  await exerciseWrappedLinks(doc, sample, edit)
  await exerciseRangeRepair(doc, sample, edit)
  if (sample.ext === 'jppat') await exerciseDigitWidths(doc, edit)
  else await exerciseNumberedSteps(doc, edit)
  await vscode.commands.executeCommand('workbench.action.files.revert')
  await waitFor(() => diagnostics(doc).length === 1 && doc.getText(diagnostics(doc)[0].range) === sample.missing,
    'Reverting the draft should restore its original warning')
}

async function exerciseNumberedSteps(doc, edit) {
  const selection = new vscode.Range(doc.positionAt(0), doc.positionAt(doc.getText().length))
  await edit(selection, [
    'What I claim is:',
    '1. A method comprising the steps of',
    '    1. receiving a signal',
    'from an antenna;',
    '    2. filtering the signal.',
    '2. The method of claim 1 and 20–30 mm spacing. The device of claim',
    'Claim 3.',
    '   A base.',
    '4. The assembly of claim 1, 2, or 3.',
    'Claim 5 (canceled):',
    'Claim 6'
  ].join('\n'))
  await waitFor(() => diagnostics(doc).length === 0, 'An incomplete heading and method steps should be quiet')
  const symbols = await run('DocumentSymbol', doc.uri)
  assert.deepEqual(symbols.map(s => s.name), ['Claim 1', 'Claim 2', 'Claim 3', 'Claim 4'])
  assert.equal(symbols[0].range.end.line, 4)
  assert.equal(symbols[2].detail, 'A base.')
  const targets = await run('Definition', doc.uri, new vscode.Position(2, 4))
  assert.equal(targets?.length ?? 0, 0)
  const middle = new vscode.Position(8, doc.lineAt(8).text.indexOf('2,'))
  const items = await run('CompletionItem', doc.uri, middle)
  const item = items.items.find(i => i.label === 'Claim 2')
  assert.ok(item)
  assert.equal(doc.getText(item.range?.replacing ?? item.range), '2')
  const defs = await run('Definition', doc.uri, middle)
  assert.ok(defs[0].range.isEqual(symbols[1].selectionRange))
}

async function exerciseRangeRepair(doc, sample, edit) {
  const us = sample.ext === 'uspat'
  const source = us ? [
    'Background', '1. An illustration of claim 88.', 'What is claimed:',
    'Claim 1 (withdrawn – currently amended): A lamp.', '2. A mount.', '3. A lens.',
    '5. - 6. (canceled)', '10. A lamp of claims 1 to 9 additionally comprising a lens.'
  ] : [
    '【整理番号】Z-15', '【書類名】特許請求の範囲【請求項１】灯。【請求項２】台。【請求項３】レンズ。',
    '【請求項１０】請求項１乃至９何れか一項に記載の灯。', '【請求項１１】請求項１及び／又は２・３に記載の灯。',
    '【請求項１２】「請求項１又は２」で規定される灯。', '【請求項１３】請求項１および１０から２０ｍｍの板。'
  ]
  await edit(new vscode.Range(doc.positionAt(0), doc.positionAt(doc.getText().length)), source.join('\n'))
  const prefix = us ? '1 to ' : '１乃至'
  await waitFor(() => diagnostics(doc).length === 1 && doc.getText(diagnostics(doc)[0].range) === prefix + sample.missing,
    'Expected the full interval for the first missing interior number')
  const interval = diagnostics(doc)[0].range
  const endpoint = interval.end.translate(0, -1)
  const outline = await run('DocumentSymbol', doc.uri)
  assert.equal(outline.length, us ? 4 : 7)
  assert.equal(outline[0].name, sample.name)
  assert.equal(outline[0].detail, us ? 'A lamp.' : '灯。')
  const suggestions = await run('CompletionItem', doc.uri, endpoint)
  const repair = us ? '3' : '３'
  const item = suggestions.items.find(i => i.insertText === repair)
  assert.ok(item)
  const replace = item.range?.replacing ?? item.range
  assert.equal(doc.getText(replace), sample.missing)
  await edit(replace, item.insertText)
  await waitFor(() => diagnostics(doc).length === 0, 'Expected the corrected interval to be quiet')
  assert.equal(doc.getText(interval), prefix + repair)
  const previews = await run('Hover', doc.uri, interval.end)
  const lens = us ? 'A lens.' : 'レンズ。'
  assert.ok(previews.some(h => h.contents.some(item => item.value.replaceAll('&nbsp;', ' ').includes(lens))))
  const defs = await run('Definition', doc.uri, interval.end)
  assert.equal(defs.length, 1)
  assert.ok(defs[0].range.isEqual(outline[2].selectionRange))
  const middle = await run('Reference', doc.uri, outline[1].selectionRange.start)
  assert.ok(middle.some(loc => loc.range.isEqual(interval)))
  const last = await run('Reference', doc.uri, outline[2].selectionRange.start)
  assert.ok(last.some(loc => loc.range.isEqual(replace)))
  if (!us) {
    assert.ok(middle.some(loc => loc.range.start.line === 3 && doc.getText(loc.range) === '２'))
    assert.ok(middle.some(loc => loc.range.start.line === 4 && doc.getText(loc.range) === '２'))
    assert.ok(last.some(loc => loc.range.start.line === 3 && doc.getText(loc.range) === '３'))
  }
}

async function exerciseDigitWidths(doc, edit) {
  const selection = new vscode.Range(doc.positionAt(0), doc.positionAt(doc.getText().length))
  await edit(selection, '【請求項１２３】板。\n【請求項２】請求項【請求項３】別の板。')
  const caret = new vscode.Position(1, 9)
  const empty = await run('CompletionItem', doc.uri, caret, '項')
  assert.equal(empty.isIncomplete, true)
  assert.ok(empty.items.some(item => item.insertText === '１２３'))
  await edit(new vscode.Range(caret, caret), '1')
  const typed = caret.translate(0, 1)
  const ascii = await run('CompletionItem', doc.uri, typed)
  assert.ok(ascii.items.some(item => item.insertText === '123'))
  await edit(new vscode.Range(typed, typed), '２')
  const mixed = await run('CompletionItem', doc.uri, typed.translate(0, 1))
  const suggestion = mixed.items.find(item => item.insertText === '1２３')
  assert.ok(suggestion)
  const range = suggestion.range?.replacing ?? suggestion.range
  assert.equal(doc.getText(range), '1２')
  await edit(range, suggestion.insertText)
  const targets = await run('Definition', doc.uri, caret.translate(0, 3))
  assert.equal(targets.length, 1)
  assert.equal(doc.getText(targets[0].range), '１２３')
  assert.ok(doc.lineAt(1).text.includes('請求項1２３【請求項３】'))
}

async function exerciseWrappedLinks(doc, sample, edit) {
  const us = sample.ext === 'uspat'
  const text = us ? [
    'Listing of Claims:', 'Claim 1 (original): A lamp.', '2. A kit of claim 1, and 12 screws.',
    '3. A lamp according to claim', '   1.', '4. The lamp of claims 1 or', '   2.',
    'Claims 5–7 (canceled)', '8. A #8 screw according to claim 99.',
    'ABSTRACT OF THE DISCLOSURE', '1. Compare claim 13.'
  ] : [
    '【整理番号】A-3', '【発明の名称】集露器', '【請求項１】樋。', '【請求項２】請求項１の樋。',
    '【請求項３】請求項１および', '　２に記載の樋。', '【請求項４】請求項１或いは９９に記載の樋。'
  ]
  const selection = new vscode.Range(doc.positionAt(0), doc.positionAt(doc.getText().length))
  await edit(selection, text.join('\n'))
  await waitFor(() => diagnostics(doc).length === 1 && doc.getText(diagnostics(doc)[0].range) === sample.missing.repeat(2),
    'Expected only the two-digit broken citation')
  assert.equal(codeOf(diagnostics(doc)[0]), 'missing-claim')
  const symbols = await run('DocumentSymbol', doc.uri)
  assert.equal(symbols.length, us ? 5 : 4)
  const wrapped = new vscode.Position(us ? 6 : 5, us ? 4 : 2)
  const definitions = await run('Definition', doc.uri, wrapped)
  assert.equal(definitions.length, 1)
  assert.ok(definitions[0].range.isEqual(symbols[1].selectionRange))
  const choices = await run('CompletionItem', doc.uri, wrapped)
  assert.ok(choices.items.some(i => i.label === sample.second && i.insertText === sample.repair))
}

function checkServer(extension) {
  const app = fs.realpathSync(extension.extensionPath)
  assert.equal(app, fs.realpathSync(process.env.PATENT_TEST_EXTENSION))
  const binary = path.join(app, 'bin', 'heme-patent-lsp')
  // Inspect only this Linux test host's own children. No workspace command,
  // PATH lookup or mock client can pass in place of the bundled executable.
  const children = fs.readFileSync(`/proc/${process.pid}/task/${process.pid}/children`, 'utf8').trim().split(/\s+/)
  assert.ok(children.some(pid => {
    try {
      return fs.readlinkSync(`/proc/${pid}/exe`) === binary &&
        fs.readlinkSync(`/proc/${pid}/cwd`) === path.dirname(binary)
    } catch { return false }
  }), 'Expected the extension-local server and working directory')
}

exports.run = async () => {
  const folder = process.env.PATENT_TEST_SAMPLES
  assert.equal(vscode.workspace.workspaceFolders?.[0].uri.fsPath, folder)
  assert.equal(vscode.workspace.isTrusted, false, 'Expected a workspace in Restricted Mode')
  const extension = vscode.extensions.getExtension(`${manifest.publisher}.${manifest.name}`)
  assert.ok(extension)
  assert.deepEqual(extension.packageJSON.activationEvents, samples.map(s => `onLanguage:${s.id}`))
  assert.equal(extension.packageJSON.capabilities?.untrustedWorkspaces?.supported, true)
  assert.equal(extension.packageJSON.capabilities?.virtualWorkspaces, false)
  const other = await vscode.workspace.openTextDocument(path.join(folder, 'other.txt'))
  await vscode.window.showTextDocument(other)
  assert.equal(extension.isActive, false, 'Plain text must not start the extension')

  // Exercise each activation event first in one of the isolated profiles.
  if (process.env.PATENT_TEST_FIRST === 'jppat') samples.reverse()
  const docs = []
  for (const sample of samples) {
    const file = path.join(folder, `dew.${sample.ext}`)
    const doc = await vscode.workspace.openTextDocument(file)
    assert.equal(doc.languageId, sample.id)
    await vscode.window.showTextDocument(doc, { preview: false })
    await waitFor(() => extension.isActive, `Opening .${sample.ext} must activate the extension`)
    await waitFor(() => diagnostics(doc).length === 1, `Expected a warning in .${sample.ext}`)
    docs.push(doc)
  }
  checkServer(extension)
  const reassigned = await vscode.languages.setTextDocumentLanguage(other, samples[0].id)
  assert.equal((await run('DocumentSymbol', reassigned.uri))?.length ?? 0, 0)
  for (const [i, sample] of samples.entries()) {
    await exercise(sample, docs[i])
    assert.equal(codeOf(diagnostics(docs[1 - i])[0]), 'missing-claim')
  }
  assert.equal(vscode.workspace.isTrusted, false)
  assert.equal(diagnostics(reassigned).length, 0)
  console.log('Heme Patent passed Restricted Mode activation, fixed server path, US and JP navigation, completion and edits')
}
