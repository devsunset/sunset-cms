#!/usr/bin/env python3
"""Convert Gradle `dependencies` output to a CycloneDX SBOM (JSON).
Usage: generate-sbom.py <dependencies.txt> <out.cdx.json>"""
import json, pathlib, re, sys

def main() -> None:
    src, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
    components = {}
    pattern = re.compile(r'([A-Za-z0-9_.\-]+):([A-Za-z0-9_.\-]+):([A-Za-z0-9_.\-+]+)')
    for line in src.read_text(errors="ignore").splitlines():
        for group, name, version in pattern.findall(line):
            if group.startswith("project") or name in ("unspecified",):
                continue
            key = f"{group}:{name}:{version}"
            components[key] = {
                "type": "library",
                "name": name,
                "group": group,
                "version": version,
                "purl": f"pkg:maven/{group}/{name}@{version}",
            }
    doc = {
        "bomFormat": "CycloneDX",
        "specVersion": "1.5",
        "version": 1,
        "metadata": {"component": {"type": "application", "name": "sunset-cms-backend"}},
        "components": sorted(components.values(), key=lambda c: (c["group"], c["name"], c["version"])),
    }
    out.write_text(json.dumps(doc, indent=2) + "\n")
    print(f"wrote {out} ({len(components)} components)")

if __name__ == "__main__":
    main()
