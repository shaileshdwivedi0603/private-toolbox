# JSON Schema Validator

## Steps
1. Paste the schema into **Schema** and the JSON to check into **Data**. A sample of each is filled in to start.
2. The result updates as you type: **Valid**, or a table of problems.
3. Each problem shows **where** it is (a JSON pointer like `/roles/1`), what's wrong, and which rule failed.

## Example
Fix the sample data so it passes:
```try #data
{"id": 7, "email": "asha@example.com", "roles": ["admin", "viewer"]}
```

## Good to know
- Supports drafts 4, 6, 7, 2019-09 and 2020-12: types, required properties, enums, ranges, string lengths, patterns, array rules, `allOf`/`anyOf`/`oneOf`/`not`, `if`/`then`/`else`, and `$ref` within the schema.
- **Check formats** also checks `email`, `date-time`, `date`, `uuid`, `ipv4`, `uri` and others.
- `$ref` to another file or URL isn't followed, because that would mean fetching it. Paste everything into one schema using `$defs`.
- `unevaluatedProperties` and `unevaluatedItems` aren't checked yet; the page says so when a schema uses them.

## Questions
### What's the difference from the JSON Formatter?
The [JSON Formatter](tool:json) checks that text is valid JSON. This tool checks that valid JSON has the right shape: required fields, types and allowed values.
