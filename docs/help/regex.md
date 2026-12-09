# Regex Tester

## Steps
1. Type a regular expression into **Pattern** (without slashes).
2. Choose flags: **g** (all matches), **i** (ignore case), **m** (^ and $ match each line), **s** (. matches new lines), **u** (Unicode).
3. Paste the text to search into **Test text**. Matches are highlighted as you type.
4. The **Matches** table shows each match and its capture groups.

## Example
Find dates written as 2026-12-07 and capture year, month and day:
```try #pattern,#text
(\d{4})-(\d{2})-(\d{2})
~~~
Released 2026-12-07, patched 2026-12-15.
```

## Good to know
- It uses JavaScript's regular expressions, the same as browsers and Node.js. Other languages (Python, Java, Go) are mostly the same but differ in some details.
- A pattern that takes too long (catastrophic backtracking, such as `^(a+)+$`) is stopped after a moment instead of freezing the page.
- Named groups like `(?<year>\d{4})` show their names in the table.

## Questions
### Why does my pattern match only once?
Turn on the **g** flag to find every match.
### Do I need to escape slashes?
No. Type the pattern as it is: slashes are only needed inside JavaScript code.
