"""Account ribbons around the demo, authentication, features and footer."""
import sys
import connected as optics

scenes = {
    'crest': (300, False, 'reverse', [
        (-200,340,36), (14,230,54), (164,101,32), (482,47,19),
        (934,111,46), (1230,86,24), (1480,193,52), (1610,326,23)
    ]),
    'sweep': (315, False, 'forward', [
        (-235,16,24), (5,80,54), (272,240,41), (720,261,15),
        (1065,192,60), (1380,77,32), (1610,-120,16)
    ]),
    'signup': (490, True, 'forward', [
        (-180,78,35), (70,190,20), (387,400,41), (720,363,23),
        (1040,108,52), (1250,66,21), (1470,180,40), (1630,310,25)
    ]),
    'entry': (400, True, 'reverse', [
        (-190,347,25), (39,303,23), (354,131,43), (775,76,15),
        (1130,230,27), (1444,276,51), (1690,166,32)
    ]),
    'tour': (475, True, 'forward', [
        (-220,155,30), (32,302,43), (313,407,21), (681,301,52),
        (1035,78,32), (1266,57,15), (1435,120,31), (1645,318,57)
    ]),
    'base': (325, False, 'reverse', [
        (-200,250,42), (73,105,24), (209,74,16), (496,166,40),
        (887,262,19), (1150,211,27), (1470,65,56), (1690,110,21)
    ]),
}
if __name__ == '__main__':
    optics.output = optics.root / '.local/account-filaments'
    optics.output.mkdir(parents=True, exist_ok=True)
    optics.width = 2560
    for name in sys.argv[1:] or scenes:
        height, light, direction, points = scenes[name]
        master = optics.render(name, height, optics.flow(points), palette_direction=direction)
        optics.export(name, master, light, mobile_height=round(height*1200/1440),
                      product_quality=True, destination=optics.root/'src/assets/account-filaments')


