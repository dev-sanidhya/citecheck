# citecheck

Paste a page's HTML. CiteCheck scores how citable it is for AI answers and search: answer-first copy, question headings, schema, facts, freshness and sources.

AI answer engines quote pages that answer the question first, in clear sections, with structured facts and visible sources. Paste a product, collection or article page and CiteCheck scores it out of 100, then lists the fixes that would make it easier to cite. Runs in your browser; nothing is uploaded.

## Run it

Open `index.html`. No build step, nothing leaves the browser.

## Tests

```bash
node test.js
```

The tests load the same logic the page runs (`core.js`, embedded in `index.html`) and check it against hand-computed cases, edge cases and the built-in sample.

## Scope

It checks the HTML you paste, not rankings. A high score means the page is easy to cite, not that it will be.
