import { $, el, setStatus, debounce } from "../ui.js";
import { validate } from "../lib/jsonschema.js";

const SCHEMA = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  type: "object",
  required: ["id", "email", "roles"],
  properties: {
    id: { type: "integer", minimum: 1 },
    email: { type: "string", format: "email" },
    roles: { type: "array", items: { enum: ["admin", "editor", "viewer"] }, minItems: 1, uniqueItems: true },
    age: { type: "integer", minimum: 0, maximum: 150 },
  },
  additionalProperties: false,
};
const DATA = { id: 0, email: "asha@example", roles: ["admin", "owner"], nickname: "A" };

function run() {
  let schema, data;
  try { schema = JSON.parse($("#schema").value); } catch (e) { setStatus($("#status"), `The schema isn't valid JSON: ${e.message}`, "error"); $("#errors").replaceChildren(); return; }
  try { data = JSON.parse($("#data").value); } catch (e) { setStatus($("#status"), `The data isn't valid JSON: ${e.message}`, "error"); $("#errors").replaceChildren(); return; }
  try {
    const r = validate(schema, data, { checkFormats: $("#formats").checked });
    setStatus($("#status"), r.valid ? "✓ Valid: the data matches the schema" : `✕ ${r.errors.length} problem${r.errors.length === 1 ? "" : "s"}`, r.valid ? "ok" : "error");
    $("#errors").replaceChildren(
      r.errors.length ? el("table", { class: "data" },
        el("thead", {}, el("tr", {}, el("th", {}, "Where"), el("th", {}, "Problem"), el("th", {}, "Rule"))),
        el("tbody", {}, ...r.errors.map((e) => el("tr", {}, el("td", { class: "mono" }, e.path), el("td", {}, e.message), el("td", { class: "mono" }, e.keyword))))) : "",
      r.unsupported.length ? el("p", { class: "hint" }, `Not checked: ${r.unsupported.join("; ")}.`) : "");
  } catch (e) {
    setStatus($("#status"), e.message, "error");
    $("#errors").replaceChildren();
  }
}

$("#schema").value = JSON.stringify(SCHEMA, null, 2);
$("#data").value = JSON.stringify(DATA, null, 2);
for (const id of ["#schema", "#data"]) $(id).addEventListener("input", debounce(run, 250));
$("#formats").addEventListener("change", run);
run();
