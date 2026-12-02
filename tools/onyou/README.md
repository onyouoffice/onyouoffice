# Onyou Office identity

The identity values live in `packages/i18n/src/product-identity.json`. The app
and electron-builder consume them directly. Run `node tools/onyou/rebrand.mjs`
to apply the corresponding manifests, renderer titles, CLI, launchers and skill.
Use `--check` to report drift without writing. Run `node --test
tools/onyou/identity.test.mjs` to check the public manifests and packaging policy.

The desktop uses `Onyou Office` for installed Electron profiles and
`OnyouOffice-Dev` for unpacked ones. `GENOFFICE_USER_DATA` still selects a
scratch profile in unpacked runs. The command, MCP registration, skill and
home data directory use `onyouoffice`. The workspace package scopes,
environment variable spellings and document identities retain their upstream
forms.

The release feed is the public GitHub repository named in the identity. The
packaging commands use `--publish never`. As in 1.0, the feed does not depend
on a secret. A separate, authorized release attachment can use the ordinary
GitHub Actions token. The source and packaged app carry the upstream license,
attribution and the modified-file list.

## Upstream service inventory

| Host or route found in the base                                                                                                                                                                                                                  | Onyou Office behavior                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `www.genspark.ai/api/office_addin_auth/{device_code,token,session,verify}` and the browser approvals at `genspark.ai/device`, `www.genspark.ai/device`, `www.genspark.ai/login`, `auth.genspark.ai/device` and `auth.staging.genspark.ai/device` | Disabled at the login and recovery entry points. Approval variants with query strings and staging hosts appear in URL-handling fixtures.                            |
| `www.genspark.ai/api/api_tokens/{create,revoke}`                                                                                                                                                                                                 | Account keys are neither read nor minted. Sign-out and recovery cannot call these routes.                                                                           |
| `www.genspark.ai/api/llm_proxy/v1/chat/completions`, `www.genspark.ai/api/anthropic/v1/messages`, `llm.genspark.ai`                                                                                                                              | Removed from provider selection. The adapter and shared AI fetch gate reject upstream proxy calls. The latter hostname also appears in test fixtures.               |
| `www.genspark.ai/api/native-waf/{pass,token-pass}`                                                                                                                                                                                               | The upstream auth and LLM gates prevent admission requests.                                                                                                         |
| `www.genspark.ai/api/tool_cli/*`, `/api/tool_cli/aidrive/upload`, `/api/cli_auth/{device_code,token}`, `/api/files/*`, `/api/second-brain/*` and `/api/gsk-mesh/checkupdate/*`                                                                   | Routes belonging to the upstream GSK package. The dependency and installer resources are removed. Entry-point resolution also rejects inherited CLI paths and keys. |
| `www.genspark.ai/credit-usage` and upstream project pages, including `/agents`                                                                                                                                                                   | Account credit and cloud-project controls are hidden and the external navigation handlers are guarded.                                                              |
| `sspark.genspark.ai/a.png`, `sspark.genspark.ai/img1`, `genspark.ai/a.png`                                                                                                                                                                       | Electron and the shared remote-image loader block these hosts. The example paths are also present in tests.                                                         |
| `genspark.ai`, `www.genspark.ai`, `staging.genspark.ai`, `www.staging.genspark.ai`, `www.genspark.ai/api/x`, `genspark.ai/x` and `*/pricing`                                                                                                     | Remaining hosts or paths are upstream examples and fixtures. App links to the upstream sites are removed or use the Onyou Office website.                           |
| `genoffice.ai`, `genoffice.ai/docs`, `genoffice.ai/join`                                                                                                                                                                                         | Product and community links go to the Onyou Office website. The upstream group and credits offer are absent from onboarding.                                        |
| Google Analytics Measurement Protocol, `www.google-analytics.com/mp/collect`                                                                                                                                                                     | Tracking is a no-op and the builder ignores upstream analytics credentials.                                                                                         |
| `github.com/genspark-ai/genoffice`, `api.github.com/repos/genspark-ai/genoffice`, `GENOFFICE_UPDATE_URL` and the build-injected font CDN                                                                                                         | App links and updates use Onyou Office's repository. The legacy update and packaged font overrides are ignored. Dev can use a non-upstream font mirror.             |
| `schemas.genspark.ai/genoffice/2026/relationships/redactions` and `genspark.ai/genoffice/redaction/2026`                                                                                                                                         | Preserved as OOXML relationship and namespace identifiers. These identifiers do not represent app network calls.                                                    |

The grep inventory also includes upstream comments, legal notices, historical
docs and build recipes, compatibility identifiers, untranslated dictionaries
used by the runtime branding layer and test cases for the disabled transports.
The legacy Docker recipe in `packaging/` is a reference source. The current
product uses the Electron build configuration.
