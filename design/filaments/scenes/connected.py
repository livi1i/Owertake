"""Render shared optical paths in page coordinates. Run from the repository root."""
import json
from pathlib import Path
import runpy
import sys

import numpy as np
from PIL import Image, ImageFilter

root = Path(__file__).resolve().parents[3]
production = runpy.run_path(str(root / 'design/filaments/render.py'))
profiles = production['read'](root / 'design/filaments/presets/v511-e-combined.json')
engine = production['engine']
output = root / '.local/connected-filaments'
output.mkdir(exist_ok=True, parents=True)
assets = root / 'src/assets/home-backgrounds/filament-reference'
width = 2560
high_resolution = {'process', 'contact', 'idea'}
# Coordinates in a 1440px design. Render each crossing once before slicing.
materials = [('outer-blue',-1),('upper-violet',-.55),('azure-ridge',-.13),
             ('crystal-crest',.04),('inner-aqua',.35),('split-azure',.77)]

def flow(points):
    controls = np.array(points,float)
    tangent = np.gradient(controls[:,:2],axis=0)
    normal = np.column_stack((-tangent[:,1],tangent[:,0]))
    normal /= np.maximum(1,np.linalg.norm(normal,axis=1)[:,None])
    return [(name,controls[:,:2]+normal*controls[:,2:]*amount) for name,amount in materials]

def render(name,height,paths,*,palette_direction='forward'):
    print(name,flush=True)
    size = (width,round(height*width/1440))
    strands = [dict(material=m,controls=(p/[1440,height]).tolist()) for m,p in paths]
    scene = dict(seed=1391,strands=strands,paletteDirection=palette_direction)
    (output/f'{name}.json').write_text(json.dumps(scene,indent=2))
    config = production['configure'](profiles,scene,2)
    energy = engine.render(config,*size,return_energy=True)
    image = engine.encode_screen(energy)
    image.save(output/f'{name}.png')
    return image

def parts(image,heights):
    top = 0
    for h in heights:
        bottom = top+h
        yield image.crop((0,round(top*width/1440),width,round(bottom*width/1440)))
        top = bottom

def variants(name,master,*,mobile_height=None,destination=assets,product_quality=False):
    # The mobile layout compresses X far more than Y. Preserve vertical samples
    # instead of squeezing the entire full-size master through a phone viewport.
    mobile_heights = {
        'company':980, 'services':1320, 'idea':920, 'process':1000,
        'calculator-top':250, 'calculator':910, 'contact':1580, 'footer':920
    }
    sizes = [('mobile',1200 if product_quality else 800,mobile_height or mobile_heights[name]), ('desktop',1920,None), ('',2560,None)]
    if master.width == 3840:
        sizes.append(('4k',3840,None))
    for variant, target, height in sizes:
        height = height or round(target*master.height/master.width)
        layer = master.resize((target,height),Image.Resampling.LANCZOS)
        # Match the cutoff to the final pixel grid before applying transparency.
        blur = .42 if product_quality else (.82 if target <= 1920 else .95)
        layer = layer.filter(ImageFilter.GaussianBlur(blur))
        folder = destination / variant
        folder.mkdir(parents=True,exist_ok=True)
        yield folder/f'{name}.webp',layer


def export(name,image,light=False,*,mobile_height=None,destination=assets,product_quality=False):
    if name == 'calculator-top':
        # Fade the underside of the wave inside the calculator.
        pixels = np.asarray(image,dtype=np.float32)
        t = np.clip(np.linspace(1,0,image.height)/.22,0,1)
        pixels *= (t*t*(3-2*t))[:,None,None]
        image = Image.fromarray(np.rint(pixels).astype('uint8'))
    for target,layer in variants(name,image,mobile_height=mobile_height,destination=destination,product_quality=product_quality):
        if light:
            rgb = np.asarray(layer,dtype=np.float32)/255
            peak = rgb.max(axis=2)
            hue = rgb/np.maximum(peak[...,None],1/255)
            rgba = np.dstack((.09+.91*hue,np.minimum(.78,peak)))
            layer = Image.fromarray(np.round(rgba*255).astype('uint8'))
        layer.save(target,lossless=True,method=4,exact=True)


scenes = runpy.run_path(str(Path(__file__).with_name('homepage-sections.py')))['scenes']

def light_section(name):
    height, _, flows = scenes[name]
    profiles_by_offset = runpy.run_path(str(Path(__file__).with_name('homepage-reference.py')))['MATERIALS']
    paths = []
    for index, (points, spread) in enumerate(flows):
        for material, offset in profiles_by_offset:
            if index and material == 'crystal-crest':
                continue
            controls = [[x + offset * amplitude * .18, y + offset * amplitude]
                        for (x,y), amplitude in zip(points,spread,strict=True)]
            paths.append((material,np.array(controls)*[1440,height]))
    export(name,render(name,height,paths),True)


