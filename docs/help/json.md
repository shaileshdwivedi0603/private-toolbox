# JSON Formatter & Converter

## Steps
1. Paste JSON (or YAML) into **Input**.
2. Press **Format** to indent it, or **Minify** to put it on one line. Tick **Sort keys** to order every object's keys alphabetically.
3. To convert, press **JSON → YAML** or **YAML → JSON**.
4. Use **Copy** or **Download** above the output.

## Example
A one-line API response, formatted:
```try #input then #format
{"id":42,"name":"Asha","roles":["admin","editor"],"active":true}
```

## Good to know
- If the JSON is invalid, the message shows the line and column of the first problem, for example a trailing comma or a missing quote.
- Choose 2 spaces, 4 spaces or tabs with **Indent**.
- YAML anchors and aliases are read; comments in YAML are dropped when converting, because JSON has no comments. For files with several YAML documents (separated by `---`), convert one at a time.
- Tokens, keys and customer data are safe to paste: nothing leaves this page, and there are no "save" or "share" links that could leak them.

## Questions
### Why does my JSON say "Unexpected token"?
JSON is stricter than JavaScript: keys and strings need double quotes, and a comma after the last item isn't allowed. The error's line and column point at the spot.
### Can it check my JSON against a schema?
Yes, with the [JSON Schema Validator](tool:json-schema).
