# Kubernetes YAML Checker

## Steps
1. Paste one or more manifests (separated by `---`) into **Manifests**, or press **Try an example**.
2. Each document gets its own section with errors, warnings and suggestions, and the line it starts on.
3. Untick **Show suggestions** to see only errors and warnings.

## Example
```try #input
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
spec:
  selector:
    matchLabels: {app: api}
  template:
    metadata:
      labels: {app: api}
    spec:
      containers:
        - name: api
          image: example/api:latest
```

## Good to know
- Errors are things the API server would reject or that are broken: removed API versions (like `extensions/v1beta1`), selectors that don't match the pod labels, invalid names, missing containers.
- Warnings are risky settings: `:latest` images, no resource requests or memory limit, no readiness probe, containers that may run as root, privileged mode, passwords written in `env`, Services whose selector matches no pod in the file.
- It checks common problems, the way a reviewer would; it isn't a full schema check. For that, run `kubectl apply --dry-run=server -f file.yaml`.
- Secrets in your manifests stay on your device.

## Questions
### Can it check Helm charts?
Render the chart first with `helm template`, then paste the output.
