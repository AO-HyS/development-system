---
name: evidence-capture
description: Record a live UI walkthrough video on owner request, validate technical playback with `video-check`, run multimodal cross-review (frames + audio), use Bloodshot for non-UI architecture/workflow summaries and contact sheets, and embed inline in T3.
---

# Evidence Capture (Video On Demand, Strict Quality)

**On-demand rule:** Do **not** record delivery videos automatically on every UI change. Real functional verification (`verificar`) always runs automatically; record a walkthrough video **only when the owner asks** («hazme un video», «grábame el recorrido», etc.).

When a video IS requested, deliver it right the first time — **never mocks, never silent bare navigation clips, never broken `file://` links**:

1. **Bind real scope:** candidate revision, authorized live origin/path, viewport (`1440x900` / `390x844` or real device), synthetic fixture role/plan, and the exact user flows to demonstrate (create, save, error recovery, role handoff, real other-end effect). One driver owns the browser/device session; stop recording in a `finally` block; never replay an uncertain write.
2. **Real live app + Gemini voice narration:** aim for 30–60 s per flow (separate chapters only for long walkthroughs). Open directly on the live app showing real clicks, inputs, responses, and final persisted state. **Never replace a live UI recording with Bloodshot or slides.** Hide PII, contact details, payment data, and keys. Confirm active inclusion/prepaid credit before synthesizing voice (`GEMINI_API_KEY`, mono `aac` audio — never substitute a robotic OS voice).
3. **Mandatory mechanical check (`development-system video-check`):** run `development-system video-check <path.mp4> --label "<título>"` on every final MP4 before delivering or passing `--video` to `registro`. It enforces `h264`, `yuv420p`, `faststart` (`moov` before `mdat`), finite FPS `<= 120` (never `30000/1` VFR or `yuvj420p`), nonzero duration, and AAC audio, and prints the exact inline T3 Markdown embed `![<título>](/abs/path.mp4)` (never `file://`). If it fails, remux with the printed `ffmpeg` command and re-check.
4. **Mandatory multimodal cross-review before handoff:** send the final MP4 and the claimed brief to a **fresh, fast multimodal reviewer** (measured default: `antigravity/gemini-helium` `medium` reading `frames` + `audio` via `read_file`). It must confirm: audio exists and is clear, narration matches what happens on screen, every claimed feature/role/plan actually executes (not passive scrolling), and no blank/cut/broken frames appear. Fix any blocking defect before sending to the owner.
5. **Embed inline in T3:** paste the exact `![<título>](/abs/path.mp4)` line returned by `video-check` directly into the reply (no `file://` links for videos). When a 4–6 frame contact sheet is needed for visual review, generate it with `development-system video-bloodshot sheet <path.mp4> --output <grid.png> --count 6`.

Read [host execution](references/host-execution.md) for host recording tools. For **non-UI architecture/workflow summary videos** that wrap real clips or explain system flows, use **Bloodshot** (`development-system video-bloodshot render`, skill `bloodshot`) as the primary engine when available; keep the bundled 1080p Estudio Cobalto renderer `scripts/render-estudio-cobalto.mjs` as fallback (never commit private assets or substitute slides/Bloodshot for a requested live UI recording).

Keep existence, technical playback (`video-check`), multimodal cross-review, functional pass (`verificar`), and visual quality (`design-quality`) as distinct claims.
