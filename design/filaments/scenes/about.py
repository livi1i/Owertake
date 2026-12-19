"""About page ribbons in 1440-unit coordinates, with colour following each path."""
import sys
import connected as optics

# Band height, light surface, palette direction, control points with strand spread.
scenes = {
    'hero': (740, False, 'forward', [
        (-280,290,64), (-30,421,41), (335,559,17), (656,494,35),
        (849,304,16), (977,87,31), (1241,39,22), (1485,181,41), (1723,505,60)
    ]),
    'intro': (500, True, 'reverse', [
        (-260,213,50), (-46,321,38), (293,444,15), (585,379,26),
        (823,175,18), (1109,80,35), (1460,265,14), (1669,119,41)
    ]),
    'skills': (190, True, 'forward', [
        (-200,19,44), (0,61,23), (361,149,18), (619,96,10),
        (856,50,21), (1260,99,15), (1418,128,24), (1625,45,43)
    ]),
    'principles': (620, False, 'reverse', [
        (-320,21,52), (-51,100,29), (312,204,13), (489,496,25),
        (600,593,18), (958,497,38), (1235,246,15), (1506,102,40), (1740,19,64)
    ]),
    'terms': (760, True, 'forward', [
        (-391,583,70), (-134,733,46), (188,714,31), (521,423,14),
        (750,105,24), (914,191,19), (1108,440,31), (1363,454,18), (1648,307,52)
    ]),
    'meet': (520, False, 'reverse', [
        (220,-138,46), (432,-19,27), (696,92,16), (791,196,23),
        (888,412,13), (1218,450,28), (1481,261,38), (1705,206,62)
    ]),
    'orbit': (490, False, 'reverse', [
        (-281,22,44), (-45,112,22), (314,111,12), (570,249,20),
        (799,443,32), (1208,414,16), (1500,207,42), (1660,18,59)
    ]),
    'contact': (650, False, 'reverse', [
        (-276,265,54), (-66,61,23), (347,1,16), (580,159,27),
        (678,458,15), (879,581,33), (1210,637,18), (1459,548,30), (1630,303,57)
    ]),
    'footer': (330, False, 'forward', [
        (-297,-37,58), (-35,55,34), (172,245,18), (545,288,29),
        (868,147,11), (1204,62,18), (1456,189,33), (1684,310,47)
    ]),
}

if __name__ == '__main__':
    optics.output = optics.root / '.local/about-filaments'
    optics.output.mkdir(parents=True, exist_ok=True)
    optics.width = 2560
    for name in sys.argv[1:] or scenes:
        height, light, direction, points = scenes[name]
        master = optics.render(name, height, optics.flow(points), palette_direction=direction)
        optics.export(name, master, light, mobile_height=round(height*1200/1440),
                      product_quality=True, destination=optics.root/'src/assets/about-filaments')
