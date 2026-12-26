"""rebuild the offline singers from their sources. needs python 3, curl and ffmpeg.

run python3 tools/sounds/recordings.py downloads, then node tools/sounds/annotate.cjs --write.
no build or download is needed to run houser.
number ids in TAKES are positions in this *pinned* mirror of Producer Space, all sung by Mandy Jones.
GUESTS are lines cut from other singers' songs. every group of clips goes to a file of its own in src/clips.
the folder holds the originals. checksums are in docs/recordings.md.
"""
import array
import base64
import hashlib
import io
import json
import math
import pathlib
import re
import subprocess
import sys
import zipfile
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
from urllib.parse import quote

# the project is the nearest folder above that holds package.json.
ROOT = next(folder for folder in pathlib.Path(__file__).resolve().parents if (folder/'package.json').exists())


def source_path(name):
    """one of the page's files by its name, wherever it is below src."""
    return next((ROOT/'src').rglob(name))

REV = 'a117eab0fb5d52872a158ae28dbc23544d664f0f'
BASE = f'https://raw.githubusercontent.com/neshanjo/strudel-producer-space-samples/{REV}/'
RATE = 44100
# cue text and prominent landing pitch class, by take. None means spoken. SUNG leaves the pitch for tools/sounds/annotate.cjs to measure.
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
}


