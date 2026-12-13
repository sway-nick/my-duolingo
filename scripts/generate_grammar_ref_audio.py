import asyncio
import json
import os
import re
import subprocess
import sys
import edge_tts

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
US_DIR = os.path.join(BASE_DIR, "frontend", "assets", "audio", "us")
UK_DIR = os.path.join(BASE_DIR, "frontend", "assets", "audio", "uk")
os.makedirs(US_DIR, exist_ok=True)
os.makedirs(UK_DIR, exist_ok=True)

US_VOICE = "en-US-JennyNeural"
UK_VOICE = "en-GB-RyanNeural"
MIN_VALID_BYTES = 1000

TTS_OVERRIDES = {
    "not so/as ... as": "not so, or as... as",
    "hardly / scarcely ... when": "hardly, or scarcely... when",
    "i": "I.",
}


def get_clean_filename(text: str) -> str:
    clean = re.sub(r"[^a-z0-9\s'-]", "", text.lower().strip())
    clean = re.sub(r"\s+", "_", clean)
    return clean


def format_tts_text(raw_text: str, is_example: bool) -> str:
    low = raw_text.strip().lower()
    if low in TTS_OVERRIDES:
        return TTS_OVERRIDES[low]
    out = raw_text.strip()
    if not is_example:
        if "..." in out:
            out = re.sub(r"\s*\.\.\.\s*", "... ", out).strip()
        if "/" in out:
            out = out.replace(" / ", ", or ").replace("/", ", or ")
    return out


def is_valid_mp3(path: str) -> bool:
    if not os.path.exists(path) or os.path.getsize(path) < MIN_VALID_BYTES:
        return False
    try:
        with open(path, "rb") as f:
            head = f.read(4)
        if len(head) < 2:
            return False
        is_id3 = head[:3] == b"ID3"
        is_sync = head[0] == 0xFF and (head[1] & 0xE0) == 0xE0
        return is_id3 or is_sync
    except OSError:
        return False


def load_grammar_ref_items():
    node_script = """
import { PREPOSITIONS_GROUPS } from './frontend/components/favorites/prepositionsData.js';
import { PRONOUNS_MATRIX, PRONOUNS_GROUPS } from './frontend/components/favorites/pronounsData.js';
import { CONJUNCTIONS_SECTIONS, CONJUNCTIONS_META_I18N } from './frontend/components/favorites/conjunctionsData.js';

function cleanPracticeWord(raw) {
  let s = String(raw || '').trim();
  if (!s) return '';
  if (s === 'not only ... but (also)') return 'not only ... but also';
  if (s === 'the (more) ... the (more)') return 'the more ... the more';
  if (s === 'that is (i.e.)') return 'that is';
  if (s === 'versus (vs.)') return 'versus';
  s = s.replace(/\\s*\\([^)]*\\)/g, '').trim();
  return s;
}
function toSpeakableText(raw) {
  let s = cleanPracticeWord(raw);
  if (s.includes(' / ') && !s.includes('...')) {
    s = s.split(' / ')[0].trim();
  }
  s = s.replace(/\\s*\\.\\.\\.\\s*/g, ' ... ').replace(/\\s+/g, ' ').trim();
  return s;
}

const entries = [];
const pushItem = (text, isExample) => {
  if (!text || typeof text !== 'string') return;
  const trimmed = text.trim();
  if (!trimmed || trimmed === '—' || trimmed === '-') return;
  entries.push({ text: trimmed, isExample });
};

for (const g of PREPOSITIONS_GROUPS) {
  for (const it of g.items || []) {
    pushItem(toSpeakableText(it.word), false);
    pushItem(cleanPracticeWord(it.word), false);
    if (it.example) pushItem(it.example, true);
  }
}

for (const row of PRONOUNS_MATRIX.rows || []) {
  for (const col of ['subject', 'object', 'possessiveDep', 'possessiveAbs', 'reflexive']) {
    const w = row[col]?.word;
    if (w) {
      pushItem(w, false);
      pushItem(toSpeakableText(w), false);
    }
  }
}

for (const g of PRONOUNS_GROUPS) {
  for (const it of g.items || []) {
    pushItem(toSpeakableText(it.word), false);
    pushItem(cleanPracticeWord(it.word), false);
    if (it.example) pushItem(it.example, true);
  }
}

for (const sec of CONJUNCTIONS_SECTIONS) {
  const groups = Array.isArray(sec.groups) ? sec.groups : [sec];
  for (const g of groups) {
    for (const it of g.items || []) {
      pushItem(toSpeakableText(it.word), false);
      pushItem(cleanPracticeWord(it.word), false);
      if (it.example) pushItem(it.example, true);
    }
  }
}

for (const ex of CONJUNCTIONS_META_I18N.en?.punctuationExamples || []) {
  pushItem(ex, true);
}

console.log(JSON.stringify(entries));
"""
    res = subprocess.run(
        ["node", "--input-type=module", "-e", node_script],
        cwd=BASE_DIR,
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True,
    )
    return json.loads(res.stdout)


async def generate_one(sem: asyncio.Semaphore, tts_text: str, voice: str, out_path: str):
    if is_valid_mp3(out_path):
        return "skip"
    if os.path.exists(out_path):
        try:
            os.remove(out_path)
        except OSError:
            pass

    tmp_path = f"{out_path}.tmp"
    async with sem:
        for attempt in range(4):
            try:
                comm = edge_tts.Communicate(tts_text, voice)
                await comm.save(tmp_path)
                if is_valid_mp3(tmp_path):
                    os.replace(tmp_path, out_path)
                    return "ok"
            except Exception:
                pass
            if os.path.exists(tmp_path):
                try:
                    os.remove(tmp_path)
                except OSError:
                    pass
            await asyncio.sleep(0.8 * (attempt + 1))
        return "fail"


async def main():
    items = load_grammar_ref_items()
    tasks_spec = {}
    for it in items:
        raw = it["text"]
        is_ex = bool(it["isExample"])
        fname = get_clean_filename(raw)
        if not fname:
            continue
        tts_text = format_tts_text(raw, is_ex)
        if fname not in tasks_spec:
            tasks_spec[fname] = tts_text

    print(f"Unique Grammar Reference audio phrases: {len(tasks_spec)}", flush=True)
    sem = asyncio.Semaphore(8)
    coros = []
    for fname, tts_text in tasks_spec.items():
        coros.append(generate_one(sem, tts_text, US_VOICE, os.path.join(US_DIR, f"{fname}.mp3")))
        coros.append(generate_one(sem, tts_text, UK_VOICE, os.path.join(UK_DIR, f"{fname}.mp3")))

    results = await asyncio.gather(*coros)
    ok = results.count("ok")
    skip = results.count("skip")
    fail = results.count("fail")
    print(f"Done! generated={ok}, skipped={skip}, failed={fail}", flush=True)
    if fail > 0:
        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(main())
