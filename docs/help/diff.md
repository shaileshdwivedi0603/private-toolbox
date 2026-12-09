# Text Diff

## Steps
1. Paste the older version into **Original** and the newer one into **Changed**.
2. Press **Compare**.
3. Added lines are green, removed lines red. The summary counts both.
4. Tick **Ignore whitespace** to skip spacing-only changes, or **Show only changes** to hide the lines that match.

## Example
Two versions of a config file:
```try #left,#right then #compare
replicas: 2
image: web:1.4
port: 8080
~~~
replicas: 3
image: web:1.5
port: 8080
```

## Good to know
- It compares line by line, which suits configs, code, logs and lists.
- **Swap sides** exchanges the two texts.
- Nothing is uploaded, so it's safe for private configs and documents.

## Questions
### Can I compare two files?
Open each file in a text editor, copy its contents, and paste them into the two boxes.
### Why is a whole line marked when I changed one word?
The comparison works on whole lines: a line with any change counts as removed and re-added.
