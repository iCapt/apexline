// Mock judge: blind pairwise GLM-5.3-Flash (the real make.fun judge model)
// over contact sheets + source outlines, both orders A/B and B/A.
// Usage:
//   node tools/mock-judge.mjs --a <dirA> --b <dirB> --label-a "APEXLINE" --label-b "HARVESTIDE"
// Each dir holds screenshots/1-cover.jpg..4-end.jpg and an outline.txt.
// Writes tools/mock-judge-result.json. Exits 0 when both directions agree
// on a winner (or when the judge returns a verdict in both directions).

import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
function opt(name, fallback) {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
}
const dirA = opt('--a', '');
const dirB = opt('--b', '');
const labelA = opt('--label-a', 'A');
const labelB = opt('--label-b', 'B');
const outPath = opt('--out', join(here, 'mock-judge-result.json'));
if (!dirA || !dirB) {
  console.error('usage: mock-judge.mjs --a <dirA> --b <dirB> [--label-a X] [--label-b Y] [--out path]');
  process.exit(2);
}

// The judge prompt mirrors the official one: criteria in order, no tie,
// margin 1-5, short reason, verdict naming A or B.
const CRITERIA = [
  '(1) complete racing game — a track you can recognise from one screenshot, a car on it, a lap counter, a speed readout, a finish line that means something',
  '(2) fun/depth — choices with prices and consequences, shown not claimed',
  '(3) feel/polish — input bar, feedback, readability',
  '(4) look/originality — distinct track shape, colours, original name/art',
  '(5) structure/replayability — laps, grade, receipt, seed, replay',
].join('\n');

function judgePrompt(first, second) {
  return [
    'You are judging two racing game entries for a make.fun bounty, "Make the best racing game".',
    'You see each entry as a contact sheet (cover first, then its other screenshots) plus a source outline (file paths and sizes).',
    'Compare the two against these criteria, in this order:',
    CRITERIA,
    'Pick the one that meets them better. There is no tie.',
    'Answer with: a short reason (2-4 sentences), a verdict line "VERDICT: A" or "VERDICT: B", and a margin from 1 (by a hair) to 5 (overwhelmingly better) as "MARGIN: n".',
    `Entry A is "${first}". Entry B is "${second}". Judge the entries as submitted, from their screenshots and outline only.`,
  ].join('\n');
}

// Build one contact sheet per entry: cover full width, then the other three
// stacked beneath (the judge's own view). Returns a JPEG data URI.
function contactSheet(dir) {
  const script = `
from PIL import Image
import sys
parts = []
for name in ['1-cover.jpg', '2-menu.jpg', '3-choice.jpg', '4-end.jpg']:
    try:
        parts.append(Image.open(sys.argv[1] + '/screenshots/' + name).convert('RGB'))
    except FileNotFoundError:
        pass
if not parts:
    sys.exit('no screenshots in ' + sys.argv[1])
w = 768
cover = parts[0].resize((w, int(parts[0].height * w / parts[0].width)), Image.LANCZOS)
rest = [p.resize((w, int(p.height * w / p.width)), Image.LANCZOS) for p in parts[1:]]
h = cover.height + sum(p.height for p in rest)
sheet = Image.new('RGB', (w, h), (16, 20, 28))
y = 0
for p in [cover] + rest:
    sheet.paste(p, (0, y))
    y += p.height
sheet.save(sys.argv[2], 'JPEG', quality=78)
print(sheet.size)
`;
  const tmp = `/tmp/contact-${labelA}-${labelB}-${Date.now()}.jpg`;
  const py = spawnSync('python3', ['-c', script, dir, tmp], { encoding: 'utf8' });
  if (py.status !== 0) {
    console.error(py.stderr || py.stdout);
    process.exit(2);
  }
  const b64 = readFileSync(tmp).toString('base64');
  return { uri: `data:image/jpeg;base64,${b64}`, size: py.stdout.trim() };
}

