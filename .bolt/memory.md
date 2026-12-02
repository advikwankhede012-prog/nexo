# Project memory

## Product intent & audience

- AI chat application with multi-provider support
- Includes a dashboard and an admin panel
- Target users: end users chatting with AI; admins managing configuration

## Brand personality & voice

- Not yet defined; awaiting user direction

## Visual design & UX direction

- Not yet specified; awaiting user direction

## Decisions, constraints & rationale

- Framework: Vite + React
- AI providers configured (via env keys): OpenAI, Gemini, Anthropic, Groq, OpenRouter
- Provider API keys are currently unset/placeholder — wiring keys is an open task
- Multi-provider architecture chosen to give flexibility across AI backends

## Open questions & assumptions

- Assuming app has provider-switching UI and message handling already scaffolded
- Key capabilities, auth, and admin features need user confirmation
- Design language, tone, and UX patterns not yet specified by user
- Priority task unclear: feature work vs. design refresh vs. fixing existing issues vs. connecting API keys