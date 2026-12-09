# SQL Formatter

## Steps
1. Paste a query into **SQL**. It's formatted as you type.
2. Choose the indentation, and whether keywords are UPPER CASE.
3. **One line** squeezes the query onto a single line (comments become `/* … */` so nothing breaks).
4. **Copy** the result.

## Example
```try #input
select o.id, c.name, sum(i.qty * i.price) as total from orders o join customers c on c.id = o.customer_id join items i on i.order_id = o.id where o.status = 'paid' group by o.id, c.name order by total desc;
```

## Good to know
- Works with PostgreSQL, MySQL, SQL Server, SQLite, BigQuery and most other dialects.
- Only spacing and keyword case change. Strings, quoted names and comments are copied exactly, so the query does the same thing.
- Each clause (SELECT, FROM, WHERE…) starts a new line, with one item per line in lists; subqueries are indented.
- Several statements separated by `;` are formatted one after another.

## Questions
### Does it check that my SQL is correct?
No. It formats whatever you paste; only your database can tell whether the query is valid.
