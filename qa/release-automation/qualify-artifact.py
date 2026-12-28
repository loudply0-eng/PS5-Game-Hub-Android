#!/usr/bin/env python3
"""Read-only exact, independently acquired PS5 Android release evidence.
Called only by the inactive reusable qualification workflow; no signing or publication.
"""
import hashlib
import json
import pathlib
import re
import shutil
import subprocess
import sys
import zipfile

CERT = "6a7f318716ecd858f3f449466c237a261f98122154b2214ce90b0ca0f1ddb791"
PACKAGE = "com.ps5gamehub.android"
LIBS = {
    "libmain.so", "libSDL3.so", "libhook_impl.so", "libmain_hook.so",
    "libfile_redirect_hook.so", "libgsl_alloc_hook.so",
    "libkyty_kraken.so", "libkyty_kraken_jni.so",
}
LIMIT = 512 * 1024**2

def need(condition, label):
    if not condition:
        raise RuntimeError("QUALIFICATION_REFUSED: " + label)

def file_sha(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()

def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))

def safe_zip(z):
    names = z.namelist()
    need(len(names) == len(set(names)) and len(names) <= 100000, "duplicate/excess entries")
    for e in z.infolist():
        p = pathlib.PurePosixPath(e.filename)
        need(not p.is_absolute() and ".." not in p.parts and "\\" not in e.filename, "unsafe entry name")
        need(e.file_size <= LIMIT and not (e.flag_bits & 1), "oversized/encrypted entry")
    need(sum(e.file_size for e in z.infolist()) <= 2 * LIMIT, "expanded archive limit")

def exact_apk(archive, destination, expected_sha, expected_size):
    with zipfile.ZipFile(archive) as z:
        safe_zip(z)
        apks = [e for e in z.infolist() if not e.is_dir() and e.filename.endswith(".apk")]
        need(len(apks) == 1 and apks[0].file_size == expected_size <= LIMIT, "APK archive cardinality/size")
        with z.open(apks[0]) as source, destination.open("xb") as target:
            shutil.copyfileobj(source, target, length=1024**2)
    need(destination.stat().st_size == expected_size and file_sha(destination) == expected_sha, "exact APK bytes")

def tool(path, *args):
    return subprocess.run([str(path), *map(str, args)], check=True, capture_output=True, text=True, timeout=90).stdout

def badging(aapt, apk):
    text = tool(aapt, "dump", "badging", apk)
    matches = re.findall(r"^package: name='([^']+)' versionCode='([0-9]+)' versionName='([^']+)'", text, re.M)
    need(len(matches) == 1, "APK metadata not unique")
    pkg, code, version = matches[0]
    need(pkg == PACKAGE and 0 < int(code) <= 2147483647, "APK package/code")
    return {"package": pkg, "code": int(code), "version": version}

def signature(apksigner, apk):
    text = tool(apksigner, "verify", "--verbose", "--print-certs", apk)
    certs = re.findall(r"^Signer #1 certificate SHA-256 digest: ([0-9a-fA-F:]+)$", text, re.M)
    need(len(certs) == 1 and certs[0].replace(":", "").lower() == CERT, "original signer mismatch")
    need("Number of signers: 1" in text.splitlines(), "signer count")
    need("Verified using v2 scheme (APK Signature Scheme v2): true" in text.splitlines(), "v2 required")
    return {"cert": CERT, "signers": 1, "signature_verified": True, "v2_verified": True}

def payload(apk):
    with zipfile.ZipFile(apk) as z:
        safe_zip(z)
        result = {}
        for e in z.infolist():
            with z.open(e) as f:
                if e.filename.startswith("lib/arm64-v8a/") and e.filename.rsplit("/", 1)[-1] in LIBS:
                    h = f.read(20)
                    need(len(h) == 20 and h[:6] == b"\x7fELF\x02\x01" and int.from_bytes(h[18:20], "little") == 183, "native not ARM64")
                    digest = hashlib.sha256(h)
                else:
                    digest = hashlib.sha256()
                for block in iter(lambda: f.read(1024**2), b""):
                    digest.update(block)
                result[e.filename] = digest.hexdigest()
        need(all(f"lib/arm64-v8a/{name}" in result for name in LIBS), "native closure")
        return result

def main():
    import os
    e, i, m = map(pathlib.Path, sys.argv[1:])
    intent, mainref = read_json(i), read_json(m)
    latest = read_json(e / "latest.json")
    signedrun = read_json(e / "signed-run.json")
    signedart = read_json(e / "signed-artifact.json")
    apk, unsigned, baseline = e/"signed.apk", e/"unsigned.apk", e/"baseline.apk"
    exact_apk(e/"signed.zip", apk, intent["apk_sha256"], intent["apk_size"])
    exact_apk(e/"unsigned.zip", unsigned, intent["unsigned_apk_sha256"], intent["unsigned_apk_size"])
    need(file_sha(baseline) == intent["baseline_apk_sha256"], "baseline immutable hash")
    b = pathlib.Path(os.environ["ANDROID_HOME"]) / "build-tools/36.0.0"
    base_meta = badging(b/"aapt", baseline)
    candidate_meta = badging(b/"aapt", apk)
    need(badging(b/"aapt", unsigned) == candidate_meta, "unsigned metadata changed")
    base_signature = signature(b/"apksigner", baseline)
    candidate_signature = signature(b/"apksigner", apk)
    tool(b/"zipalign", "-c", "-P", "16", "4", apk)
    need(payload(unsigned) == payload(apk), "payload altered by signing")
    perms = tool(b/"aapt", "dump", "permissions", apk)
    need("android.permission.REQUEST_INSTALL_PACKAGES" in perms, "updater install permission absent")
    ev = {
        "enabled": intent["enabled"], "intent": intent,
        "main": {"repository": intent["repository"], "protected": mainref["protected"], "ref": "refs/heads/main", "sha": mainref["commit"]["sha"]},
        "run": {"repository": signedrun["repository"]["full_name"], "head_sha": signedrun["head_sha"], "head_branch": signedrun["head_branch"], "id": signedrun["id"], "run_attempt": signedrun["run_attempt"], "conclusion": signedrun["conclusion"], "status": signedrun["status"], "workflow_path": signedrun["path"]},
        "artifact": {"id": signedart["id"], "workflow_run_id": signedart["workflow_run"]["id"], "head_sha": signedart["workflow_run"]["head_sha"], "expired": signedart["expired"], "sha256": signedart["digest"].removeprefix("sha256:"), "size": signedart["size_in_bytes"]},
        "baseline": {**base_meta, **base_signature, "draft": latest["draft"], "prerelease": latest["prerelease"], "apk_sha256": file_sha(baseline)},
        "candidate": {**candidate_meta, **candidate_signature, "apk_sha256": file_sha(apk), "apk_size": apk.stat().st_size, "verified_payload_matches_unsigned": True, "verified_required_native_libraries": True},
        # Authenticated read-only absence checks in the immediately preceding workflow step.
        "target": {"tag": "v" + candidate_meta["version"], "status": 404, "tagAbsent": True},
    }
    (e/"evidence.json").write_text(json.dumps(ev, sort_keys=True), encoding="utf-8")

if __name__ == "__main__":
    main()