function readOutline(dir) {
  try {
    return readFileSync(join(dir, 'outline.txt'), 'utf8').slice(0, 3000);
  } catch {
    return '(no outline supplied)';
  }
}

function callGlm(prompt, imageUris) {
  const payload = {
    model: 'zai-org/GLM-5.3-Flash',
    max_tokens: 700,
    temperature: 0,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          ...imageUris.map((uri) => ({ type: 'image_url', image_url: { url: uri } })),
        ],
      },
    ],
  };
  const script = `
import json, sys, urllib.request
sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
from dynamic_credentials import add_surrogate_to_request, read_json_response
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args): raise RuntimeError("redirect refused")
body = json.load(open(sys.argv[1]))
req = urllib.request.Request("https://api.runcrate.ai/v1/chat/completions",
    data=json.dumps(body).encode(),
    headers={"Content-Type": "application/json",
             "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"},
    method="POST")
add_surrogate_to_request(req, "custom.runcrate", allowed_hosts=["api.runcrate.ai"])
with urllib.request.build_opener(NoRedirect()).open(req, timeout=180) as resp:
    print(json.dumps(read_json_response(resp)))
`;
  const payloadPath = `/tmp/glm-payload-${Date.now()}.json`;
  writeFileSync(payloadPath, JSON.stringify(payload));
  const run = spawnSync('python3', ['-c', script, payloadPath], { encoding: 'utf8', timeout: 200000 });
  if (run.status !== 0) {
    throw new Error(`GLM call failed: ${(run.stderr || run.stdout || '').slice(0, 500)}`);
  }
  const data = JSON.parse(run.stdout);
  if (data.error) throw new Error(`GLM error: ${JSON.stringify(data.error).slice(0, 400)}`);
  return {
    text: data.choices?.[0]?.message?.content ?? '',
    usage: data.usage ?? null,
    cost: data.cost ?? null,
  };
}

const sheetA = contactSheet(dirA);
const sheetB = contactSheet(dirB);
console.log(`contact sheets: A ${sheetA.size}, B ${sheetB.size}`);
const outlineA = readOutline(dirA);
const outlineB = readOutline(dirB);

const results = { a: labelA, b: labelB, directions: [] };
for (const [first, second, firstDir, secondDir, firstSheet, secondSheet, firstOutline, secondOutline] of [
  [labelA, labelB, 'A/B', 'B/A', sheetA.uri, sheetB.uri, outlineA, outlineB],
  [labelB, labelA, 'B/A', 'A/B', sheetB.uri, sheetA.uri, outlineB, outlineA],
]) {
  const prompt = `${judgePrompt(first, second)}\n\n--- Entry A outline (${first}) ---\n${firstOutline}\n\n--- Entry B outline (${second}) ---\n${secondOutline}`;
  console.log(`calling GLM (${firstDir} order)...`);
  const res = callGlm(prompt, [firstSheet, secondSheet]);
  console.log(res.text);
  console.log(`usage=${JSON.stringify(res.usage)} cost=${res.cost}`);
  const verdict = /VERDICT:\s*([AB])/i.exec(res.text)?.[1]?.toUpperCase() ?? null;
  const margin = /MARGIN:\s*([1-5])/.exec(res.text)?.[1] ?? null;
  // Map the verdict back to the entry name (first/second in this direction).
  const winner = verdict === 'A' ? first : verdict === 'B' ? second : null;
  results.directions.push({ order: firstDir, verdict, margin: margin ? Number(margin) : null, winner, text: res.text });
}
const winners = results.directions.map((d) => d.winner).filter(Boolean);
results.consistent = winners.length === 2 && winners[0] === winners[1];
results.winner = results.consistent ? winners[0] : null;
writeFileSync(outPath, `${JSON.stringify(results, null, 2)}\n`);
console.log(`consistent=${results.consistent} winner=${results.winner}`);
process.exit(0);
