"""The homepage offers the latest evening and the whole film shelf separately."""
import re
import unittest
from urllib.parse import urljoin

from build_directory import Document, ROOT, entries


class ShowFeatureTests(unittest.TestCase):
    def test_home_follows_the_public_shelf(self):
        home = (ROOT/'index.html').read_text(encoding='utf-8')
        room, = [s for s in Document(home).root.nodes('section') if s.attrs.get('id') == 'room-show']
        shelf = Document((ROOT/'show-and-tell/index.html').read_text(encoding='utf-8'))
        films = shelf.root.nodes('article', 'film')
        nights = [r['url'] for r in entries() if re.fullmatch(r'/show-and-tell/\d{4}-\d\d-\d\d/', r['url'])]
        latest = max(nights)
        film, = [f for f in films if any(urljoin('/show-and-tell/', a.attrs['href']) == latest
                                        for a in f.nodes('a'))]
        self.assertEqual(room.nodes(cls='room-count')[0].text(), f'{len(films)} nights')
        self.assertEqual([a.attrs.get('href') for a in room.nodes('a')], [latest, '/show-and-tell/'])
        feature, archive = room.nodes('a', 'card')
        self.assertEqual(feature.nodes('time')[0].attrs['datetime'], latest.split('/')[-2])
        self.assertEqual(feature.nodes('h3')[0].text(), film.nodes('h2')[0].text())
        poster = urljoin('/show-and-tell/', film.nodes('img')[0].attrs['src'])
        self.assertEqual(feature.nodes('img')[0].attrs['src'], poster)
        self.assertTrue((ROOT/poster.lstrip('/')).is_file())
        self.assertIn('View the rest of the films', archive.nodes(cls='directory-cta')[0].text())
        self.assertFalse(room.nodes('button'))
        for card in (feature, archive):
            self.assertFalse({'onclick', 'tabindex', 'aria-disabled'} & card.attrs.keys())

    def test_rebuild_rolls_forward_only_to_linked_public_pages(self):
        from build_directory import show_home
        home = (ROOT/'index.html').read_text(encoding='utf-8')
        shelf = (ROOT/'show-and-tell/index.html').read_text(encoding='utf-8')
        data = entries()
        self.assertEqual(show_home(home, shelf, data), home)
        # Deliberately append out of order. The poster is never the page link.
        future = '/show-and-tell/2099-03-16/'
        extra = '''<article class="film"><a class="thumb" href="https://example.org/video">
          <img src="../assets/films/test.jpg" alt=""></a><h2>Ink &amp; light</h2>
          <p>Clocks &amp; colours.</p><a href="2099-03-16/">Sources</a></article>
          <article class="film"><h2>Film only</h2><a href="https://example.org/2099-03-23/">Watch</a></article>'''
        n = len(Document(shelf).root.nodes('article','film'))
        with_extra = shelf.replace('</main>', extra + '</main>')
        interim = show_home(home, with_extra, data)
        self.assertNotIn(future, interim)
        result = show_home(home, with_extra, data + [{'url': future}])
        self.assertIn(f'href="{future}"', result)
        self.assertIn(f'>{n + 2} nights<', result)
        self.assertIn('Ink &amp; light', result)
        self.assertIn('Clocks &amp; colours.', result)
        self.assertIn('src="/assets/films/test.jpg"', result)
        self.assertNotIn('example.org/video', result)
        self.assertEqual(show_home(result, shelf, data), home)
