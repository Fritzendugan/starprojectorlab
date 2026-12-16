"""A breadcrumb must offer the way back even without scripts."""
import unittest
from urllib.parse import urljoin, urlsplit

from build_directory import Document, ROOT


class Breadcrumbs(unittest.TestCase):
    def trail(self, file, links, current=None):
        doc = Document((ROOT / file).read_text(encoding='utf-8'))
        trails = [el for el in doc.root.nodes('nav') if el.attrs.get('aria-label') == 'Breadcrumb']
        self.assertEqual(len(trails), 1, file)
        trail = trails[0]
        anchors = trail.nodes('a')
        self.assertEqual([(a.text(), urljoin('/' + str(file), a.attrs['href'])) for a in anchors], links, file)
        for anchor in anchors:
            self.assertFalse({'onclick', 'tabindex', 'aria-current', 'aria-disabled'} & anchor.attrs.keys())
        for _, href in links:
            url = urlsplit(href)
            dest = ROOT / url.path.lstrip('/')
            if dest.is_dir():
                dest /= 'index.html'
            self.assertTrue(dest.is_file(), href)
            if url.fragment:
                self.assertIn(f'id="{url.fragment}"', dest.read_text(encoding='utf-8'))
        here = [el.text() for el in trail.nodes() if el.attrs.get('aria-current') == 'page']
        self.assertEqual(here, [current] if current else [], file)
        for el in trail.nodes():
            if el.text() in ('/', '·'):
                self.assertEqual(el.attrs.get('aria-hidden'), 'true', file)

    def test_workshop(self):
        lab = [('SPL', '/')]
        for section, label in [('', 'PUBLIC WINDOW'), ('brb/', 'BRB'), ('directory/', 'DIRECTORY'),
                               ('show-and-tell/', 'SHOW & TELL'), ('team-squirrel/', 'TEAM SQUIRREL'),
                               ('writing-desk/', 'WRITING DESK')]:
            with self.subTest(section=section):
                self.trail(section + 'index.html', lab, label)
        self.trail('team-squirrel/icons/index.html', lab + [('TEAM SQUIRREL', '/team-squirrel/')], 'ICONOGRAPHY')
        for file in ROOT.glob('show-and-tell/*/index.html'):
            with self.subTest(file=file):
                self.trail(file.relative_to(ROOT), lab + [('SHOW & TELL', '/show-and-tell/')], file.parent.name)

    def test_night_notes(self):
        # The date is already the heading; both labels above it are parents.
        for file in ROOT.glob('notes/*/index.html'):
            with self.subTest(file=file):
                self.trail(file.relative_to(ROOT), [('Star-projector Lab', '/'), ('Night notes', '/notes/')])

    def test_collections(self):
        self.trail('wlily/index.html', [('Star-projector Lab', '/'), ('collections', '/#room-collections')])
        self.trail('wlily/motion/index.html', [('wlily’s characters', '/wlily/')], 'motion workbench')

    def test_editorial_parents(self):
        expected = {
            'ai/index.html': ['/', '/writing-desk/'], 'arete/index.html': ['/'],
            'notes/index.html': ['/'], 'local-agents/index.html': ['/'],
            'local-agents/lantern/index.html': ['/local-agents/'],
            'local-agents/lantern/report/index.html': ['/local-agents/lantern/'],
            'team-horay/index.html': ['/', '/writing-desk/'],
            'team-horay/listen.html': ['/', '/writing-desk/', '/team-horay/'],
            'team-horay/field-guide.html': ['/', '/writing-desk/', '/team-horay/', '/team-horay/listen.html'],
        }
        for file, routes in expected.items():
            doc = Document((ROOT / file).read_text(encoding='utf-8'))
            links = [a for el in doc.root.nodes(cls='spl-trail') for a in el.nodes('a')]
            self.assertEqual([urljoin('/' + file, a.attrs['href']) for a in links], routes, file)

    def test_no_decorative_workshop_trails(self):
        for file in ROOT.rglob('*.html'):
            text = file.read_text(encoding='utf-8')
            if 'class="crumb"' in text:
                doc = Document(text)
                for trail in doc.root.nodes(cls='crumb'):
                    self.assertEqual(trail.tag, 'nav', file)
                    self.assertEqual(trail.attrs.get('aria-label'), 'Breadcrumb', file)
                    self.assertTrue(trail.nodes('a'), file)


if __name__ == '__main__':
    unittest.main()
