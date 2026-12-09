// Checks Kubernetes manifests for mistakes and risky settings, the way a
// reviewer would: removed API versions, selectors that don't match, missing
// resources and probes, containers running as root, secrets in plain env vars.
// `yaml` is js-yaml (passed in, so this module stays a pure function).

// apiVersions that have been removed, and what replaced them
const REMOVED = {
  "extensions/v1beta1": ["1.16 (1.22 for Ingress)", { Ingress: "networking.k8s.io/v1", NetworkPolicy: "networking.k8s.io/v1", PodSecurityPolicy: null, default: "apps/v1" }],
  "apps/v1beta1": ["1.16", { default: "apps/v1" }],
  "apps/v1beta2": ["1.16", { default: "apps/v1" }],
  "batch/v1beta1": ["1.25", { default: "batch/v1" }],
  "batch/v2alpha1": ["1.21", { default: "batch/v1" }],
  "networking.k8s.io/v1beta1": ["1.22", { default: "networking.k8s.io/v1" }],
  "policy/v1beta1": ["1.25", { PodSecurityPolicy: null, default: "policy/v1" }],
  "autoscaling/v2beta1": ["1.25", { default: "autoscaling/v2" }],
  "autoscaling/v2beta2": ["1.26", { default: "autoscaling/v2" }],
  "rbac.authorization.k8s.io/v1beta1": ["1.22", { default: "rbac.authorization.k8s.io/v1" }],
  "rbac.authorization.k8s.io/v1alpha1": ["1.22", { default: "rbac.authorization.k8s.io/v1" }],
  "apiextensions.k8s.io/v1beta1": ["1.22", { default: "apiextensions.k8s.io/v1" }],
  "admissionregistration.k8s.io/v1beta1": ["1.22", { default: "admissionregistration.k8s.io/v1" }],
  "certificates.k8s.io/v1beta1": ["1.22", { default: "certificates.k8s.io/v1" }],
  "scheduling.k8s.io/v1beta1": ["1.22", { default: "scheduling.k8s.io/v1" }],
  "coordination.k8s.io/v1beta1": ["1.22", { default: "coordination.k8s.io/v1" }],
  "storage.k8s.io/v1beta1": ["1.22 (1.27 for CSIStorageCapacity)", { default: "storage.k8s.io/v1" }],
  "discovery.k8s.io/v1beta1": ["1.25", { default: "discovery.k8s.io/v1" }],
  "events.k8s.io/v1beta1": ["1.25", { default: "events.k8s.io/v1" }],
  "node.k8s.io/v1beta1": ["1.25", { default: "node.k8s.io/v1" }],
  "flowcontrol.apiserver.k8s.io/v1beta1": ["1.26", { default: "flowcontrol.apiserver.k8s.io/v1" }],
  "flowcontrol.apiserver.k8s.io/v1beta2": ["1.29", { default: "flowcontrol.apiserver.k8s.io/v1" }],
  "flowcontrol.apiserver.k8s.io/v1beta3": ["1.32", { default: "flowcontrol.apiserver.k8s.io/v1" }],
};

// The current apiVersion of common kinds
const CURRENT = {
  Pod: "v1", Service: "v1", ConfigMap: "v1", Secret: "v1", Namespace: "v1", ServiceAccount: "v1",
  PersistentVolumeClaim: "v1", PersistentVolume: "v1",
  Deployment: "apps/v1", StatefulSet: "apps/v1", DaemonSet: "apps/v1", ReplicaSet: "apps/v1",
  Job: "batch/v1", CronJob: "batch/v1",
  Ingress: "networking.k8s.io/v1", NetworkPolicy: "networking.k8s.io/v1", IngressClass: "networking.k8s.io/v1",
  HorizontalPodAutoscaler: "autoscaling/v2", PodDisruptionBudget: "policy/v1",
  Role: "rbac.authorization.k8s.io/v1", ClusterRole: "rbac.authorization.k8s.io/v1",
  RoleBinding: "rbac.authorization.k8s.io/v1", ClusterRoleBinding: "rbac.authorization.k8s.io/v1",
};

const WORKLOADS = ["Deployment", "StatefulSet", "DaemonSet", "ReplicaSet", "Job", "CronJob", "Pod"];
const NAME = /^[a-z0-9]([-a-z0-9.]*[a-z0-9])?$/;
const SECRET_NAME = /(PASSWORD|PASSWD|SECRET|TOKEN|API_?KEY|PRIVATE_?KEY|CREDENTIALS?)/i;

