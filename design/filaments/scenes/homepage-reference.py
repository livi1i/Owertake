"""Render the homepage filament composition with the V5.11 production CLI."""
import json
from pathlib import Path
import subprocess
import sys

from PIL import Image
import numpy as np

ROOT = Path(__file__).resolve().parents[3]
DESIGN = ROOT / 'design/filaments'
ASSETS = ROOT / 'src/assets/home-backgrounds/filament-reference'
OUTPUT = ROOT / '.local/filament-reference'

# Each flow defines normalized points and the amplitude of its spreading fan.
SCENES = {
    'hero': (810, False, [
        ([(-.12,.24),(.08,.14),(.21,.32),(.39,.48),(.60,.24),(.81,.06),(1.04,.10),(1.14,.42),(.91,.70),(.75,.71)], [.04,.02,.018,.02,.015,.045,.086,.07,.032,.01]),
        ([(-.12,.68),(.07,.55),(.24,.65),(.41,.90),(.63,.98),(.81,.76),(1.12,.66)], [.10,.065,.028,.024,.048,.025,.085]),
        ([(-.12,1.04),(.13,.93),(.34,.89),(.52,1.04),(.79,.83),(1.12,.51)], [.07,.045,.012,.04,.027,.09]),
    ]),
    'company': (530, True, [
        ([(-.10,.33),(.01,.08),(.30,.02),(.58,.14),(.88,-.08),(1.09,.22),(1.08,.56),(.80,.83),(.51,.89)], [.07,.11,.06,.02,.045,.09,.07,.045,.02]),
        ([(-.09,.65),(.02,.85),(.21,.94),(.39,.89),(.54,.97),(.80,1.03),(1.10,.81)], [.075,.04,.09,.015,.05,.06,.08]),
    ]),
    'services': (590, True, [
        ([(-.12,.28),(.06,.68),(.26,.65),(.40,.50),(.56,.60),(.80,.79),(1.11,.38)], [.12,.08,.065,.016,.045,.07,.11]),
        ([(-.11,.93),(.12,.78),(.32,.91),(.60,1.10),(.82,1.00),(1.12,.65)], [.05,.08,.028,.048,.025,.10]),
    ]),
    'idea': (340, False, [
        ([(-.11,.84),(.15,.83),(.31,1.13),(.51,.97),(.67,.75),(.86,.95),(1.12,.48)], [.11,.035,.063,.029,.026,.13,.06]),
        ([(.01,-.13),(.18,.26),(.37,.17),(.57,-.06),(.77,.03),(1.14,-.17)], [.08,.12,.02,.028,.08,.09]),
    ]),
    'process': (400, True, [
        ([(-.09,.80),(.05,.49),(.19,.62),(.31,.98),(.53,.73),(.73,1.12),(1.12,.40)], [.12,.075,.025,.07,.045,.07,.09]),
    ]),
    'calculator': (380, False, [
        ([(-.11,.68),(.12,1.00),(.31,.78),(.55,.89),(.70,1.12),(.85,.76),(1.12,.83)], [.11,.08,.02,.035,.07,.028,.09]),
        ([(.51,-.14),(.67,.27),(.84,.24),(1.12,-.16)], [.055,.08,.016,.077]),
    ]),
    'portfolio': (610, True, [
        ([(-.10,.56),(.02,.38),(.23,.48),(.40,.78),(.59,.55),(.81,.32),(1.14,.46)], [.09,.065,.028,.075,.042,.024,.095]),
        ([(-.13,.61),(.04,.79),(.28,.99),(.57,1.02),(.74,.82),(.91,.98),(1.12,.74)], [.09,.047,.03,.067,.019,.082,.07]),
    ]),
    'contact': (520, False, [
        ([(-.1,.97),(.14,.99),(.35,.68),(.56,.26),(.73,-.10),(1.12,.10)], [.07,.05,.075,.032,.055,.10]),
        ([(-.1,.88),(.08,.80),(.27,1.12),(.51,.80),(.70,.80),(.86,1.07),(1.12,.59)], [.06,.053,.08,.026,.034,.105,.07]),
    ]),
    'footer': (330, False, [
        ([(-.12,.70),(.15,.68),(.31,.88),(.53,.66),(.69,.75),(.88,.81),(1.13,.38)], [.08,.07,.016,.033,.075,.043,.09]),
    ]),
}

MATERIALS = [
    ('outer-blue', -.92), ('crest-haze', -.57), ('upper-violet', -.31),
    ('azure-ridge', -.06), ('crystal-crest', .04), ('inner-aqua', .18),
    ('lavender-split', .42), ('split-azure', .60), ('inner-fade', .97),
]

def render(name, height, light, flows):
    target = OUTPUT / name
    target.mkdir(parents=True, exist_ok=True)
    strands = []
    for index, (points, spread) in enumerate(flows):
        for material, offset in MATERIALS:
            if index and material == 'crystal-crest':
                continue
            strands.append({
                'material': material,
                'controls': [[x + offset * amplitude * .18, y + offset * amplitude]
                             for (x, y), amplitude in zip(points, spread, strict=True)],
            })
    scene = target / 'scene.json'
    scene.write_text(json.dumps({'seed': 1391, 'strands': strands}, indent=2), encoding='utf-8')
    subprocess.run([sys.executable, str(DESIGN / 'render.py'), str(target), '--scene', str(scene),
                    '--quality', 'STANDARD', '--size', '1440', str(height)], check=True)
    master = Image.open(target / 'filaments-screen.png').convert('RGB')
    if light:
        # Keep low-energy bloom as transparency while preserving the original hue.
        rgb = np.asarray(master, dtype=np.float32) / 255
        peak = rgb.max(axis=2)
        hue = rgb / np.maximum(peak[..., None], 1 / 255)
        alpha = np.minimum(.66, peak * .91)
        rgba = np.dstack((.11 + .89 * hue, alpha))
        master = Image.fromarray(np.round(rgba * 255).astype('uint8'), 'RGBA')
        master.save(target / 'filaments-light.png')
    master.save(ASSETS / f'{name}.webp', lossless=True, method=6, exact=True)

if __name__ == '__main__':
    ASSETS.mkdir(parents=True, exist_ok=True)
    for name in sys.argv[1:] or SCENES:
        render(name, *SCENES[name])
