# JSONPath Tester

## Steps
1. Paste your JSON into **JSON** (a sample bookshop is filled in to start).
2. Type a path into **JSONPath**, or click one of the examples.
3. **Matches** lists every result with its exact path. **Copy values as JSON** copies just the values.

## Example
Fiction books over 10:
```try #path
$.store.book[?@.category == 'fiction' && @.price > 10].title
```

## Good to know
- `$` is the whole document; `.name` or `['name']` picks a key; `[0]` an item (`[-1]` the last); `[*]` or `.*` everything.
- `..name` searches at every depth; `[0:2]` takes a slice; `[0,2]` a union.
- Filters: `[?@.price < 10]`, with `==  !=  <  <=  >  >=`, `&&`, `||`, `!`, and functions `length()`, `count()`, `match()`, `search()`.
- It follows the JSONPath standard (RFC 9535). Some older tools use slightly different syntax, such as `[?(@.price < 10)]`, which also works here.

## Questions
### Why do I get no matches?
Check the key names and their case, and whether a value is a list (needs `[*]` or an index) or an object.