const isObject = (v) => v && typeof v === "object" && !Array.isArray(v);

/** Splits a multi-document YAML file into documents, keeping each one's first line number. */
export function splitDocuments(text) {
  const docs = [];
  let start = 1, lines = [];
  const flush = () => { if (lines.some((l) => l.trim() && !l.trim().startsWith("#"))) docs.push({ text: lines.join("\n"), line: start }); };
  String(text).replace(/\r/g, "").split("\n").forEach((line, i) => {
    if (/^---(\s|$)/.test(line)) { flush(); lines = []; start = i + 2; } else lines.push(line);
  });
  flush();
  return docs;
}

function podSpecOf(obj) {
  const s = obj.spec || {};
  if (obj.kind === "Pod") return { spec: s, path: "spec" };
  if (obj.kind === "CronJob") return { spec: s.jobTemplate?.spec?.template?.spec, path: "spec.jobTemplate.spec.template.spec", labels: s.jobTemplate?.spec?.template?.metadata?.labels };
  return { spec: s.template?.spec, path: "spec.template.spec", labels: s.template?.metadata?.labels };
}

function checkContainer(c, path, { initContainer, job, podSecurity }, add) {
  if (!isObject(c)) { add("error", path, "Each container must be a mapping (name, image, …)"); return; }
  const where = `${path} (${c.name || "unnamed"})`;
  if (!c.name) add("error", path, "Container has no name");
  if (!c.image) add("error", where, "Container has no image");
  else if (!String(c.image).includes("@")) {
    const tag = /:([^/:]+)$/.exec(String(c.image));
    if (!tag) add("warn", `${where}.image`, `"${c.image}" has no tag, so it means :latest. Pin a version (or a digest) so every node runs the same code`);
    else if (tag[1] === "latest") add("warn", `${where}.image`, `"${c.image}" uses :latest. Pin a version (or a digest) so every node runs the same code`);
  }
  const r = c.resources || {};
  if (!r.requests) add("warn", `${where}.resources`, "No requests: the scheduler can't place it sensibly, and it's the first to be evicted under pressure");
  if (!r.limits?.memory) add("warn", `${where}.resources`, "No memory limit: one memory leak can starve everything else on the node");
  if (!initContainer && !job) {
    if (!c.readinessProbe) add("warn", where, "No readinessProbe: traffic can reach it before it's ready, and during rollouts");
    if (!c.livenessProbe) add("info", where, "No livenessProbe: a hung process won't be restarted (add one only if a restart would actually help)");
  }
  const sc = c.securityContext || {};
  if (sc.privileged === true) add("error", `${where}.securityContext`, "privileged: true gives the container full access to the node");
  if (sc.allowPrivilegeEscalation !== false) add("info", `${where}.securityContext`, "Set allowPrivilegeEscalation: false unless the process needs setuid binaries");
  const nonRoot = sc.runAsNonRoot ?? podSecurity.runAsNonRoot;
  const user = sc.runAsUser ?? podSecurity.runAsUser;
  if (user === 0) add("warn", `${where}.securityContext`, "runAsUser: 0 runs as root");
  else if (nonRoot !== true && user === undefined) add("warn", `${where}.securityContext`, "Not set to run as non-root (runAsNonRoot: true): if the image's user is root, so is the container");
  const added = sc.capabilities?.add || [];
  const risky = added.filter((cap) => ["SYS_ADMIN", "NET_ADMIN", "ALL", "SYS_PTRACE", "SYS_MODULE"].includes(String(cap).toUpperCase()));
  if (risky.length) add("warn", `${where}.securityContext.capabilities`, `Adds ${risky.join(", ")}, which is close to root on the node`);
  for (const [i, e] of (Array.isArray(c.env) ? c.env : []).entries()) {
    if (isObject(e) && SECRET_NAME.test(e.name || "") && e.value !== undefined && e.value !== "") {
      add("warn", `${where}.env[${i}]`, `${e.name} has its value written in the manifest. Use valueFrom.secretKeyRef so it isn't stored in Git`);
    }
  }
  for (const [i, p] of (Array.isArray(c.ports) ? c.ports : []).entries()) {
    const n = Number(p?.containerPort);
    if (!Number.isInteger(n) || n < 1 || n > 65535) add("error", `${where}.ports[${i}]`, `containerPort ${p?.containerPort} must be a number from 1 to 65535`);
  }
}

