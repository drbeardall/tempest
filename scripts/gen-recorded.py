import json, os, sys
src, out = sys.argv[1], sys.argv[2]
names = {
 "CANBY_FORECAST": "open-meteo.forecast.canby.json",
 "CANBY_AIR": "open-meteo.air.canby.json",
 "CANBY_ALERTS": "nws.alerts.canby.json",
 "NEWPORT_ALERTS": "nws.alerts.newport.json",
 "NEWPORT_FORECAST": "open-meteo.forecast.newport.json",
 "NEWPORT_MARINE": "open-meteo.marine.newport.json",
 "SOUTH_BEACH_TIDES": "noaa-coops.tides.9435380.json",
}
parts = ["/**\n * GENERATED from fixtures/recorded/*.json by scripts/gen-recorded.py. Do not edit by hand.\n * Real provider responses recorded 2026-12-24T02:09Z (Dec 23, 6:09 PM PST).\n * Kept as a TypeScript module so web, Node tests and Metro all load it the same way.\n */\n"]
for const, fn in names.items():
    with open(os.path.join(src, fn), encoding="utf-8") as f:
        obj = json.load(f)
    parts.append(f"export const {const}: unknown = {json.dumps(obj, ensure_ascii=False, separators=(',', ':'))};\n")
with open(out, "w", encoding="utf-8") as f:
    f.write("\n".join(parts))
print(os.path.getsize(out))
