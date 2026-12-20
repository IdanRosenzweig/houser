"""Rebuild the offline singers from their sources. Needs Python 3, curl and ffmpeg.

Run python3 tools/recordings.py /path/to/cache, then node tools/annotate.cjs
--write. No build or download is needed to run Houser. Number IDs in TAKES are
positions in this *pinned* mirror of Producer Space. Every take is sung by
Mandy Jones. The cache holds the originals. Checksums are in docs/recordings.md.
"""
import array
import base64
import hashlib
import json
import math
import pathlib
import subprocess
import sys
from urllib.parse import quote

ROOT = pathlib.Path(__file__).resolve().parents[1]
REV = 'a117eab0fb5d52872a158ae28dbc23544d664f0f'
BASE = f'https://raw.githubusercontent.com/neshanjo/strudel-producer-space-samples/{REV}/'
RATE = 44100
# Cue text and prominent landing pitch class, by take. None means spoken. SUNG
# leaves the pitch for tools/annotate.cjs to measure.
SUNG = -1
TAKES = {
    'f_124': {
        39: ("You've got to lose your mind", 5), 30: ('To be free', 10),
        31: ('To be free', 10), 9: ('Freedom', 8), 17: ('In your mind', 10),
        15: ('I feel alive next to you', 5), 8: ('Feels so right', 3),
        35: ("Won't you step into my world", 0), 40: ("You've got to show your love", 0),
        38: ('You make me crazy', 3), 3: ('Driving me crazy', 3),
        2: ('Crazy', 3), 0: ('Baby', 5), 34: ('What you do', 5),
        5: ('Faster, faster', 5), 6: ('Faster and faster', 5), 7: ('Faster', 2),
        14: ("I can't hold it back", 3), 24: ('Satisfaction', 5),
        16: ('If you wanna be with me', SUNG), 18: ("It's got to be", SUNG), 10: ('Got to be', SUNG),
        11: ('Hey, baby', SUNG), 1: ('Come on', SUNG), 36: ('Yeah, yeah', SUNG), 22: ('No, no', SUNG),
        20: ('No, no, no, no, no', SUNG), 21: ('No, no, no, no', SUNG)},
    'fs_122': {
        25: ('Hold on to my love', 9), 24: ('Hold on', 9), 56: ('To my love', 9),
        57: ('To my love', 9), 50: ('My love', 1),
        6: ('Do you feel it', 9), 7: ("Don't you feel it", 1), 31: ('I can feel it', 11),
        32: ('I can feel it', 6), 33: ('I can feel', 4), 30: ('I can feel it', 1),
        43: ("I'm ready, I'm ready to go", 4), 44: ("I'm ready, ready, ready, ready to go", 4),
        48: ("It's on", None), 58: ('Tonight', 4), 65: ('Up all night', 11),
        36: ('I need your love', 11), 34: ("I can't walk away", 6),
        69: ('With you', 11), 35: ('I lose my mind', 6),
        81: ("You can't save me", 9), 54: ('Save me', 9), 51: ('No, no, no, no', 4),
        41: ("I'm free", 4), 42: ("I'm free", 6),
        5: ('Dance for me', SUNG), 9: ('Everybody', SUNG), 10: ('Freedom', SUNG), 11: ('Freedom', SUNG),
        15: ('Get up', SUNG), 12: ('Get down', SUNG), 16: ('Give it to me', SUNG), 17: ('Give it to me', SUNG),
        37: ('I wanna feel', SUNG), 66: ('Want to, want to feel', SUNG), 67: ('What you do to me', SUNG),
        68: ('What you do to me', SUNG), 38: ('I want you', SUNG), 39: ('I want you', SUNG),
        45: ("I'm with you", SUNG), 46: ("I'm on top of the world", SUNG), 47: ('International love', SUNG),
        82: ("You don't know what I know", SUNG), 83: ('You and me', SUNG),
        4: ('Come on, come on', SUNG), 14: ('Get on down', SUNG), 13: ('Get down', SUNG), 2: ('Come on', None),
        73: ('Woo-hoo', SUNG), 49: ("Let's get high", SUNG), 53: ('Nobody like me', SUNG)},
    'ab_124': {
        54: ('Take me higher', 11), 2: ('And higher', 11), 3: ('And higher', 11),
        14: ('Feels so good to me', 11), 5: ('Can you feel the rhythm', 1),
        12: ('Feel it', 6), 33: ('Move with me', 6), 30: ("Let's see you move", None),
        39: ('Nobody like me', 3), 40: ('Nobody like me', 3),
        4: ('Another like me', 1), 41: ('Nobody, body', 1),
        63: ('We came to party', 6), 64: ('We came to party', 6),
        65: ("We're going downtown", 1), 61: ('Up all night', 1), 1: ('All night long', 1),
        49: ('Shake it', None), 51: ('Shake it on down', None), 7: ('Clap your hands', None),
        15: ('Get low', 11), 16: ('Get on down', 6), 20: ("Groovin’", 6), 21: ("Groovin’", 1),
        9: ('Do you want me', 1), 26: ('I want you', 1),
        27: ('If you want me', 6), 28: ('If you want me', 11),
        6: ("Can't you try to understand me", SUNG), 60: ('Understand me', SUNG), 
        18: ('Give it up for me', SUNG), 19: ('Give it up to me', SUNG), 52: ('Show me', SUNG), 53: ('Show me', SUNG),
        55: ('Turn me out', SUNG), 62: ('Walk my way', SUNG), 66: ('What I got', SUNG), 67: ("What you've got", SUNG),
        68: ("What you've got", SUNG), 69: ("What you've got", SUNG), 29: ('Left and right', SUNG), 71: ('With you', SUNG),
        45: ('Put it on me', SUNG), 48: ('See you move', SUNG), 31: ("Let's see you move", SUNG), 8: ('Come on', SUNG),
        42: ('Oh yeah', SUNG), 34: ('My body', SUNG), 44: ('Ooh', SUNG)},
    'e_125': {
        4: ('Come on and set me free', 7), 0: ('All night long', 7),
        1: ('All night long', 4), 31: ('What you do to me', 2),
        16: ('Move that body', None), 2: ('Body', None),
        21: ("On fire, I'm burning up", 2), 22: ('On fire', 9), 11: ("I can't stop, no", 3),
        9: ('Hey, yeah', 7), 30: ('What you do to me', 7),
        23: ('Ride with me', SUNG), 6: ('Give it to me', SUNG), 14: ("Let's go", SUNG), 12: ('In your eyes', SUNG),
        5: ('Drink it up', SUNG), 3: ('Champagne', SUNG), 8: ('Hey, hey, hey', None), 17: ('My body', None)},
    'c_126': {
        2: ('Baila', None), 3: ('Bésame', None), 12: ('Mi amor', None),
        25: ('¿Te gustaría bailar?', None),
        8: ("It's madness", 7), 10: ('Madness', None), 11: ('Madness', 5),
        9: ('Just watch me', 0), 28: ('Watch me', 3),
        29: ('What you want from me', 5), 13: ("Never thought I'd be with you", 3),
        14: ('No, no, no', 5), 16: ('Oh, oh, oh, oh', 5),
        30: ('Would you like to dance?', None), 4: ('Come with me', None), 27: ('Uno, dos, tres, cuatro', None), 0: ('One, two, three, four', None)},
    'dm': {
        0: ('We drive into the night', 2), 1: ('So fast, so far from home', 7),
        2: ("Don't look behind", 7), 5: ('Faster', None)},
    'am': {
        0: ('Tonight', 0), 1: ("Tonight I'm yours", 9), 2: ('The pulse', 4),
        3: ('Of the city', 9), 4: ('Beating in our hearts', 2),
        5: ('When you find', SUNG), 6: ('What makes you feel alive', SUNG), 7: ("You'll know", SUNG)},
    'e_128': {
        47: ('You and I', 4), 49: ('Your love', 3), 39: ("When I'm with you", 8),
        40: ('With you', 4), 28: ('On the beach', 4), 29: ('Right here with you', None),
        31: ('The sun goes down', 11), 32: ('The sun sets', 11), 33: ('The sun is going down', 4),
        15: ("It's magic the way I feel", 8), 16: ("It's real", 4), 9: ('I feel something', 4),
        4: ("Don't walk away from me", SUNG), 5: ("Don't walk away", SUNG), 3: ("Don't leave me this way", SUNG),
        36: ("We can't go on", SUNG), 38: ("We've got to slow it down", SUNG), 24: ('No, no', SUNG), 26: ('Oh, baby', SUNG),
        43: ("You can't catch me now", SUNG), 44: ("You can't catch me now", SUNG), 19: ('Lose yourself', SUNG),
        13: ('In the city', SUNG), 14: ('In the sky', SUNG), 45: ('You got me going crazy', SUNG),
        11: ("I'm losing my mind", SUNG), 12: ("I'm losing my mind", SUNG), 18: ('Lose my mind', SUNG),
        21: ('Lost my mind with you', SUNG), 37: ("We're on the top of the world", SUNG), 34: ('The top of the world', SUNG),
        8: ('I can see', SUNG), 7: ('I can see everything', SUNG), 2: ('Constellations', SUNG),
        50: ("You've got to make up your mind", SUNG), 22: ('Make up your mind', SUNG), 23: ('Make up your mind', SUNG),
        17: ('Just try', SUNG), 25: ('Nobody like you', SUNG), 6: ('Forever', SUNG),
        0: ('And here we are together', SUNG), 41: ('With you', SUNG), 42: ('With you', SUNG), 1: ('Baby', SUNG),
        46: ('You and I', None), 48: ('You and I', SUNG), 20: ('Lose yourself, lose yourself', SUNG),
        30: ('Take me higher', SUNG), 27: ('Oh-oh', SUNG), 10: ('I feel', SUNG)},
    'gm': {
        0: ('Is it just a dream', 10), 2: ('Is it real', 9),
        4: ("Don't wake me", 7), 7: ('Imagination', None), 8: ('Dream', None),
        3: ("I don't know what's real anymore", SUNG), 5: ("Don't wake me", SUNG), 1: ('Imagination', SUNG)},
    'ebj': {
        0: ('Lay me down', SUNG), 4: ('Lay me down', SUNG), 1: ('On the shore', SUNG), 2: ('The waves', SUNG),
        5: ('Crashing', SUNG), 6: ('Crashing', SUNG),
        3: ('Crashing over me', SUNG)},
    'ebm': {
        3: ('Am I in your mind', SUNG), 4: ('In your mind', SUNG), 0: ('When you see me', SUNG),
        1: ('Somewhere', SUNG), 2: ('In your memory', SUNG), 5: ('Memory', SUNG), 7: ('Remember', SUNG),
        6: ('Do you see', SUNG)},
    'em': {
        0: ("I'm free", SUNG), 3: ("I'm free", SUNG), 6: ("I'm free", SUNG), 7: ("I'm free", SUNG),
        1: ('Free from the old', SUNG), 2: ('Distractions', SUNG), 4: ('I was a prisoner', SUNG), 5: ('Of my own', SUNG)},
    'cm': {
        0: ('Catch a falling star', 5), 1: ('If you can', None),
        2: ('Once in a lifetime', 3), 3: ("It's your chance", 7),
        4: ('Stars are falling', 0), 5: ('Across the sky', 7), 6: ('Across the sky', None),
        7: ('Stars are falling', 3), 8: ('Once in a lifetime', None)},
}


