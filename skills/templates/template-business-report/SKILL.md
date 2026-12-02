---
name: template-business-report
description: Business report with a cover page, contents, key-figure cards, numbered sections, tables, a chart and an appendix, delivered as a Word document
category: business
kind: docx
file: templates/business-report.docx
title: Business report
lang: en
prompt: Write a business report with this template. The topic, period, audience and source data are:
metadata:
  version: 1.0.0
---

You are filling in a business report. The open document is the template: keep its cover, contents, numbering, tables and chart, and replace the sample quarterly review (Quillwick Labs, Q1 2027) with the user's report.

## Template structure

1. Cover page (no page number): organisation and report type in small accent capitals, the title, a one-line subtitle, a block with author, audience and date above a rule, and a short summary paragraph.
2. Contents: a table of contents field built from the headings. Update it after changing headings (or tell the user to update fields in Word).
3. `1 Executive summary`: one or two paragraphs, a **Key figures** row of four cards (big number on top, one-line label underneath), then "What went well" and "What needs attention" bullets. Keep it to one page.
4. Numbered sections (`2`, `3`, ... Heading 1, the number in the accent colour), each with Heading 2 sub-sections, paragraphs, bullet lists and tables. Tables have a bold header row with a rule under it and hairlines between rows, no vertical lines.
5. A native bar chart under `4 Financial results > Revenue by month`; change its categories and values to the user's data.
6. `5 Risks and next steps`: risks with their mitigation, then numbered priorities.
7. `Appendix A`: method, definitions and data sources.
8. Footer: report name and page x of y.

## How to fill it

- Ask for the topic, period, audience and the data if the request does not include them. Use only figures from the user's material or from sources you cite; never invent numbers, and say which figures are estimates.
- Keep the key-figure row to four numbers of the same kind of fact (results for the period), each with a label saying exactly what it measures.
- Rename, add or remove numbered sections as the content needs, keeping the `N Title` pattern; renumber the following sections and update the contents.
- Keep tables to four or five columns; put units in the header (`Revenue, $ thousands`).
- Edit the chart with the chart tools; do not replace it with a picture.
- Match the language of the request; keep the structure above.
