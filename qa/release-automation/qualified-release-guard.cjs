'use strict';
// Staged read-only release qualification guard. Not wired to any workflow.
// Input must be gathered independently by an authenticated protected workflow: GitHub API
// metadata, live prior release APK apksigner/aapt, exact downloaded artifact digest and
// candidate APK apksigner/aapt + unsigned payload and native closure verification.
// This function is NOT evidence acquisition, authorization, signing, publishing, or device QA.
function validateQualifiedRelease(x) {
  const need=(ok,msg)=>{if(!ok)throw new Error(msg)};
  const sha256=s=>typeof s==="string"&&/^[0-9a-f]{64}$/.test(s);
  const sha1=s=>typeof s==="string"&&/^[0-9a-f]{40}$/.test(s);
  const int=n=>Number.isSafeInteger(n)&&n>0;
  const v=s=>typeof s==="string"&&/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/.test(s);
  const newer=(a,b)=>{const aa=a.split(".").map(Number),bb=b.split(".").map(Number);for(let i=0;i<3;i++){if(aa[i]!==bb[i])return aa[i]>bb[i]}return false};
  need(x&&x.enabled===true,"release intent disabled");
  const {intent,main,run,artifact,baseline,candidate,target}=x;
  const repo="loudply0-eng/PS5-Game-Hub-Android",pkg="com.ps5gamehub.android",cert="6a7f318716ecd858f3f449466c237a261f98122154b2214ce90b0ca0f1ddb791";
  need(intent?.repository===repo&&main?.repository===repo&&run?.repository===repo,"wrong repository");
  need(main.protected===true&&main.ref==="refs/heads/main"&&sha1(main.sha)&&main.sha===intent.commit,"protected main mismatch");
  need(run.head_sha===main.sha&&run.head_branch==="main"&&int(run.id)&&run.id===intent.run_id&&run.run_attempt===1&&run.conclusion==="success"&&run.status==="completed"&&run.workflow_path===intent.workflow_path,"qualified run mismatch");
  need(artifact?.id===intent.artifact_id&&int(artifact.id)&&artifact.workflow_run_id===run.id&&artifact.head_sha===main.sha&&artifact.expired===false&&sha256(artifact.sha256)&&artifact.sha256===intent.artifact_sha256&&int(artifact.size)&&artifact.size===intent.artifact_size,"artifact binding mismatch");
  need(baseline?.draft===false&&baseline.prerelease===false&&baseline.package===pkg&&baseline.cert===cert&&baseline.signature_verified===true&&v(baseline.version)&&int(baseline.code)&&sha256(baseline.apk_sha256)&&baseline.apk_sha256===intent.baseline_apk_sha256&&baseline.version===intent.baseline_version&&baseline.code===intent.baseline_code,"live baseline mismatch");
  need(candidate?.package===pkg&&candidate.cert===cert&&candidate.signature_verified===true&&candidate.signers===1&&candidate.v2_verified===true&&candidate.version===intent.version&&v(candidate.version)&&newer(candidate.version,baseline.version)&&int(candidate.code)&&candidate.code>baseline.code&&candidate.code===intent.version_code,"candidate identity or version mismatch");
  need(sha256(candidate.apk_sha256)&&candidate.apk_sha256===intent.apk_sha256&&int(candidate.apk_size)&&candidate.apk_size===intent.apk_size&&candidate.verified_payload_matches_unsigned===true&&candidate.verified_required_native_libraries===true,"candidate evidence mismatch");
  need(target?.tag==="v"+candidate.version&&target.status===404&&target.tagAbsent===true,"target already exists or unknown");
  return Object.freeze({repository:repo,tag:target.tag,apkName:`PS5-Game-Hub-${candidate.version}.apk`,apkSha256:candidate.apk_sha256,apkSize:candidate.apk_size,baselineSha256:baseline.apk_sha256,runId:run.id,artifactId:artifact.id,commit:main.sha});
}
module.exports={validateQualifiedRelease};
if(require.main===module){
  const assert=require('node:assert/strict');
  const fixture={
  "enabled": true,
  "intent": {
    "repository": "loudply0-eng/PS5-Game-Hub-Android",
    "commit": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    "run_id": 123,
    "workflow_path": ".github/workflows/signed-qualified.yml",
    "artifact_id": 456,
    "artifact_sha256": "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
    "artifact_size": 100,
    "baseline_apk_sha256": "2b48e6264e43b70b59892cfc1d4393ccb38c231cc7c75a863d477d470a20f470",
    "baseline_version": "1.0.8",
    "baseline_code": 100028,
    "version": "1.0.9",
    "version_code": 100029,
    "apk_sha256": "cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc",
    "apk_size": 99
  },
  "main": {
    "repository": "loudply0-eng/PS5-Game-Hub-Android",
    "protected": true,
    "ref": "refs/heads/main",
    "sha": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
  },
  "run": {
    "repository": "loudply0-eng/PS5-Game-Hub-Android",
    "head_sha": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    "head_branch": "main",
    "id": 123,
    "run_attempt": 1,
    "conclusion": "success",
    "status": "completed",
    "workflow_path": ".github/workflows/signed-qualified.yml"
  },
  "artifact": {
    "id": 456,
    "workflow_run_id": 123,
    "head_sha": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    "expired": false,
    "sha256": "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
    "size": 100
  },
  "baseline": {
    "draft": false,
    "prerelease": false,
    "package": "com.ps5gamehub.android",
    "cert": "6a7f318716ecd858f3f449466c237a261f98122154b2214ce90b0ca0f1ddb791",
    "signature_verified": true,
    "version": "1.0.8",
    "code": 100028,
    "apk_sha256": "2b48e6264e43b70b59892cfc1d4393ccb38c231cc7c75a863d477d470a20f470"
  },
  "candidate": {
    "package": "com.ps5gamehub.android",
    "cert": "6a7f318716ecd858f3f449466c237a261f98122154b2214ce90b0ca0f1ddb791",
    "signature_verified": true,
    "signers": 1,
    "v2_verified": true,
    "version": "1.0.9",
    "code": 100029,
    "apk_sha256": "cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc",
    "apk_size": 99,
    "verified_payload_matches_unsigned": true,
    "verified_required_native_libraries": true
  },
  "target": {
    "tag": "v1.0.9",
    "status": 404,
    "tagAbsent": true
  }
};
  const negatives=[
  [
    "enabled",
    false
  ],
  [
    "main.protected",
    false
  ],
  [
    "main.sha",
    "dddddddddddddddddddddddddddddddddddddddd"
  ],
  [
    "run.run_attempt",
    2
  ],
  [
    "run.conclusion",
    "failure"
  ],
  [
    "run.head_branch",
    "integration"
  ],
  [
    "run.workflow_path",
    "bad"
  ],
  [
    "artifact.expired",
    true
  ],
  [
    "artifact.id",
    111
  ],
  [
    "artifact.sha256",
    "dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd"
  ],
  [
    "artifact.size",
    101
  ],
  [
    "baseline.cert",
    "dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd"
  ],
  [
    "baseline.draft",
    true
  ],
  [
    "baseline.version",
    "1.0.9"
  ],
  [
    "baseline.code",
    100030
  ],
  [
    "candidate.code",
    100028
  ],
  [
    "candidate.cert",
    "dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd"
  ],
  [
    "candidate.signature_verified",
    false
  ],
  [
    "candidate.signers",
    2
  ],
  [
    "candidate.v2_verified",
    false
  ],
  [
    "candidate.verified_payload_matches_unsigned",
    false
  ],
  [
    "candidate.verified_required_native_libraries",
    false
  ],
  [
    "candidate.apk_sha256",
    "dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd"
  ],
  [
    "target.status",
    200
  ],
  [
    "target.status",
    403
  ],
  [
    "target.tagAbsent",
    false
  ],
  [
    "candidate.version",
    "1.0.9-rc1"
  ],
  [
    "candidate.package",
    "wrong"
  ]
];
  assert.equal(validateQualifiedRelease(fixture).apkName,'PS5-Game-Hub-1.0.9.apk');
  for(const [key,value] of negatives){const d=JSON.parse(JSON.stringify(fixture));const parts=key.split('.');if(parts.length===1)d[key]=value;else d[parts[0]][parts[1]]=value;assert.throws(()=>validateQualifiedRelease(d));}
  console.log('PS5_ANDROID_RELEASE_GUARD_SYNTHETIC_PASS',negatives.length+1);
}
