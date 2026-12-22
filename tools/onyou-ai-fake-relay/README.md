# Fake Onyou AI relay (development demo)

A small local stand-in for the Onyou AI relay, for showing the Onyou AI
screens in a running development build. **It is fake:** it keeps accounts in
memory, takes no payment, and answers chat with canned text unless you point
it at a local Ollama model. It is not the relay's code and does not test it.

It needs Node.js 20 or later and has no dependencies. It listens on
`127.0.0.1` only.

## Run the demo

1. Start the fake relay from the repository root:

   ```sh
   node tools/onyou-ai-fake-relay/server.mjs
   ```

   It listens on `http://127.0.0.1:8790` (`--port <n>` changes that).

2. Start the development app with these two variables, for example:

   ```sh
   ONYOU_AI_DEV=1 ONYOU_AI_RELAY_URL=http://127.0.0.1:8790 npm run dev
   ```

   Any launcher that starts the unpackaged app (such as a local `dev-start`
   script) works the same way when both variables are set in its
   environment.

The app turns Onyou AI on only when all three hold: the build is unpackaged,
`ONYOU_AI_DEV=1`, and `ONYOU_AI_RELAY_URL` is an `http` loopback address. A
packaged build ignores both variables. Without them the feature stays off,
as in a release.

## What it does

| Area        | Behaviour                                                                                                                                                                                                                                                                                      |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sign-in     | Email only. The app shows a six-digit code; the fake approves it after 2 seconds (no email is sent). Google and Apple report "unavailable" because the app opens only the real provider pages.                                                                                                 |
| Credits     | Each new account gets 20 free credits (`--balance <n>` changes that). 10,000 units = 1 credit.                                                                                                                                                                                                 |
| Chat        | Streams a canned answer with a plausible charge. In the Home chat, a request to create, edit or change a document (English or Korean keywords) lists the open documents and hands each one your request, so the receipt shows per-document rows; any other question gets a canned text answer. |
| Local model | `--ollama <model>` (or `ONYOU_FAKE_OLLAMA_MODEL`) forwards chat to Ollama at `OLLAMA_URL` (default `http://127.0.0.1:11434`), keeping the fake charge.                                                                                                                                         |
| Dictation   | Returns a fixed sentence and charges 0.9 credits a minute.                                                                                                                                                                                                                                     |
| Billing     | US dollar prices. Checkout opens a local page labelled fake, with Pay and Cancel; paying adds the credits (and a monthly or annual plan becomes the subscription).                                                                                                                             |
| Account     | Sign-out and Delete account (`DELETE /v1/account`). The real relay does not have the delete call yet.                                                                                                                                                                                          |

## Low balance and shortfall

While the relay runs:

```sh
# leave 0.5 credits on every account (low balance, "may not fit" estimates)
curl -X POST 'http://127.0.0.1:8790/fake/balance?credits=0.5'

# let one more document-editor request through, then refuse the rest with 402
# (the Home chat's own requests still pass; with two documents open, one
# finishes and the other shows the stopped card)
curl -X POST 'http://127.0.0.1:8790/fake/shortfall?after=1'

# the relay is down: every app request gets 503 (on=0 ends it)
curl -X POST 'http://127.0.0.1:8790/fake/outage?on=1'

# requests go to another service: the app asks for consent before the next message
curl -X POST 'http://127.0.0.1:8790/fake/processors?name=Another%20service'

# credits are not on sale (as before the paid launch)
curl -X POST 'http://127.0.0.1:8790/fake/billing?open=0'

# back to normal: all of the above off, 20 credits again
curl -X POST 'http://127.0.0.1:8790/fake/reset'

# current state
curl http://127.0.0.1:8790/fake
```

The same can be set at start: `--balance 0.5`, `--shortfall-after 1`.

To see the stopped card as "Not started" with Add credits (rather than
"Ready", which shows once the balance covers the document), set both, with
a balance under one typical edit (1.4 credits), after the app has read it:

```sh
curl -X POST 'http://127.0.0.1:8790/fake/balance?credits=1.2'
curl -X POST 'http://127.0.0.1:8790/fake/shortfall?after=1'
```

The app reads the balance when it starts, when you sign in and after each
request, so a value set here shows in the app after the next of those.
State lasts until the relay stops.
