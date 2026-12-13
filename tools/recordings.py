"""Rebuild the offline singer from the CC0 WAVs. Needs Python 3, curl and ffmpeg.

Run python3 tools/recordings.py /path/to/cache. No build or download is needed
to run Houser. IDs are positions in this *pinned* mirror of Producer Space.
The cache holds the original WAVs. Checksums are in docs/recordings.md.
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
# Cue text and prominent landing pitch class, by take. A dash means spoken.
TAKES = {
    'f_124': {
        39: ("You've got to lose your mind", 5), 30: ('To be free', 10),
        31: ('To be free', 10), 9: ('Freedom', 8), 17: ('In your mind', 10),
        15: ('I feel alive next to you', 5), 8: ('Feels so right', 3),
        35: ("Won't you step into my world", 0), 40: ("You've got to show your love", 0),
        38: ('You make me crazy', 3), 3: ('Driving me crazy', 3),
        2: ('Crazy', 3), 0: ('Baby', 5), 34: ('What you do', 5),
        5: ('Faster, faster', 5), 6: ('Faster and faster', 5), 7: ('Faster', 2),
        14: ("I can't hold it back", 3), 24: ('Satisfaction', 5)},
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
        41: ("I'm free", 4), 42: ("I'm free", 6)},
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
        27: ('If you want me', 6), 28: ('If you want me', 11)},
    'e_125': {
        4: ('Come on and set me free', 7), 0: ('All night long', 7),
        1: ('All night long', 4), 31: ('What you do to me', 2),
        16: ('Move that body', None), 2: ('Body', None),
        21: ("On fire, I'm burning up", 2), 22: ('On fire', 9), 11: ("I can't stop, no", 3),
        9: ('Hey, yeah', 7), 30: ('What you do to me', 7)},
    'c_126': {
        2: ('Baila', None), 3: ('Bésame', None), 12: ('Mi amor', None),
        25: ('¿Te gustaría bailar?', None),
        8: ("It's madness", 7), 10: ('Madness', None), 11: ('Madness', 5),
        9: ('Just watch me', 0), 28: ('Watch me', 3),
        29: ('What you want from me', 5), 13: ("Never thought I'd be with you", 3),
        14: ('No, no, no', 5), 16: ('Oh, oh, oh, oh', 5)},
    'dm': {
        0: ('We drive into the night', 2), 1: ('So fast, so far from home', 7),
        2: ("Don't look behind", 7), 5: ('Faster', None)},
    'am': {
        0: ('Tonight', 0), 1: ("Tonight I'm yours", 9), 2: ('The pulse', 4),
        3: ('Of the city', 9), 4: ('Beating in our hearts', 2)},
    'e_128': {
        47: ('You and I', 4), 49: ('Your love', 3), 39: ("When I'm with you", 8),
        40: ('With you', 4), 28: ('On the beach', 4), 29: ('Right here with you', None),
        31: ('The sun goes down', 11), 32: ('The sun sets', 11), 33: ('The sun is going down', 4),
        15: ("It's magic the way I feel", 8), 16: ("It's real", 4), 9: ('I feel something', 4)},
    'gm': {
        0: ('Is it just a dream', 10), 2: ('Is it real', 9),
        4: ("Don't wake me", 7), 7: ('Imagination', None), 8: ('Dream', None)},
    'cm': {
        0: ('Catch a falling star', 5), 1: ('If you can', None),
        2: ('Once in a lifetime', 3), 3: ("It's your chance", 7),
        4: ('Stars are falling', 0), 5: ('Across the sky', 7), 6: ('Across the sky', None),
        7: ('Stars are falling', 3), 8: ('Once in a lifetime', None)},
}


def fetch(path, dest):
    if not dest.exists():
        subprocess.run(['curl', '-fsSL', '--retry', '3', BASE + quote(path),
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


def build(cache):
    cache.mkdir(exist_ok=True, parents=True)
    index = json.loads(fetch('strudel.json', cache / 'strudel.json'))
    catalog, sounds = {}, {}
    rows = []
    for group, items in TAKES.items():
        house = '_' in group
        key = 'shv_'+group if house else 'etv_'+group+'_136_phrase'
        bpm = int(group.split('_')[-1]) if house else 136
        for i, (words, pitch) in items.items():
            path = index[key][i]
            name = f'{group}-{i}'
            dest = cache / (name+'.wav')
            digest = hashlib.sha256(fetch(path, dest)).hexdigest()
            start, data = prepare(dest)
            unit = bpm / (RATE*15)
            catalog[name] = dict(words=words, bpm=bpm, pitch=pitch,
                                 offset=round(start*unit, 5), steps=round(len(data)*unit, 5))
            sounds[name] = base64.b64encode(data).decode('ascii')
            rows.append(f'| {name} | [{path.split("/")[-1]}]({BASE+quote(path)}) | {start} | {len(data)} | `{digest}` |')
            print(name, round(start*unit, 2), round(len(data)*unit, 2), words)
    def function(label, obj):
        items = [json.dumps(k)+': '+json.dumps(v, ensure_ascii=False) for k, v in obj.items()]
        return 'function '+label+'() {\n  return {\n    '+',\n    '.join(items)+'\n  };\n}\n'
    header = """'use strict';
// Generated by tools/recordings.py. Mandy Jones, Producer Space, CC0.
// See docs/recordings.md for source WAVs. Only the small timing map travels
// with the score. PCM is decoded outside the audio callback.
"""
    (ROOT/'recordings.js').write_text(header+function('recordingMap', catalog)+
                                       function('recordingPCM', sounds), encoding='utf8')
    intro = f"""# Recorded voice credits and source manifest

Mandy Jones sings on Producer Space’s [Soulful House Vocals](https://soundcloud.com/producerspace/soulful-house-vocals)
and [Euphoric Trance Vocals](https://soundcloud.com/producerspace/euphoric-trance-vocals).
The publisher’s [clearance statement](https://producerspace.com/license) places both sample packs under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Houser uses individual sample WAVs.
The two promotional mixes are excluded.

The [mirror](https://github.com/neshanjo/strudel-producer-space-samples/tree/{REV}) supplies
{len(rows)} source recordings. The hashes refer to the original WAVs. The first frame and length
are at 44.1 kHz. [The packer](../tools/recordings.py) removes rumble and silence around the performance,
balances levels and stores mono 16-bit PCM in [recordings.js](../recordings.js).
Everyday playback and export are offline. To rebuild, run `python3 tools/recordings.py /tmp/houser-wavs`
with curl and ffmpeg installed.

| ID | Original recording | First frame | Frames | SHA-256 |
| --- | --- | ---: | ---: | --- |
"""
    (ROOT/'docs/recordings.md').write_text(intro+'\n'.join(rows)+'\n', encoding='utf8')


if __name__ == '__main__':
    build(pathlib.Path(sys.argv[1]))