function checkWorkload(obj, add) {
  const { spec, path, labels } = podSpecOf(obj);
  if (!isObject(spec)) { add("error", path, "Missing the pod spec"); return null; }
  if (["Deployment", "StatefulSet", "DaemonSet", "ReplicaSet"].includes(obj.kind)) {
    const match = obj.spec.selector?.matchLabels;
    if (!obj.spec.selector) add("error", "spec.selector", `${obj.kind} needs spec.selector (required in apps/v1)`);
    else if (isObject(match)) {
      const wrong = Object.entries(match).filter(([k, v]) => labels?.[k] !== v);
      if (wrong.length) add("error", "spec.selector.matchLabels", `Doesn't match the pod template's labels (${wrong.map(([k, v]) => `${k}=${v}`).join(", ")}), so the API server will reject it`);
    }
    if (obj.kind !== "DaemonSet" && (obj.spec.replicas ?? 1) === 1) add("info", "spec.replicas", "One replica: the app is down whenever that pod restarts or its node fails");
  }
  const containers = spec.containers;
  if (!Array.isArray(containers) || !containers.length) add("error", `${path}.containers`, "No containers");
  const job = obj.kind === "Job" || obj.kind === "CronJob";
  const podSecurity = spec.securityContext || {};
  (Array.isArray(containers) ? containers : []).forEach((c, i) => checkContainer(c, `${path}.containers[${i}]`, { job, podSecurity }, add));
  (Array.isArray(spec.initContainers) ? spec.initContainers : []).forEach((c, i) => checkContainer(c, `${path}.initContainers[${i}]`, { initContainer: true, job, podSecurity }, add));
  for (const key of ["hostNetwork", "hostPID", "hostIPC"]) {
    if (spec[key] === true) add("warn", `${path}.${key}`, `${key}: true shares the node's ${key.slice(4)} namespace with the pod`);
  }
  for (const v of Array.isArray(spec.volumes) ? spec.volumes : []) {
    if (v?.hostPath) add("warn", `${path}.volumes (${v.name})`, `hostPath ${v.hostPath.path} mounts a directory of the node into the pod`);
  }
  if (obj.kind === "CronJob") {
    if (!obj.spec.schedule) add("error", "spec.schedule", "CronJob needs a schedule");
    if (obj.spec.concurrencyPolicy === undefined) add("info", "spec.concurrencyPolicy", "Not set, so runs can overlap (Allow). Use Forbid or Replace if they shouldn't");
  }
  return labels || (obj.kind === "Pod" ? obj.metadata?.labels : null);
}

function checkService(obj, add) {
  const s = obj.spec || {};
  if (s.type === "ExternalName") return;
  if (!Array.isArray(s.ports) || !s.ports.length) add("error", "spec.ports", "A Service needs at least one port");
  for (const [i, p] of (Array.isArray(s.ports) ? s.ports : []).entries()) {
    if (!p?.port) add("error", `spec.ports[${i}]`, "Each port needs a port number");
    if (s.ports.length > 1 && !p?.name) add("error", `spec.ports[${i}]`, "With more than one port, every port needs a name");
  }
  if (!s.selector) add("info", "spec.selector", "No selector: the Service gets no endpoints unless you manage them yourself");
  if (s.type === "LoadBalancer") add("info", "spec.type", "LoadBalancer usually creates a public cloud load balancer; check that's intended");
}

function checkIngress(obj, add) {
  for (const [i, rule] of (obj.spec?.rules || []).entries()) {
    for (const [j, p] of (rule?.http?.paths || []).entries()) {
      if (!p.pathType) add("error", `spec.rules[${i}].http.paths[${j}]`, "networking.k8s.io/v1 needs pathType (Prefix, Exact or ImplementationSpecific)");
      if (p.backend?.serviceName) add("error", `spec.rules[${i}].http.paths[${j}].backend`, "serviceName/servicePort is the old format; use service: { name, port: { number } }");
    }
  }
}

