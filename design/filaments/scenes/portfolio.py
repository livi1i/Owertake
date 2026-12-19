"""Portfolio light bands. Heights are relative to 1440px width, independent of content height."""
import sys
import connected as optics

# Canvas height, light background, gradient direction, (x, y, fan radius).
scenes = {
    'intro': (720, False, 'reverse', [
        (-320,115,72), (-35,254,51), (277,471,19), (641,537,40),
        (939,422,21), (1154,99,35), (1423,63,15), (1720,258,64)
    ]),
    'gallery': (480, True, 'forward', [
        (-281,9,65), (-66,36,33), (75,227,22), (387,357,34),
        (827,181,17), (1191,62,28), (1435,170,23), (1627,439,58)
    ]),
    'gallery-base': (210, True, 'reverse', [
        (-280,18,42), (-16,38,26), (316,144,14), (621,106,11),
        (991,66,21), (1195,151,15), (1506,63,29), (1710,-15,38)
    ]),
    'next-title': (380, False, 'reverse', [
        (-260,320,63), (-28,281,41), (180,130,26), (481,73,17),
        (859,209,38), (1160,182,14), (1325,57,9), (1470,-96,5)
    ]),
    'home-title': (260, True, 'forward', [
        (-50,149,9), (167,207,18), (437,171,33), (789,49,15),
        (1037,67,26), (1295,169,19), (1508,101,6)
    ]),
    'process': (360, True, 'reverse', [
        (-298,223,52), (-15,182,32), (312,91,16), (737,252,31),
        (1086,243,14), (1375,94,34), (1725,112,54)
    ]),
    'next': (500, False, 'forward', [
        (261,466,5), (442,455,14), (749,381,36), (871,83,14),
        (1154,47,24), (1410,329,40), (1732,300,65)
    ]),
    'contact': (620, False, 'reverse', [
        (-305,271,51), (-59,418,23), (280,608,31), (568,539,17),
        (726,262,34), (840,46,16), (1083,7,24), (1301,184,39)
    ]),
    'footer': (280, False, 'forward', [
        (-239,21,49), (25,92,28), (284,204,11), (648,153,23),
        (1050,187,13), (1356,136,28), (1656,-10,38)
    ]),
}

if __name__ == '__main__':
    optics.output = optics.root / '.local/portfolio-filaments'
    optics.output.mkdir(parents=True, exist_ok=True)
    optics.width = 2560
    for name in sys.argv[1:] or scenes:
        height, light, direction, points = scenes[name]
        master = optics.render(name, height, optics.flow(points), palette_direction=direction)
        optics.export(name, master, light, mobile_height=round(height*1200/1440),
                      product_quality=True, destination=optics.root/'src/assets/portfolio-filaments')