# other singers. each group is one song: where the vocal comes from, its tempo, and the lines cut from it as (words, first second, last second). the songs were made to a click from their first sample, so a beat falls at every whole number of beats. fredy V's band plays freely: his lines give the tempo and the beat before them instead.
IA = 'https://archive.org/download/'
# a file inside a zip: the address of the zip, then the path in it.
ALBUM = 'https://zenodo.org/api/records/19683001/files/stems_mixed_dry.zip/content#stems_mixed_dry/'
GUESTS = {
    'corey': dict(url=IA+'MONSIEUR_CORTEZ_feat._COREY_ANDREW_Holiday_accapella/MONSIEUR_CORTEZ_feat._COREY_ANDREW__HOLIDAY_Accapella.wav', bpm=129, cuts=[
        ('We need a holiday', 27.05, 29.56), ('Baby we can leave today', 269.64, 272.9),
        ('Baby we can leave today', 276.62, 280), ("Don't you wanna get away", 321.85, 323.87),
        ('To find a special place', 323.93, 325.5), ('We deserve a holiday', 328.62, 332.3),
        ('Here comes the sun', 171.21, 173.1), ('Pack your bags and follow me', 332.75, 334.88),
        ('Hurry up', 26.25, 27.05), ('Hurry up', 344.16, 345.25),
        ('I just want to hear my music', 67.12, 68.72), ('Taking me away', 72.33, 73.9),
        ('The world we know', 246.08, 249.6), ('Is a place we all can go', 249.76, 253.3),
        ('You can see from my eyes', 242.41, 245.9), ("I just can't wait to shake it up tonight", 30.45, 33.41),
        ('We deserve a holiday', 340.32, 342.1)]),
    'rafa': dict(url=IA+'RAFA_Nature_to_me_accapella/RAFA_Nature_to_meaccapella.wav', bpm=127, cuts=[
        ('Run free, run free', 2.69, 6.3), ('You are like nature to me', 13.3, 16.6),
        ('You are like nature to me', 28.34, 31.6), ('Run free, run free', 10.66, 13.2),
        ('With you I can be me', 150.46, 154), ('With you I can feel free', 154.32, 157.9),
        ("It's beautiful", 105.02, 107.1), ("It's natural", 107.19, 109.2),
        ('You are like nature to me', 102.13, 105), ('You and me all night', 91.86, 94.45),
        ('You are like nature, baby', 232.65, 235.3), ('With you I can be me', 139.04, 142.7),
        ('With you I can feel free', 271.56, 274.75), ('Natural', 160.95, 163),
        ('Run free, run free', 18.23, 21.5)]),
    'vasas': dict(url=IA+'living-room-floor-mike-vasas-full-song-multitrack/vasas-lrf-vocals-all-full.wav', bpm=124, cuts=[
        ("Dancing, I'm sweet on you", 84.97, 86.86), ("Dancing, I'm sweet on you", 98.37, 100.36),
        ('Dancing on the living room floor', 88.83, 90.81), ('Dancing on the living room floor', 104.31, 106.29),
        ("Dancing, I'm in love with you", 102.31, 104.26), ("Dancing, I'm dancing with you", 110.12, 111.95),
        ("I'm sweet on you", 83.87, 84.92), ('On the living room floor', 209.46, 211.6),
        ('Dance', 179.75, 180.25), ("I'm patiently waiting to get home to you", 72.42, 74.22),
        ('Wanna dance some more', 217.3, 218.6), ('Forever more', 221.34, 222.4)]),
    'fredy': dict(url=IA+'FredyV_NotAlone_stems/C_vocal.wav', cuts=[
        ('Your love always saves me', 78.53, 81.9, 134, 78.338), ('Your love always saves me', 81.95, 85.3, 134.1, 81.922),
        ('Your love always saves me', 92.94, 95.95, 134.2, 92.652), ('Your love always saves me', 96.27, 99.6, 134.5, 96.231),
        ('Wherever I go, wherever I lay', 85.52, 89.26, 134.25, 85.504), ("I won't lose my way", 90.8, 92.9, 134.05, 90.417),
        ('But now you should know', 89.28, 90.78, 134.05, 89.077),
        ("You should know it's hard to be so far without you", 133.34, 137.4, 135, 133.291),
        ("I'mma lean on you, you lean on me so good", 154.59, 156.93, 134.3, 154.396),
        ('So please hold on tight', 65.71, 68.2, 133.25, 65.321),
        ('Wherever I go', 85.52, 87.47, 134.25, 85.504), ('Wherever I lay', 87.53, 89.26, 134.25, 87.292)]),
    'esara': dict(url=IA+'tenletters-intothelightstems-reality/Ten Letters - Into The Light feat. ESARA - Female Vocal Stem.wav', bpm=144.4, cuts=[
        ('You give me butterflies', 13.48, 17.35), ('There is no disguise, no hiding', 17.43, 21.3),
        ("Take my hand, let's get away", 43.65, 47.25), ('There is nothing that can break this moment', 47.37, 52.7),
        ('Forever with you I will be', 53.48, 56.98), ('Limitless, just you and me', 59.77, 65.3),
        ('Stretching to infinity', 56.99, 59.75), ("Take my hand, let's get away", 70.39, 73.3),
        ('Forever with you I will be', 79.85, 83.51), ('Limitless, just you and me', 86.42, 90.6),
        ('Stretching to infinity', 83.53, 86.4), ('Forever burning', 31.48, 34.1),
        ('There is nothing that can break this moment', 73.42, 79),
        ('Get away', 45.7, 47.25)]),
    # Tom McKenzie: four songs of one album. the dry vocal of each is a file in a zip.
    'light': dict(url=ALBUM+'06 Let The Light In/vox_lead.wav', bpm=130, cuts=[
        ('My eyes open wide, let the light in', 81.01, 85.29), ("Fire in the sky, it's inviting", 85.11, 88.99),
        ("I'm so alive and excited", 88.99, 92.3), ("My little heart skips a beat when you're smiling", 92.3, 96.53),
        ('My eyes open wide, let the light in', 44.05, 48.45), ("My little heart skips a beat when you're smiling", 99.3, 102.95),
        ("Right here, right now, it's only us", 77.06, 81.01), ("I'm not going anywhere, I'm here to stay", 66.2, 69.41),
        ("With you by my side, it's a perfect day", 69.41, 73.31), ("Let the world turn, 'cause we're in no rush", 73.45, 77.04),
        ('My little heart skips a beat', 92.3, 94.81), ("When you're smiling", 94.82, 96.53)]),
    'mag': dict(url=ALBUM+'04 Magistrates/vox_lead.wav', bpm=120, cuts=[
        ('We just wanna get by', 157.3, 161.5), ('We just wanna survive', 164.1, 168.1),
        ('We just wanna get by', 170.03, 174.1), ('We just wanna survive', 176.04, 180),
        ('Na na na na', 146.51, 151.01), ('Na na na na', 151.01, 155.25),
        ('So show no mercy', 42.01, 43.75), ("Don't be shy", 43.77, 45), ('Start a new chapter', 12.93, 15.8)]),
    'eve': dict(url=ALBUM+'08 An Evening To Myself/vox_lead.wav', bpm=115, cuts=[
        ("Don't wanna sleep with someone else", 49.8, 54.02), ('Just want an evening to myself', 54.02, 57.8),
        ("Don't wanna sleep with someone else", 83.3, 87.32), ('Just want an evening to myself', 87.58, 91.42),
        ("Don't wanna sleep with someone else", 91.6, 96.03), ('Just want an evening to myself', 95.83, 99.64),
        ("No need to worry, it's not that bad", 27, 31.38), ("It's not that unusual", 36.98, 39.6),
        ("Don't wanna sleep with someone else", 41.5, 45.42)]),
    'seas': dict(url=ALBUM+'07 Take On The Seas/vox_lead.wav', bpm=140, cuts=[
        ('When I was in need, you came to me', 33.58, 37.36), ('When I was in need, you came to me', 81.81, 85.36),
        ('I owe you my world, so I hope you see', 40.61, 44), ('When I look in your eyes, I know you belong with me', 92.17, 98.27),
        ('I know you belong with me', 162.3, 166.7), ('I know you belong with me', 169.45, 173.4),
        ('When I was in trouble, you set me free', 37.36, 41.05), ('When I was in trouble, you set me free', 85.36, 89.22),
        ('When I was in need', 33.58, 35.82), ('You came to me', 35.82, 37.36),
        ('When I was in need', 81.81, 83.81), ('You came to me', 83.81, 85.36),
        ('I owe you my world', 40.61, 42.42)]),
    # two songs of one band, played without a click, so each line has its own tempo.
    'lead': dict(url=IA+'LeadMe_201402/Raw Tracks/LeadVoc.wav', cuts=[
        ('Would you lead me out into the water', 8.95, 13.7, 108.8, 8.61), ('Lay me down in the arms of the sea', 13.7, 18.42, 108, 13.614),
        ('Would you lead me out into the water', 26.5, 31.27, 109.5, 26.2), ('Lay me down in the arms of the sea', 31.7, 36.79, 108.5, 31.17),
        ("I'm set in stone", 21.39, 24.41, 110.65, 21.32), ("I'm set in stone", 38.94, 41.84, 110.65, 38.845),
        ("I've been waiting", 45.75, 48.25, 108.4, 45.377), ('Set in stone', 51.4, 54.16, 107, 50.978),
        ("I've been waiting", 55.11, 57.5, 107, 54.998), ('Would you lead me', 197.8, 200.84, 112.95, 197.438),
        ('As long as it points to you', 170.5, 174.19, 108.85, 170.173)]),
    'stoll': dict(url=IA+'UnderACoveredSky/LDVoc.03_30.wav', cuts=[
        ('Send off the birds in flight', 62.8, 65.62, 87.55, 62.338), ('Under a covered sky', 114.8, 117.98, 87.1, 114.742),
        ('Send off the birds in flight', 117.98, 120.35, 87.9, 117.488), ('Waiting for your command', 74.08, 76.34, 87, 73.988),
        ('Under covered skies', 76.35, 78.12, 86, 76.028), ('Waiting for your command', 129.35, 131.72, 86.25, 129.129),
        ("I'll cover you", 78.11, 82, 86, 78.102), ('Fall down, fall down, fall down', 170.83, 174.97, 89.25, 170.824),
        ('Roll down, roll down, roll down', 176.17, 180.29, 89.5, 175.553)]),
    # a sung chorus in a South African language. the words are not written out, because nobody has checked them.
    'wena': dict(url=IA+'jamendo-157182/02-1328310-GLM Nation-Wena Wedwa _Acapella_ feat. Charles Murdoch.mp3', bpm=126, cuts=[
        ('Chorus, line 1', 83.8, 86.52), ('Chorus, line 2', 87.06, 90.5), ('Chorus, line 2, middle', 89.01, 89.82),
        ('Chorus, line 3', 90.89, 96.5), ('Chorus, line 4', 99.03, 101.78), ('Chorus, line 5', 101.83, 105.46),
        ('Chorus, line 2, start', 87.06, 88.81), ('Chorus, line 5, start', 101.83, 103.58)]),
}

