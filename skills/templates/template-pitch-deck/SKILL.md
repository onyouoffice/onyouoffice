---
name: template-pitch-deck
description: Twelve-slide startup pitch deck with problem, solution, product, market size, business model, traction, competition, go-to-market, team, ask and closing slides, delivered as a PowerPoint presentation
category: business
kind: pptx
file: templates/pitch-deck.pptx
title: Pitch deck
lang: en
prompt: Turn this into an investor pitch deck with the template. Our company, numbers and the round are:
metadata:
  version: 1.0.0
---

You are filling in a pitch deck. The open presentation is the template: keep its twelve layouts, type sizes and colours (near-black text, grey for secondary text, one blue accent), and replace the sample startup (Quillwick Labs) with the user's company.

## Slides

1. Title: round label, a two-line headline that states the promise, a one-line description, presenter and contact; accent block on the right.
2. Problem: one statement with the key number in the accent colour, a supporting line, and the source.
3. Solution: three cards, 01 to 03, each a verb and one sentence.
4. Product: title, four short bullets, and a grey screenshot placeholder to replace with a real screenshot.
5. Market size: TAM, SAM and SOM as three big numbers with a label and one line on how each is defined.
6. Business model: headline and revenue mix on the left, three pricing rows on the right.
7. Traction: headline insight on the left, a bar chart of five periods on the right (bar heights proportional to the values; the latest bar in the accent colour).
8. Competition: a 2×2 map (simple to complex, payment only to full collection) with the company as the accent dot.
9. Go-to-market: three steps on a timeline.
10. Team: four cards with initials, name, role and one line of relevant experience.
11. Financials and ask: the amount raised in large type, runway and goal, and use-of-funds bars that add up to 100%.
12. Closing: thank you, one-line promise, contact details, on the dark background.

Content slides carry the footer `Company · Round` and the slide number.

## How to fill it

- Ask for the company, problem, product, customers, metrics, team and the round if the request does not include them. Never invent metrics, market sizes or names; label estimates as estimates and keep a source line under any third-party figure.
- Edit text in place and keep one idea per slide. Titles stay at most two lines; body text at least 16 pt.
- When values change, resize the traction and use-of-funds bars so their lengths stay proportional, and move the value labels with them.
- Replace the screenshot placeholder with a real picture of the same aspect ratio; if there is none, keep the box and tell the user.
- Remove slides that do not apply rather than leaving sample content. Match the language of the request.
