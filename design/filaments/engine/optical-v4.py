"""Render reusable optical filament layers from JSON splines using NumPy and Pillow."""
import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

LANCZOS = Image.Resampling.LANCZOS


def linear(rgb):
    return np.where(rgb <= .04045, rgb / 12.92, ((rgb + .055) / 1.055) ** 2.4)


def srgb(rgb):
    return np.where(rgb <= .0031308, rgb * 12.92, 1.055 * rgb ** (1 / 2.4) - .055)


def smoothstep(value):
    value = np.clip(value, 0, 1)
    return value * value * (3 - 2 * value)


def smooth_profile(position, knots):
    """C1-continuous interpolation for optical envelopes and flow spacing."""
    grid = np.asarray(knots, dtype=float)
    index = np.clip(np.searchsorted(grid[:,0], position, side='right')-1, 0, len(grid)-2)
    a, b = grid[index], grid[index+1]
    weight = smoothstep((position-a[...,0])/(b[...,0]-a[...,0]))
    return a[...,1]+(b[...,1]-a[...,1])*weight


def spline(controls):
    t = np.linspace(0, 1, 200)[:, None]
    basis = np.hstack(((1-t)**3, 3*t**3-6*t*t+4, -3*t**3+3*t*t+3*t+1, t**3)) / 6
    return np.concatenate([basis @ controls[i:i+4] for i in range(len(controls)-3)])


def arc_sample(points, pitch):
    distance = np.r_[0, np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))]
    keep = np.r_[True, np.diff(distance) > 1e-8]
    distance, points = distance[keep], points[keep]
    if distance[-1] <= 0:
        raise ValueError('A filament needs a nonzero length')
    along = np.linspace(0, distance[-1], int(np.ceil(distance[-1] / pitch)) + 1)
    return np.column_stack([np.interp(along, distance, axis) for axis in points.T]), along / distance[-1]


def field(points, radii, along, size, center_distance=False, support=0, signed_normal=False):
    """Minimum signed distance to the variable-radius, subpixel centerline."""
    w, h = size
    padding = int(np.ceil(max(radii.max(), support))) + 3
    x0, y0 = np.maximum(0, np.floor(points.min(axis=0)).astype(int) - padding)
    x1, y1 = np.minimum((w, h), np.ceil(points.max(axis=0)).astype(int) + padding)
    if x0 >= x1 or y0 >= y1:
        return None
    depth = np.full((y1-y0, x1-x0), np.inf, dtype=np.float32)
    position = np.zeros_like(depth)
    center = np.zeros_like(depth) if center_distance else None
    lateral = np.zeros_like(depth) if signed_normal else None
    for i, (start, end) in enumerate(zip(points, points[1:])):
        margin = int(np.ceil(max(radii[i], radii[i+1], support))) + 2
        left, top = np.maximum((x0, y0), np.floor(np.minimum(start, end)).astype(int) - margin)
        right, bottom = np.minimum((x1, y1), np.ceil(np.maximum(start, end)).astype(int) + margin)
        if left >= right or top >= bottom:
            continue
        dx, dy = end-start
        xx = np.arange(left, right, dtype=np.float32)[None, :] + .5 - start[0]
        yy = np.arange(top, bottom, dtype=np.float32)[:, None] + .5 - start[1]
        fraction = np.clip((xx*dx+yy*dy)/(dx*dx+dy*dy), 0, 1)
        radius = radii[i] + fraction*(radii[i+1]-radii[i])
        signed = np.hypot(xx-fraction*dx, yy-fraction*dy) - radius
        region = np.s_[top-y0:bottom-y0, left-x0:right-x0]
        current = depth[region]
        closer = signed < current
        np.copyto(current, signed, where=closer)
        np.copyto(position[region], along[i]+fraction*(along[i+1]-along[i]), where=closer)
        if center is not None:
            np.copyto(center[region], signed+radius, where=closer)
        if lateral is not None:
            normal_distance = (dx*yy-dy*xx)/np.hypot(dx,dy)
            np.copyto(lateral[region],normal_distance,where=closer)
    result = depth, position, (x0, y0, x1, y1)
    if lateral is not None:
        return (*result, center, lateral)
    return (*result, center) if center is not None else result


