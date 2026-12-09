# UUID & ULID Generator

## Steps
1. Choose **UUID v4**, **UUID v7** or **ULID**, and **How many** (up to 1,000).
2. They appear in **Result**; press **Generate** for new ones. Tick **Upper case** or **No hyphens** to change the format.
3. **Copy** them, or **Download .txt**.
4. To read an existing ID, paste it under **Decode a UUID or ULID** to see its type, version and (for v1, v6, v7 and ULIDs) when it was created.

## Example
Decode a version 7 UUID:
```try #inspect
017F22E2-79B0-7CC3-98C4-DC0C0C07398F
```

## Good to know
- **v4** is fully random, the usual choice.
- **v7** and **ULID** begin with the time they were made, so they sort in creation order. That keeps database indexes fast and makes them good primary keys.
- All of them come from your browser's cryptographic random number generator.

## Questions
### Can two UUIDs ever be the same?
In practice no: a v4 UUID has 122 random bits, so a clash is far less likely than a hardware fault.
