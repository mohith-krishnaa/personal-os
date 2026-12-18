# Research Agent V1

Research Agent V1 searches up to five English Wikipedia articles for a signed-in user's question, then asks an Ollama model on the same computer to produce up to eight cited findings.

## Free services and data flow

- Wikimedia's public MediaWiki Action API supplies search results and article introductions. The integration uses a fixed HTTPS host, limits results and extract lengths, disallows redirects, sends a descriptive User-Agent, and handles rate limiting.
- The research question is sent to Wikimedia's public search API. Retrieved extracts and the question are sent to the configured local Ollama server. No task data is sent.
- Research output is held in the browser only; Personal OS does not store the query, answer, or source extracts.
- No API key, paid provider, database migration, or production Supabase write is required.
- Article links provide attribution and lead to each page's license and revision history. Users should verify important claims against sources.

## Limitations

The first version searches English Wikipedia only; it does not search the full web, evaluate primary sources, or guarantee that the model interpreted sources correctly. Each finding must cite one or more returned source IDs, and the server rejects invented citation IDs. Use a local deployment with Ollama; a hosted server cannot reach a model running on a user's computer.

## Verification

The feature tests cover question/model bounds, fixed-host search behavior, canonical-source filtering, request headers, redirect refusal, rate-limit and network errors, citation validation, and local model generation. GitHub CI runs the full migration replay, application test suite, typecheck, and production build.
