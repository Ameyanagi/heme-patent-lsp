const { readFile } = require('node:fs/promises')
const path = require('node:path')
const vscode = require('vscode')
const { DocumentSymbolRequest, LanguageClient, RevealOutputChannelOn, State, TransportKind } = require('vscode-languageclient/node')

const examples = [
  { language: 'heme-patent-us', command: 'heme-patent.openUSExample', file: 'dew.uspat' },
  { language: 'heme-patent-jp', command: 'heme-patent.openJPExample', file: 'dew.jppat' }
]
const documentSelector = examples.flatMap(({ language }) => [
  { language, scheme: 'file' },
  { language, scheme: 'untitled' }
])

async function openExample({ language, file }) {
  const content = await readFile(path.join(__dirname, 'examples', file), 'utf8')
  const doc = await vscode.workspace.openTextDocument({ language, content })
  await vscode.window.showTextDocument(doc, { preview: false })
}

function showState(status, state) {
  const starting = state === State.Starting
  const active = state === State.Running
  const { Information, Warning } = vscode.LanguageStatusSeverity
  status.busy = starting
  status.severity = starting || active ? Information : Warning
  status.text = starting ? 'Heme Patent starting' : active ? 'Heme Patent active' : 'Heme Patent stopped'
  status.detail = starting || active
    ? 'Local structural checks for claim references in this draft.'
    : 'Local structural checks are unavailable. See Heme Patent Claims in Output.'
}

// VS Code caches the outline by model version and provider identity. Switching
// a draft directly from US to Japanese leaves the version unchanged. Give each
// language its own symbol provider on every start, sharing the same server.
// https://github.com/microsoft/vscode/blob/5333c1dd678257d8b3d71cbd683e0923ad2d3d0d/src/vs/editor/contrib/documentSymbols/browser/outlineModel.ts#L414-L425
function separateOutlines(client) {
  client.registerFeature({
    fillClientCapabilities() {},
    getState: () => ({ kind: 'static' }),
    initialize(capabilities) {
      const symbols = client.getFeature(DocumentSymbolRequest.method)
      symbols.clear() // Replace the default combined registration.
      for (const { language } of examples) {
        symbols.initialize(capabilities, documentSelector.filter(s => s.language === language))
      }
    },
    clear() {} // The built-in symbol feature owns and disposes the registrations.
  })
}

// Every fix applies to this one draft. Discard a late response if the
// editor changed versions or languages while the client converted its edit.
async function provideCodeActions(document, range, context, token, next) {
  const version = document.version
  const language = document.languageId
  const actions = await next(document, range, context, token)
  if (token.isCancellationRequested || document.isClosed || document.version !== version ||
      document.languageId !== language) return []
  return actions
}

// The client library forces notifications on startup failure even with
// revealOutputChannelOn set to Never. Keep errors in Output and Language Status.
class DraftClient extends LanguageClient {
  error(message, data) {
    super.error(message, data, false)
  }
}

let client

exports.activate = async context => {
  for (const example of examples) {
    context.subscriptions.push(vscode.commands.registerCommand(example.command, () => openExample(example)))
  }
  const status = vscode.languages.createLanguageStatusItem('heme-patent', documentSelector)
  context.subscriptions.push(status)
  status.name = 'Heme Patent'
  showState(status, State.Starting)

  const binary = process.platform === 'win32' ? 'heme-patent-lsp.exe' : 'heme-patent-lsp'
  const command = path.join(__dirname, 'bin', binary)
  client = new DraftClient(
    'heme-patent', 'Heme Patent Claims',
    { command, transport: TransportKind.stdio, options: { cwd: path.dirname(command) } },
    {
      documentSelector,
      middleware: { provideCodeActions },
      revealOutputChannelOn: RevealOutputChannelOn.Never,
      initializationFailedHandler: () => false
    }
  )
  separateOutlines(client)
  context.subscriptions.push(client.onDidChangeState(({ newState }) => showState(status, newState)))
  try {
    await client.start()
  } catch {
    showState(status, State.StartFailed)
  }
}

exports.deactivate = () => client?.needsStop() ? client.stop() : undefined
