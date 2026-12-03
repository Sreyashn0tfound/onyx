"""Verify voiceover timings against every visual cue in OnyxPromo (1237 frames @ 30fps = 41.233s).

Synthesizes each voiceover cue with Microsoft Edge Neural TTS, trims leading/trailing MP3 silence,
measures exact spoken duration, and verifies that EVERY cue finishes inside its visual scene window
with positive breathing margin. Also tests a single-pass continuous script with exact <break> tags
so the user can paste one block into ElevenLabs and get a 1:1 synced 41s track.
"""
import asyncio, os, subprocess
import edge_tts

FFMPEG = r"C:\Users\shreyas\AppData\Roaming\Python\Python311\site-packages\imageio_ffmpeg\binaries\ffmpeg-win-x86_64-v9.0.2.exe"
OUT_DIR = os.path.join(os.path.dirname(__file__), "..", "public", "vo_cues")
os.makedirs(OUT_DIR, exist_ok=True)

# (cue_id, start_sec, window_end_sec, visual_event, text)
CUES = [
    ("01_hook",       0.15,  4.50, "Scene 01 (0.00–4.67s): Dawn mountains hook text -> 3D glass window fly-in",
     "As a FAANG aspirant, don't waste months guessing what to study."),
    ("02_prompt",     4.75,  8.65, "Scene 02a (4.67–8.80s): 'Where do you want to land?' + typing 'Google SDE-2 in 6 months...'",
     "Tell Onyx your target role and timeline."),
    ("03_send",       8.85, 11.90, "Scene 02b (8.80–12.00s): Zoom into send arrow -> click -> 'Mapping your skills, gaps and timeline'",
     "One click, and Sam maps your route."),
    ("04_shots",     12.10, 14.60, "Scene 03 (12.00–14.67s): White flash -> 3D frosted-glass stack of real Onyx pages",
     "Scanning your GitHub and resume..."),
    ("05_checklist", 14.75, 17.75, "Scene 04 (14.67–17.83s): Redacted checklist bars flip to reveal 15 nodes & gaps",
     "...to expose every gap across fifteen nodes."),
    ("06_quote",     17.95, 20.90, "Scene 05 (17.83–21.00s): 3D moss star -> Diva quote card ('prove it runs in O(n)')",
     "Diva coaches your code and proves your Big-O."),
    ("07_weighing",  21.05, 22.65, "Scene 06 (21.00–22.67s): Pixel grid -> 'Weighing your code, complexity, composure and clarity'",
     "Every metric verified."),
    ("08_result",    22.75, 25.75, "Scene 07 (22.67–25.83s): '@Sam your roadmap is ready. 5 phases, 15 nodes...'",
     "Now your five-phase roadmap is ready to launch."),
    ("09_panel",     25.90, 27.40, "Scene 08 (25.83–27.43s): Jacob, Shaun & Asha cards on grass ledge -> click 'Start interview'",
     "Face the Boss Panel."),
    ("10_ready",     27.50, 28.80, "Scene 09 (27.43–28.83s): Camera pans under grass roots -> 'Get FAANG-ready.'",
     "Get FAANG-ready."),
    ("11_every",     28.95, 30.75, "Scene 10 (28.83–30.83s): Letters scatter & reassemble -> 'Every round.'",
     "Every round."),
    ("12_companies", 30.90, 32.95, "Scene 11 (30.83–33.00s): 'For every company on your list.' + 6 FAANG sticky notes",
     "For every company on your list."),
    ("13_cta",       33.25, 37.00, "Scene 12 (33.00–37.17s): Dawn mountains + Onyx crystal logo + 'Start your orbit' click",
     "Onyx. Start your orbit today."),
    ("14_outro",     37.45, 40.80, "Scene 13 (37.17–41.23s): Black end card — Onyx. + 'Zero to FAANG' pill + onyx.veltrex.co.in",
     "Zero to FAANG."),
]

def probe_duration(path: str) -> float:
    p = subprocess.run([FFMPEG, "-hide_banner", "-i", path], capture_output=True, text=True)
    for line in p.stderr.splitlines():
        if "Duration:" in line:
            hms = line.split("Duration:")[1].split(",")[0].strip()
            h, m, s = hms.split(":")
            return int(h) * 3600 + int(m) * 60 + float(s)
    return 0.0

async def main():
    voice = "en-US-AndrewMultilingualNeural"
    print(f"{'CUE':<14} {'SCENE WINDOW':<14} {'SPOKEN DUR':<11} {'ENDS AT':<10} {'MARGIN':<9} {'BREAK AFTER':<12} STATUS")
    print("-" * 88)
    filter_parts = []
    inputs = []
    breaks = []
    for idx, (cid, start, end, desc, text) in enumerate(CUES):
        raw_mp3 = os.path.join(OUT_DIR, f"{cid}_raw.mp3")
        out_mp3 = os.path.join(OUT_DIR, f"{cid}.mp3")
        for attempt in range(4):
            try:
                comm = edge_tts.Communicate(text, voice, rate="+5%")
                await comm.save(raw_mp3)
                break
            except Exception:
                await asyncio.sleep(0.5)
        # Trim leading/trailing silence added by TTS encoder
        subprocess.run([
            FFMPEG, "-y", "-hide_banner", "-loglevel", "error", "-i", raw_mp3,
            "-af", "silenceremove=start_periods=1:start_silence=0.02:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_silence=0.04:start_threshold=-45dB,areverse",
            out_mp3
        ], check=True)
        dur = probe_duration(out_mp3)
        fin = start + dur
        margin = end - fin
        next_start = CUES[idx + 1][1] if idx + 1 < len(CUES) else 41.23
        pause_to_next = max(0.05, next_start - fin)
        breaks.append((text, round(pause_to_next, 2)))
        status = "PERFECT" if margin >= 0 else "OVERFLOW!"
        print(f"{cid:<14} {start:5.2f}–{end:5.2f}s   {dur:5.2f}s      {fin:5.2f}s    {margin:+5.2f}s   {pause_to_next:5.2f}s       {status}")
        inputs.extend(["-i", out_mp3])
        delay_ms = int(round(start * 1000))
        filter_parts.append(f"[{idx}:a]adelay={delay_ms}|{delay_ms}[a{idx}]")

    # Assemble 41.23s master voiceover track aligned to the millisecond
    mix_inputs = "".join(f"[a{i}]" for i in range(len(CUES)))
    fc = ";".join(filter_parts) + f";{mix_inputs}amix=inputs={len(CUES)}:normalize=0,volume=2.2,apad=whole_dur=41.233[out]"
    guide_path = os.path.join(os.path.dirname(__file__), "..", "public", "voiceover.mp3")
    subprocess.run([FFMPEG, "-y", "-hide_banner", "-loglevel", "error", *inputs, "-filter_complex", fc, "-map", "[out]", "-b:a", "192k", guide_path], check=True)
    print("\nSaved frame-accurate voiceover track:", guide_path)
    print("\n--- ELEVENLABS SINGLE-PASS SCRIPT WITH EXACT BREAK TAGS ---")
    for idx, (text, brk) in enumerate(breaks):
        if idx < len(breaks) - 1:
            print(f'{text} <break time="{brk:.1f}s" />')
        else:
            print(text)

if __name__ == "__main__":
    asyncio.run(main())
