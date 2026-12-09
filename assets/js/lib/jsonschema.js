// JSON Schema validation (drafts 4 to 2020-12, the keywords people actually
// use). Written as plain checks rather than generated code, so it works under
// the site's no-eval policy. Only local references ($ref: "#/...") are followed:
// fetching remote schemas would mean sending requests.

const typeOf = (v) => (v === null ? "null" : Array.isArray(v) ? "array" : typeof v);
const deepEqual = (a, b) => {
  if (a === b) return true;
  if (typeOf(a) !== typeOf(b) || typeof a !== "object" || a === null) return false;
  if (Array.isArray(a)) return a.length === b.length && a.every((x, i) => deepEqual(x, b[i]));
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => Object.prototype.hasOwnProperty.call(b, k) && deepEqual(a[k], b[k]));
};
const show = (v) => { const s = JSON.stringify(v); return s.length > 40 ? `${s.slice(0, 37)}…` : s; };
const pointer = (parts) => (parts.length ? `/${parts.map((p) => String(p).replace(/~/g, "~0").replace(/\//g, "~1")).join("/")}` : "(root)");

// format checks (well-known, conservative)
const FORMATS = {
  "date-time": (s) => /^\d{4}-\d{2}-\d{2}[Tt ]\d{2}:\d{2}:\d{2}(\.\d+)?([Zz]|[+-]\d{2}:\d{2})$/.test(s) && !Number.isNaN(Date.parse(s.replace(" ", "T"))),
  date: (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s,
  time: (s) => /^\d{2}:\d{2}:\d{2}(\.\d+)?([Zz]|[+-]\d{2}:\d{2})?$/.test(s),
  email: (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s),
  hostname: (s) => s.length <= 253 && /^(?!-)[A-Za-z0-9-]{1,63}(?<!-)(\.(?!-)[A-Za-z0-9-]{1,63}(?<!-))*$/.test(s),
  ipv4: (s) => /^((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/.test(s),
  ipv6: (s) => /^[0-9A-Fa-f:.]+$/.test(s) && s.includes(":") && (s.match(/::/g) || []).length <= 1,
  uri: (s) => /^[A-Za-z][A-Za-z0-9+.-]*:[^\s]*$/.test(s),
  "uri-reference": (s) => !/\s/.test(s),
  uuid: (s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s),
  regex: (s) => { try { new RegExp(s, "u"); return true; } catch (e) { return false; } },
};

/**
 * Validates `data` against `schema`. Returns { valid, errors: [{ path, message, keyword }], unsupported: [] }.
 * checkFormats: treat "format" as a rule (most people expect that), not just a note.
 */
export function validate(schema, data, { checkFormats = true } = {}) {
  const errors = [];
  const unsupported = new Set();
  const resolve = (ref) => {
    if (!ref.startsWith("#")) { unsupported.add(`$ref to another file (${ref})`); return true; }
    if (ref === "#") return schema;
    // "#name" anchors
    if (!ref.startsWith("#/")) {
      const name = ref.slice(1);
      const found = findAnchor(schema, name);
      if (!found) throw new Error(`$ref "${ref}" points to an anchor that doesn't exist`);
      return found;
    }
    let target = schema;
    for (const raw of ref.slice(2).split("/")) {
      const part = decodeURIComponent(raw).replace(/~1/g, "/").replace(/~0/g, "~");
      if (target === null || typeof target !== "object" || !(part in target)) throw new Error(`$ref "${ref}" points to something that doesn't exist`);
      target = target[part];
    }
    return target;
  };

  // Returns the list of errors for one value against one (sub)schema
  function check(s, v, path, depth) {
    if (depth > 200) throw new Error("The schema refers to itself without end ($ref loop)");
    if (s === true || s === undefined) return [];
    if (s === false) return [{ path, keyword: "false", message: "nothing is allowed here (schema is false)" }];
    if (typeof s !== "object" || s === null) return [];
    const out = [];
    const add = (keyword, message, at = path) => out.push({ path: at, keyword, message });
    const sub = (schemaPart, value, at) => check(schemaPart, value, at, depth + 1);

    if (s.$ref !== undefined) {
      out.push(...sub(resolve(s.$ref), v, path));
      if (s.$schema && /draft-0[4-7]/.test(s.$schema)) return out; // older drafts ignore keywords next to $ref
    }
    if (s.$dynamicRef !== undefined || s.$recursiveRef !== undefined) unsupported.add("$dynamicRef / $recursiveRef");
    if (s.unevaluatedProperties !== undefined || s.unevaluatedItems !== undefined) unsupported.add("unevaluatedProperties / unevaluatedItems");

    const t = typeOf(v);
    if (s.type !== undefined) {
      const types = [].concat(s.type);
      const ok = types.some((ty) => ty === t || (ty === "integer" && Number.isInteger(v)) || (ty === "number" && t === "number"));
      if (!ok) add("type", `should be ${types.join(" or ")}, but is ${t === "number" && !Number.isInteger(v) ? "a number" : t}`);
    }
    if (s.enum !== undefined && !s.enum.some((x) => deepEqual(x, v))) add("enum", `should be one of ${s.enum.map(show).join(", ")}`);
    if (s.const !== undefined && !deepEqual(s.const, v)) add("const", `should be exactly ${show(s.const)}`);

    if (t === "number") {
      if (s.multipleOf !== undefined) {
        const q = v / s.multipleOf;
        if (Math.abs(q - Math.round(q)) > 1e-9) add("multipleOf", `should be a multiple of ${s.multipleOf}`);
      }
      const exMin = typeof s.exclusiveMinimum === "number" ? s.exclusiveMinimum : s.exclusiveMinimum === true ? s.minimum : undefined;
      const exMax = typeof s.exclusiveMaximum === "number" ? s.exclusiveMaximum : s.exclusiveMaximum === true ? s.maximum : undefined;
      if (s.minimum !== undefined && s.exclusiveMinimum !== true && v < s.minimum) add("minimum", `should be ≥ ${s.minimum}`);
      if (s.maximum !== undefined && s.exclusiveMaximum !== true && v > s.maximum) add("maximum", `should be ≤ ${s.maximum}`);
      if (exMin !== undefined && v <= exMin) add("exclusiveMinimum", `should be > ${exMin}`);
      if (exMax !== undefined && v >= exMax) add("exclusiveMaximum", `should be < ${exMax}`);
    }
    if (t === "string") {
      const len = [...v].length;
      if (s.minLength !== undefined && len < s.minLength) add("minLength", `should have at least ${s.minLength} characters`);
      if (s.maxLength !== undefined && len > s.maxLength) add("maxLength", `should have at most ${s.maxLength} characters`);
      if (s.pattern !== undefined) {
        let re;
        try { re = new RegExp(s.pattern, "u"); } catch (e) { throw new Error(`The schema's pattern ${show(s.pattern)} isn't a valid regular expression`); }
        if (!re.test(v)) add("pattern", `should match the pattern ${s.pattern}`);
      }
      if (s.format !== undefined && checkFormats && FORMATS[s.format] && !FORMATS[s.format](v)) add("format", `isn't a valid ${s.format}`);
    }
    if (t === "array") {
      if (s.minItems !== undefined && v.length < s.minItems) add("minItems", `should have at least ${s.minItems} items`);
      if (s.maxItems !== undefined && v.length > s.maxItems) add("maxItems", `should have at most ${s.maxItems} items`);
      if (s.uniqueItems === true) {
        for (let i = 0; i < v.length; i++) {
          const j = v.findIndex((x, k) => k > i && deepEqual(x, v[i]));
          if (j !== -1) { add("uniqueItems", `items ${i} and ${j} are the same; items should be unique`); break; }
        }
      }
      // prefixItems (2020-12) or items as an array (older drafts) check by position
      const tuple = Array.isArray(s.prefixItems) ? s.prefixItems : Array.isArray(s.items) ? s.items : null;
      const rest = Array.isArray(s.prefixItems) ? s.items : Array.isArray(s.items) ? s.additionalItems : s.items;
      v.forEach((item, i) => {
        if (tuple && i < tuple.length) out.push(...sub(tuple[i], item, [...path, i]));
        else if (rest !== undefined) {
          if (rest === false) add("items", `has ${v.length} items, but only ${tuple ? tuple.length : 0} are allowed`, [...path, i]);
          else out.push(...sub(rest, item, [...path, i]));
        }
      });
      if (s.contains !== undefined) {
        const matches = v.filter((item, i) => sub(s.contains, item, [...path, i]).length === 0).length;
        const min = s.minContains ?? 1, max = s.maxContains;
        if (matches < min) add("contains", min === 1 ? "should contain at least one matching item" : `should contain at least ${min} matching items`);
        if (max !== undefined && matches > max) add("maxContains", `should contain at most ${max} matching items`);
      }
    }
    if (t === "object") {
      const keys = Object.keys(v);
      if (s.minProperties !== undefined && keys.length < s.minProperties) add("minProperties", `should have at least ${s.minProperties} properties`);
      if (s.maxProperties !== undefined && keys.length > s.maxProperties) add("maxProperties", `should have at most ${s.maxProperties} properties`);
      for (const r of Array.isArray(s.required) ? s.required : []) {
        if (!(r in v)) add("required", `is missing the required property "${r}"`);
      }
      for (const [k, deps] of Object.entries(s.dependentRequired || {})) {
        if (k in v) for (const d of deps) if (!(d in v)) add("dependentRequired", `has "${k}", so it also needs "${d}"`);
      }
      for (const [k, dep] of Object.entries(s.dependencies || {})) {
        if (!(k in v)) continue;
        if (Array.isArray(dep)) { for (const d of dep) if (!(d in v)) add("dependencies", `has "${k}", so it also needs "${d}"`); } else out.push(...sub(dep, v, path));
      }
      for (const [k, dep] of Object.entries(s.dependentSchemas || {})) if (k in v) out.push(...sub(dep, v, path));
      const patterns = Object.entries(s.patternProperties || {}).map(([p, ps]) => [new RegExp(p, "u"), ps]);
      for (const k of keys) {
        let known = false;
        if (s.properties && Object.prototype.hasOwnProperty.call(s.properties, k)) { known = true; out.push(...sub(s.properties[k], v[k], [...path, k])); }
        for (const [re, ps] of patterns) if (re.test(k)) { known = true; out.push(...sub(ps, v[k], [...path, k])); }
        if (!known && s.additionalProperties !== undefined) {
          if (s.additionalProperties === false) add("additionalProperties", `has "${k}", which isn't allowed (no extra properties)`, [...path, k]);
          else out.push(...sub(s.additionalProperties, v[k], [...path, k]));
        }
        if (s.propertyNames !== undefined && sub(s.propertyNames, k, [...path, k]).length) add("propertyNames", `the property name "${k}" isn't allowed`, [...path, k]);
      }
    }

    if (Array.isArray(s.allOf)) s.allOf.forEach((part) => out.push(...sub(part, v, path)));
    if (Array.isArray(s.anyOf) && !s.anyOf.some((part) => sub(part, v, path).length === 0)) {
      add("anyOf", "doesn't match any of the allowed shapes (anyOf)");
    }
    if (Array.isArray(s.oneOf)) {
      const n = s.oneOf.filter((part) => sub(part, v, path).length === 0).length;
      if (n !== 1) add("oneOf", n === 0 ? "doesn't match any of the shapes (oneOf)" : `matches ${n} shapes, but must match exactly one (oneOf)`);
    }
    if (s.not !== undefined && sub(s.not, v, path).length === 0) add("not", "matches a shape it must not match (not)");
    if (s.if !== undefined) {
      const branch = sub(s.if, v, path).length === 0 ? s.then : s.else;
      if (branch !== undefined) out.push(...sub(branch, v, path));
    }
    return out;
  }

  errors.push(...check(schema, data, [], 0));
  return { valid: errors.length === 0, errors: errors.map((e) => ({ ...e, path: pointer(e.path) })), unsupported: [...unsupported] };
}

function findAnchor(node, name) {
  if (node === null || typeof node !== "object") return null;
  if (node.$anchor === name || node.$id === `#${name}` || node.id === `#${name}`) return node;
  for (const child of Object.values(node)) {
    const found = findAnchor(child, name);
    if (found) return found;
  }
  return null;
}
