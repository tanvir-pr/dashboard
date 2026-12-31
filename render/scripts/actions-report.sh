#!/usr/bin/env bash
set -euo pipefail
OUT_DIR="$1"
JOB_ID="$2"
curl -sS -X POST "${DASHBOARD_URL}/api/nodes/v1/jobs/${JOB_ID}/upload" \
  -H "Authorization: Bearer ${NODE_TOKEN}" \
  -F "video=@$(ls "${OUT_DIR}"/*.mp4 | head -1)" \
  -F "cover=@$(ls "${OUT_DIR}"/*_cover.png | head -1)"
META="$(ls "${OUT_DIR}"/*_meta.json | head -1)"
SHA="$(node -p "JSON.parse(require('fs').readFileSync('${META}','utf8')).sha256")"
QC="$(node -p "JSON.stringify(JSON.parse(require('fs').readFileSync('${META}','utf8')).qc)")"
KEYS="$(curl -sS -X POST "${DASHBOARD_URL}/api/nodes/v1/jobs/${JOB_ID}/upload-url" \
  -H "Authorization: Bearer ${NODE_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{}')"
VIDEO_KEY="$(echo "$KEYS" | node -p "JSON.parse(require('fs').readFileSync(0,'utf8')).files.videoKey")"
COVER_KEY="$(echo "$KEYS" | node -p "JSON.parse(require('fs').readFileSync(0,'utf8')).files.coverKey")"
COMPLETE="$(node -e "console.log(JSON.stringify({files:{videoKey:process.argv[1],coverKey:process.argv[2]},reportedSha256:process.argv[3],qc:JSON.parse(process.argv[4])}))" "$VIDEO_KEY" "$COVER_KEY" "$SHA" "$QC")"
curl -sS -X POST "${DASHBOARD_URL}/api/webhooks/actions-result" \
  -H "Content-Type: application/json" \
  -H "X-Actions-Signature: ${ACTIONS_CALLBACK_SECRET}" \
  -d "{\"jobId\":\"${JOB_ID}\",\"complete\":${COMPLETE}}"