# Inert release-route draft — no live workflows

Based on reviewed protected main 3a3824aea74c48f275de990083786a583f5c8409 and the adjacent exact release checklist.

These files are outside .github/workflows and have .draft suffixes. Both YAML jobs are explicitly disabled and have intentional hard-stop steps. Do not rename them to executable workflows or remove the guards without a separate reviewed PR and exact owner authorization. No real signing, tag creation, rule change, distribution or publication occurred.

- android-release.yml.draft: preserves existing build steps, removes all push/tag publication paths and write permission, adds a preliminary protected-main/PR/check source proof before any secret operation. Full independent review, rules and CI adapter still missing; hard stop is deliberate.
- publish-qualified-android.yml.draft: read-only dispatch scaffold. No publisher mutation code or approval bypass. Trusted evidence adapter, two-stage receipt binding and protected publication job still missing. Never interpret dispatch inputs or a user-supplied JSON as proof.
- receipt-gate.js.draft and receipt-gate-tests.js.draft: pure fail-closed policy and synthetic fixtures, executed together in an isolated JavaScript runtime. Result: 1 accepted valid fixture, 53 negative cases rejected, 0 failures. No file or network access. These test structured evidence policy only, not the authenticity of an API response, real APK contents, adapter, YAML syntax/Actions semantics, rule enforcement, tag actor, publication or physical-phone upgrade.

Before candidate qualification: reviewed trigger hardening must be in the exact commit that will be tagged; sign only that protected main. Run IDs, artifact IDs/digests, APK hashes and version code from older candidate cannot substitute. The test fixture IDs and digests are fabricated. Old stable 1.0.8 must remain untouched; future owner tag path and separately approved creation-only release App identity are described in the exact release checklist.

Remaining: trusted evidence collection and full adapter integration, YAML lint on approved public CI, version-specific artifact pinning, actual signature and receipt verification, separate protected publisher design, owner-approved immutable tag rule split, tag trigger audit on final exact SHA, qualified live publication and original in-app device upgrade. This is bounded scaffolding, not a ready release.
