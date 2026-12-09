# XML Formatter & Validator

## Steps
1. Paste XML into the **XML** box.
2. Press **Format** to indent it, or **Minify** to remove the spacing between elements.
3. The status line says whether it's well-formed, and if not, the line and column of the problem.
4. Copy or download the result.

## Example
```try #input then #format
<config><server host="db.local" port="5432"/><retries>3</retries><!-- tuned for staging --><name>staging &amp; test</name></config>
```

## Good to know
- Text mixed with elements (like `<p>Hello <b>you</b></p>`) keeps its exact spacing, so formatting never changes what the document says.
- Comments, CDATA sections and the `<?xml …?>` declaration are kept.
- "Well-formed" means the structure is correct. Checking against a DTD or XSD schema isn't done.
- External DTDs and entities are never fetched, which also protects against XML attacks that try to load files or URLs.

## Questions
### What does "a bare & must be written &amp;" mean?
In XML text, a plain `&` must be written `&amp;` (and `<` as `&lt;`).
