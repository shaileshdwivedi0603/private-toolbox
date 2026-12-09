# Markdown Preview

## Steps
1. Type or paste Markdown into the left box.
2. The preview on the right updates as you type.
3. Press **Copy HTML** to copy the rendered HTML.

## Example
```try #input
## Checklist
- [x] Write the docs
- [ ] Ship it

| Item | Cost |
|------|-----:|
| Domain | 15 |

Use `npm test` before **every** release.
```

## Good to know
- Supports headings, bold, italics, strikethrough, links, lists, task lists, tables, quotes and code blocks (GitHub style).
- HTML written inside the Markdown is shown as text, not run, and `javascript:` links become plain text. That keeps the preview safe for Markdown from anywhere.
- Images from other websites aren't loaded, because that would mean network requests; they show as a placeholder with their alt text. Images embedded in the text (data: images) do show.

## Questions
### Why doesn't my image show?
Images hosted elsewhere are never fetched, to keep the page offline and private. The copied HTML still contains nothing harmful, and the image will show wherever you publish it.
