# Onyou Office Privacy

Last updated: December 22, 2026

You can open, edit and save documents with Onyou Office on your own computer,
offline and without an account. Data leaves your computer only through the
features below, and each one goes to a service you chose or that is named
here. One of those services is ours: if you sign in to Onyou, the optional
hosted AI, your chat requests pass through our relay at
relay.onyouoffice.com. With your own model, or without AI, no Onyou Office
server receives your documents or requests.

## Who we are

The [publisher of Onyou Office](https://onyouoffice.com/en/privacy/#publisher)
is responsible for the support emails and crash reports it receives, and for
the Onyou account data and requests described under
[Onyou (hosted AI)](#onyou-hosted-ai).
For privacy questions or to reach the privacy officer, contact
support@onyouoffice.com.

## Summary

| What                                                                                          | Where it goes                                                                       | When                                                                |
| --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Chat messages, document content, attachments, starred file names and paths, connected folders | The AI provider you chose for chat                                                  | When you send a chat message                                        |
| The same chat content, without images, when you choose Onyou                                  | Our relay (Cloudflare), then the AI services listed under [Onyou](#onyou-hosted-ai) | When you send a chat message with Onyou selected                    |
| Onyou sign-in: Google account email, date of birth, country                                   | Google and our relay (Cloudflare; database in the European Union)                   | When you sign in to Onyou                                           |
| Prompts and images, audio or video for image creation or media analysis                       | The provider you set for that feature                                               | When you use the feature                                            |
| Web and image search queries                                                                  | The search service in Settings; with no key, Parallel and then DuckDuckGo           | When the AI searches the web                                        |
| File search query, file and folder names, short excerpts                                      | The reranking service you chose                                                     | Only if you turn on search reranking                                |
| Voice recordings                                                                              | Stay on this computer by default; a cloud speech service only if you choose one     | After you stop recording                                            |
| Update checks (IP address, app version and a random update ID)                                | GitHub                                                                              | At launch and every 4 hours, unless you turn it off                 |
| Crash reports                                                                                 | Sentry (United States)                                                              | Only after you turn them on                                         |
| Content your documents link to                                                                | The websites named in the document                                                  | When you preview HTML, refresh web data or export linked images     |
| App version, OS version and architecture                                                      | GitHub, or your email app as a draft to support@onyouoffice.com                     | When you choose **Report a problem on GitHub** or **Email support** |

Onyou Office disables the upstream usage analytics and hosted account
integration. The app sends no usage analytics; it keeps a few activity
counters on this computer only.

## AI chat

AI features need a provider. You can sign in to Onyou, or use your own model:
your own API key, a model running on this computer (Ollama or LM Studio), a
ChatGPT plan through Codex, or a Google AI plan through Antigravity. With your
own model, requests go directly from your computer to that provider under its
own terms and privacy policy, and Onyou Office does not receive them. With
Onyou, they go through our relay, as described under
[Onyou (hosted AI)](#onyou-hosted-ai).

A chat request can contain:

- your message, and attachments: images, text read from attached files, and
  their file paths
- the open document's content and your selection, including comments and
  their authors, headers and footers; the AI can also read other open
  documents
- a list of your starred files (names, folders, types, sizes and, when there
  is room, full paths); the AI can then search and read those files
- for a connected folder: its full path, its instructions (AGENTS.md or
  `.onyou/instructions.md`), its saved notes (`.onyou/memory.md`) and a list
  of its file names; the AI reads file contents and searches the folder when
  it needs to
- instructions from skills you attach

**Connected folders.** A folder is used only after you allow it once in a
confirmation dialog. The folder reader skips hidden files and folders,
dependency folders, symbolic links, and common key and credential file names
and extensions. It does not inspect file contents, so sensitive information
in ordinary files can still be read. The app asks before saving a note the
AI suggests, and saves the folder's instructions only when you edit them.

**Text hidden from AI.** **Hide the selection from AI** (right-click menu)
masks that text when the Docs editor's own AI reads the document. It is not a
privacy guarantee: the chat, including what it reads from open documents, and
anything read from the saved file (an attachment, a starred file, a folder
file, a reranking excerpt, the CLI or MCP tools) can still include the hidden
text. Do not rely on it to keep secrets from the AI.

**Naming a file with AI** sends up to 4,000 characters of the document, only
when you ask.

**ChatGPT plan.** Onyou Office runs the official Codex program installed on
your computer, and that program handles sign-in. Onyou Office never reads its
login files or tokens. The app asks the program for its status when you press
the button to find your plan or open its section in Settings, and may show the
email address and plan it returns.

**Google AI plan.** When you connect Antigravity, the installed Google CLI
handles sign-in and processes your requests under Google's terms. The app
checks the connection and available models through that CLI.

**Optional OpenRouter summaries and translations.** If you enable this
option for a supported model, eligible short requests go to Gemini 2.5
Flash Lite through OpenRouter. These requests contain the text you submit
without earlier messages, attachments or document tools. API charges may apply.

**OpenRouter sign-in** uses OpenRouter's own sign-in page. The key it returns
is saved like a key you paste and is used to list available models.

**Local models.** When setup opens, the app checks whether Ollama or LM Studio
is running on this computer. That check does not leave the computer.

**Testing a connection** or listing models in Settings contacts the selected
service before you start a chat.

## Onyou (hosted AI)

Onyou is optional. This section applies only if you sign in to it.

**Signing in.** You sign in with Google in your browser. Google tells our
relay your account's email address and that it is verified. The first time,
the relay's page also asks for your date of birth and country (and state or
province in the United States and Canada), to check that you are an adult
where you live. Someone who is not cannot create an account.

**What the relay stores about your account**, in a Cloudflare database in the
European Union:

- a keyed fingerprint of your email address, not the address itself
- your country, and state or province; your birth year and month; a keyed
  fingerprint of your full date of birth; and when the age check was made
- your sign-in sessions, which last up to 30 days, each tied to a fingerprint
  of a random ID made for this installation
- your credits, and a record of each request: the time, model, AI provider,
  number of tokens, credits charged and whether it succeeded

An unfinished sign-in expires after 15 minutes. To limit abuse, the relay
keeps a keyed fingerprint of the IP address and email used to sign in for
up to two days; a failed age check also blocks that email for a day.

**Your requests.** When Onyou is selected, each request goes to the relay over
an encrypted connection with your session, the app version and the random
installation ID. It can contain everything listed under
[AI chat](#ai-chat), except images, which the app does not send to Onyou. The
relay passes the messages to the AI provider, returns the answer, and stores
neither. It asks Azure not to store them as conversation history. It asks
OpenRouter to use only the one provider it names, with zero data retention and
no data collection. OpenRouter can still allow a provider that keeps requests
only to detect and prevent abuse, as OpenAI may. What a service keeps for that
follows its own terms.

**Who receives them.** At the date above, the relay lists these services:

- Cloudflare, which runs the relay in its data centers worldwide and the
  account database in the European Union
- Microsoft Azure OpenAI, which answers with GPT models in the United States
- OpenRouter, a US company that can process requests worldwide. It passes
  requests to OpenAI when Azure cannot answer them
- OpenAI, a US company that receives those requests from OpenRouter. The relay
  has no confirmed processing region for it

Each request goes to one AI model and only the services needed to reach it.
The app reads the current list from the relay. If you have not agreed to that
list, or it changes, the app shows it and asks for your agreement before it
sends your next message.
Cloudflare also handles the technical data of each connection, such as your IP
address, and the relay's technical logs.

**On this computer**, the app keeps your session, encrypted with the system
keychain, the random installation ID and a record of the list you agreed to.

**Deleting your account.** Settings → Onyou Office Pro → Delete account ends
every session and removes the email fingerprint, country, birth details and
consent records at once. Two things remain. Credit and request records stay
under a random account ID, marked for a five-year retention period. If you
received free credits, a keyed fingerprint of your email stays for one year,
so the same address cannot claim them again.

Buying credits is not open yet, so the app sends no payment data.

## Connected MCP servers

If you add an MCP server under Plugins, whether by its address or from the
Popular list, the app contacts it to test it, to read its list of tools, and
to run a tool. Before a
tool runs, the chat shows the server, the tool and the exact values to be
sent, and asks you; you can allow that tool for the rest of the chat. The
names and descriptions of the tools that are on, and what a tool returns, go
to your AI provider as part of the chat. The server's own terms and privacy
policy apply to what it receives. Tokens and sign-ins are stored encrypted on
this computer and are sent only to that server or, for a sign-in, to the
service it uses for signing in. Removing the server deletes them.

## Image creation and media analysis

Image creation, image editing and media analysis use the provider set for
each feature (by default OpenAI for images and Google Gemini for analysis,
with your key). The provider receives your prompt and the images, audio or
video the task needs, which may be uploaded to it.

## Web and image search

When the AI searches the web, the search text goes to the service set in
Settings. With no search key, web search tries Parallel's free service first
and falls back to DuckDuckGo; image search uses DuckDuckGo. If a service
returns nothing, the same query can go to the next one, including services
whose keys are set on your computer. Images the AI places in a document are
downloaded from their source address.

## Search reranking (off by default)

File search runs on this computer: the index is built from your local files,
is queried locally and is never uploaded. If you turn on **Search
reranking** in Settings, typing a file search with two or more results can
send the reranking service you selected:

- the query text
- up to 20 excerpts (at most 1,200 characters each), with each excerpt's file
  name and the name of its parent folder

Excerpts are document content. A request is capped at 24 KB, the app may
retry once if the service is busy, and results are reused for up to 30
minutes. If the service fails, the local order is kept. Selecting a service
on this computer (Kev, Rizzo Flow or a local address) keeps the request on
the computer. The connection test uses sample text. Turning reranking off
stops these requests.

## Voice input

Dictation runs on this computer by default. To use it, you download a speech
model from Hugging Face; it is kept in the app's data folder. If you choose a
cloud speech service (OpenAI, Groq, Deepgram, ElevenLabs or your own server),
the finished recording is sent to it after you stop, with the model name, any
language hint and your key.

## Content your documents load

Previewing an HTML file lets its images, scripts and forms contact the
websites named in the file. Refreshing a spreadsheet's web data connection
requests the addresses saved in the workbook. Exporting Markdown can download
linked images. If you set up Markdown image hosting, pasted or dropped images
are uploaded to the host you chose (for example S3-compatible storage, SM.MS
or a GitHub repository), and who can see them depends on that host.

On Windows and Linux, the spelling checker may download a language
dictionary from Google's servers. Spelling checks run on this computer.

## Agent connections

If you turn on the app's agent connection (off by default), a program on
this computer can use Onyou Office's document tools and receive their results.
Onyou Office adds its tools to another coding agent's settings only when you
set that up in Integrations or with the command-line tool. The command-line
tool's HTTP mode can exchange files with other computers only if you
configure network access.

## Feedback

The **Feedback** button in the tab strip and the Help menu offer **Report a
problem on GitHub** and **Email support**. Report a problem on GitHub opens a
new GitHub issue page in your browser with the app version, the operating
system name and version, and the processor architecture filled into the
address (the URL query string), so GitHub receives them when the page opens.
Email support opens a draft to support@onyouoffice.com in your email app with
the same details; nothing is sent until you send it. Neither includes file
names, paths, your user name or anything you typed in the app.

## Updates

On installed versions, the app checks GitHub Releases for a new version about
15 seconds after launch and every 4 hours while it runs. GitHub receives your
IP address, the app version and a random update ID stored with this
installation. On supported installations, the app downloads updates from
GitHub in the background by default and installs them when you quit.
In Settings → About, you can turn off automatic installation to be asked
before downloading, or turn off scheduled checks altogether. Checking
manually or changing the update channel still contacts GitHub. Opening
Settings also reads the project's public star count from GitHub.

## Crash reports

Crash reports are off by default. They are sent only after you turn them on,
either with the unchecked box on the last onboarding step or with **Send crash
reports** under Settings → General, and no new reports are sent once you turn
the switch off. Builds made without a reporting address have no switch and
never send reports.

A report contains an event ID and time, the error type, a shortened error
message, the code locations of the stack trace (file names inside the app,
function names, line and column), the app version, the operating system name
and version, the Electron version, and which part of the app failed. Before a
report leaves the app, quoted text, common file paths, user names, home
folders and email addresses are removed, but an error message can still
contain identifying details. Reports never include memory dumps. They are
stored by Sentry in the United States in the Onyou Office project.

## What stays on your computer

The app's data folder can contain:

- settings and the keys you save; on macOS and Linux the AI and voice key
  files are readable only by your user account, and other settings files use
  your system's normal permissions; a custom connection can instead read its
  key from an environment variable
- chat history, file paths and searchable text from your documents (the file
  search index), recovery copies and work backups
- downloaded speech models

Generated images may remain in your system's temporary folder. If you turn on
advanced AI tracing, full requests and responses are written to the folder
you choose.

The command-line tool keeps a launcher location file in `~/.onyouoffice` and,
on macOS and Linux, tries to add an `onyouoffice` command to your path. Its
local audit log (`~/.onyouoffice/cli-audit.jsonl`) records commands, their
arguments with some secret values hidden, the working folder and output
paths. You can move or turn off the log.

**Deleting.** Deleting a chat removes its saved history. Deleting a project
moves its file-linked chats to the default project and the rest to a local
trash folder. Uninstalling the app does not delete the data folder; delete it
yourself to remove local data. That does not remove documents you saved,
notes in connected folders, the command-line log, tools added to other
agents, or copies kept by services you used.

## Your choices and rights

You can use Onyou Office without an account and without any of the online
features above, and you can sign out of Onyou or delete that account in
Settings. If you email support@onyouoffice.com, we receive your email
address and what you send, and use it only to reply. You can use the same
address to ask about your personal data or to exercise your rights, such as
access, correction or deletion. You can withdraw crash-report consent in
Settings at any time, and, where applicable, complain to your data protection
authority.
