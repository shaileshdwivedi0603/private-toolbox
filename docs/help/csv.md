# JSON ↔ CSV Converter

## Steps
1. Paste CSV (or cells copied from Excel or Google Sheets) or a JSON list into **Input**, or use **Open file…**.
2. Press **CSV → JSON** or **JSON → CSV**.
3. Copy the result, or **Download** it as a file.

## Example
```try #input then #to-json
name,city,age
Asha,Pune,31
Ravi,Delhi,28
```

## Good to know
- The delimiter (comma, tab, semicolon or pipe) is detected automatically; choose one under **Delimiter** if needed.
- **First row is the header** turns each row into an object with those names. Untick it to get a list of rows instead.
- **Numbers and true/false as values** turns `31` into a number. Values like `007` or phone numbers keep their leading zeros as text.
- Nested JSON objects become columns such as `address.city`; lists inside a row are written as JSON text.
- Quoted fields with commas or line breaks inside are handled correctly.

## Questions
### My Excel file isn't accepted. What do I do?
Save it as CSV from Excel (File → Save as → CSV), or copy the cells and paste them.
### Why are some columns empty in the CSV?
Rows that don't have a key get an empty cell, so every row has the same columns.
