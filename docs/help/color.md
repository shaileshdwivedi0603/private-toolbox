# Color Converter & Contrast Checker

## Steps
1. Type a color into **Color (text)**, or pick one with the color swatch. HEX, `rgb()`, `hsl()`, names like `teal`, and anything else CSS understands all work.
2. Copy it in any format: HEX, RGB, HSL, HWB, OKLCH or approximate CMYK.
3. Click a tint or shade to try a lighter or darker version.
4. Set the **Background** to check contrast: the sample shows how it looks, and the table says which WCAG levels it passes. **Swap colors** exchanges them.

## Example
```try #fg
#ff6b6b
```

## Good to know
- Normal text needs a contrast of at least 4.5 : 1 (AA), large text 3 : 1; AAA asks for 7 : 1.
- When text fails AA, the page suggests the nearest color with the same hue that passes.
- Transparent colors are checked as they appear on the background.
- CMYK is an estimate; printers use colour profiles for exact results.

## Questions
### What is OKLCH?
A modern CSS color format where equal changes in lightness look equally bright to the eye, which makes it easier to build palettes.
