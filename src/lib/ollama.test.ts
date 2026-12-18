import test from 'node:test'
import assert from 'node:assert/strict'
import { generateLocalAssistantResponse, generateLocalResearchResponse, getLocalOllamaBaseUrl, listLocalModels, LocalModelUnavailableError } from './ollama'

test('Ollama endpoint only permits local loopback servers', () => {
  assert.equal(getLocalOllamaBaseUrl('http://localhost:11434'), 'http://localhost:11434')
  assert.equal(getLocalOllamaBaseUrl('http://[::1]:11434'), 'http://[::1]:11434')
  assert.throws(() => getLocalOllamaBaseUrl('https://example.com'), LocalModelUnavailableError)
  assert.throws(() => getLocalOllamaBaseUrl('http://localhost:11434/api'), LocalModelUnavailableError)
  assert.throws(() => getLocalOllamaBaseUrl('http://user:secret@localhost:11434'), LocalModelUnavailableError)
})

test('model listing returns sorted valid local model names', async () => {
  const fetcher: typeof fetch = async (input) => {
    assert.equal(String(input), 'http://127.0.0.1:11434/api/tags')
    return Response.json({ models: [{ name: 'zeta:latest' }, { name: 'alpha:3b' }, { name: '../bad' }, {}] })
  }
  assert.deepEqual(await listLocalModels(fetcher, 'http://127.0.0.1:11434'), ['alpha:3b', 'zeta:latest'])
})

test('Ollama requests JSON-only, non-streaming output and validates the result', async () => {
  const fetcher: typeof fetch = async (input, init) => {
    assert.equal(String(input), 'http://127.0.0.1:11434/api/chat')
    const body = JSON.parse(String(init?.body))
    assert.equal(body.stream, false)
    assert.equal(body.model, 'local-model:latest')
    assert.ok(body.format.properties.tasks)
    return Response.json({ message: { content: JSON.stringify({ summary: 'Two steps', tasks: [{ title: 'Draft outline', description: null, estimated_minutes: 30 }], focusTaskIds: [] }) } })
  }
  const result = await generateLocalAssistantResponse('local-model:latest', 'brain_dump', 'write a report', null, [], fetcher, 'http://127.0.0.1:11434')
  assert.equal(result.tasks[0].title, 'Draft outline')
})

test('model listing reports an unavailable local service without leaking endpoint details', async () => {
  const fetcher: typeof fetch = async () => { throw new Error('connection refused') }
  await assert.rejects(() => listLocalModels(fetcher, 'http://127.0.0.1:11434'), /Start Ollama locally/)
})

test('local research generation returns only validated source citations', async () => {
  const source = { id: 'wiki:42', title: 'Solar cell', url: 'https://en.wikipedia.org/wiki/Solar_cell', extract: 'A solar cell converts light.' }
  const fetcher: typeof fetch = async (input, init) => {
    assert.equal(String(input), 'http://127.0.0.1:11434/api/chat')
    const body = JSON.parse(String(init?.body))
    assert.equal(body.stream, false)
    assert.ok(body.format.properties.findings)
    assert.match(body.messages[1].content, /wiki:42/)
    return Response.json({ message: { content: JSON.stringify({ findings: [{ text: 'Solar cells convert light to electricity.', sourceIds: ['wiki:42'] }] }) } })
  }
  const result = await generateLocalResearchResponse('local-model:latest', 'How do cells work?', [source], fetcher, 'http://127.0.0.1:11434')
  assert.equal(result.findings[0].sourceIds[0], 'wiki:42')
})