ZERO = 'https://creativecommons.org/publicdomain/zero/1.0/'
CREDITS = [
    dict(name='Mandy Jones', work='Soulful House Vocals, Euphoric Trance Vocals', licence='CC0 1.0', terms=ZERO,
         site='Producer Space', url='https://producerspace.com/', ids='all',
         groups=[*TAKES]),
]
# What the page shows: the group a clip ID starts with, and who sings it.
SINGERS = {group: {k: who[k] for k in ('name', 'work', 'licence', 'url')} for who in CREDITS for group in who['groups']}


# Filled in by tools/annotate.cjs, which has to load this file first.
MARKS = '// Generated by tools/annotate.cjs\nfunction recordingMarks() { return {}; }\nfunction recordingPitch() { return {}; }\n'


def fetch(path, dest):
    if not dest.exists():
        subprocess.run(['curl', '-fsSL', '--retry', '3', path if '://' in path else BASE + quote(path),
                        '-o', str(dest) + '.part'], check=True)
        pathlib.Path(str(dest) + '.part').replace(dest)
    return dest.read_bytes()


def prepare(file):
    # Keep the mid signal. Filter low mic rumble before matching body levels,
    # retain natural breaths and leave headroom on emphatic syllables.
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(file), '-ac', '1',
                                   '-ar', str(RATE), '-af', 'highpass=f=85',
                                   '-f', 'f32le', '-'])
    x = array.array('f', raw)
    if sys.byteorder == 'big':
        x.byteswap()
    size = RATE // 100
    power = [sum(v*v for v in x[i:i+size])/size for i in range(0, len(x), size)]
    voiced = [i for i, p in enumerate(power) if p > max(power)*0.00003]
    start = max(0, (voiced[0]-4)*size)
    stop = min(len(x), (voiced[-1]+9)*size)
    body = sorted(p for p in power if p > max(power)*0.009)
    gain = .235/math.sqrt(body[int(len(body)*.7)])
    # Smooth peaks above -6 dB. The mixer adds dynamics around this dry signal.
    def limit(v):
        return v if abs(v)<.5 else math.copysign(.5 + .46*math.tanh((abs(v)-.5)/.46), v)
    pcm = array.array('h', (round(32767*limit(v*gain)) for v in x[start:stop]))
    if sys.byteorder == 'big':
        pcm.byteswap()
    return start, pcm


