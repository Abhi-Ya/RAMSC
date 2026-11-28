#!/usr/bin/env python3
"""Build the PUBLIC member list for the About Us page.

The full member sheet (phones, emails, student IDs, Line IDs) must never be
committed. Export it from Google Sheets as CSV, keep it outside git (for
example in member_directory/_private/, which is gitignored), then run:

    python3 tools/build_member_directory.py "member_directory/_private/RAMSC26 Member Directory.csv"

It writes member_directory/members.csv with display fields only:
department, role, name, photo. The photo column is matched to the real file
in member_directory/EC26/ ignoring upper/lower case, because GitHub Pages is
case-sensitive. Members whose photo file can't be found are listed at the end.
"""
import csv, os, sys, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PHOTO_DIR = os.path.join(ROOT, "member_directory", "EC26")
OUT = os.path.join(ROOT, "member_directory", "members.csv")

def norm(s):
    return unicodedata.normalize("NFC", (s or "").replace("​", "")).strip()

def key(filename):
    base = os.path.splitext(filename.replace("\\", "/").split("/")[-1])[0]
    return norm(base).lower()

def main(src):
    photos = {}
    for f in os.listdir(PHOTO_DIR):
        if not f.startswith("."):
            photos.setdefault(key(f), norm(f))

    with open(src, encoding="utf-8-sig", newline="") as fh:
        rows = list(csv.reader(fh))
    head = [norm(h) for h in rows[0]]
    col = lambda name: head.index(name)
    i_dept, i_role = col("ฝ่าย"), col("ตำแหน่ง")
    i_en, i_th, i_pic = col("Name - Surname (English)"), col("ชื่อ - นามสกุล (ไทย)"), col("To picture")

    out, missing = [], []
    for r in rows[1:]:
        r = r + [""] * (len(head) - len(r))
        dept = norm(r[i_dept])
        name = " ".join(norm(r[i_en]).split()) or " ".join(norm(r[i_th]).split())
        if not dept or not name:
            continue
        pic = norm(r[i_pic])
        photo = photos.get(key(pic), "") if pic else ""
        if pic and not photo:
            missing.append(f"{dept}\t{name}\t{pic}")
        out.append([dept, " ".join(norm(r[i_role]).split()), name, photo])

    with open(OUT, "w", encoding="utf-8", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["department", "role", "name", "photo"])
        w.writerows(out)

    print(f"Wrote {len(out)} members to {os.path.relpath(OUT, ROOT)}")
    print(f"{sum(1 for m in out if m[3])} with a photo, {len(missing)} name a photo that isn't in EC26/:")
    for m in missing:
        print("  " + m)

if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
