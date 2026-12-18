# AI Assistant V1

The assistant uses an Ollama model running on the same computer as the Personal OS server. It has no API key, paid model provider, cloud fallback, database migration, or saved conversation history.

## Setup

1. Install Ollama and download a model on the computer that runs Personal OS.
2. Start Ollama and confirm a model appears in `ollama list`.
3. Run the Personal OS Next.js server on that same computer. The assistant uses `http://127.0.0.1:11434` by default; `OLLAMA_BASE_URL` can select another loopback address.
4. Sign in and open **Assistant**. Choose an installed model.

The integration calls Ollama's local model-list endpoint and non-streaming chat endpoint. See the [Ollama API introduction](https://github.com/ollama/ollama/blob/main/docs/api/introduction.mdx) and [chat API](https://github.com/ollama/ollama/blob/main/docs/api.md#generate-a-chat-completion) for the current local API format.

## Actions and privacy

- Brain dump creates draft task suggestions.
- Breakdown creates draft child-task suggestions for an owner task.
- Daily briefing summarizes open task context and may suggest focus task IDs.
- The model cannot write to Supabase or invoke app tools. Each suggested task is schema-validated and saved only after the user presses **Add to tasks**. Existing task ownership, project, parent, RLS, and request-idempotency checks still apply.
- Prompts and task context are sent to the local Ollama server. The feature rejects non-loopback model endpoints; do not expose an unauthenticated Ollama server to the public internet.
- The task model output is untrusted and is strictly parsed. Briefings cannot contain task suggestions, and focus IDs must belong to the current user's supplied task list.

The assistant currently requires Personal OS and Ollama to run on the same computer. A serverless deployment whose localhost is not the user's computer cannot reach the user's local Ollama process. The assistant returns an unavailable message in that setup; other application features continue to work.

## Verification

Unit coverage validates request limits, prompt boundaries, model response parsing, task ownership references, task-save fields, local-only endpoint checks, and Ollama response handling. The GitHub CI workflow runs the full application tests, typecheck, and build.
