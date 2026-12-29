const path = require('node:path')
const { LanguageClient, TransportKind } = require('vscode-languageclient/node')

let client

exports.activate = async () => {
  const binary = process.platform === 'win32' ? 'heme-patent-lsp.exe' : 'heme-patent-lsp'
  const command = path.join(__dirname, 'bin', binary)
  const documentSelector = [
    { language: 'heme-patent-us', scheme: 'file', pattern: '**/*.uspat' },
    { language: 'heme-patent-jp', scheme: 'file', pattern: '**/*.jppat' }
  ]
  client = new LanguageClient(
    'heme-patent', 'Heme Patent Claims',
    { command, transport: TransportKind.stdio, options: { cwd: path.dirname(command) } },
    { documentSelector }
  )
  await client.start()
}

exports.deactivate = () => client?.stop()
