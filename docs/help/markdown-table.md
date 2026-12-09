# Markdown Table Generator

## Steps
1. Copy cells from Excel or Google Sheets (or CSV text) and paste them into the box. The first row becomes the header.
2. The Markdown table appears below, neatly padded, with a preview.
3. Choose each column's alignment (left, centre or right) if you like.
4. **Copy** the result into a README, pull request, wiki or chat.

## Example
```try #input
Service	Owner	Uptime
API	Asha	99.95%
Web	Ravi	99.9%
```

## Good to know
- It works the other way too: paste a Markdown table to get CSV.
- A `|` inside a cell is escaped as `\|` so it doesn't break the table.
- Line breaks inside a cell become spaces, because Markdown table cells are one line.

## Questions
### Where can I use the table?
Anywhere that supports GitHub-style Markdown: GitHub, GitLab, Azure DevOps, Notion, Obsidian, many wikis and chat apps.
