# Study Sprint AI prompts

I used Codex across the project.

## React markup and CSS

> Generate the JSX and CSS for the Study Sprint chat. Integrate the markup into `src/app.tsx` and put the styles in `src/styles.css`. Show the conversation, message input, and a few example prompts. Put the saved plan beside the chat on desktop and below it on mobile. Make the input and buttons usable with a keyboard.

## Study coach system prompt

> Help me write a system prompt. If the user leaves out the topic or time available, ask for it. Otherwise, make a short study plan with concrete steps whose minutes add up to the requested total. Include a quick way to check understanding. Return JSON with `reply`, `title`, `totalMinutes`, and `steps`. The app takes care of saving, so the model should only suggest the plan.

## Save and recall regexes

> Help me match simple chat commands in `src/server.ts`. Recognize phrases like “save it,” “save the latest plan,” and “what’s my saved plan?” regardless of capitalization or final punctuation. Match the whole message so “revise my saved plan to 20 minutes” goes through the normal drafting flow.

## Plan validation

> Help me validate the Workers AI response. Check that the plan has a title and timed steps, then add up the step durations and compare them with `totalMinutes`. If they disagree, ask the user to retry and keep the existing saved plan available.

## README

> Write the README based on the code in this repo. Study Sprint is a React chat app that uses Workers AI to draft study plans and a Cloudflare Durable Object to remember them. Include the demo at `https://cf.operas.pt`, how to run it with Wrangler, and a quick test using a 30-minute SQL joins plan. The test should cover saving the plan, refreshing the page, and asking the chat to recall it.

## Cloudflare automatic builds

> I’ve connected the Study Sprint repository to Cloudflare Workers Builds. Update the README to explain how the app is built and deployed automatically from GitHub. Include the manual deployment command for anyone deploying from their own checkout.
