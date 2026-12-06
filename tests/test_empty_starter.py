import json
import copy
from pathlib import Path
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from tournament_engine import ARCHIVE, TournamentError, build, load_setup


class UpcomingEventTests(unittest.TestCase):
    def test_no_previous_results_or_organizer_decisions(self):
        state = build(ROOT, write=False)
        index, control = state['index'], state['control']
        self.assertEqual(state['races'], {})
        self.assertIsNone(index['champion_id'])
        self.assertEqual(index['eliminated'], [])
        self.assertEqual(index['club_rosters'], index['team_rosters'])
        self.assertEqual([team['name'] for team in index['teams']],
                         ['Dominator', 'Dominare', 'Domineer', 'Dominium', 'Domimoon', 'Dominance', 'Domimommy', 'Dominacion', 'Dominant H', 'Dominate', 'Dominion', 'Dominante'])
        self.assertEqual(len(index['team_rosters']), 12)
        for team in index['teams']:
            roster = index['team_rosters'][team['id']]
            self.assertEqual(roster['source'], 'registration')
            self.assertEqual(len(roster['members']), 5)
            self.assertEqual(roster['members'], team['members'])
            self.assertNotIn('match_id', roster)
            self.assertNotIn('round', roster)
            for player in roster['members']:
                self.assertEqual(set(player), {'display_name'})
        self.assertEqual(control['revision'], 0)
        for key in ('decisions', 'race_overrides', 'roster', 'audit'):
            self.assertFalse(control[key], key)
        self.assertTrue(index['published'])
        self.assertEqual([r['name'] for r in index['rounds']], ['Round 1', 'Round 2 / Quarterfinals', 'Semifinals', 'Grand Final'])
        self.assertEqual([m['status'] for m in index['matches']], ['ready'] * 4 + ['awaiting_opponent'] * 7)
        self.assertEqual([[s.get('team') or s['winner_of'] for s in m['sources']] for m in index['matches']], [['dominate', 'dominare'], ['domimommy', 'dominion'], ['dominante', 'domimoon'], ['dominium', 'domineer'], ['dominance', 'r1-m1'], ['r1-m2', 'dominacion'], ['dominant-h', 'r1-m3'], ['r1-m4', 'dominator'], ['r2-m1', 'r2-m2'], ['r2-m3', 'r2-m4'], ['r3-m1', 'r3-m2']])
        self.assertEqual(index['prize']['count'], 6)
        tiebreakers = {'r1-m1': 'Hakodate 2000 m', 'r1-m2': 'Tokyo 2100 m · Dirt',
                       'r1-m3': 'Kyoto (Outer) 1400 m · Turf', 'r1-m4': 'Kyoto (Inner) 1400 m · Turf',
                       'r2-m1': 'Chukyo 1400 m · Turf · Left · Spring · Rainy · Soft',
                       'r2-m2': 'Nakayama (Inner) 2500 m · Turf · Right · Winter · Sunny · Firm',
                       'r2-m3': 'Chukyo 1800 m · Dirt · Left · Spring · Rainy · Heavy',
                       'r2-m4': 'Niigata (Outer) 2000 m · Turf · Left · Spring · Rainy · Heavy',
                       'r3-m1': 'Niigata (Inner) 1400 m · Turf · Left · Winter · Sunny · Firm',
                       'r3-m2': 'Kawasaki 1600 m · Dirt · Left · Winter · Sunny · Good',
                       'r4-m1': 'Sapporo 1200 m · Turf · Right · Summer · Sunny · Firm'}
        published_slots = json.loads((ROOT / 'data/companion/bracket-slots.json').read_bytes())
        for match in index['matches']:
            for key in ('winner_id', 'scores', 'reported_results', 'races', 'lineup', 'player_points'):
                self.assertFalse(match[key], (match['id'], key))
            if match['id'] in tiebreakers:
                draft = match['draft']
                self.assertEqual(draft['status'], 'locked')
                self.assertEqual(len(draft['final_tracks']), 6)
                self.assertTrue(draft['tiebreaker_track'].startswith(tiebreakers[match['id']]))
                if match['round'] in ('R3', 'R4'):
                    self.assertEqual(draft['tiebreaker_track'], tiebreakers[match['id']])
                    self.assertEqual(len(draft['uma_bans']), 2)
                    self.assertEqual(len(draft['roster']), 0)
                self.assertEqual(len(draft['track_vetoes']), 2)
                if match['round'] == 'R2':
                    self.assertEqual(draft['tiebreaker_track'], tiebreakers[match['id']])
                    if match['id'] == 'r2-m2':
                        self.assertEqual(draft['external_match_id'], 'UUCMPD')
                        seasons = ['Spring', 'Spring', 'Fall', 'Spring', 'Winter', 'Spring']
                        self.assertEqual([t.split(' · ')[3:] for t in draft['final_tracks']],
                                         [[season, 'Sunny', 'Firm'] for season in seasons])
                    for track in draft['final_tracks']:
                        course, surface, turn, season, weather, going = track.split(' · ')
                        self.assertIn(season, ('Spring', 'Summer', 'Fall', 'Winter'))
                        self.assertIn(weather, ('Sunny', 'Cloudy', 'Rainy', 'Snowy'))
                        self.assertIn(going, ('Firm', 'Good', 'Soft', 'Heavy'))
                if match['round'] in ('R2', 'R3', 'R4'):
                    vetoes = {v['track'] for v in draft['track_vetoes']}
                    picks = [v['track'] for v in draft['track_picks'] if v['track'] not in vetoes]
                    self.assertCountEqual(picks, [t.split(' · ')[0] for t in draft['final_tracks']])
                for team in published_slots[match['id']]:
                    self.assertEqual(sum(p['team_id'] == team for p in draft['uma_pre_bans']), 2)
                    self.assertEqual(sum(p['team_id'] == team for p in draft['uma_selections']), 6)
            else:
                self.assertFalse(match['draft'], match['id'])

    def test_historical_files_cannot_leak_into_public_build(self):
        source = ROOT / ARCHIVE
        self.assertEqual({p.relative_to(source).as_posix() for p in source.rglob('*') if p.is_file()},
                         {'tournament.json', 'control.json', 'R1/Dominate vs Dominare/match.json',
                          'R1/Dominate vs Dominare/draft.json', 'R1/Domimommy vs Dominion/match.json',
                          'R1/Domimommy vs Dominion/draft.json', 'R1/Dominante vs Domimoon/match.json',
                          'R1/Dominante vs Domimoon/draft.json', 'R1/Dominium vs Domineer/match.json',
                          'R1/Dominium vs Domineer/draft.json'} |
                         {f'R2/{pair}/{file}.json' for file in ('draft', 'match')
                          for pair in ('Dominate vs Dominance', 'Domimommy vs Dominacion',
                                       'Domimoon vs Dominant H', 'Dominator vs Domineer')} |
                         {f'R3/{pair}/{file}.json' for file in ('draft', 'match')
                          for pair in ('Dominance vs Dominacion', 'Dominator vs Dominant H')} |
                         {f'R4/Dominance vs Dominant H/{file}.json' for file in ('draft', 'match')})
        self.assertEqual(list((ROOT / 'data/tournament-races').glob('*.json')), [])
        for name in ('bracket.json', 'drafts.json', 'index.json', 'match_scores.json', 'standings.json'):
            self.assertFalse((ROOT / 'data' / name).exists(), name)
        self.assertFalse((ROOT / 'legacy').exists())
        self.assertFalse((ROOT / 'docs/history').exists())

    def test_awards_are_unrevealed_without_historical_rulings(self):
        config = json.loads((ROOT / 'config/awards.json').read_text())
        self.assertFalse(config['reveal'])
        self.assertFalse(config['disqualifications'])
        self.assertEqual(config['images'], {})


class RegistrationTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        (self.root / ARCHIVE).mkdir()
        self.config = json.loads((ROOT / ARCHIVE / 'tournament.json').read_text(encoding='utf-8'))
        self.config.update(published=False, rounds=[], matches=[])
        self.config['teams'] = [{'id': 'a', 'name': 'Team A', 'members': [{'display_name': 'Player A'}]}]
        self.control = {'revision': 0, 'decisions': {}, 'race_overrides': {}, 'roster': {}, 'audit': []}

    def save(self):
        (self.root / ARCHIVE / 'tournament.json').write_text(json.dumps(self.config), encoding='utf-8')
        (self.root / ARCHIVE / 'control.json').write_text(json.dumps(self.control), encoding='utf-8')

    def test_registration_and_empty_season_do_not_create_brackets(self):
        for teams in (self.config['teams'], []):
            with self.subTest(teams=teams):
                self.config['teams'] = teams
                self.save()
                index = build(self.root, write=False)['index']
                self.assertEqual(index['teams'], teams)
                self.assertEqual(index['rounds'], [])
                self.assertEqual(index['matches'], [])
                self.assertIsNone(index['champion_id'])

    def test_invalid_registration_rejected(self):
        invalid = [None, 'Player A', [{}], ['Player A'], [{'display_name': ''}],
                   [{'display_name': 7}], [{'display_name': '  '}],
                   [{'display_name': 'A'}, {'display_name': ' a '}],
                   [{'display_name': str(i)} for i in range(6)]]
        for members in invalid:
            with self.subTest(members=members):
                self.config['teams'][0]['members'] = members
                self.save()
                with self.assertRaises(TournamentError):
                    load_setup(self.root)

    def test_registration_cannot_publish_or_record_results_without_a_bracket(self):
        self.config['published'] = True
        self.save()
        with self.assertRaisesRegex(TournamentError, 'without a bracket'):
            load_setup(self.root)
        self.config['published'] = False
        for key in ('decisions', 'race_overrides', 'roster'):
            with self.subTest(key=key):
                self.control[key] = {'missing-match': {'winner_id': 'a'}}
                self.save()
                with self.assertRaisesRegex(TournamentError, 'without a bracket'):
                    load_setup(self.root)
                self.control[key] = {}

    def test_registration_does_not_bypass_bracket_validation(self):
        self.config['rounds'] = [{'id': 'R1', 'name': 'Unconfirmed'}]
        self.save()
        with self.assertRaisesRegex(TournamentError, 'four ordered rounds'):
            load_setup(self.root)

    def test_duplicate_team_ids_still_rejected(self):
        self.config['teams'].append(copy.deepcopy(self.config['teams'][0]))
        self.save()
        with self.assertRaisesRegex(TournamentError, 'IDs must be unique'):
            load_setup(self.root)
