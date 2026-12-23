"""Offline geographical selection using IANA zone.tab and ISO country names."""
import math
import re
from pathlib import Path
from dataclasses import dataclass

@dataclass(frozen=True)
class City:
    country: str
    latitude: float
    longitude: float
    zone: str

def angle(value, digits):
    if not re.fullmatch(r"[+-]\d{%d,%d}" % (digits+2, digits+4), value) or len(value) not in (digits+3, digits+5):
        raise ValueError("Invalid ISO 6709 angle")
    parts = value[1:]
    degree = int(parts[:digits])
    minute = int(parts[digits:digits+2])
    second = int(parts[digits+2:] or 0)
    if minute >= 60 or second >= 60:
        raise ValueError("Invalid ISO 6709 minutes")
    return (-1 if value[0] == "-" else 1) * (degree + minute/60 + second/3600)

def cities(path=Path("/usr/share/zoneinfo/zone.tab")):
    result = []
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.startswith("#") or not line.strip():
            continue
        country, coords, zone, *_ = line.split("\t")
        a, b = re.findall(r"[+-]\d+", coords)
        result.append(City(country, angle(a, 2), angle(b, 3), zone))
    return result

def countries(path=Path("/usr/share/zoneinfo/iso3166.tab")):
    return dict(line.split("\t", 1) for line in path.read_text(encoding="utf-8").splitlines()
                if line.strip() and not line.startswith("#"))

def project(lat, lon, width, height):
    return ((lon+180)/360*width, (90-lat)/180*height)

def nearest(points, x, y, width, height, radius=18):
    if width <= 0 or height <= 0:
        return None
    def distance(city):
        px, py = project(city.latitude, city.longitude, width, height)
        dx = min(abs(px-x), abs(px-x+width), abs(px-x-width))
        return math.hypot(dx, py-y)
    best = min(points, key=distance, default=None)
    return best if best is not None and distance(best) <= radius else None

# Original schematic silhouettes (longitude, latitude), not territorial borders.
LAND = (
    ((-168,66),(-150,72),(-130,70),(-101,80),(-80,74),(-61,60),(-56,49),(-68,45),(-80,26),(-97,18),(-87,15),(-82,9),(-78,9),(-83,20),(-103,24),(-117,31),(-125,49),(-145,59)),
    ((-81,12),(-61,9),(-48,0),(-35,-8),(-40,-20),(-53,-32),(-66,-55),(-74,-49),(-76,-20),(-81,-4)),
    ((-73,60),(-56,83),(-22,81),(-18,70),(-43,59)),
    ((-11,36),(-10,44),(-2,51),(8,55),(15,70),(30,70),(40,60),(30,42),(20,38),(11,44),(3,43)),
    ((-17,35),(7,37),(31,31),(42,12),(51,11),(42,-10),(32,-30),(18,-35),(10,-23),(-3,4),(-16,14)),
    ((30,70),(70,75),(105,77),(143,71),(179,66),(168,52),(145,48),(142,36),(125,22),(108,10),(102,2),(96,9),(89,22),(78,8),(68,24),(55,26),(44,12),(35,30),(30,42)),
    ((95,7),(106,4),(118,0),(132,-6),(141,-9),(124,-10),(111,-7),(99,-3)),
    ((112,-11),(137,-11),(153,-25),(145,-39),(121,-34),(113,-24)),
    ((166,-34),(177,-39),(172,-47),(165,-46)), ((47,-13),(51,-18),(47,-26),(44,-21)),
    ((-180,-70),(-120,-72),(-60,-65),(0,-70),(60,-66),(120,-72),(180,-70),(180,-90),(-180,-90)),
    ((-180,65),(-168,66),(-161,57),(-180,54)), ((130,33),(143,45),(146,42),(136,31)),
    ((-8,50),(-6,59),(1,57),(2,51)),
)

def world():
    import json
    here=Path(__file__).with_name("world-countries.json")
    path=here if here.exists() else Path("/usr/share/elvora/installer/world-countries.json")
    return json.loads(path.read_text(encoding="utf-8"))

def country_at(countries, lat, lon):
    for country in countries:
        for poly in country["polygons"]:
            inside=False
            for i,(x,y) in enumerate(poly):
                a,b=poly[i-1]
                if (y>lat)!=(b>lat) and lon < (a-x)*(lat-y)/(b-y)+x:
                    inside=not inside
            if inside:return country["code"]
    return None
