"""Tests for the deploy script and the AWS template, without touching AWS.

Usage (from the project root, with the deploy tools installed):
    python scripts/test_deploy.py
"""
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import yaml  # noqa: E402

import deploy  # noqa: E402
import serve  # noqa: E402


class CfnLoader(yaml.SafeLoader):
    """Reads a CloudFormation template, keeping !Ref, !Sub etc. as plain values."""


def _any_tag(loader, suffix, node):
    if isinstance(node, yaml.ScalarNode):
        return {suffix: loader.construct_scalar(node)}
    if isinstance(node, yaml.SequenceNode):
        return {suffix: loader.construct_sequence(node, deep=True)}
    return {suffix: loader.construct_mapping(node, deep=True)}


CfnLoader.add_multi_constructor("!", _any_tag)
TEMPLATE = yaml.load(deploy.TEMPLATE.read_text(encoding="utf-8"), Loader=CfnLoader)


def live_headers(path):
    """The headers CloudFront adds for a path, read from the template."""
    dist = TEMPLATE["Resources"]["Distribution"]["Properties"]["DistributionConfig"]
    policy = dist["DefaultCacheBehavior"]["ResponseHeadersPolicyId"]["Ref"]
    for behavior in dist["CacheBehaviors"]:
        pattern = behavior["PathPattern"]
        if path.startswith(pattern.rstrip("*")):
            policy = behavior["ResponseHeadersPolicyId"]["Ref"]
            break
    config = TEMPLATE["Resources"][policy]["Properties"]["ResponseHeadersPolicyConfig"]
    sec = config["SecurityHeadersConfig"]
    headers = {
        "Content-Security-Policy": sec["ContentSecurityPolicy"]["ContentSecurityPolicy"],
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": sec["ReferrerPolicy"]["ReferrerPolicy"],
    }
    for item in config["CustomHeadersConfig"]["Items"]:
        headers[item["Header"]] = item["Value"]
    return headers


class TemplateMatchesLocalServer(unittest.TestCase):
    """The live site must send the same headers that the tests ran against (serve.py)."""

    PATHS = ["/", "/tools/json/", "/assets/js/workers/regex-worker.js", "/tools/qr-reader/", "/tools/qr-reader/index.html"]

    def test_headers_match(self):
        for path in self.PATHS:
            with self.subTest(path=path):
                local = serve.headers_for(path)
                local.pop("Cache-Control")
                # The one intended difference: locally, the test page frames the tools
                if local["Content-Security-Policy"] == "frame-ancestors 'self'":
                    local["Content-Security-Policy"] = "frame-ancestors 'none'"
                self.assertEqual(live_headers(path), local)

    def test_every_behavior_runs_the_url_function(self):
        dist = TEMPLATE["Resources"]["Distribution"]["Properties"]["DistributionConfig"]
        for behavior in [dist["DefaultCacheBehavior"], *dist["CacheBehaviors"]]:
            self.assertEqual(behavior["FunctionAssociations"][0]["EventType"], "viewer-request")
            self.assertEqual(behavior["ViewerProtocolPolicy"], "redirect-to-https")

    def test_no_yaml_shortcuts(self):
        # CloudFormation doesn't accept YAML anchors or merge keys
        text = deploy.TEMPLATE.read_text(encoding="utf-8")
        self.assertNotIn("<<:", text)
        self.assertNotRegex(text, r":\s*[&*][A-Za-z]")


class SiteFiles(unittest.TestCase):
    def setUp(self):
        self.files = deploy.site_files()

    def test_includes_what_the_site_serves(self):
        for key in ("index.html", "404.html", "sw.js", "manifest.webmanifest", "privacy/index.html",
                    "tools/qr-reader/index.html", "assets/js/workers/regex-worker.js", "assets/vendor/pdf.min.mjs"):
            self.assertIn(key, self.files)

    def test_leaves_out_tests_scripts_and_docs(self):
        for key in self.files:
            self.assertFalse(key.startswith(("tests/", "scripts/", "docs/", "infra/", ".")), key)
            self.assertFalse(key.endswith((".md", ".py", ".yaml")), key)

    def test_every_key_has_a_known_type(self):
        for key in self.files:
            self.assertNotEqual(deploy.content_type_for(key), "application/octet-stream", key)


class UploadRules(unittest.TestCase):
    def test_content_types(self):
        self.assertEqual(deploy.content_type_for("assets/vendor/pdf.min.mjs"), "text/javascript; charset=utf-8")
        self.assertEqual(deploy.content_type_for("manifest.webmanifest"), "application/manifest+json")
        self.assertEqual(deploy.content_type_for("index.html"), "text/html; charset=utf-8")

    def test_cache_control(self):
        self.assertEqual(deploy.cache_control_for("tools/json/index.html"), deploy.CACHE_ALWAYS_CHECK)
        self.assertEqual(deploy.cache_control_for("assets/js/shell.js"), deploy.CACHE_ALWAYS_CHECK)
        self.assertEqual(deploy.cache_control_for("sw.js"), deploy.CACHE_ALWAYS_CHECK)
        self.assertEqual(deploy.cache_control_for("assets/icons/icon-192.png"), deploy.CACHE_IMAGES)

    def test_plan_sync_order_and_deletes(self):
        local = {"sw.js": "1", "index.html": "2", "assets/a.js": "3", "same.css": "4"}
        remote = {"same.css": "4", "old.html": "9"}
        uploads, deletes = deploy.plan_sync(local, remote)
        self.assertEqual(uploads, ["assets/a.js", "index.html", "sw.js"])  # assets, pages, worker last
        self.assertEqual(deletes, ["old.html"])


class Settings(unittest.TestCase):
    def load(self, text):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "params.yaml"
            path.write_text(text, encoding="utf-8")
            return deploy.load_config(path)

    def test_minimal(self):
        cfg = self.load("stack_name: offgrid-toolbox\n")
        self.assertEqual(cfg.domain_name, "")
        self.assertEqual(deploy.stack_parameters(cfg)[0], {"ParameterKey": "DomainName", "ParameterValue": ""})

    def test_rejects_bad_values(self):
        for text in ("stack_name: 1bad\n",
                     "stack_name: ok\ndomain_name: https://x.com\ncertificate_arn: arn:aws:acm:us-east-1:1:certificate/a\n",
                     "stack_name: ok\ndomain_name: x.com\n",
                     "stack_name: ok\ndomain_name: x.com\ncertificate_arn: arn:aws:acm:eu-west-1:123456789012:certificate/a\n"):
            with self.subTest(text=text), self.assertRaises(deploy.DeployError):
                self.load(text)

    def test_missing_file(self):
        with self.assertRaises(deploy.DeployError):
            deploy.load_config(Path("no-such-file.yaml"))


if __name__ == "__main__":
    unittest.main(verbosity=1)