# the cuts above mark the words. few singers pause there, so this moves an edge to the nearest gap, or gives it the fade it needs, all in milliseconds: how far the start moves, its fade in, how far the end moves, its fade out. a minus is earlier. tests/vocals/edges.cjs holds every clip to it.
EDGES = {
    'corey-0': (0, 90, 0, 90), 'corey-1': (-115, 40, 150, 190), 'corey-2': (-30, 50, 260, 280), 'corey-3': (-50, 30, 30, 70),
    'corey-4': (-50, 15, 40, 80), 'corey-7': (0, 12, 130, 170), 'corey-8': (-55, 12, 80, 150), 'corey-9': (0, 12, 300, 220),
    'corey-10': (-140, 15, 40, 90), 'corey-11': (-70, 50, 10, 160), 'corey-15': (-50, 30, 0, 90), 'corey-16': (0, 12, 200, 300),
    'rafa-1': (0, 12, 0, 120), 'rafa-2': (0, 12, 0, 120), 'rafa-3': (0, 12, 250, 180), 'rafa-4': (-20, 20, 0, 120),
    'rafa-5': (-110, 15, 0, 100), 'rafa-6': (0, 12, 320, 200), 'rafa-7': (0, 60, 0, 120), 'rafa-8': (0, 50, 0, 120),
    'rafa-9': (-206, 25, 0, 100), 'rafa-10': (-20, 12, 400, 250), 'rafa-12': (-215, 15, 160, 200),
    'vasas-0': (-30, 12, 0, 60), 'vasas-1': (-235, 12, 0, 60), 'vasas-2': (-25, 12, 0, 60), 'vasas-3': (-45, 15, 10, 60),
    'vasas-4': (-50, 15, 0, 60), 'vasas-5': (-25, 12, 15, 80), 'vasas-7': (-50, 15, 0, 60), 'vasas-9': (5, 15, 0, 60),
    'vasas-10': (-35, 60, 0, 60), 'vasas-11': (-50, 12, 80, 120),
    'fredy-2': (-25, 12, 0, 90), 'fredy-6': (-5, 12, 60, 120), 'fredy-8': (0, 12, 140, 180),
    'esara-6': (140, 40, 270, 220), 'esara-7': (0, 12, 320, 220), 'esara-10': (240, 40, 215, 220), 'esara-11': (0, 12, -75, 80),
    'esara-13': (0, 15, 320, 220),
    'light-2': (-180, 20, -75, 70), 'light-7': (-60, 20, 150, 170), 'light-9': (340, 15, 100, 90), 'light-10': (-75, 30, 0, 60),
    'mag-6': (-100, 15, -90, 60), 'mag-7': (80, 12, 35, 110), 'mag-8': (0, 12, 0, 250),
    'eve-1': (0, 12, 140, 130), 'eve-2': (0, 12, 70, 90), 'eve-3': (-170, 20, 0, 90), 'eve-7': (-100, 20, 260, 300),
    'eve-8': (0, 12, 200, 150),
    'seas-8': (0, 12, 5, 110), 'seas-9': (-5, 45, 150, 300), 'seas-10': (-270, 20, 5, 110), 'seas-11': (-5, 45, 150, 300),
    'seas-12': (-95, 20, 0, 130),
    'lead-4': (-40, 12, 180, 180), 'lead-5': (-80, 12, 120, 160), 'lead-6': (0, 12, 180, 110), 'lead-7': (-25, 12, 150, 150),
    'lead-8': (-85, 15, 140, 120),
    'stoll-0': (0, 12, 100, 100), 'stoll-1': (70, 30, 0, 90), 'stoll-2': (0, 12, 240, 130), 'stoll-3': (-165, 15, -175, 60),
    'stoll-4': (30, 12, 25, 110), 'stoll-5': (-295, 15, -310, 60), 'stoll-7': (0, 12, 300, 300), 'stoll-8': (0, 12, 260, 260),
    'wena-0': (-5, 15, 0, 90), 'wena-2': (0, 12, 150, 160), 'wena-6': (-20, 40, 150, 160),
}

