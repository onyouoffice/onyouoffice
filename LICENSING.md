# Licensing

Onyou Office is open source. You can download it, use it, study it, change it
and share it for free. This page explains which license covers which part of
the repository and when you need a separate commercial license.

This page is a plain-English summary. The license texts themselves are what
apply: [LICENSE](LICENSE) (AGPL-3.0) and [LICENSE-APACHE](third-party/licenses/LICENSE-APACHE)
(Apache-2.0).

## Which license covers what

| Part                                                                                      | License                                                                                    |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Onyou Office as a whole (the combined application and installers)                         | [GNU Affero General Public License v3.0 only](LICENSE) (`AGPL-3.0-only`)                   |
| Changes and additions made by the Onyou Office Authors                                    | `AGPL-3.0-only`                                                                            |
| Code that comes from GenOffice, including the `@genoffice/*` packages, as it was upstream | [Apache License 2.0](third-party/licenses/LICENSE-APACHE), Copyright 2026 Mainfunc, Inc. (see [NOTICE](NOTICE)) |
| Bundled third-party components, fonts and data                                            | Their own licenses, listed in [NOTICE](NOTICE) and in `THIRD-PARTY-NOTICES.txt`            |
| The Onyou Office name and logo                                                            | Not licensed under any of the above. See [TRADEMARK.md](TRADEMARK.md)                      |

Changes and additions to Onyou Office are Copyright 2026 The Onyou Office
Authors.

Code that comes from GenOffice keeps its Apache-2.0 terms. You can still take
such a file from this repository and use it under Apache-2.0, as long as you keep its
notices. The files the Onyou Office Authors modified are listed in
[CHANGES.md](CHANGES.md). Our changes to those files are licensed under
`AGPL-3.0-only`.

The `license` field of the root `package.json` is `AGPL-3.0-only`. The
`@genoffice/*` workspace packages keep the `Apache-2.0` field they have
upstream, because that field describes the Apache-2.0 code they hold. It does
not relicense the Onyou Office Authors' changes to those packages, which are
`AGPL-3.0-only` (the modified files are listed in [CHANGES.md](CHANGES.md)). When you
distribute Onyou Office or a modified version, the AGPL-3.0 covers the
whole application. Workspace packages that the Onyou Office Authors added,
such as `@genoffice/rtf`, use `AGPL-3.0-only`.

## What you can do for free

Under the AGPL-3.0, without asking us:

- Use Onyou Office for any purpose, personal or professional, including inside
  a company.
- Change it, and use your changed version yourself or inside your organization.
- Share copies of Onyou Office, changed or unchanged, as long as you share
  them under the AGPL-3.0 with the complete corresponding source code.
- Charge for copies or for services around them. The AGPL-3.0 allows this, as
  long as everyone who receives the software also gets the full source code
  under the AGPL-3.0.

If you run a changed version as a service that other people use over a
network, the AGPL-3.0 requires you to offer those users the source code of
your changed version (section 13).

## When you need a commercial license

You need a written commercial license from us if you want to do any of these
without meeting the AGPL-3.0 conditions:

- Distribute Onyou Office, or a product built on it, as closed-source or
  proprietary software.
- Embed Onyou Office, or parts of it under the AGPL-3.0, in a closed product.
- Offer a hosted or network service based on a changed version of Onyou Office
  without publishing the changed source code to its users.

Only a written agreement grants a commercial license. Nothing else does:
not this page, a website, an email or a conversation. To ask about one,
write to [support@onyouoffice.com](mailto:support@onyouoffice.com).

A commercial license covers the code the Onyou Office Authors hold the rights
to. It does not change the Apache-2.0 terms of that code or the licenses
of third-party components. It does not grant rights to the Onyou Office name
or logo unless the agreement says so.

## Name and logo

The licenses above cover code and documentation. They do not grant any right
to use the Onyou Office name or logo, and the logo and icon artwork are not
licensed under the AGPL-3.0. A changed version you distribute must use its own
name and logo. See [TRADEMARK.md](TRADEMARK.md).

## Contributions

Pull requests are not accepted for now. See [CONTRIBUTING.md](CONTRIBUTING.md).
