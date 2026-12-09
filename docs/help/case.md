# Case Converter

## Steps
1. Type or paste text into **Text**.
2. Every style appears below at once: UPPER CASE, lower case, Title Case, Sentence case, camelCase, PascalCase, snake_case, CONSTANT_CASE, kebab-case, Train-Case, dot.case and iNVERSE cASE.
3. Press **Copy** next to the one you need.

## Example
A list of names, each line converted separately:
```try #input
customer account id
order total amount
HTTPServerError
```

## Good to know
- Each line is converted on its own, so you can convert a whole list of names at once.
- Words are split at spaces, punctuation, `_`, `-` and camelCase boundaries, so `userAccountID` becomes `user_account_id`.
- Title Case keeps short words like "of", "and" and "the" in lower case, except at the start and end.

## Questions
### Which style should I use for code?
Common conventions: camelCase for JavaScript variables, PascalCase for classes, snake_case for Python and database columns, CONSTANT_CASE for constants, kebab-case for URLs and CSS.
