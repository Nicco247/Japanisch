"""Records every text from texts.json with Microsoft's neural voices (edge-tts).

Usage: python gen_audio.py texts.json public/audio
Only missing files are recorded; files no longer needed are deleted.
"""
import asyncio
import json
import sys
from pathlib import Path

import edge_tts

VOICES = {"n": "ja-JP-NanamiNeural", "k": "ja-JP-KeitaNeural"}


async def record(item, out, sem):
    path = out / item["file"]
    async with sem:
        for attempt in range(3):
            try:
                rate = "-35%" if item["slow"] else "+0%"
                await edge_tts.Communicate(item["text"], VOICES[item["voice"]], rate=rate).save(str(path))
                if path.stat().st_size > 0:
                    return True
            except Exception as e:  # network hiccups: retry, then report
                print(f"retry {attempt + 1} for {item['text']}: {e}")
                await asyncio.sleep(2 * (attempt + 1))
        path.unlink(missing_ok=True)
        return False


async def main(texts_file, out_dir):
    items = json.loads(Path(texts_file).read_text(encoding="utf-8"))
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    wanted = {i["file"] for i in items}
    for old in out.glob("*.mp3"):
        if old.name not in wanted:
            old.unlink()
    todo = [i for i in items if not (out / i["file"]).exists()]
    print(f"{len(items)} texts, {len(todo)} to record")
    sem = asyncio.Semaphore(6)
    results = await asyncio.gather(*(record(i, out, sem) for i in todo))
    done = sorted(p.name for p in out.glob("*.mp3"))
    (out / "manifest.json").write_text(json.dumps(done), encoding="utf-8")
    failed = results.count(False)
    print(f"recorded {results.count(True)}, failed {failed}, total files {len(done)}")
    # fail the run only if most recordings failed (service down), not for a few stragglers
    if todo and failed > len(todo) / 2:
        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1], sys.argv[2]))
