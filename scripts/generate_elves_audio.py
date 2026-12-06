import asyncio
import json
import os
import edge_tts

VOICE = "en-US-ChristopherNeural"
RATE = "-2%"

TITLE = "The Elves and the Shoemaker"

PARAGRAPHS = [
    "Once upon a time, there was a poor shoemaker who worked very hard, yet he still could not earn enough money to live. At last, he had nothing left in his shop except enough leather to make just one pair of shoes.",
    "In the evening, he cut out the leather so that he could sew the shoes the next morning. Then he said his prayers and went peacefully to sleep.",
    "Early the next morning, the shoemaker went to his workbench—and could hardly believe his eyes! There stood the pair of shoes, completely finished. Not a single stitch was out of place; they were a true masterpiece.",
    "Soon after, a customer walked into the shop. He liked the shoes so much that he paid more than the usual price for them. With that money, the shoemaker was able to buy enough leather for two pairs of shoes.",
    "That evening, he cut out the leather again and went to bed. In the morning, two pairs of beautiful shoes were waiting on his table! They sold quickly, and with the money, he bought leather for four pairs.",
    "This went on for weeks. Whatever the shoemaker cut out in the evening was neatly sewn into wonderful shoes by morning. Soon, the shoemaker and his wife were no longer poor.",
    "One snowy evening just before Christmas, the shoemaker said to his wife, \"How would it be if we stayed up tonight to see who has been helping us so kindly?\"",
    "His wife thought it was a wonderful idea. She lit a candle, and they hid behind the coats hanging in the corner of the room.",
    "At midnight, the door quietly opened, and in came two tiny, cheerful elves. They wore no clothes at all—only ragged little aprons—and they were shivering from the cold.",
    "They jumped onto the workbench, picked up the cut leather, and began to stitch, sew, and hammer with their tiny fingers so fast that the shoemaker could barely follow their movements. Before dawn, all the shoes were finished, and the two little elves ran away into the night.",
    "The next morning, the wife said, \"The little elves have made us rich, and we must show our gratitude. They are running around in the cold with nothing to wear! I will make them little shirts, coats, trousers, and warm socks, and you can make each of them a tiny pair of shoes.\"",
    "The shoemaker happily agreed. On Christmas Eve, instead of laying out leather on the workbench, they placed the tiny new clothes and little shoes on the table, and hid again to watch.",
    "At midnight, the elves skipped in, ready to work. When they saw the tiny clothes instead of leather, they looked surprised at first, and then burst into laughter of pure delight! They quickly put on the warm coats, trousers, and little shoes, danced happily around the workbench, and sang:\n\"Now we are boys so fine to see,\nWhy should we longer cobblers be?\"",
    "They danced right out the door and never came back again. Yet from that Christmas onward, good luck stayed with the shoemaker and his wife for the rest of their lives."
]


async def generate_chunk(text):
    comm = edge_tts.Communicate(text, VOICE, rate=RATE)
    audio = bytearray()
    last_end = 0.0
    async for chunk in comm.stream():
        if chunk["type"] == "audio":
            audio.extend(chunk["data"])
        elif chunk["type"] == "SentenceBoundary":
            end_sec = (chunk["offset"] + chunk["duration"]) / 10_000_000.0
            if end_sec > last_end:
                last_end = end_sec
    return bytes(audio), last_end


async def main():
    print(f"Generating full narration for '{TITLE}' using {VOICE} ({RATE})...")

    combined_audio = bytearray()
    paragraph_timings = []
    current_time = 0.0

    title_audio, title_dur = await generate_chunk(TITLE + ".")
    combined_audio.extend(title_audio)
    current_time += title_dur

    total = len(PARAGRAPHS)
    for idx, p_text in enumerate(PARAGRAPHS):
        print(f"  [{idx+1}/{total}] Voicing paragraph {idx+1}...")
        p_audio, p_dur = await generate_chunk(p_text)

        p_start = current_time
        combined_audio.extend(p_audio)
        current_time += p_dur
        p_end = current_time

        paragraph_timings.append({
            "pIndex": idx,
            "start": round(p_start, 2),
            "end": round(p_end, 2)
        })

    total_duration = round(current_time, 2)
    total_size_mb = len(combined_audio) / 1024 / 1024
    print(f"Done! Total duration: {total_duration}s ({total_duration/60:.1f} mins), size: {total_size_mb:.2f} MB")

    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    target_dirs = [
        os.path.join(base_dir, "docs", "assets", "audio", "stories"),
        os.path.join(base_dir, "frontend", "assets", "audio", "stories")
    ]

    for tdir in target_dirs:
        os.makedirs(tdir, exist_ok=True)
        mp3_path = os.path.join(tdir, "elves_and_the_shoemaker.mp3")
        with open(mp3_path, "wb") as f:
            f.write(combined_audio)

        json_path = os.path.join(tdir, "elves_and_the_shoemaker_timing.json")
        with open(json_path, "w", encoding="utf-8") as f:
            json.dump({
                "title": TITLE,
                "voice": VOICE,
                "rate": RATE,
                "totalDuration": total_duration,
                "paragraphs": paragraph_timings
            }, f, indent=2, ensure_ascii=False)

        print(f"Saved: {mp3_path}")
        print(f"Saved: {json_path}")


if __name__ == "__main__":
    asyncio.run(main())