function checkSecret(obj, add) {
  for (const [k, v] of Object.entries(obj.data || {})) {
    if (typeof v !== "string" || !/^[A-Za-z0-9+/]*={0,2}$/.test(v.replace(/\s/g, "")) || v.replace(/\s/g, "").length % 4 === 1) {
      add("error", `data.${k}`, "Values under data must be Base64. Put plain text under stringData instead");
    }
  }
  add("info", "data", "Base64 isn't encryption: anyone who can read this file can read the secret. Keep real secrets out of Git (Sealed Secrets, SOPS or an external secret store)");
}

/** Checks every document; returns { documents: [{ kind, name, line, findings }], counts }. */
export function checkManifests(text, yaml) {
  const documents = [];
  const pods = []; // labels of every pod template, to check Service selectors against
  for (const [index, doc] of splitDocuments(text).entries()) {
    const findings = [];
    const add = (level, path, message) => findings.push({ level, path, message });
    const entry = { index: index + 1, line: doc.line, kind: "", name: "", findings };
    documents.push(entry);
    let obj;
    try {
      obj = yaml.load(doc.text);
    } catch (e) {
      const line = e.mark ? doc.line + e.mark.line : doc.line;
      add("error", "", `YAML error on line ${line}: ${String(e.reason || e.message).replace(/\s*\(\d+:\d+\)$/, "")}`);
      continue;
    }
    if (!isObject(obj)) { add("error", "", "This document isn't a Kubernetes object (expected keys like apiVersion and kind)"); continue; }
    entry.kind = obj.kind || "";
    entry.name = obj.metadata?.name || obj.metadata?.generateName || "";
    if (obj.kind === "List" && Array.isArray(obj.items)) { add("info", "items", `A List of ${obj.items.length} objects; split them into documents to have each checked`); continue; }
    if (!obj.apiVersion) add("error", "apiVersion", "Missing apiVersion");
    if (!obj.kind) add("error", "kind", "Missing kind");
    if (!isObject(obj.metadata) || !(obj.metadata.name || obj.metadata.generateName)) add("error", "metadata.name", "Missing metadata.name");
    else if (obj.metadata.name && (!NAME.test(obj.metadata.name) || obj.metadata.name.length > 253)) {
      add("error", "metadata.name", `"${obj.metadata.name}" isn't a valid name: use lowercase letters, digits, - and . (start and end with a letter or digit)`);
    }
    const removed = REMOVED[obj.apiVersion];
    if (removed) {
      const replacement = obj.kind in removed[1] ? removed[1][obj.kind] : removed[1].default;
      add("error", "apiVersion", replacement
        ? `${obj.apiVersion} was removed in Kubernetes ${removed[0]}. Use ${CURRENT[obj.kind] || replacement}`
        : `${obj.kind} was removed in Kubernetes 1.25 with no direct replacement (use Pod Security Admission)`);
    } else if (CURRENT[obj.kind] && obj.apiVersion && obj.apiVersion !== CURRENT[obj.kind]) {
      add("warn", "apiVersion", `${obj.kind} is normally ${CURRENT[obj.kind]}, not ${obj.apiVersion}`);
    }
    if (WORKLOADS.includes(obj.kind)) {
      const labels = checkWorkload(obj, add);
      if (labels) pods.push(labels);
    }
    if (obj.kind === "Service") checkService(obj, add);
    if (obj.kind === "Ingress" && obj.apiVersion === "networking.k8s.io/v1") checkIngress(obj, add);
    if (obj.kind === "Secret") checkSecret(obj, add);
    entry.obj = obj;
  }
  // A Service whose selector matches none of the pods in this file is usually a typo
  if (pods.length) {
    for (const d of documents) {
      const sel = d.obj?.kind === "Service" ? d.obj.spec?.selector : null;
      if (isObject(sel) && !pods.some((labels) => Object.entries(sel).every(([k, v]) => labels?.[k] === v))) {
        d.findings.push({ level: "warn", path: "spec.selector", message: `Selects no pods defined in this file (${Object.entries(sel).map(([k, v]) => `${k}=${v}`).join(", ")}). Check the labels for a typo` });
      }
    }
  }
  documents.forEach((d) => delete d.obj);
  const counts = { error: 0, warn: 0, info: 0 };
  documents.forEach((d) => d.findings.forEach((f) => counts[f.level]++));
  return { documents, counts };
}
