#!/usr/bin/env python3
"""Coverage and link checks for the directory and homepage filing."""
import tempfile
import unittest
from pathlib import Path
from urllib.parse import urlsplit, unquote
from build_directory import ROOT, Document, entries, render, url_for

class DirectoryTests(unittest.TestCase):
    def setUp(self):
        self.rows = entries()
        self.doc = Document((ROOT/'index.html').read_text())
    def test_public_content_coverage(self):
        expected = set()
        for path in ROOT.rglob('*.html'):
            rel = path.relative_to(ROOT)
            if any(p.startswith('.') for p in rel.parts) or rel.parts[0] in {'tools', 'directory'}:
                continue
            if rel.as_posix() in {'index.html','404.html'}:
                continue
            doc = Document(path.read_text())
            if 'noindex' in doc.meta('robots').lower() or doc.meta('refresh','http-equiv'):
                continue
            expected.add(url_for(rel))
        actual = [r['url'] for r in self.rows if r['url'].startswith('/')]
        self.assertEqual(expected, set(actual))
        self.assertEqual(len(actual),len(set(actual)))
    def test_generated_output_current(self):
        self.assertEqual((ROOT/'directory/index.html').read_text(),render(self.rows))
    def test_publication_exclusions(self):
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            (root/'index.html').write_text('<html></html>')
            (root/'notes').mkdir()
            (root/'notes/unlisted.html').write_text('<meta name="robots" content="noindex,nofollow"><title>not advertised</title>')
            (root/'notes/moved.html').write_text('<meta http-equiv="refresh" content="0;url=/"><title>redirect</title>')
            (root/'notes/entry.html').write_text('<title>A public page</title>')
            self.assertEqual([r['url'] for r in entries(root)],['/notes/entry.html'])
    def test_home_permanent_categories(self):
        groups={n.attrs.get('id'):n for n in self.doc.root.nodes('section')}
        def links(key):
            return {a.attrs.get('href') for a in groups[key].nodes('a')}
        self.assertIn('/brb/',links('room-collections'))
        self.assertNotIn('/brb/',links('room-workbench'))
        self.assertTrue({'/trail3d/', '/wlily/motion/', '/local-agents/', '/local-agents/lantern/'} <= links('room-workbench'))
        self.assertEqual(len(groups['room-workbench'].nodes('article','card')),8)
        self.assertEqual(groups['room-workbench'].nodes('span','room-count')[0].text(),'8 builds')
        self.assertEqual(len(groups['room-collections'].nodes('article','card')),3)
        self.assertIn('/writing-desk/',links('room-writing'))
        self.assertGreaterEqual(len(self.doc.root.nodes('p','hero-new')),2)
    def test_workbench_previews(self):
        # Checking referenced files alone misses cards that never got an image.
        bench = next(n for n in self.doc.root.nodes('section') if n.attrs.get('id') == 'room-workbench')
        for card in bench.nodes('article', 'card'):
            href = card.nodes('a', 'title-link')[0].attrs['href']
            with self.subTest(href=href):
                previews = card.nodes('a', 'preview')
                self.assertEqual([p.attrs.get('href') for p in previews], [href])
                images = previews[0].nodes('img')
                self.assertEqual(len(images), 1)
                self.assertTrue(images[0].attrs.get('src', '').strip())
                self.assertTrue(images[0].attrs.get('alt', '').strip())

    def test_local_navigation_targets_and_ids(self):
        for file in ['index.html','directory/index.html','brb/index.html']:
            path=ROOT/file
            doc=Document(path.read_text())
            ids=[n.attrs['id'] for n in doc.root.nodes() if 'id' in n.attrs]
            self.assertEqual(len(ids),len(set(ids)),file)
            for a in doc.root.nodes('a'):
                link=a.attrs.get('href','')
                parts=urlsplit(link)
                if parts.scheme or parts.netloc or not link:
                    continue
                target=(ROOT/unquote(parts.path).lstrip('/')) if parts.path.startswith('/') else path.parent/unquote(parts.path)
                if not parts.path:
                    target=path
                if target.is_dir(): target=target/'index.html'
                self.assertTrue(target.is_file(),f'{file}: {link}')
                if parts.fragment:
                    dest=Document(target.read_text())
                    self.assertIn(parts.fragment,[n.attrs.get('id') for n in dest.root.nodes()],f'{file}: {link}')
    def test_assets_exist(self):
        for file in ['index.html','directory/index.html','brb/index.html']:
            path=ROOT/file
            doc=Document(path.read_text())
            for el in doc.root.nodes():
                value=el.attrs.get('src') if el.tag in {'script','img'} else el.attrs.get('href') if el.tag=='link' else None
                if not value or urlsplit(value).scheme: continue
                raw=unquote(urlsplit(value).path)
                dest=ROOT/raw.lstrip('/') if raw.startswith('/') else path.parent/raw
                self.assertTrue(dest.is_file(),f'{file}: {raw}')
    def test_brb_returns_to_collections(self):
        doc=Document((ROOT/'brb/index.html').read_text())
        links={a.attrs.get('href') for a in doc.root.nodes('a')}
        self.assertIn('/#room-collections',links)
        self.assertNotIn('/#room-workbench',links)

if __name__=='__main__':
    unittest.main(verbosity=2)
