"""The badge belongs to the published build, not the most recent branch head."""
import re
import unittest
from build_directory import ROOT, Document


class BuildStamp(unittest.TestCase):
    def test_public_pages_opt_in_once(self):
        self.assertFalse((ROOT / '.nojekyll').exists())
        for path in ROOT.rglob('*.html'):
            rel = path.relative_to(ROOT)
            if rel.parts[0].startswith(('.', '_')) or rel.parts[0] == 'tools':
                continue
            source = path.read_text(encoding='utf-8')
            doc = Document(source)
            if (rel.as_posix() == '404.html' or doc.meta('refresh', 'http-equiv')
                    or 'noindex' in doc.meta('robots').lower()):
                continue
            with self.subTest(page=rel):
                self.assertTrue(source.startswith('---\nlayout: null\n---\n'))
                self.assertEqual(source.count('{% include open-web.liquid %}'), 1)
                self.assertEqual(source.count('{% include open-web.css %}'), 1)
                self.assertNotIn('OPEN WEB', source)
                # Keep example code and quoted material out of the template engine.
                self.assertNotRegex(re.sub(r'{% include open-web\.(css|liquid) %}', '', source), r'\{[{%]')

    def test_uses_build_metadata(self):
        template = (ROOT / '_includes/open-web.liquid').read_text(encoding='utf-8')
        self.assertIn('site.github.build_revision', template)
        link, = Document(template).root.nodes('a', 'spl-build')
        self.assertEqual(link.attrs['href'], 'https://github.com/Fritzendugan/starprojectorlab/commit/{{ revision }}')
        self.assertIn('OPEN WEB · {{ revision | slice: 0, 7 }} ↗', link.text())


if __name__ == '__main__':
    unittest.main()