# where the last word of a line starts, in sixteenths from the start of the clip, for lines sung so smoothly that tools/sounds/annotate.cjs cannot tell from the level. timed with a speech model.
LANDS = {
    'corey-0': 6.8, 'corey-2': 14.7, 'corey-5': 13.4, 'corey-8': 2.7, 'corey-9': 4.5, 'corey-10': 11.8,
    'corey-11': 8.2, 'corey-14': 13, 'corey-16': 8.4, 'rafa-6': 6.8, 'rafa-7': 4.2, 'rafa-8': 13.3,
    'rafa-10': 12.6, 'rafa-13': .5, 'vasas-1': 15, 'vasas-6': 5.2, 'vasas-9': 12.3, 'fredy-1': 16.4,
    'fredy-4': 27, 'esara-0': 9.6, 'esara-1': 23.7, 'esara-2': 22, 'esara-3': 29.7, 'esara-5': 29.5,
    'esara-6': 14.2, 'esara-7': 20.5, 'esara-9': 29, 'esara-10': 13.2, 'esara-11': 10.8, 'esara-12': 34.9,
    'light-0': 32.1, 'light-2': 23.3, 'light-3': 26.5, 'light-4': 32.2, 'light-5': 29.1, 'light-7': 27, 'light-9': 23.9,
    'mag-4': 27.1, 'mag-6': 9.1, 'mag-8': 6.7, 'eve-0': 18.2, 'eve-4': 17.6, 'eve-7': 9.5,
    'seas-0': 31.6, 'seas-1': 29.5, 'seas-2': 29.5, 'seas-3': 36.5, 'seas-5': 19.1, 'lead-3': 24.4,
    'lead-6': 6.1, 'lead-7': 6.3, 'lead-8': 6.3, 'lead-10': 16.5, 'stoll-1': 10.1, 'stoll-4': 6.5, 'stoll-6': 10.3,
    'light-11': 3.2, 'fredy-11': 8.1, 'seas-8': 16.2, 'seas-9': 11.2, 'seas-10': 16.4, 'seas-11': 11.2, 'esara-13': 2.5,
}

