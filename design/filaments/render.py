"""Render hand-designed ENOWAVE paths with the frozen V5.11 E optical model."""
import argparse
from copy import deepcopy
import hashlib
from importlib.util import module_from_spec, spec_from_file_location
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops

ROOT = Path(__file__).parent
VERSION = 'V5.11 E — Combined'
QUALITY = {'DRAFT': ((1280,720),2), 'STANDARD': ((1920,1080),2),
           'FINAL': ((1920,1080),3), 'QHD': ((2560,1440),3), '4K': ((3840,2160),3)}
NAMES = ('outer-blue','crest-blue','crest-haze','upper-violet','azure-ridge','split-azure',
         'cold-lavender','lavender-split','crystal-crest','lower-blue','lower-trace','inner-aqua','inner-fade')
spec = spec_from_file_location('enowave_v511', ROOT/'engine/optical-v4.py')
engine = module_from_spec(spec)
spec.loader.exec_module(engine)


def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def write(path, data):
    path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')


def configure(fixture, scene, ss):
    config = deepcopy(fixture['renderConfig'])
    materials = dict(zip(NAMES, config['groups']))
    scene_groups = []
    accents = None
    for path in scene['strands']:
        controls = np.asarray(path['controls'],dtype=float)
        if controls.ndim != 2 or controls.shape[0]<4 or controls.shape[1]!=2 or not np.isfinite(controls).all():
            raise ValueError('Each strand needs at least four finite two-dimensional B-spline controls')
        group = deepcopy(materials[path['material']])
        accent = path.get('accent')
        if accent is not None:
            if accent!='azure-crest-1.35' or path['material'] not in ('azure-ridge','crystal-crest'):
                raise ValueError('The azure crest accent is available for azure-ridge and crystal-crest')
            if accents is None:
                optional = read(ROOT/'presets/v511-c-azure-crest-1.35.json')
                accents = dict(zip(NAMES,optional['renderConfig']['groups']))
            source = accents[path['material']]
            for key in ('highlightProfile','radianceProfile'):
                group['strandOptics']['0'][key] = source['strandOptics']['0'][key]
            group['analyticBloom']['near']['radiance'] = source['analyticBloom']['near']['radiance']
        direction = path.get('paletteDirection', scene.get('paletteDirection', 'forward'))
        if direction == 'reverse':
            # Mirror the colour along the spline without reversing its taper or tangents.
            for key in ('palette', 'crystalPalette', 'nearPalette', 'atmosphericPalette'):
                if key in group:
                    group[key].reverse()
            if 'stops' in group:
                group['stops'] = [1 - t for t in reversed(group['stops'])]
            for halo in group.get('analyticBloom', {}).values():
                halo['palette'].reverse()
        elif direction != 'forward':
            raise ValueError('paletteDirection must be forward or reverse')
        group['controls'] = controls.tolist()
        scene_groups.append(group)
    if not scene_groups:
        raise ValueError('The scene needs at least one strand')
    config.update(groups=scene_groups, seed=int(scene['seed']), supersampling=ss)
    return config


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output',type=Path)
    request = parser.add_mutually_exclusive_group(required=True)
    request.add_argument('--scene',type=Path)
    request.add_argument('--check',action='store_true')
    parser.add_argument('--quality',choices=QUALITY,default='STANDARD')
    parser.add_argument('--size',type=int,nargs=2)
    parser.add_argument('--backdrop',type=Path,help='Exact-size locally supplied dark backdrop for Screen preview')
    args=parser.parse_args()
    args.output.mkdir(parents=True,exist_ok=True)
    fixture=read(ROOT/'presets/v511-e-combined.json')
    if args.check:
        canvas=tuple(fixture['canvas'])
        crop=tuple(fixture['crop'])
        config=fixture['renderConfig']
    else:
        default,ss=QUALITY[args.quality]
        canvas=tuple(args.size or default)
        if min(canvas)<=0:
            parser.error('Image dimensions must be positive')
        if args.quality!='4K' and max(canvas)>=3840 and min(canvas)>=2160:
            parser.error('Select 4K explicitly for this resolution')
        crop=(0,0,*canvas)
        config=configure(fixture,read(args.scene),ss)
    report=[]
    energy=engine.render(config,*canvas,report=report,return_energy=True)
    digest=hashlib.sha256(energy.tobytes()).hexdigest()
    x0,y0,x1,y1=crop
    layer=engine.encode_screen(energy[y0:y1,x0:x1])
    target=args.output/'filaments-screen.png'
    layer.save(target)
    result={'version':VERSION,'canvas':canvas,'crop':crop,'seed':config['seed'],
            'supersampling':config['supersampling'],'energySha256':digest,
            'screenSha256':hashlib.sha256(target.read_bytes()).hexdigest(),
            'renderConfig':config,'actual':report}
    if args.check:
        expected=read(ROOT/'control/expected.json')
        for key in ('energySha256','screenSha256'):
            if result[key]!=expected[key]:
                raise RuntimeError(f'Approved V5.11 fixture mismatch: {key}')
        if report!=fixture['actual']:
            raise RuntimeError('Approved V5.11 trajectories mismatch')
        result['matchesApprovedV511']=True
    if args.backdrop:
        backdrop=Image.open(args.backdrop).convert('RGB')
        if backdrop.size!=layer.size:
            raise ValueError('Backdrop dimensions must match the Screen layer')
        ImageChops.screen(backdrop,layer).save(args.output/'filaments-preview.png')
    write(args.output/'filaments-effective.json',result)
    print(VERSION,canvas,config['supersampling'],digest)


if __name__=='__main__':
    main()
