"""Each stage chooses one look. The values themselves live in FilmLook.h."""
HALL, BATH, WORKS, CAVE, NIGHT, DAY = range(6)
GROUPS = {
    HALL: (0, 4, 5, 36, 94, 115, 188),
    BATH: (7, 27, 37, 48),
    WORKS: (1, 2, 3, 35, 54, 74, 109),
    CAVE: (6, 8, 23, 34),
    DAY: (11, 46, 93, 63),
    NIGHT: (9, 10, 69, 97),
}
SLOTS={f"L{number:03d}":slot for slot,levels in GROUPS.items() for number in levels}
# minimum, maximum perceptual roughness, normal strength, world-scale stain (cm)
SURFACES={
    "LimeStucco":(.79,.91,.52,638), "PoolPlaster":(.75,.88,.56,741),
    "FountainWalk":(.31,.59,.59,684), "StormRunoff":(.25,.52,.53,589),
    "MossLawn":(.76,.89,.68,660), "RingCurb":(.4,.65,.66,730),
    "NursesTile":(.28,.56,.47,534), "MapleDrum":(.35,.60,.52,522),
    "QuayOak": (.38,.65,.66,512), "WakeOak": (.75,.91,.74,695),
    "SilverRail": (.39,.61,.53,503), "MossBeam": (.77,.92,.65,514),
    "SeatOak": (.33,.59,.52,555), "HoneyOak": (.36,.61,.61,474),
    "Snowprint": (.75,.92,.71,516), "Firn": (.79,.92,.51,766),
    "Basalt": (.75,.90,.75,628), "Ice": (.27,.58,.59,521),
    "LeeSand": (.76,.92,.63,689), "Gravel": (.76,.89,.67,534), "SandRock": (.77,.91,.72,764),
    "Dune": (.78,.92,.65,613), "Drift": (.75,.91,.71,528),
    "TerminalTile": (.25,.54,.33,713), "Apron": (.76,.90,.53,850),
    "Brocade": (.77,.89,.48,510), "Pile": (.81,.92,.58,504),
    "Linoleum": (.29,.59,.38,756), "Chalk": (.77,.91,.44,634),
    "WainscotTile": (.28,.57,.49,571), "Acoustic": (.77,.90,.43,782),
    "SaltOak": (.34,.63,.65,515), "Tread": (.33,.65,.68,529), "Brine": (.76,.91,.66,456), "Flake": (.47,.65,.76,483),
    "StageOak": (.38,.64,.59,530),
    "Thatch": (.75,.89,.56,650), "Meadow": (.76,.91,.51,640), "Cobble": (.33,.62,.67,785), "Bank": (.75,.91,.53,712),
    "Track": (.35,.65,.68,694), "Canvas": (.79,.9,.32,650),
    "Hide": (.32,.64,.34,570), "Fault": (.29,.64,.74,528),
    "Shingle": (.32,.64,.61,775), "Verge": (.76,.92,.58,850), "Paper": (.78,.90,.23,735), "Felt": (.79,.92,.47,684), "Ceiling": (.78,.91,.38,820),
    "Poured": (.75,.9,.56,720), "Masonry": (.76,.91,.37,890),
    "CarbonPile": (.78,.92,.57,579), "SmokePaint": (.76,.89,.39,657),
    "Limewash": (.76,.91,.52,575), "Oxide": (.37,.65,.59,517),
    "WetArc": (.33,.65,.74,561), "DrainStone": (.25,.62,.67,480), "BlackSilt": (.27,.56,.52,528),
    "Sidewalk": (.35,.62,.71,665),
    "Trim": (.38,.65,.52,552), "Rail": (.28,.61,.47,630), "Shutter": (.32,.65,.51,741),
    "BayFloor": (.25,.65,.43,685), "Asphalt": (.28,.64,.57,830), "Tile": (.27,.58,.27,640),
}
