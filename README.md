# Study Sprint

Study Sprint turns a topic and a time budget into a study plan. Chat to draft or revise a plan, then save it and return later to pick up where you left off.

## Try it

Open the [live demo](https://cf.operas.pt).

1. Send `I have 30 minutes to study SQL joins.` The chat should suggest timed steps that total 30 minutes.
2. Click **Save latest plan** or ask the chat to save it. The saved plan should appear beside the conversation.
3. Reload the page. The chat and saved plan should return. Click **Show in chat** or ask `What’s my saved plan?` to retrieve it from memory.
4. Ask for a 20-minute version. The saved 30-minute plan stays in place until you save the revision.

## How it works

| Assignment component | Implementation                                                                                                                                                                  |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| LLM                  | Workers AI runs `@cf/meta/llama-3.3-70b-instruct-fp8-fast` and returns structured study-plan drafts.                                                                            |
| Coordination         | A Worker routes chat to a Cloudflare Agent. The agent checks that planned steps add up to the duration, saves the exact draft when asked, and recalls it directly from storage. |
| User input           | A React chat interface is deployed as Worker static assets.                                                                                                                     |
| Memory               | Each browser gets a random room ID. A SQLite-backed Durable Object stores that room’s saved plan and recent chat history.                                                       |

The demo has browser-scoped sessions. A different browser or clearing site data starts a new room.

## Run locally

Use Node.js 22.12 or newer and a Cloudflare account with Workers AI access.

```sh
npm ci
npx wrangler login
npm run dev
```

Open the address printed by Vite. The app and Durable Object run locally. The `AI` binding uses your Cloudflare account for inference.

```sh
npm run check
npm run build
```

`npm run check` checks formatting, lint, and TypeScript.

## Deploy

The production demo at `cf.operas.pt` uses Cloudflare Workers Builds. The Study Sprint Worker is connected to [oPeras1/study-sprint](https://github.com/oPeras1/study-sprint) for automatic builds and deployments from GitHub.

For a manual deployment, run `npm run deploy`. It builds the frontend and Worker with Vite, then deploys them with Wrangler. If you deploy to your own account, change the Worker name and custom domain in `wrangler.jsonc`. To use a `workers.dev` hostname, remove `routes` and set `workers_dev` to `true`.

## Credits and AI assistance

The project uses the [Cloudflare Agents starter](https://github.com/cloudflare/agents-starter) as its base. See [PROMPTS.md](PROMPTS.md) for notes on AI assistance.