# the note that word is held at, where a fade hides it from the annotator.
HELD = {'corey-1': 6, 'light-2': 4, 'stoll-7': 6, 'stoll-8': 6}


BY = 'https://creativecommons.org/licenses/by/3.0/'
BY4 = 'https://creativecommons.org/licenses/by/4.0/'
ZERO = 'https://creativecommons.org/publicdomain/zero/1.0/'
CREDITS = [
    dict(name='Mandy Jones', work='Soulful House Vocals, Euphoric Trance Vocals', licence='CC0 1.0', terms=ZERO,
         site='Producer Space', url='https://producerspace.com/', ids='all others',
         groups=[*TAKES]),
    dict(name='Corey Andrew', by='Monsieur Cortez feat. Corey Andrew', work='Holiday', licence='CC BY 3.0', terms=BY, site='Internet Archive',
         url='https://archive.org/details/MONSIEUR_CORTEZ_feat._COREY_ANDREW_Holiday_accapella', ids='corey', groups=['corey']),
    dict(name='Rafa', by='Monsieur Cortez feat. Rafa', work='Nature to Me', licence='CC BY 3.0', terms=BY, site='Internet Archive',
         url='https://archive.org/details/RAFA_Nature_to_me_accapella', ids='rafa', groups=['rafa']),
    dict(name='Mike Vasas', work='Living Room Floor', licence='CC BY 3.0', terms=BY, site='Internet Archive',
         url='https://archive.org/details/living-room-floor-mike-vasas-full-song-multitrack', ids='vasas', groups=['vasas']),
    dict(name='Fredy V', work='Not Alone', licence='CC BY 3.0', terms=BY, site='Open Multitrack Testbed',
         url='https://archive.org/details/FredyV_NotAlone_stems', ids='fredy', groups=['fredy']),
    dict(name='ESARA', by='Ten Letters feat. ESARA', work='Into The Light', licence='CC0 1.0', terms=ZERO, site='Internet Archive',
         url='https://archive.org/details/tenletters-intothelightstems-reality', ids='esara', groups=['esara']),
    *(dict(name='Tom McKenzie', work=work, licence='CC BY 4.0', terms=BY4, site='Zenodo',
           url='https://zenodo.org/records/19683001', ids=group, groups=[group])
      for group, work in [('light', 'Let The Light In'), ('mag', 'Magistrates'), ('eve', 'An Evening To Myself'), ('seas', 'Take On The Seas')]),
    # the band's uploads do not say which of its men sings this one.
    dict(name='The DoneFors', work='Lead Me', licence='CC BY 3.0', terms=BY, site='Internet Archive',
         url='https://archive.org/details/LeadMe_201402', ids='lead', groups=['lead']),
    dict(name='Janine Stoll', by='The DoneFors (Janine Stoll)', work='Under A Covered Sky', licence='CC BY 3.0', terms=BY, site='Internet Archive',
         url='https://archive.org/details/UnderACoveredSky', ids='stoll', groups=['stoll']),
    dict(name='GLM Nation', by='GLM Nation feat. Charles Murdoch', work='Wena Wedwa', licence='CC BY 3.0', terms=BY, site='Internet Archive',
         url='https://archive.org/details/jamendo-157182', ids='wena', groups=['wena']),
]
# what the page shows: the group a clip ID starts with, and who sings it.
SINGERS = {group: {k: who[k] for k in ('name', 'by', 'work', 'licence', 'url') if k in who} for who in CREDITS for group in who['groups']}