def idea():
    paths = flow([(-420,-55,80),(-120,30,55),(143,386,19),(384,486,33),
                  (769,417,13),(1150,340,19),(1445,105,57),(1600,50,60),(1870,118,65)])
    export('idea',render('idea',480,paths))


def calculator():
    paths = flow([(-400,315,67),(-100,530,46),(170,604,30),(510,558,17),
                  (759,407,13),(900,119,24),(1220,47,26),(1520,110,36),(1770,371,64)])
    export('calculator',render('calculator',630,paths))


def process():
    # Keep a continuous curve through the seam at y=480 in design coordinates.
    curve = [(-340,78,59),(-120,217,46),(82,432,26),(329,545,37),
             (572,505,30),(801,360,22),(1100,282,29),(1380,405,41),
             (1640,435,49),(1830,249,61)]
    upper,lower = parts(render('process',600,flow(curve)),[480,120])
    export('process',upper,True)
    export('calculator-top',lower)


def contact():
    # The right arc starts beside the form and tapers in the footer gutter.
    right = [(1204,32,7),(1347,139,8),(1412,226,14),(1424,407,17),
             (1336,602,18),(1203,696,16),(922,712,12),(746,735,10),
             (655,793,7),(609,847,6)]
    # Spread the central band after the first bend, then gather it at the form.
    sweep = [(-340,-38,30),(-100,51,19),(105,199,15),(240,401,48),
             (440,543,72),(659,563,49),(910,533,30),(1150,531,23),
             (1340,566,19),(1510,699,24),(1690,795,30)]
    lower = [(-256,1160,19),(-54,1076,22),(55,971,28),(227,936,31),
             (451,987,33),(772,1030,28),(1042,1065,32),(1236,1044,27),
             (1350,982,24),(1414,830,12),(1470,774,10),(1510,705,7)]
    paths = flow(right)+flow(lower)+flow(sweep)
    _,body,foot = parts(render('contact',1184,paths),[72,657,455])
    export('contact',body)
    export('footer',foot)


def hero_variants(master):
    master.resize((1920,1200), Image.Resampling.LANCZOS).filter(
        ImageFilter.GaussianBlur(.78)).save(
        assets.parent/'enowave-hero-desktop.webp',lossless=True,method=4)
    # Pre-filter the narrow layout before the browser compresses the luminous cores.
    master.resize((800, 655), Image.Resampling.LANCZOS).filter(
        ImageFilter.GaussianBlur(.62)).save(
        assets.parent/'enowave-hero-mobile.webp',lossless=True,method=4)


def letter():
    # The origin follows the wordmark independently of the viewport height.
    points = [(-.55,-.26,.19),(-.21,.02,.14),(.06,.22,.11),(.38,.29,.066),
              (.74,.41,.035),(.953,.64,.018),(.965,.94,.012),(.958,1.18,.01)]
    strands = []
    for material, offset in materials:
        controls = [[x, y+offset*spread] for x,y,spread in points]
        strands.append(dict(material=material,controls=controls))
    scene = dict(seed=1391,strands=strands)
    config = production['configure'](profiles,scene,2)
    image = engine.encode_screen(engine.render(config,1280,590,return_energy=True))
    image.save(output/'letter.png')
    rgb = np.asarray(image.filter(ImageFilter.GaussianBlur(.62)),dtype=np.float32)
    peak = rgb.max(axis=2)
    rgba = np.dstack((rgb*255/np.maximum(peak[...,None],1),peak))
    Image.fromarray(np.rint(rgba).astype('uint8')).save(
        assets.parent/'enowave-letter.webp',lossless=True,method=4)


def hero():
    letter()
    # Keep the approved geometry and supersampled master on the first screen.
    scene = production['read'](Path(__file__).with_name('enowave-hero.json'))
    config = production['configure'](profiles,scene,2)
    master = engine.encode_screen(engine.render(config,width,1600,return_energy=True))
    master.save(output/'hero.png')
    hero_variants(master)
    master.filter(ImageFilter.GaussianBlur(.70)).save(
        assets.parent/'enowave-hero.webp',lossless=True,method=4)

if __name__ == '__main__':
    actions = {'idea':idea,'process':process,'calculator':calculator,'contact':contact,'hero':hero}
    # Contact and footer share one continuous layer.
    requested = sys.argv[1:] or [*actions,*scenes]
    groups = ('contact' if key == 'footer' else key for key in requested)
    for name in dict.fromkeys(groups):
        width = 3840 if name in high_resolution else 2560
        if name in actions:
            actions[name]()
        else:
            light_section(name)
