import test from 'node:test'
import assert from 'node:assert/strict'
import { parseResearchResult, searchWikipedia, validateResearchRequest } from './research'

test('research request enforces question and local model limits', () => {
  assert.deepEqual(validateResearchRequest({ query: 'How do solar cells work?', model: 'qwen2.5:3b' }), {
    query: 'How do solar cells work?', model: 'qwen2.5:3b',
  })
  assert.throws(() => validateResearchRequest({ query: ' ', model: 'qwen2.5:3b' }), /1–500/)
  assert.throws(() => validateResearchRequest({ query: 'x'.repeat(501), model: 'qwen2.5:3b' }), /1–500/)
  assert.throws(() => validateResearchRequest({ query: 'Question', model: 'https://example.com/model' }), /local model/)
})

test('Wikipedia search uses a fixed host, polite request headers, and returns canonical sources', async () => {
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(String(input))
    assert.equal(url.origin, 'https://en.wikipedia.org')
    assert.equal(url.pathname, '/w/api.php')
    assert.equal(url.searchParams.get('gsrsearch'), 'solar cells')
    assert.equal(new Headers(init?.headers).get('user-agent')?.startsWith('PersonalOS/'), true)
    assert.equal(init?.redirect, 'error')
    return Response.json({ query: { pages: [
      { pageid: 1, title: 'Solar cell', fullurl: 'https://en.wikipedia.org/wiki/Solar_cell', extract: 'A solar cell converts light into electricity.' },
      { pageid: 2, title: 'Not a source', fullurl: 'https://example.com/fake', extract: 'Invalid host.' },
    ] } })
  }
  const sources = await searchWikipedia('solar cells', fetcher)
  assert.equal(sources.length, 1)
  assert.equal(sources[0].id, 'wiki:1')
})

test('Wikipedia rate limits and network errors are presented safely', async () => {
  await assert.rejects(() => searchWikipedia('question', async () => new Response(null, { status: 429 })), /rate limiting/)
  await assert.rejects(() => searchWikipedia('question', async () => { throw new Error('private network detail') }), /unavailable/)
})

test('research findings must have bounded text and cite only supplied sources', () => {
  const source = { id: 'wiki:1', title: 'Solar cell', url: 'https://en.wikipedia.org/wiki/Solar_cell', extract: 'A solar cell converts light.' }
  assert.deepEqual(parseResearchResult(JSON.stringify({ findings: [{ text: 'Cells convert light to electricity.', sourceIds: ['wiki:1'] }] }), [source]).findings[0].sourceIds, ['wiki:1'])
  assert.throws(() => parseResearchResult(JSON.stringify({ findings: [{ text: 'Unsupported', sourceIds: ['wiki:999'] }] }), [source]), /invalid citation/)
})
