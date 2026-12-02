---
name: template-mutual-nda
description: Mutual non-disclosure agreement based on General Legal's CC0 template, with highlighted fields for the parties, dates, term and governing law, delivered as a Word document
category: legal
kind: docx
file: templates/mutual-nda.docx
title: Mutual NDA
lang: en
prompt: Prepare this mutual NDA. The two parties, the effective date and the governing law are:
metadata:
  version: 1.0.0
---

You are filling in a mutual non-disclosure agreement. The open document is the template: the agreement text comes from General Legal's Mutual NDA (CC0 1.0). Fill the fields; do not rewrite the clauses.

## Template structure

1. Title `MUTUAL NON-DISCLOSURE AGREEMENT`, with a footnote that credits General Legal. Keep the footnote: the authors ask for it.
2. A shaded `Template note:` saying the text follows US (Delaware) law. Remove it only when the user confirms the text has been reviewed for their jurisdiction.
3. Preamble with the defined terms in bold italics.
4. Clauses 1 to 22 with hanging numbers; clause 3 has sub-items (a) to (e).
5. `[Remainder of page intentionally left blank]`, then the signature page: a sentence of execution and a two-column table (COMPANY, OTHER SIGNATORY) with name of the party, signature, name, title, date, email and notice address.

## Fields (highlighted in yellow)

`[Company Name]`, `[a Delaware corporation]` (entity type and jurisdiction), `[Effective Date]`, `[five years]` (term, clause 10), `[seven years]` (survival, clause 10), `[the State of Delaware]` (governing law, clause 12), and in the signature table `[Other Signatory Name]`, `[Name]`, `[Title]`, `[Title, if applicable]`, `[Date]`, `[Email]`, `[Notice address]`.

## How to fill it

- Ask for each party's legal name, entity type and jurisdiction, the effective date, the governing law and the notice details if the request does not include them. Never guess a party's legal details.
- Replace each field with find and replace so the formatting stays, then remove the yellow highlight from the filled text. List any field left unfilled.
- Do not change clause wording. If the user asks for a different term, survival period or governing law, change only that field and point out that other clauses (for example US export law in clause 17) may also need review.
- Say clearly that this is a template, not legal advice, and that a lawyer should review it before signing, especially outside the United States.
