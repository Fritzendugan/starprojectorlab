#!/usr/bin/env python3
"""Keep public footer/sidebar chrome small without deleting credits or navigation."""
import re
import unittest
from urllib.parse import urlsplit, unquote
from build_directory import ROOT, Document

class FooterTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pages={p.relative_to(ROOT).as_posix():Document(p.read_text()) for p in ROOT.rglob('*.html') if not any(s.startswith('.') for s in p.relative_to(ROOT).parts)}
    def test_home_footer_is_one_useful_link(self):
        footer=self.pages['index.html'].root.nodes('footer')
        self.assertEqual(len(footer),1)
        self.assertEqual(footer[0].text(),'Private lab · tailnet only')
        links=footer[0].nodes('a')
        self.assertEqual(len(links),1)
        self.assertEqual(links[0].attrs.get('href'),'https://starprojectorlab.caracara-chroma.ts.net/')
        self.assertFalse(self.pages['index.html'].root.nodes(cls='tailnet-door'))
    def test_no_administrative_chatter_in_chrome(self):
        noise=re.compile(r'Google OAuth|ask Kaya|promise of uptime|health checks|door, not a window|private kit this came from|not certified verbatim|not an official|artifacts tree|/home/pip|public half of|registered only in',re.I)
        for path,doc in self.pages.items():
            regions=doc.root.nodes('footer')+doc.root.nodes('aside','rail')
            for region in regions:
                self.assertIsNone(noise.search(region.text()),path)
                for a in region.nodes('a'):
                    self.assertFalse(a.attrs.get('href','').startswith('https://p.mdna.in/'),path)
    def test_sidebars_keep_navigation_not_duplicate_notices(self):
        for path,doc in self.pages.items():
            for rail in doc.root.nodes('aside','rail'):
                self.assertTrue(rail.nodes('nav'),path)
                self.assertFalse(rail.nodes(cls='rail-note'),path)
                self.assertFalse(rail.nodes(cls='rail-bottom'),path)
    def test_meaningful_credits_remain(self):
        self.assertIn('Krea',self.pages['team-squirrel/icons/index.html'].first('footer'))
        self.assertIn('wlily / teru64',self.pages['wlily/index.html'].first('footer'))
        for path in ['team-horay/field-guide.html','team-horay/listen.html']:
            self.assertIn('Synthetic narration',self.pages[path].first('footer'))
        self.assertIn('everyone in the call agreed',self.pages['show-and-tell/index.html'].first(cls='unlisted-note'))
    def test_footer_local_targets_exist(self):
        for path,doc in self.pages.items():
            for footer in doc.root.nodes('footer'):
                for a in footer.nodes('a'):
                    link=a.attrs.get('href','');u=urlsplit(link)
                    if not link or u.scheme or u.netloc: continue
                    dest=ROOT/unquote(u.path).lstrip('/') if u.path.startswith('/') else (ROOT/path).parent/unquote(u.path)
                    if not u.path: dest=ROOT/path
                    if dest.is_dir(): dest=dest/'index.html'
                    self.assertTrue(dest.is_file(),f'{path}: {link}')
                    if u.fragment:
                        ids={n.attrs.get('id') for n in Document(dest.read_text()).root.nodes()}
                        self.assertIn(u.fragment,ids,f'{path}: {link}')

if __name__=='__main__': unittest.main(verbosity=2)
