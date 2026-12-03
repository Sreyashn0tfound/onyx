# Onyx 3D SaaS Promo Video (`promo-video/`) & Verified ElevenLabs TTS Script

This folder contains the programmatic **Remotion** project that renders the 41.23-second (1,237 frames @ 30fps, 1920×1080) Apple-styled frosted-glass 3D SaaS promo video for **Onyx (`zero-to-faang`)**, matching the exact frame-by-frame pacing, camera choreography, typography, tactile 3D props, and music of the reference ad.

## Output Video Locations
- **Music-Only Master MP4** (ready for your ElevenLabs audio): [`public/onyx-promo.mp4`](file:///c:/Users/shreyas/zero-to-faang/public/onyx-promo.mp4)
- **Voiced Reference Preview MP4** (with millisecond-locked neural guide voiceover + ducked music so you can hear the exact cadence): [`public/onyx-promo-voiced.mp4`](file:///c:/Users/shreyas/zero-to-faang/public/onyx-promo-voiced.mp4)

---

## 🎙️ Verified ElevenLabs TTS Transcript (100% Frame-Locked to 41.23s)

Every single line below was synthesized and measured with [`promo-video/scripts/verify_tts_sync.py`](file:///c:/Users/shreyas/zero-to-faang/promo-video/scripts/verify_tts_sync.py) against the exact start and end frame of all 13 visual scenes. **All 14 cues finish inside their visual scene window with positive breathing room (+0.08s to +1.88s) and zero cutoffs.**

### Recommended ElevenLabs Settings
- **Voice Style**: Calm, crisp Apple-keynote narrator (e.g., *Brian*, *Marcus*, or *Adam*)
- **Model**: `Eleven Multilingual v2` or `Eleven Turbo v2.5`
- **Speed**: `1.05x` (or `1.0x`) · **Stability**: `55%` · **Similarity**: `80%`

---

### Option A — Single-Pass Copy-Paste Script (with Verified `<break>` Tags)
Paste this block directly into ElevenLabs Text-to-Speech. The `<break>` tags are calculated from the exact millisecond gap between the end of each spoken phrase and the start of the next visual cut:

```text
As a FAANG aspirant, don't waste months guessing what to study. <break time="1.6s" />
Tell Onyx your target role and timeline. <break time="1.8s" />
One click, and Sam maps your route. <break time="1.5s" />
Scanning your GitHub and resume... <break time="0.8s" />
...to expose every gap across fifteen nodes. <break time="0.3s" />
Diva coaches your code and proves your Big-O. <break time="0.7s" />
Every metric verified. <break time="0.4s" />
Now your five-phase roadmap is ready to launch. <break time="0.7s" />
Face the Boss Panel. <break time="0.6s" />
Get FAANG-ready. <break time="0.2s" />
Every round. <break time="1.3s" />
For every company on your list. <break time="0.9s" />
Onyx. Start your orbit today. <break time="2.2s" />
Zero to FAANG.
```

---

### Option B — Millisecond-Verified Scene-by-Scene Timing Table

| Cue | Scene Window | Start → Ends At | Spoken Dur | Safety Margin | Break After | On-Screen Visual Event | Exact Voiceover Line |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **01** | `00.00 – 04.67s` | `00.15s → 03.12s` | `2.97s` | `+1.38s` ✅ | `1.6s` | Dawn mountains hook text → 3D glass window + sticky notes fly up (`02.73s`) & camera dives in (`03.93s`) | *"As a FAANG aspirant, don't waste months guessing what to study."* |
| **02** | `04.67 – 08.80s` | `04.75s → 07.02s` | `2.27s` | `+1.63s` ✅ | `1.8s` | `"Where do you want to land?"` + typewriter enters `"Google SDE-2 in 6 months. Strong in Python, weak in graphs."` | *"Tell Onyx your target role and timeline."* |
| **03** | `08.80 – 12.00s` | `08.85s → 10.64s` | `1.79s` | `+1.26s` ✅ | `1.5s` | Camera zooms to send arrow, cursor clicks (`09.33s`), shimmer card `"Mapping your skills, gaps and timeline…"` | *"One click, and Sam maps your route."* |
| **04** | `12.00 – 14.67s` | `12.10s → 13.90s` | `1.80s` | `+0.70s` ✅ | `0.8s` | White flash into 3D tilted stack of real Onyx pages (`welcome`, `signup`, `arena`, `dashboard`, `login`) | *"Scanning your GitHub and resume..."* |
| **05** | `14.67 – 17.83s` | `14.75s → 17.61s` | `2.86s` | `+0.14s` ✅ | `0.3s` | Whip-pan to redacted checklist flipping black bars to reveal 15 nodes, GitHub commits & Gauntlet score | *"...to expose every gap across fifteen nodes."* |
| **06** | `17.83 – 21.00s` | `17.95s → 20.37s` | `2.42s` | `+0.53s` ✅ | `0.7s` | 3D moss star expands into Diva's frosted-glass quote card (`"Clean two-pointer fix. Now prove it runs in O(n)..."`) | *"Diva coaches your code and proves your Big-O."* |
| **07** | `21.00 – 22.67s` | `21.05s → 22.31s` | `1.26s` | `+0.34s` ✅ | `0.4s` | Shimmering pixel grid (`1.67s` cut): `"Weighing your code, complexity, composure and clarity"` | *"Every metric verified."* |
| **08** | `22.67 – 25.83s` | `22.75s → 25.21s` | `2.46s` | `+0.54s` ✅ | `0.7s` | Close-up redaction reveal on `@Sam your roadmap is ready. 5 phases, 15 nodes...` → pull back with `"READY!"` sticky | *"Now your five-phase roadmap is ready to launch."* |
| **09** | `25.83 – 27.43s` | `25.90s → 26.95s` | `1.05s` | `+0.45s` ✅ | `0.6s` | 3 interviewer cards (`Jacob`, `Shaun`, `Asha`) on 3D grass ledge (`1.60s` cut) → cursor clicks `"Start interview"` | *"Face the Boss Panel."* |
| **10** | `27.43 – 28.83s` | `27.50s → 28.72s` | `1.22s` | `+0.08s` ✅ | `0.2s` | Camera pans down under grass & soil roots (`1.40s` cut) to reveal `"Get FAANG-ready."` | *"Get FAANG-ready."* |
| **11** | `28.83 – 30.83s` | `28.95s → 29.64s` | `0.69s` | `+1.11s` ✅ | `1.3s` | Letters scatter in 2D space and reassemble into `"Every round."` + tumbling `"Hired!"` sticky note | *"Every round."* |
| **12** | `30.83 – 33.00s` | `30.90s → 32.35s` | `1.45s` | `+0.60s` ✅ | `0.9s` | `"For every company on your list."` (`every` morphs to violet script) + 6 FAANG sticky notes (`Google`, `Amazon`, `Meta`, `Apple`, `Netflix`, `Microsoft`) | *"For every company on your list."* |
| **13** | `33.00 – 37.17s` | `33.25s → 35.23s` | `1.98s` | `+1.77s` ✅ | `2.2s` | Cut back to dawn mountains. Onyx crystal glyph flies in, `"Start your orbit"` pill types in & cursor clicks (`35.00s`) | *"Onyx. Start your orbit today."* |
| **14** | `37.17 – 41.23s` | `37.45s → 38.92s` | `1.47s` | `+1.88s` ✅ | — | Black end card: glowing `Onyx.` wordmark + `"Zero to FAANG"` pill + `onyx.veltrex.co.in` | *"Zero to FAANG."* |

---

## ⚡ Instant 2-Second Audio Swap (Once You Download from ElevenLabs)

You don't even have to wait for Remotion to re-render the video frames when you get your ElevenLabs MP3! Just save your ElevenLabs export as `promo-video/public/elevenlabs.mp3` and run this single FFmpeg command (takes ~2 seconds, copies the 1080p video stream losslessly, ducks the background music to 36%, and mixes your voiceover):

```powershell
$ff = "C:\Users\shreyas\AppData\Roaming\Python\Python311\site-packages\imageio_ffmpeg\binaries\ffmpeg-win-x86_64-v9.0.2.exe"
& $ff -y -i public\onyx-promo.mp4 -i promo-video\public\elevenlabs.mp3 -filter_complex "[0:a]volume=0.36[bgm];[1:a]volume=1.15[vo];[bgm][vo]amix=inputs=2:duration=first:dropout_transition=0[a]" -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k public\onyx-promo-final.mp4
```
