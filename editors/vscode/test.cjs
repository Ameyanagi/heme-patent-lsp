const assert = require('node:assert/strict')
const path = require('node:path')
const vscode = require('vscode')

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
  const hovers = await run('Hover', uri, point)
  assert.ok(hovers.some(h => h.contents.some(item => item.value.replaceAll('&nbsp;', ' ').includes(sample.preview))))
  const definitions = await run('Definition', uri, point)
  assert.equal(definitions.length, 1)
  assert.equal(definitions[0].uri.toString(), uri.toString())
  assert.ok(definitions[0].range.isEqual(outline[0].selectionRange))
  const references = await run('Reference', uri, outline[1].selectionRange.start)
  assert.ok(references.some(loc => doc.getText(loc.range) === sample.range))
  assert.ok(references.every(loc => loc.uri.toString() === uri.toString()))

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
  assert.equal((await run('Definition', uri, warning.range.start)).length, 2)
  await edit(outline[4].selectionRange, sample.last)
  await waitFor(() => diagnostics(doc).length === 0, 'Expected a repaired draft to be quiet')
  await vscode.commands.executeCommand('workbench.action.files.revert')
  await waitFor(() => diagnostics(doc).length === 1, 'Reverting the draft should restore its original warning')
}

exports.run = async () => {
  // The shell harness copies both drafts into a private test profile.
  const docs = []
  for (const sample of samples) {
    const file = path.join(process.env.PATENT_TEST_SAMPLES, `dew.${sample.ext}`)
    const doc = await vscode.workspace.openTextDocument(file)
    assert.equal(doc.languageId, sample.id)
    await vscode.window.showTextDocument(doc, { preview: false })
    docs.push(doc)
  }
  await vscode.extensions.getExtension('heme-local.heme-patent').activate()
  await waitFor(() => docs.every(doc => diagnostics(doc).length === 1), 'Expected one warning per draft')
  for (const [i, sample] of samples.entries()) {
    await exercise(sample, docs[i])
    assert.equal(codeOf(diagnostics(docs[1 - i])[0]), 'missing-claim')
  }
  console.log('Heme Patent passed US and Japanese VS Code diagnostics, outline, hover, navigation, completion and edits')
}