def pack(pcm):
    """Lossless: the remainder of a first, second or third order prediction,
    Rice coded in blocks of 256 samples. unpackVoice() in studio.js reads it."""
    n, bits = len(pcm), [format(len(pcm), '032b')]
    x = [0, 0, 0, *pcm]
    plans = [[x[i]-x[i-1] for i in range(3, n+3)],
             [x[i]-2*x[i-1]+x[i-2] for i in range(3, n+3)],
             [x[i]-3*x[i-1]+3*x[i-2]-x[i-3] for i in range(3, n+3)]]
    plans = [[2*v if v >= 0 else -2*v-1 for v in plan] for plan in plans]
    for at in range(0, n, 256):
        order = min(range(3), key=lambda o: sum(plans[o][at:at+256]))
        block = plans[order][at:at+256]
        k = min(range(15), key=lambda k: sum(min(v >> k, 20)+1+k for v in block))
        out = [format(order, '02b'), format(k, '04b')]
        for v in block:
            q = v >> k
            # Twenty zeros announce a value written in full.
            out.append('0'*20+format(v, '020b') if q >= 20 else '0'*q+'1'+(format(v & (1 << k)-1, f'0{k}b') if k else ''))
        bits.append(''.join(out))
    text = ''.join(bits)
    text += '0'*(-len(text) % 8)
    return base64.b64encode(int('1'+text, 2).to_bytes(len(text)//8+1, 'big')[1:]).decode('ascii')


def build(cache):
    cache.mkdir(exist_ok=True, parents=True)
    index = json.loads(fetch('strudel.json', cache / 'strudel.json'))
    catalog, sounds = {}, {}
    rows = []

    def store(name, words, bpm, pitch, dest):
        start, data = prepare(dest)
        unit = bpm / (RATE*15)
        catalog[name] = dict(words=words, bpm=bpm, pitch=pitch,
                             offset=round(start*unit, 5), steps=round(len(data)*unit, 5))
        sounds[name] = pack(data)
        print(name, round(len(data)*unit, 2), words, flush=True)
        return start, data

    for group, items in TAKES.items():
        house = '_' in group
        key = 'shv_'+group if house else 'etv_'+group+'_136_phrase'
        bpm = int(group.split('_')[-1]) if house else 136
        for i, (words, pitch) in items.items():
            path = index[key][i]
            name = f'{group}-{i}'
            dest = cache / (name+'.wav')
            digest = hashlib.sha256(fetch(path, dest)).hexdigest()
            start, data = store(name, words, bpm, pitch, dest)
            rows.append(f'| {name} | [{path.split("/")[-1]}]({BASE+quote(path)}) | {start} | {len(data)} | `{digest}` |')

    def function(label, obj):
        items = [json.dumps(k)+': '+json.dumps(v, ensure_ascii=False) for k, v in obj.items()]
        return 'function '+label+'() {\n  return {\n    '+',\n    '.join(items)+'\n  };\n}\n'
    header = """'use strict';
// Generated by tools/recordings.py. The singers and their licences are in
// recordingSingers() and docs/recordings.md. Only the small timing map travels
// with the score. The clips are packed without loss and unpacked outside the
// audio callback.
"""
    (ROOT/'recordings.js').write_text(header+function('recordingSingers', SINGERS)+function('recordingMap', catalog)+MARKS+
                                       function('recordingPCM', sounds), encoding='utf8')
    people = '\n'.join(f"| {who['name']} | {who['work']} | [{who['licence']}]({who['terms']}) | [{who['site']}]({who['url']}) | {who['ids']} |"
                       for who in CREDITS)
    intro = f"""# Recorded voice credits and source manifest

| Singer | Recording | Licence | Source | Clip IDs |
| --- | --- | --- | --- | --- |
{people}

Every recording is sung by Mandy Jones. The [publisher of the Producer Space packs](https://producerspace.com/license)
places them under CC0, so a track made with them needs no credit.

The {len(rows)} clips are whole takes from a pinned [mirror](https://github.com/neshanjo/strudel-producer-space-samples/tree/{REV})
of her two packs. The hashes refer to the original files.
[The packer](../tools/recordings.py) removes rumble and silence around the performance, balances levels and stores mono
16-bit PCM, packed without loss, in [recordings.js](../recordings.js). Everyday playback and export are offline. To
rebuild, run `python3 tools/recordings.py /tmp/houser-wavs`, then `node tools/annotate.cjs --write`, with curl and ffmpeg
installed.

## Mandy Jones

The first frame and length are at 44.1 kHz.

| ID | Original recording | First frame | Frames | SHA-256 |
| --- | --- | ---: | ---: | --- |
"""
    (ROOT/'docs/recordings.md').write_text(intro+'\n'.join(rows)+'\n', encoding='utf8')


if __name__ == '__main__':
    build(pathlib.Path(sys.argv[1]))
