"""Nimmt texts.json mit den Microsoft-Stimmen auf (edge-tts), schreibt audio/ und manifest.json."""
import asyncio, json, pathlib, edge_tts
out = pathlib.Path("audio"); out.mkdir(exist_ok=True)
items = json.load(open("texts.json", encoding="utf-8"))

async def record(i, sem):
    path = out / i["file"]
    async with sem:
        for attempt in range(4):
            try:
                await edge_tts.Communicate(i["text"], i["voice"], rate=i["rate"]).save(str(path))
                if path.stat().st_size > 1000:
                    return
            except Exception as e:
                print("neuer Versuch", i["text"], e)
            await asyncio.sleep(2 * (attempt + 1))
        raise SystemExit(f"Aufnahme fehlt: {i['text']}")

async def main():
    sem = asyncio.Semaphore(6)
    await asyncio.gather(*(record(i, sem) for i in items))
asyncio.run(main())
(out / "manifest.json").write_text(json.dumps(sorted(i["file"] for i in items)))