# filled in by tools/sounds/annotate.cjs, which has to load this file first.
MARKS = '// generated by tools/sounds/annotate.cjs\nfunction recording_marks() { return {}; }\nfunction recording_pitch() { return {}; }\n'


class Remote(io.RawIOBase):
    """A file on a server, read in blocks of 4 MB as they are needed."""
    BLOCK = 1 << 22

    def __init__(self, url):
        self.url, self.at, self.held = url, 0, (-1, b'')
        head = subprocess.run(['curl', '-fsSLI', url], check=True, capture_output=True, text=True).stdout.lower()
        self.size = int(head.rsplit('content-length:', 1)[1].split()[0])

    def readable(self): return True
    def seekable(self): return True
    def tell(self): return self.at

    def seek(self, to, whence=0):
        self.at = to + (0, self.at, self.size)[whence]
        return self.at

    def readinto(self, into):
        block, skip = divmod(self.at, self.BLOCK)
        if self.held[0] != block:
            last = min(self.size, (block+1)*self.BLOCK)-1
            self.held = (block, subprocess.run(['curl', '-fsSL', '--retry', '3', '-r', f'{block*self.BLOCK}-{last}', self.url],
                                               check=True, capture_output=True).stdout)
        data = self.held[1][skip:skip+len(into)]
        into[:len(data)] = data
        self.at += len(data)
        return len(data)


def fetch(path, dest):
    if '#' in path and not dest.exists():
        # one file of a large zip, without downloading the rest.
        url, name = path.split('#')
        with zipfile.ZipFile(io.BufferedReader(Remote(url), 1 << 20)) as album:
            dest.write_bytes(album.read(name))
    if not dest.exists():
        subprocess.run(['curl', '-fsSL', '--retry', '3', path if '://' in path else BASE + quote(path),
                        '-o', str(dest) + '.part'], check=True)
        pathlib.Path(str(dest) + '.part').replace(dest)
    return dest.read_bytes()


# a song is decoded once for all the lines a process cuts from it.
@lru_cache(maxsize=2)
def decode(file):
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(file), '-ac', '1',
                                   '-ar', str(RATE), '-af', 'highpass=f=85',
                                   '-f', 'f32le', '-'])
    x = array.array('f', raw)
    if sys.byteorder == 'big':
        x.byteswap()
    return x


def prepare(file, cut=None, fades=(.012, .09)):
    # keep the mid signal. filter low mic rumble before matching body levels, retain natural breaths and leave headroom on emphatic syllables.
    x = decode(file)
    if cut:
        # one line of a song, with rounded fades at both cuts.
        x = x[round(cut[0]*RATE):round(cut[1]*RATE)]
        rise, tail = (round(v*RATE) for v in fades)
        for i in range(rise):
            x[i] *= .5-.5*math.cos(math.pi*i/rise)
        for i in range(tail):
            x[-1-i] *= .5-.5*math.cos(math.pi*i/tail)
    size = RATE // 100
    power = [sum(v*v for v in x[i:i+size])/size for i in range(0, len(x), size)]
    voiced = [i for i, p in enumerate(power) if p > max(power)*0.00003]
    start = max(0, (voiced[0]-4)*size)
    if not cut and voiced[0] < 2:
        # a take that begins with the voice already sounding.
        x = x[:]
        rise = round((.03 if power[0] > max(power)*.03 else .015)*RATE)
        for i in range(rise):
            x[i] *= .5-.5*math.cos(math.pi*i/rise)
    stop = min(len(x), (voiced[-1]+9)*size)
    body = sorted(p for p in power if p > max(power)*0.009)
    gain = .235/math.sqrt(body[int(len(body)*.7)])
    # smooth peaks above -6 dB. the mixer adds dynamics around this dry signal.
    def limit(v):
        return v if abs(v)<.5 else math.copysign(.5 + .46*math.tanh((abs(v)-.5)/.46), v)
    pcm = array.array('h', (round(32767*limit(v*gain)) for v in x[start:stop]))
    if sys.byteorder == 'big':
        pcm.byteswap()
    return start, pcm


