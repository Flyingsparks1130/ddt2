"""Read a Helper export into a fresh staging directory before updating the site."""
import argparse
import json
from pathlib import Path
import re
import subprocess
import tempfile
import zipfile
from tournament_engine import normalize_race, read_json, TournamentError


def save_replays(staging, companion):
    incoming = read_json(staging / "approved-results.json")
    match = incoming["series"]["matches"][0]
    package = read_json(companion / "approved-results.json")
    published_match = next(m for m in package["series"]["matches"] if m["id"] == match["id"])
    disqualifications = published_match.get("disqualifications", {})
    folder = companion / "replays" / match["siteMatchId"]
    for result in package["results"]:
        if result["match"]["id"] != match["id"]:
            continue
        number = result["heat"]["number"]
        raw = read_json(staging / "races" / f"race-{number}.json")
        if not raw.get("simDataBase64"):
            continue
        try:
            race = normalize_race(raw)
        except TournamentError as error:
            print(f"Race {number}: finishing order available without replay ({error})")
            continue
        if race["replay"]["status"] != "ready":
            continue
        approved = {str(row["index"]): row for row in result["rows"]}
        for runner in race["results"]:
            row = approved[runner["entry_id"]]
            runner.update(owner=row["playerName"], team_id=row["teamId"], points=row["points"])
            if row["playerId"] in disqualifications:
                runner.update(eligible=False, disqualified_entry=disqualifications[row["playerId"]])
            runner.pop("capture_trainer", None)
        race.update(scoring_verified=True, match_name=match["name"], track_name=result["track"].get("name"))
        folder.mkdir(parents=True, exist_ok=True)
        target = folder / f"race-{number}-{result['fingerprint']}.json"
        temp = target.with_suffix(".tmp")
        temp.write_text(json.dumps(race, separators=(",", ":"), allow_nan=False), encoding="utf-8")
        temp.replace(target)


def import_zip(filename):
    folder = Path("imports").resolve()
    source = (folder / filename).resolve()
    if source.parent != folder or filename != source.name or source.suffix.lower() != ".zip":
        raise ValueError("Choose a ZIP filename from imports/")
    with tempfile.TemporaryDirectory() as temporary, zipfile.ZipFile(source) as archive:
        staging = Path(temporary)
        names = archive.namelist()
        if len(set(names)) != len(names) or "approved-results.json" not in names:
            raise ValueError("Expected exactly one approved-results.json")
        (staging / "races").mkdir()
        for entry in archive.infolist():
            if entry.filename == "approved-results.json":
                limit = 10_000_000
            elif re.fullmatch(r"races/race-[1-7]\.json", entry.filename):
                limit = 16 * 1024 * 1024
            else:
                raise ValueError(f"Unexpected ZIP entry: {entry.filename}")
            if entry.file_size > limit:
                raise ValueError(f"Oversize ZIP entry: {entry.filename}")
            (staging / entry.filename).write_bytes(archive.read(entry))
        subprocess.run(["node", "scripts/import_match.cjs", str(staging / "approved-results.json")], check=True)
        save_replays(staging, Path("data/companion"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("filename")
    import_zip(parser.parse_args().filename)