def deposit(buffer, values, bounds, ss):
    x0, y0, x1, y1 = bounds
    left, top = x0//ss, y0//ss
    right, bottom = (x1+ss-1)//ss, (y1+ss-1)//ss
    pad = ((y0-top*ss, bottom*ss-y1), (x0-left*ss, right*ss-x1))
    region = buffer[top:bottom, left:right]
    for channel in range(3):
        data = np.pad(values[..., channel], pad).astype(np.float32, copy=False)
        region[..., channel] += np.asarray(Image.fromarray(data).resize((right-left, bottom-top), LANCZOS)).clip(0)


def float_bloom(values, sigma):
    """Approximate a Gaussian with three floating-point box passes."""
    radius = max(1, round((np.sqrt(1 + 4*sigma*sigma)-1)/2))
    diameter = 2*radius+1
    for _ in range(3):
        for axis in (0, 1):
            plane = np.moveaxis(values, axis, 0)
            padded = np.pad(plane, ((radius+1, radius),(0,0)))
            totals = np.cumsum(padded, axis=0, dtype=np.float64)
            values = np.moveaxis(((totals[diameter:]-totals[:-diameter])/diameter).astype(np.float32),0,axis)
    return values


def compress_light(light, knee):
    peak=light.max(axis=-1,keepdims=True)
    shoulder=knee+(1-knee)*(-np.expm1(-np.maximum(peak-knee,0)/(1-knee)))
    return light*np.where(peak>knee,shoulder/np.maximum(peak,1e-8),1)


def mix_families(fields, separation):
    total=np.zeros_like(fields[0])
    dominant=np.zeros_like(total)
    maximum=np.zeros(total.shape[:2],dtype=np.float32)
    for layer in fields:
        total+=layer
        strength=layer.max(axis=-1)
        np.copyto(dominant,layer,where=(strength>maximum)[...,None])
        np.maximum(maximum,strength,out=maximum)
    peak=total.max(axis=-1,keepdims=True)
    share=maximum[...,None]/np.maximum(peak,1e-8)
    protected=dominant/np.maximum(share,1e-8)
    weight=separation*smoothstep((1-share)/.45)
    return total*(1-weight)+protected*weight


def envelope_field(buffer, base, size, group, palette, ss):
    envelope=group['lightEnvelope']
    points,u=arc_sample(base*size,max(5,5*ss))
    radii=size[1]*group['spread']*smooth_profile(u,envelope['width'])
    result=field(points,radii,u,size,center_distance=True)
    if result is None:
        return
    sdf,position,bounds,radial=result
    active=sdf<0
    position=position[active]
    radius=size[1]*group['spread']*smooth_profile(position,envelope['width'])
    coverage=smoothstep(1-radial[active]/np.maximum(radius,1))**1.65
    intensity=coverage*smooth_profile(position,envelope['density'])*envelope['gain']
    stops=np.linspace(0,1,len(palette))
    color=np.stack([np.interp(position,stops,channel) for channel in palette.T],axis=-1)
    tile=np.zeros((*active.shape,3),dtype=np.float32)
    tile[active]=color*intensity[...,None]
    deposit(buffer,tile,bounds,ss)


def encode_screen(energy):
    """Export a black RGB Screen pass directly from linear light."""
    return Image.fromarray(np.rint(srgb(np.clip(energy,0,1))*255).astype(np.uint8))


def spectral_gradient(colors, position, stops=None):
    palette = linear(np.array([list(bytes.fromhex(value.lstrip('#'))) for value in colors])/255)
    if stops is None:
        stops = np.linspace(0, 1, len(palette))
    return np.stack([np.interp(position, stops, channel) for channel in palette.T], axis=-1).astype(np.float32)


