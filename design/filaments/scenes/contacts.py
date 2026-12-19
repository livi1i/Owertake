"""Contact page optical bands. Heights and fan radii use a 1440-unit width."""
import sys
import connected as optics

scenes = {
    'phone': (715, False, 'reverse', [
        (-320,245,65), (-70,344,39), (269,552,22), (572,510,37),
        (757,188,12), (914,61,24), (1247,56,19), (1490,303,46), (1680,385,57)
    ]),
    'channels': (305, True, 'forward', [
        (-310,14,55), (-12,83,27), (216,203,12), (569,146,26),
        (986,47,19), (1210,103,34), (1497,245,22), (1640,133,44)
    ]),
    'request': (575, False, 'forward', [
        (-268,95,52), (110,58,18), (433,15,29), (682,119,13),
        (766,379,31), (945,554,13), (1319,521,22), (1505,367,38), (1657,70,62)
    ]),
    'steps': (600, True, 'reverse', [
        (-280,365,45), (8,448,53), (319,515,74), (670,400,68),
        (992,102,47), (1260,56,60), (1454,169,74), (1671,343,39)
    ]),
    'heading': (285, True, 'reverse', [
        (-245,271,28), (86,180,41), (419,83,56), (717,169,44),
        (912,183,29), (1205,33,45), (1401,95,24), (1580,153,19)
    ]),
    'loop': (980, False, 'forward', [
        (-90,18,16), (198,60,44), (510,107,55), (642,296,29),
        (682,633,63), (836,836,44), (1093,880,29), (1325,912,48), (1575,846,22)
    ]),
    'meetings': (490, True, 'forward', [
        (-250,421,39), (137,465,17), (451,432,26), (717,148,13),
        (921,28,21), (1195,111,12), (1407,360,33), (1689,419,41)
    ]),
    'questions': (495, False, 'reverse', [
        (-220,397,41), (-26,151,29), (202,62,12), (403,167,26),
        (550,375,17), (822,448,27), (1210,317,13), (1444,197,36), (1671,226,63)
    ]),
    'footer': (280, False, 'forward', [
        (-220,56,43), (56,163,19), (418,189,12), (704,39,23),
        (966,146,14), (1204,233,27), (1487,104,15), (1747,25,42)
    ]),
}

if __name__ == '__main__':
    optics.output = optics.root / '.local/contacts-filaments'
    optics.output.mkdir(parents=True, exist_ok=True)
    optics.width = 2560
    for name in sys.argv[1:] or scenes:
        height, light, direction, points = scenes[name]
        master = optics.render(name, height, optics.flow(points), palette_direction=direction)
        optics.export(name, master, light, mobile_height=round(height*1200/1440),
                      product_quality=True, destination=optics.root/'src/assets/contacts-filaments')
