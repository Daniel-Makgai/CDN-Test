# Protea Channel OTT Frontend

Diagnostic web player for testing HLS streams behind CloudFront.

## Debugging Guide
- **Resolution/Bitrate:** If this doesn't climb to the max variant, check if CloudFront is throttling or if your ABR ladder is missing segments.
- **Latency:** If "PDT missing," the backend is not injecting `EXT-X-PROGRAM-DATE-TIME`. 
- **DVR Window:** Shows how much "rewind" the origin currently supports.
- **Dropped Frames:** If this grows while "Buffer" is healthy, the issue is client-side rendering (CPU/GPU). If "Buffer" is low, it's a network issue.

## CloudFront Tuning
Ensure `*.m3u8` has a TTL of 1s and `*.ts` has a TTL of 300s+. Check `X-Cache` header for `HIT`.