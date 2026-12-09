# Number Base Converter

## Steps
1. Type a number into any box: **Decimal**, **Hexadecimal**, **Binary** or **Octal**. The others update at once.
2. For another base (2 to 36), set **Base** and type or read the number beside it.
3. Under **Bits**, choose 8, 16, 32 or 64 bits to see the bit pattern, and the same bits read as signed and unsigned numbers.

## Example
```try #hex
0xFF_FF
```

## Good to know
- Numbers of any size are exact (no rounding), even far beyond 64 bits.
- Prefixes `0x`, `0b` and `0o`, a minus sign, and `_` or spaces between digits are all accepted.
- Negative numbers are shown in two's complement in the Bits section, as computers store them: -1 in 8 bits is `1111 1111`.

## Questions
### Why does 255 read as -1?
In 8 bits, the pattern `1111 1111` means 255 unsigned and -1 signed. The Bits section shows both.
