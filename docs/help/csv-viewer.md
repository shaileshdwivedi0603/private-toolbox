# CSV Viewer

## Steps
1. Drop a CSV file onto the box, or click it to choose one. You can also paste CSV text under **Or paste CSV text**.
2. The file opens as a table. Click a column heading to sort by it; click again to reverse.
3. Type in **Filter rows** to show only rows containing those words.
4. **Columns** below the table summarises each column: its type, empty cells, distinct values, and smallest and largest values.

## Example
```try #paste
product,units,price
Notebook,120,45
Pen,900,10
Backpack,35,1200
```

## Good to know
- Numbers sort as numbers (9, 10, 100), not as text (10, 100, 9).
- Large files are shown 200 rows at a time, with **Next** and **Previous**.
- The delimiter is detected automatically; change it under **Delimiter** for unusual files.
- The file stays in this tab's memory and is never uploaded, which makes it safe for exports with customer or employee data.

## Questions
### Can I edit the data?
No, it's a viewer. To change the data, use a spreadsheet, or convert it with [JSON ↔ CSV](tool:csv).
### The columns look wrong. Why?
The file probably uses a different delimiter. Pick it under **Delimiter**.