def flow_group(buffer, trajectories, group, settings, scale):
    """Rasterize the space between neighbouring strands on a common arc grid."""
    h, w = buffer.shape[:2]
    samples = max(len(points) for points, _ in trajectories)
    u = np.linspace(0, 1, samples)
    paths = [np.column_stack([np.interp(u, arc, axis) for axis in points.T])
             for points, arc in trajectories]
    # Sort once by the signed transverse position of each strand at mid-arc.
    mid = samples//2
    axis = paths[len(paths)//2][mid+1]-paths[len(paths)//2][mid-1]
    normal = np.array([-axis[1],axis[0]])
    paths.sort(key=lambda points: points[mid]@normal)
    reach = settings['maxGap']*scale
    palette = settings['palette']
    for first, second in zip(paths,paths[1:]):
        center = (first+second)*.5
        tangent = np.gradient(center, axis=0)
        tangent /= np.maximum(np.linalg.norm(tangent, axis=1, keepdims=True),1e-8)
        cross = second-first
        half_gap = .5*np.abs(tangent[:,0]*cross[:,1]-tangent[:,1]*cross[:,0])
        active_gap = smoothstep(half_gap/max(.95*scale,.5))*(1-smoothstep((2*half_gap/reach-.40)/.60))
        radius = np.maximum(.25,np.minimum(half_gap,reach*.5))
        # A ruled strip reduces to this midpoint and half-span when the two
        # boundary strands share the local normal. The SDF supplies smooth coverage.
        result = field(center, radius, u, (w,h),center_distance=True)
        if result is None:
            continue
        distance, along, bounds, radial = result
        active = distance < 0
        t = along[active]
        ratio = np.clip(radial[active]/np.interp(t,u,radius),0,1)
        if settings.get('kernel')=='cosine':
            transverse = .5+.5*np.cos(np.pi*ratio)
        else:
            transverse = (1-ratio*ratio)**2
        reveal = group['reveal']
        visibility = smoothstep((t-reveal[0])/max(reveal[1]-reveal[0],1e-6))
        visibility *= 1-(1-group['endOpacity'])*smoothstep((t-.44)/.56)
        edge_fade = settings.get('boundaryFade',.075)
        visibility *= smoothstep(t/edge_fade)*smoothstep((1-t)/edge_fade)
        if group.get('endFade'):
            visibility *= 1-smoothstep((t-group['endFade'])/(1-group['endFade']))
        if group.get('opacity'):
            visibility *= smooth_profile(t,group['opacity'])
        signal = transverse*visibility*np.interp(t,u,active_gap)*settings['gain']
        density = settings.get('density',0)
        if density:
            crowd = np.exp(-(np.interp(t,u,2*half_gap)/(settings['densityRadius']*scale))**2)
            focus = np.exp(-((t-group['focus'])/group['focusWidth'])**2)
            signal *= 1+density*crowd*(.45+.55*focus)
        rgb = spectral_gradient(palette,t)*signal[...,None]
        x0,y0,x1,y1 = bounds
        buffer[y0:y1,x0:x1][active] += rgb


def flow_scatter(flow, radius, gain):
    result = np.empty_like(flow)
    for channel in range(3):
        result[...,channel] = float_bloom(flow[...,channel],radius)*gain
    return result


def analytic_bloom(buffer, points, size, group, profile, scale, ss):
    """Draw a centre-peaked, smoothly asymmetric optical lobe on one strand."""
    guide, u = arc_sample(points, max(5, 3.5*ss))
    radius = max(profile['sigma'])*profile['cutoff']*scale*ss
    result = field(guide,np.full(len(u),radius),u,size,center_distance=True,signed_normal=True)
    if result is None:
        return
    distance, position, bounds, radial, signed = result
    active = distance < 0
    t = position[active]
    r = radial[active]
    side = .5+.5*np.tanh(signed[active]/max(ss,1))
    above, below = profile['sigma']
    sigma = (above+(below-above)*side)*scale*ss
    falloff = np.exp(-.5*(r/sigma)**profile['power'])
    falloff *= 1-smoothstep((r/radius-.72)/.28)
    gain = smooth_profile(t,profile['radiance'])
    reveal = group['reveal']
    gain *= smoothstep((t-reveal[0])/max(reveal[1]-reveal[0],1e-6))
    if group.get('endFade'):
        start = group['endFade']
        gain *= 1-smoothstep((t-start)/(1-start))
    if group.get('opacity'):
        gain *= smooth_profile(t,group['opacity'])
    color = spectral_gradient(profile['palette'],t)
    tile = np.zeros((*active.shape,3), dtype=np.float32)
    tile[active] = color*(falloff*gain*profile['gain'])[...,None]
    deposit(buffer,tile,bounds,ss)


def soft_mix_families(fields):
    total=np.zeros_like(fields[0])
    weighted=np.zeros_like(total)
    weights=np.zeros((*total.shape[:2],1),dtype=np.float32)
    for layer in fields:
        strength=layer.max(axis=-1,keepdims=True)
        total+=layer
        weighted+=layer*strength
        weights+=strength*strength
    color=weighted/np.maximum(weights,1e-8)
    peak=total.max(axis=-1,keepdims=True)
    return .28*total+.72*color*peak


def late_optical_composite(core, crystals, near, halo, atmosphere, envelope, recipe):
    bloom=compress_light(near+halo+atmosphere+envelope,recipe['bloomKnee'])
    # Shared gain preserves each RGB ratio. A reserved peak keeps room for the narrow highlight.
    body=compress_light(core+bloom,recipe['bodyKnee'])
    peak=body.max(axis=-1,keepdims=True)
    cap=recipe['bodyCeiling']
    body*=np.minimum(1,cap/np.maximum(peak,1e-8))
    return compress_light(body+crystals,recipe['peakKnee'])


def soft_ceiling(rgb, knee, ceiling):
    if not 0 <= knee < ceiling <= 1:
        raise ValueError('Invalid optical ceiling')
    peak = rgb.max(axis=-1, keepdims=True)
    span = ceiling - knee
    shoulder = knee - span * np.expm1(-np.maximum(peak-knee, 0)/span)
    gain = np.where(peak > knee, shoulder/np.maximum(peak, 1e-8), 1)
    return rgb*gain


def late_optical_composite_v55(core, crystals, near, halo, atmosphere, envelope, recipe):
    bloom = compress_light(near + halo + atmosphere + envelope, recipe['bloomKnee'])
    body = soft_ceiling(core + bloom, recipe['softBodyKnee'], recipe['bodyCeiling'])
    return compress_light(body + crystals, recipe['peakKnee'])


def strand_geometry(base, group, offset, lead, phase, rng, size, ss, optics, fidelity):
    """Generate an arc-length sampled strand using the historical random sequence."""
    if group.get('explicitPath'):
        return arc_sample(base*size,max(2,1.8*ss))
    points = base.copy()
    points[:,1] += (offset+rng.uniform(-.10,.10))*group['spread']*(.50+.50*np.cos(4.65*base[:,0]+phase+offset*.12)**2)
    if optics:
        points[:,1] += rng.uniform(-1,1)*group.get('bend',.008)*np.sin(5.1*base[:,0]+phase+offset*.55)
    if fidelity and group.get('convergence'):
        guide, direction = arc_sample(base * size, max(2, 2.8*ss))
        varied, _ = arc_sample(points * size, max(2, 2.8*ss))
        # Match both sampled paths onto the guide's normalized arc grid.
        varied = np.column_stack([np.interp(direction,np.linspace(0,1,len(varied)),axis)
                                  for axis in varied.T])
        span = smooth_profile(direction,group['convergence'])
        tangent = np.gradient(guide,axis=0)
        tangent /= np.maximum(np.linalg.norm(tangent,axis=1,keepdims=True),1e-8)
        normal = np.column_stack((-tangent[:,1],tangent[:,0]))
        lean = offset*group['spread']*size[1]*.24*np.sin(2*np.pi*direction+offset*.32)
        if group.get('fan'):
            fan=group['fan']
            ordinal=offset/max(1,lead)
            side=ordinal*(1+fan.get('skew',.4)*abs(ordinal))
            opening=smooth_profile(direction,fan['aperture'])
            lean+=size[1]*fan['strength']*side*opening
        points = (guide+(varied-guide)*span[:,None]+normal*(lean*span)[:,None])/size
    points, u = arc_sample(points * size, max(2, 1.8*ss))
    return points, u


def render(config, width, height, report=None, return_energy=False, diagnostics=None, traces=None):
    ss = config['supersampling']
    rng = np.random.default_rng(config['seed'])
    size = (width*ss, height*ss)
    core = np.zeros((height, width, 3), dtype=np.float32)
    luminous = np.zeros_like(core)
    atmosphere = np.zeros_like(core) if config.get("localAtmosphere") else None
    scale = width / 1920
    optics = config.get('iridescent')
    fidelity = config.get('referenceFidelity')
    spectral = config.get('spectral')
    pipeline = config.get('pipeline54', {})
    pipeline55 = config.get('pipeline55', {})
    pipeline57 = config.get('pipeline57', {})
    pipeline58 = config.get('pipeline58', {})
    flow_options = pipeline58.get('flow')
    flow = np.zeros_like(core) if flow_options else None
    independent = pipeline55.get('independentHighlight')
    families = {}
    bloom_families = {}
    near_adjustments = {}
    crystals = np.zeros_like(core) if spectral else None
    fabric = np.zeros_like(core) if spectral and spectral.get('fabric') else None
    analytic = {}
    for group in config['groups']:
        base = spline(np.asarray(group['controls'], dtype=float))
        count = rng.integers(group['count'][0], group['count'][1]+1)
        palette = linear(np.array([list(bytes.fromhex(c.lstrip('#'))) for c in group['palette']])/255)
        stops = np.asarray(group.get('stops', np.linspace(0, 1, len(palette))))
        if spectral:
            family=group.get('family','azure')
            if family not in families:
                families[family]=np.zeros_like(core)
                bloom_families[family]=np.zeros_like(core)
            core_target,luminous_target=families[family],bloom_families[family]
            if fabric is not None and group.get('lightEnvelope'):
                envelope_field(fabric,base,size,group,palette,ss)
        else:
            core_target,luminous_target=core,luminous
        if report is not None:
            report.append({'strands': int(count), 'roleWidthsPx': [], 'trajectoryHashes': []})
        lead = count//2
        phase = rng.uniform(-.2,.2)
        group_flow = group.get('opticalFlow')
        paths = []
        for strand in range(count):
            offset = strand-lead
            points, u = strand_geometry(base, group, offset, lead, phase, rng, size, ss, optics, fidelity)
            if flow is not None and group_flow:
                # Sample the original splines down to roughly four output pixels.
                samples = max(2, int(np.linalg.norm(np.diff(points,axis=0),axis=1).sum()/(4*ss)))
                arc = np.linspace(0,1,samples)
                path = np.column_stack([np.interp(arc,u,coordinate) for coordinate in points.T])/ss
                paths.append((path,arc))
            if traces is not None and offset == 0:
                traces.append(points/ss)
            if report is not None:
                report[-1]['trajectoryHashes'].append(hashlib.sha256(points.tobytes()).hexdigest())
            widths = config['widths']
            role_width = widths['primary'] if offset == 0 else (widths['accent'] if offset == 1 else rng.uniform(*widths['secondary']))
            width_range = config.get('widthModulation', [.78, 1.0])
            width_profile = width_range[0]+(width_range[1]-width_range[0])*np.cos((u-.39)*np.pi)**2
            role_width *= group.get('widthGain', 1)
            if fidelity and group.get('taper'):
                width_profile *= smooth_profile(u,group['taper'])
            width_px = role_width * scale * ss * width_profile
            if report is not None:
                report[-1]['roleWidthsPx'].append(round(float(role_width*scale), 3))
            role_names = group.get('strandRoles', {})
            role = pipeline57.get('roles', {}).get(role_names.get(str(offset), role_names.get('default')), {})
            strand = {**role, **group.get('strandOptics', {}).get(str(offset), {})}
            highlight_width = strand.get('highlightWidth', optics['highlightWidth'] if optics else 0)
            width_px *= strand.get('bodyWidthGain', 1)
            if strand.get('widthProfile'):
                width_px *= smooth_profile(u,strand['widthProfile'])
            support = 0
            if independent:
                taper = group.get('highlightTaper') if fidelity else None
                maximum_taper = max(value for _, value in taper) if taper else 1
                support = highlight_width*maximum_taper*scale*ss/2+.5
            profiles = group.get('analyticBloom')
            if profiles:
                # Analytic envelopes are tied to the actual strand centreline.
                for name, profile in profiles.items():
                    if name not in analytic:
                        analytic[name] = np.zeros_like(core)
                    analytic_bloom(analytic[name], points, size, group, profile, scale, ss)
            result = field(points, width_px/2, u, size, center_distance=bool(optics), support=support)
            if result is None:
                continue
            distance, position, bounds = result[:3]
            active = distance < .5
            if pipeline.get('crystalProfiles'):
                active |= np.isfinite(distance) & (result[3] < (support or optics['highlightWidth']*1.1*scale*ss/2+.5))
            distance, position = distance[active], position[active]
            edge = np.clip(.5-distance, 0, 1)
            light = np.exp(-((position-group['focus'])/group.get('focusWidth', .15))**2)
            reveal = smoothstep((position-group['reveal'][0])/(group['reveal'][1]-group['reveal'][0]))
            end = 1-(1-group['endOpacity'])*smoothstep((position-.44)/.56)
            if group.get('endFade'):
                fade = group['endFade']
                end *= 1-smoothstep((position-fade)/(1-fade))
            strength = reveal*end*(.84+.16*light if offset==0 else .44+.25*light)
            chroma_position = position
            if optics:
                shift = rng.uniform(-optics['gradientShift'], optics['gradientShift'])
                shift *= group.get('gradientShiftScale',1)
                chroma_position = np.clip(position + shift + offset*.028*np.sin(np.pi*position),0,1)
                focus = group['focus'] + rng.uniform(-.045,.045)
                light = np.exp(-((position-focus)/group['focusWidth'])**2)
                strength = reveal*end*(.84+.16*light if offset==0 else .44+.25*light)
            color = np.stack([np.interp(chroma_position, stops, p) for p in palette.T], axis=-1).astype(np.float32)
            luminance = color @ np.array([.2126,.7152,.0722], dtype=np.float32)
            if config.get('preservePalette'):
                saturation=config['saturation']
                if group.get('variableDensity'):
                    saturation*=smooth_profile(position,group['variableDensity']['saturation'])[...,None]
                color=np.maximum(0,luminance[...,None]+(color-luminance[...,None])*saturation)
                color/=np.maximum(1,color.max(axis=-1,keepdims=True))
            else:
                color=np.clip(luminance[...,None]+(color-luminance[...,None])*config['saturation'],0,1)
            crystal = np.clip(.32-distance,0,1)*light*(config.get('crystalGain', .28) if offset==0 else config.get('crystalGain', .28)*(.06/.28))
            signal = edge*strength
            if fidelity:
                opacity = group.get('opacity')
                if opacity:
                    shift_u = np.clip(position + .025*np.sin(offset*1.41)*np.sin(np.pi*position),0,1)
                    envelope = smooth_profile(shift_u,opacity)
                    signal *= envelope
                if group.get('bloomEnvelope'):
                    light *= smooth_profile(position,group['bloomEnvelope'])
            depth = group.get('coreGain', 1)
            if depth != 1:
                signal *= depth
            if optics:
                radial = result[3][active]
                half_highlight = highlight_width*scale*ss/2
                if fidelity and group.get('highlightTaper'):
                    half_highlight *= smooth_profile(position,group['highlightTaper'])
                crystal_profile = smoothstep(half_highlight+.5-radial)
                if independent:
                    focus_light = np.exp(-((position-focus)/group['focusWidth'])**2)
                    highlight_light = .30+.70*focus_light
                    role_gain = 1/(1+.12*abs(offset))
                    if group.get('family') == 'background':
                        role_gain *= independent['backgroundGain']
                    role_gain *= group.get('strandHighlightGains', {}).get(str(offset), 1)
                    crystal = crystal_profile*highlight_light*optics['highlightGain']*role_gain
                else:
                    crystal = crystal_profile*light*optics['highlightGain']/(1+abs(offset))
                signal *= .68+.32*np.exp(-(radial/max(1,role_width*scale*ss*.44))**2)
            opacity_gain = strand.get('opacity', 1)
            signal *= opacity_gain*strand.get('coreGain', 1)
            crystal *= opacity_gain*strand.get('highlightGain', 1)
            if strand.get('radianceProfile'):
                radiance = smooth_profile(position,strand['radianceProfile'])
                signal *= radiance
                crystal *= radiance
            if strand.get('highlightProfile'):
                crystal *= smooth_profile(position,strand['highlightProfile'])
            tile = np.zeros((*active.shape, 3), dtype=np.float32)
            density=group.get('variableDensity')
            if density:
                signal*=smooth_profile(position,density['intensity'])
                crystal*=smooth_profile(position,density['crystal'])
            if spectral:
                tile[active]=color*signal[...,None]*config['coreOpacity']
                deposit(core_target,tile,bounds,ss)
                profiles=pipeline.get('crystalProfiles')
                if profiles:
                    if group.get('crystalPalette'):
                        crystal_tint=spectral_gradient(group['crystalPalette'],chroma_position)
                    else:
                        crystal_tint=linear(np.array(list(bytes.fromhex(profiles[family].lstrip('#'))))/255)
                    mix = strand.get('crystalTintMix', pipeline57.get('crystalTintMix', .62))
                    crystal_color=(1-mix)*color+mix*crystal_tint
                    intensity=crystal*strength*depth
                    if fidelity and group.get('opacity'):
                        intensity*=envelope
                    if density:
                        intensity*=smooth_profile(position,density['intensity'])
                    tile[active]=crystal_color*intensity[...,None]*spectral['crystalGain']
                else:
                    tile[active]=np.array([.78,.91,1],dtype=np.float32)*(crystal*signal)[...,None]*spectral['crystalGain']
                deposit(crystals,tile,bounds,ss)
            else:
                tile[active]=(color*signal[...,None]+(1-color)*(crystal*signal)[...,None])*config['coreOpacity']
                deposit(core_target,tile,bounds,ss)
            bloom_feed = config.get('bloomFeed', [.56, .44])
            glow_color = color
            glow_palette = pipeline57.get('glowProfiles', {}).get(group.get('family'))
            if glow_palette:
                tint = linear(np.array(list(bytes.fromhex(glow_palette.lstrip('#'))))/255)
                glow_color = .78*color+.22*tint
            near_palette = group.get('nearPalette')
            if near_palette:
                glow_color = spectral_gradient(near_palette,chroma_position,stops)
            glow_feed = signal*(bloom_feed[0]+bloom_feed[1]*light)*group.get('glowGain',1)*strand.get('glowGain',1)
            tile[active] = glow_color*glow_feed[...,None]
            if density:
                halo_density = smooth_profile(position,density['halo'])[...,None]
                tile[active] *= halo_density
            near_profile = strand.get('glowProfile')
            deposit(luminous_target, tile, bounds, ss)
            if atmosphere is not None:
                air_palette = group.get('atmosphericPalette')
                if air_palette:
                    air_color = spectral_gradient(air_palette,chroma_position,stops)
                    tile[active] = air_color*glow_feed[...,None]
                    if density:
                        tile[active] *= halo_density
                tile[active] *= (light**1.5*group.get('atmosphereGain',1))[...,None]
                deposit(atmosphere, tile, bounds, ss)
            if near_profile and spectral:
                # Local leading-strand gain belongs to the existing near pass only.
                if family not in near_adjustments:
                    near_adjustments[family] = np.zeros_like(core)
                tile[active] = glow_color*glow_feed[...,None]
                if density:
                    tile[active] *= halo_density
                tile[active] *= (smooth_profile(position,near_profile)-1)[...,None]
                deposit(near_adjustments[family],tile,bounds,ss)
            del tile, result, active
        if len(paths)>1:
            flow_group(flow,paths,group,{**flow_options,**group_flow},scale)
    if spectral:
        all_cores=list(families.values())
        treatment=pipeline.get('familyMix','dominant')
        if treatment=='weighted':
            core=soft_mix_families(all_cores)
        elif treatment=='additive':
            core=np.add.reduce(all_cores)
        else:
            core=mix_families(all_cores,spectral['separation'])
        if diagnostics is not None and pipeline.get('compareMix'):
            diagnostics['mix-dominant']=mix_families(all_cores,spectral['separation'])
            diagnostics['mix-additive']=np.add.reduce(all_cores)
            diagnostics['mix-weighted']=soft_mix_families(all_cores)
        luminous=mix_families(list(bloom_families.values()),spectral['separation'])
        near_mix = pipeline55.get('nearFamilyBlend', 0)
        if near_mix or near_adjustments:
            near_fields = [values+near_adjustments[key] if key in near_adjustments else values
                           for key,values in bloom_families.items()]
            near_base = mix_families(near_fields,spectral['separation']) if near_adjustments else luminous
            near_signal = (1-near_mix)*near_base+near_mix*soft_mix_families(near_fields)
            del near_fields, near_base
        del all_cores, families, bloom_families, core_target, luminous_target
    bloom = np.zeros_like(core)
    passes = [np.zeros_like(core) for _ in config['bloom']] if spectral and (pipeline.get('lateMix') or pipeline55.get('lateMix') or diagnostics is not None) else None
    for channel in range(3):
        signal = luminous[...,channel]
        if config.get('floatBloom'):
            for index, (radius, gain) in enumerate(config['bloom']):
                source = atmosphere[...,channel] if atmosphere is not None and index == len(config['bloom'])-1 else signal
                if index == 0 and (pipeline55.get('nearFamilyBlend') or near_adjustments):
                    source = near_signal[...,channel]
                contribution=float_bloom(source, radius*scale)*gain
                bloom[...,channel] += contribution
                if passes is not None:
                    passes[index][...,channel]=contribution
        else:
            source = Image.fromarray(np.uint8(np.clip(signal, 0, 1)*255+.5))
            for radius, gain in config['bloom']:
                bloom[...,channel] += np.asarray(source.filter(ImageFilter.GaussianBlur(radius*scale)),dtype=np.float32)*(gain/255)
    if spectral:
        cx,cy,sx,sy,gain=spectral['intersection']
        x,y=np.meshgrid(np.linspace(0,1,width,dtype=np.float32),np.linspace(0,1,height,dtype=np.float32))
        attenuation=1-gain*np.exp(-.5*((x-cx)/sx)**2-.5*((y-cy)/sy)**2)
        gain_field=attenuation[...,None]*spectral.get('haloGain',1)
        bloom*=gain_field
        if fabric is not None:
            bloom+=fabric
        if passes is not None:
            near,halo,air=passes
            near*=gain_field
            halo*=gain_field
            air*=gain_field
            if 'near' in analytic:
                near += analytic['near']
            if 'air' in analytic:
                air += analytic['air']
        uncompressed=core+bloom+crystals
        if pipeline55.get('nearFamilyBlend'):
            uncompressed=core+near+halo+air+crystals+(fabric if fabric is not None else 0)
        if pipeline57.get('optical'):
            if flow is not None:
                flow = soft_ceiling(flow,flow_options['knee'],flow_options['ceiling'])
                scattering = flow_scatter(flow,flow_options['scatterRadius']*scale,flow_options['scatterGain'])
            else:
                scattering = None
            energy=compose_optical57(core, crystals, (near,halo,air,fabric), pipeline57['optical'],
                                     groups=(flow,scattering))
        elif pipeline55.get('lateMix'):
            energy=late_optical_composite_v55(core,crystals,near,halo,air,fabric if fabric is not None else 0,pipeline55['lateMix'])
        elif pipeline.get('lateMix'):
            energy=late_optical_composite(core,crystals,near,halo,air,fabric if fabric is not None else 0,pipeline['lateMix'])
        else:
            energy=compress_light(uncompressed,spectral['energyKnee'])
        if diagnostics is not None:
            diagnostics.update(chromatic_core=core,crystal_highlight=crystals,near_bloom=near,
                               chromatic_halo=halo,atmospheric_light=air,light_envelope=fabric,
                               before_tone=uncompressed,after_tone=energy)
            if flow is not None:
                diagnostics.update(inter_strand_field=flow,group_scattering=scattering)
                diagnostics['before_tone'] = uncompressed+flow+scattering
            if analytic:
                diagnostics.update({f'analytic_{name}':layer for name,layer in analytic.items()})
        return energy if return_energy else encode_layer(energy)
    # Optical energy accumulates in linear RGB and rolls off near its ceiling.
    if fidelity:
        peak = core.max(axis=-1,keepdims=True)
        knee = fidelity.get("energyKnee",.68)
        compressed = knee+(1-knee)*(-np.expm1(-np.maximum(0,peak-knee)/(1-knee)))
        core *= np.where(peak>knee,compressed/np.maximum(peak,1e-8),1)
    core = np.clip(core,0,1)
    energy = core+(1-core)*(-np.expm1(-bloom))
    if return_energy:
        return energy
    return encode_layer(energy)


def compose_optical57(core, crystal, layers, settings, level=4, groups=()):
    """Shared optical compositor for production and isolated layer tests."""
    body = core*settings['body']
    if level:
        glow = np.zeros_like(core)
        for layer, gain in zip(layers[:level], settings['layers'][:level]):
            if layer is not None:
                glow += layer*gain
        for layer in groups:
            if layer is not None:
                glow += layer
        body += compress_light(glow, .42)
    body = soft_ceiling(body,.29,.70)
    return compress_light(body+crystal,.86)


def encode_layer(energy, noise=None):
    alpha = energy.max(axis=-1, keepdims=True)
    straight = np.divide(energy,alpha,out=np.zeros_like(energy),where=alpha>0)
    pixels = np.concatenate((srgb(straight),alpha),axis=-1).clip(0,1)*255+.5
    if noise is not None:
        pixels += noise
    return Image.fromarray(np.uint8(pixels.clip(0,255)))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    parser.add_argument('--config', type=Path, default=Path(__file__).with_name('optical-v4.json'))
    parser.add_argument('--size', type=int, nargs=2, default=(3840,2160))
    parser.add_argument('--mask', type=Path, help='Grayscale visibility mask, where white reveals light')
    args = parser.parse_args()
    settings = json.loads(args.config.read_text(encoding='utf-8-sig'))
    if min(args.size)<1 or settings['supersampling'] not in (2,3,4):
        parser.error('Use a positive size and a supersampling factor of 2, 3 or 4')
    image = render(settings,*args.size)
    if args.mask:
        from PIL import ImageChops
        with Image.open(args.mask) as mask:
            image.putalpha(ImageChops.multiply(image.getchannel('A'),mask.convert('L').resize(image.size,LANCZOS)))
    args.output.parent.mkdir(exist_ok=True,parents=True)
    image.save(args.output)


if __name__ == '__main__':
    main()