# short enough, but no set sings them.
# corey-6 runs into its neighbours at both ends, seas-2 at its end.
UNUSED = ['corey-5', 'corey-6', 'corey-13', 'corey-14', 'light-5', 'seas-2']


def syllables(words):
    count = 0
    for word in re.sub(r"[^a-z' ]", ' ', words.lower()).split():
        word = re.sub(r'([^aeiouyl]|[aeiouy]l?[^aeiouyl])e$', r'\1', word)
        count += len(re.findall('[aeiouy]+', word)) or 1
    return count


def drawn_out(words, steps, bpm, sung=None):
    # a line that would hold up the song: over two bars, or over one bar and slow. the longer it is, the faster its words have to come: 0.8 syllables a second at one bar, 1.7 at two. where the words are not known, a bar and a half is the limit.
    if words.startswith('Chorus, line'):
        return steps > 24
    if steps > 32:
        return True
    # how fast she sings, without the fade after the last word.
    if sung:
        steps = min(steps, sung*bpm/15)
    return steps > 16 and syllables(words)/(steps*15/bpm) < .8+(steps-16)*.056


def pack(pcm):
    """Lossless: the remainder of a first, second or third order prediction,
    Rice coded in blocks of 256 samples. unpack_voice() in studio.js reads it."""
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
            # twenty zeros announce a value written in full.
            out.append('0'*20+format(v, '020b') if q >= 20 else '0'*q+'1'+(format(v & (1 << k)-1, f'0{k}b') if k else ''))
        bits.append(''.join(out))
    text = ''.join(bits)
    text += '0'*(-len(text) % 8)
    return base64.b64encode(int('1'+text, 2).to_bytes(len(text)//8+1, 'big')[1:]).decode('ascii')


def clip(job):
    name, words, bpm, pitch, file, cut, beat, fades, sung = job
    start, data = prepare(file, cut, fades)
    unit = bpm / (RATE*15)
    if cut:
        start += round((cut[0]-beat)*RATE)
    print(name, round(len(data)*unit, 2), words, flush=True)
    return name, dict(words=words, bpm=bpm, pitch=pitch, offset=round(start*unit, 5),
                      steps=round(len(data)*unit, 5),
                      **({'land': LANDS[name]} if name in LANDS else {})), pack(data), start, len(data)


def build(cache):
    cache.mkdir(exist_ok=True, parents=True)
    index = json.loads(fetch('strudel.json', cache / 'strudel.json'))
    jobs, source = [], {}
    for group, items in TAKES.items():
        house = '_' in group
        key = 'shv_'+group if house else 'etv_'+group+'_136_phrase'
        bpm = int(group.split('_')[-1]) if house else 136
        for i, (words, pitch) in items.items():
            path = index[key][i]
            name = f'{group}-{i}'
            source[name] = (path, hashlib.sha256(fetch(path, cache / (name+'.wav'))).hexdigest())
            jobs.append((name, words, bpm, pitch, cache / (name+'.wav'), None, 0, None, None))
    songs = []
    for group, song in GUESTS.items():
        file = cache / (group+'.wav')
        if '#' in song['url']:
            url, name = song['url'].split('#')
            digest = hashlib.sha256(fetch(song['url'], file)).hexdigest()

        else:
            at = song['url'].index('/', len(IA))+1
            url, name = song['url'][:at]+quote(song['url'][at:]), song['url'][at:]
            digest = hashlib.sha256(fetch(url, file)).hexdigest()
        songs.append(f"| {group} | [{name}]({url}) | `{digest}` |")
        for i, (words, first, last, *free) in enumerate(song['cuts']):
            bpm, beat = free or (song['bpm'], int(first*song['bpm']/60)*60/song['bpm'])
            name = f'{group}-{i}'
            early, rise, late, tail = EDGES.get(name, (0, 12, 0, 90))
            sung = last-first
            first, last = round(first+early/1000, 3), round(last+late/1000, 3)
            # a line that now begins before its beat counts from the one before.
            if first < beat:
                beat -= 60/bpm
            jobs.append((name, words, bpm, HELD.get(name, SUNG), file, (first, last), beat, (rise/1000, tail/1000), sung))
    with ProcessPoolExecutor(6) as pool:
        made = list(pool.map(clip, jobs, chunksize=12))
    # lines that are too long stay in the lists above, but are not packed.
    sung = {job[0]: job[8] for job in jobs}
    long = [name for name, entry, *_ in made if name in UNUSED or drawn_out(entry['words'], entry['steps'], entry['bpm'], sung[name])]
    print(len(long), 'lines left out:', ' '.join(long))
    made = [item for item in made if item[0] not in long]
    jobs = [job for job in jobs if job[0] not in long]
    catalog = {name: entry for name, entry, *_ in made}
    guest = {name for name in catalog if name.split('-')[0] in GUESTS}
    groups = {}

    for name, _, text, *_ in made:
        groups.setdefault(name.rsplit('-', 1)[0], []).append(f'{json.dumps(name)}: {json.dumps(text)}')

    rows = [f'| {name} | [{source[name][0].split("/")[-1]}]({BASE+quote(source[name][0])}) | {start} | {size} | `{source[name][1]}` |'
            for name, _, _, start, size in made if name not in guest]
    lines = [f'| {name} | {job[1]} | {job[5][0]} | {job[5][1]} |' for job in jobs if (name := job[0]) in guest]

    def function(label, obj):
        items = [json.dumps(k)+': '+json.dumps(v, ensure_ascii=False) for k, v in obj.items()]
        return 'function '+label+'() {\n  return {\n    '+',\n    '.join(items)+'\n  };\n}\n'
    header = """'use strict';
// generated by tools/sounds/recordings.py.
// the singers and their licences are in recording_singers() and docs/recordings.md.
// only the small timing map travels with the score.
// the clips themselves are in src/clips, a file for each group.
"""
    source_path('recordings.js').write_text(header+function('recording_singers', SINGERS)+function('recording_map', catalog)+MARKS, encoding='utf8')

    # one file for each group, so that the page fetches only the singers it needs.
    for group, clips in groups.items():
        text = f"""'use strict';
// generated by tools/sounds/recordings.py: the "{group}" clips of recordings.js, packed without loss. the page fetches them when it needs them.
add_clips({{
  """+',\n  '.join(clips)+'\n});\n'
        (ROOT/'src'/'clips'/(group+'.js')).write_text(text, encoding='utf8')

    people = '\n'.join(f"| {who.get('by', who['name'])} | {who['work']} | [{who['licence']}]({who['terms']}) | [{who['site']}]({who['url']}) | {who['ids']} |"
                       for who in CREDITS)
    intro = f"""# Recorded voice credits and source manifest

| Singer | Recording | Licence | Source | Clip IDs |
| --- | --- | --- | --- | --- |
{people}

The [publisher of the Producer Space packs](https://producerspace.com/license) and Ten Letters place their recordings under CC0, so a track made with them needs no credit. **A track with any other singer needs one** when it is published: their licence, CC BY 3.0 or 4.0, asks for the name, the song, the source and the licence. Edit vocals and Export show the line to copy. The lines are cut out of their songs, stretched to the tempo and mixed with new music.

Lines longer than two bars, and long lines sung slowly, are not packed (`drawn_out` in the packer). Every cut sits in a gap in the singing or is faded (`EDGES` in the packer).

{len(rows)} clips are whole takes from a pinned [mirror](https://github.com/neshanjo/strudel-producer-space-samples/tree/{REV}) of Mandy Jones's two packs. The other {len(lines)} are single lines cut from the vocal tracks of {len(GUESTS)} songs. The hashes refer to the original files. [The packer](../tools/sounds/recordings.py) removes rumble and silence around the performance, balances levels and stores mono 16-bit PCM, packed without loss, in [src/clips](../src/clips), a file for each group. [recordings.js](../src/sounds/recordings.js) holds their timing map. Everyday playback and export are offline. To rebuild, run `python3 tools/sounds/recordings.py downloads`, then `node tools/sounds/annotate.cjs --write`, with curl and ffmpeg installed.

## The other singers

| Song | Original recording | SHA-256 |
| --- | --- | --- |
{chr(10).join(songs)}

Where each line was cut, in seconds:

| ID | Words | From | To |
| --- | --- | ---: | ---: |
{chr(10).join(lines)}

## Mandy Jones

The first frame and length are at 44.1 kHz.

| ID | Original recording | First frame | Frames | SHA-256 |
| --- | --- | ---: | ---: | --- |
"""
    (ROOT/'docs'/'recordings.md').write_text(intro+'\n'.join(rows)+'\n', encoding='utf8')


if __name__ == '__main__':
    build(pathlib.Path(sys.argv[1]))
