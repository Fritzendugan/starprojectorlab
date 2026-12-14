"""Check published copies against the replay, without executing any archived code."""
from hashlib import sha256
import json
import unittest
from zipfile import ZipFile
from build_directory import Document, ROOT, entries


class LocalAgents(unittest.TestCase):
    def test_workbench(self):
        cells = {i['url']: i['category'] for i in entries()}
        for suffix in ('', 'lantern/', 'lantern/report/', 'lantern/slides/'):
            self.assertEqual(cells['/local-agents/' + suffix], 'workbench')

    def test_resources(self):
        folder = ROOT / 'local-agents/lantern'
        page = Document((folder / 'index.html').read_text())
        links = {a.attrs.get('href') for a in page.root.nodes('a')}
        for line in (folder / 'SHA256SUMS.txt').read_text().splitlines():
            digest, name = line.split('  ')
            self.assertIn(name, links)
            self.assertEqual(sha256((folder / name).read_bytes()).hexdigest(), digest)
        with ZipFile(folder / 'Lantern-replay.zip') as z:
            self.assertIsNone(z.testzip())
            cases = []
            for item in z.namelist():
                name = item.removeprefix('lantern/')
                if name.startswith('traces/'):
                    cases.extend(json.loads(z.read(item))['cases'])
                elif name.endswith(('.csv', '.json', '.md')):
                    copy = 'Replay-guide.md' if name == 'README.md' else name
                    self.assertEqual(z.read(item), (folder / copy).read_bytes())
            self.assertEqual(len(cases), 84)
            self.assertEqual(sum(len(c['turns']) for c in cases), 525)
        with ZipFile(folder / 'Lantern-slides.zip') as z:
            self.assertIsNone(z.testzip())
            self.assertEqual(set(z.namelist()), {'Lantern.html', 'Lantern.pdf',
                             'The-fifth-token.png', 'A-receipt-for-half-the-files.png'})
            for name in z.namelist():
                if not name.endswith('.html'):
                    self.assertEqual(z.read(name), (folder / name).read_bytes())
