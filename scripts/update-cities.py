"""Generate the city search index from official GeoNames downloads (CC BY 4.0)."""

import csv
import io
import json
import sys
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

BASE = "https://download.geonames.org/export/dump/"
OUTPUT = Path(__file__).resolve().parents[1] / "public" / "cities.json"


def download(name):
    with urlopen(BASE + name, timeout=30) as response:
        return response.read()


def main():
    countries = {
        row[0]: row[4]
        for row in csv.reader(io.StringIO(download("countryInfo.txt").decode("utf-8")), delimiter="\t", quoting=csv.QUOTE_NONE)
        if row and not row[0].startswith("#")
    }
    regions = {
        row[0]: row[1]
        for row in csv.reader(io.StringIO(download("admin1CodesASCII.txt").decode("utf-8")), delimiter="\t", quoting=csv.QUOTE_NONE)
        if row
    }
    cities = []
    with ZipFile(io.BytesIO(download("cities5000.zip"))) as archive:
        with archive.open("cities5000.txt") as source:
            for row in csv.reader(io.TextIOWrapper(source, encoding="utf-8"), delimiter="\t", quoting=csv.QUOTE_NONE):
                if not row[17]:
                    continue
                country = countries.get(row[8], row[8])
                region = regions.get(f"{row[8]}.{row[10]}", "")
                cities.append([
                    int(row[0]), row[1], region, country,
                    round(float(row[4]), 4), round(float(row[5]), 4), row[17],
                    row[2] if row[2] != row[1] else "",
                    int(row[14] or 0),
                ])
    cities.sort(key=lambda city: (-city[-1], city[1], city[0]))
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT.open("w", encoding="utf-8") as destination:
        json.dump([city[:-1] for city in cities], destination, ensure_ascii=False, separators=(",", ":"))
        destination.write("\n")
    print(f"Saved {len(cities):,} cities to {OUTPUT.relative_to(OUTPUT.parents[1])}", file=sys.stderr)


if __name__ == "__main__":
    main()
