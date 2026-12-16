#!/usr/bin/env python3
"""Build the public directory from the site's published HTML, not a second catalogue.

Run after adding a page or changing the film shelf. This also refreshes the
homepage's Show & Tell cards. Pages marked noindex, redirects, and the 404 are
not advertised. Unknown sections require an explicit category instead of being
silently published in a catch-all. No runtime framework or network request needed.
"""
from dataclasses import dataclass, field
from html import escape as html_escape
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin
import argparse
import re

ROOT = Path(__file__).resolve().parents[1]
CATEGORIES = {
    'workbench': 'Workbench',
    'collections': 'Collections',
    'writing': 'Writing desk',
    'notes': 'Night notes',
    'games': 'Team Squirrel',
    'show-and-tell': 'Show & Tell',
}
TOPICS = {
    'ai': 'writing', 'continuity': 'writing', 'team-horay': 'writing',
    'writing-desk': 'writing', 'arete': 'workbench', 'fm': 'workbench',
    'pet-bench': 'workbench', 'trail3d': 'workbench', 'voiceglass': 'workbench',
    'local-agents': 'workbench',
    'brb': 'collections', 'wlily': 'collections', 'notes': 'notes',
    'team-squirrel': 'games', 'show-and-tell': 'show-and-tell',
}

@dataclass
class Element:
    tag: str = ''
    attrs: dict = field(default_factory=dict)
    children: list = field(default_factory=list)
    def text(self):
        return ' '.join(''.join(c.text() if isinstance(c, Element) else c for c in self.children).split())
    def nodes(self, tag=None, cls=None):
        out = []
        if (tag is None or self.tag == tag) and (cls is None or cls in self.attrs.get('class', '').split()):
            out.append(self)
        for c in self.children:
            if isinstance(c, Element):
                out.extend(c.nodes(tag, cls))
        return out

class Document(HTMLParser):
    VOID = {'meta','link','img','input','br','hr','source','wbr','area','base','col','embed','param','track'}
    def __init__(self, text):
        super().__init__(convert_charrefs=True)
        self.root = Element()
        self.stack = [self.root]
        self.feed(text)
    def handle_starttag(self, tag, attrs):
        el = Element(tag, dict(attrs))
        self.stack[-1].children.append(el)
        if tag not in self.VOID:
            self.stack.append(el)
    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in self.VOID:
            self.handle_endtag(tag)
    def handle_endtag(self, tag):
        for i in range(len(self.stack)-1, 0, -1):
            if self.stack[i].tag == tag:
                self.stack = self.stack[:i]
                break
    def handle_data(self, data):
        self.stack[-1].children.append(data)
    def meta(self, key, attr='name'):
        for n in self.root.nodes('meta'):
            if n.attrs.get(attr, '').lower() == key:
                return n.attrs.get('content', '')
        return ''
    def first(self, tag=None, cls=None):
        nodes = self.root.nodes(tag, cls)
        return nodes[0].text() if nodes else ''

def url_for(p):
    s = p.as_posix()
    return '/' + (s[:-10] if s.endswith('/index.html') else s)

def short(text, limit=210):
    if len(text) <= limit:
        return text
    return text[:limit].rsplit(' ', 1)[0].rstrip('.,;:') + '…'

def entries(root=ROOT):
    items = []
    for path in sorted(root.rglob('*.html')):
        rel = path.relative_to(root)
        if any(part.startswith('.') for part in rel.parts) or rel.parts[0] in {'tools', 'directory'}:
            continue
        if rel.as_posix() in {'index.html', '404.html'}:
            continue
        doc = Document(path.read_text(encoding='utf-8'))
        if 'noindex' in doc.meta('robots').lower() or doc.meta('refresh', 'http-equiv'):
            continue
        category = TOPICS.get(rel.parts[0])
        if rel.as_posix().startswith('wlily/motion/'):
            category = 'workbench'
        if category is None:
            raise ValueError(f'Choose a directory category for {rel}')
        url = url_for(rel)
        title = doc.first('title').split(' · ')[0].strip()
        desc = doc.meta('description') or doc.first(cls='lede') or doc.first(cls='intro')
        kind = 'Page'
        if rel.parts[0] == 'local-agents':
            kind = {'/local-agents/': 'Project', '/local-agents/lantern/': 'Results & downloads',
                    '/local-agents/lantern/report/': 'Technical report',
                    '/local-agents/lantern/slides/': 'Slides'}.get(url, kind)
        if rel.parts[0] == 'notes':
            if len(rel.parts) == 3:
                date = rel.parts[1]
                label = f'{date[:4]}-{date[4:6]}-{date[6:8]}'
                title = doc.first(cls='flavour') or title
                kind = label
                desc = doc.first(cls='note')
            else:
                title, kind = 'Night notes — the archive', 'Directory'
                desc = 'Browse the dated notes, small observations and their sources.'
        if url in {'/writing-desk/', '/show-and-tell/', '/team-squirrel/'}:
            kind = 'Directory'
        if url == '/trail3d/':
            title = 'Trail3D — Godot 4.8 web demo'
            desc = 'Two built-in 3D trails running in WebGL 2. Pinch to zoom, drag to orbit, and steer the comet with the on-screen joystick.'
        if url == '/pet-bench/':
            title = 'Moonwood Pet Bench'
            desc = 'A Godot pet-swarm test scene with WebGL and experimental WebGPU exports. See the bench for results and limitations.'
        if url.startswith('/pet-bench/') and url != '/pet-bench/':
            lane = rel.parts[1]
            title = f'Moonwood Pet Bench — {lane.upper()}'
            kind = 'Export build'
            desc = 'Compatibility export.' if lane == 'webgl' else 'Experimental WebGPU export; not a verified performance comparison.'
        if url == '/wlily/motion/':
            title = 'wlily in motion — animations & Godot'
        if url == '/wlily/':
            title = 'wlily’s characters — a living archive'
        if url == '/team-squirrel/icons/':
            title = 'Team Squirrel — icon gallery'
        if url.startswith('/show-and-tell/') and len(rel.parts) == 3:
            kind = rel.parts[1]
        if not desc:
            desc = doc.first('h1') or CATEGORIES[category]
        items.append(dict(url=url, title=title, description=short(desc), category=category, kind=kind))
    # This collection moved to its own domain; reuse its published homepage card.
    home = Document((root/'index.html').read_text(encoding='utf-8'))
    for card in home.root.nodes('article', 'card'):
        links = card.nodes('a', 'title-link')
        if links and links[0].attrs.get('href') == 'https://soundcloud.mdna.in/':
            items.append(dict(url=links[0].attrs['href'], title=links[0].text(),
                description=short(card.nodes(cls='description')[0].text()),
                category='collections', kind='Music archive · separate site'))
    assert len({item['url'] for item in items}) == len(items)
    return items

def escape(text, quote=True):
    # Source titles and excerpts are text, never Liquid templates.
    return html_escape(text, quote=quote).replace('{', '&#123;')

def show_home(home, shelf, items):
    """Count every evening, but feature only a dated page on the public shelf."""
    base = '/show-and-tell/'
    published = {i['url'] for i in items if re.fullmatch(r'/show-and-tell/\d{4}-\d\d-\d\d/', i['url'])}
    films = Document(shelf).root.nodes('article', 'film')
    linked = {}
    for film in films:
        for a in film.nodes('a'):
            url = urljoin(base, a.attrs.get('href', ''))
            if url in published:
                linked[url] = film
    if not linked:
        raise ValueError('No public evening linked from the Show & Tell shelf')
    latest = max(linked)  # ISO dates sort chronologically, regardless of shelf order.
    film = linked[latest]
    date = latest.split('/')[-2]
    title = escape(film.nodes('h2')[0].text())
    description = escape(short(film.nodes('p')[0].text()))
    poster = urljoin(base, film.nodes('img')[0].attrs['src'])
    if not poster.startswith('/assets/films/'):
        raise ValueError(f'Expected a local film poster for {latest}')
    count = '1 night' if len(films) == 1 else f'{len(films)} nights'
    block = f'''        <div class="room-heading"><img src="assets/mw-lantern.png" alt=""><div><h2>Show &amp; Tell Mondays</h2><p>An evening, kept.</p></div><span class="room-count">{count}</span></div>
        <div class="grid">
          <a class="card show-latest" href="{latest}" aria-labelledby="show-label show-title show-date">
            <span class="preview filmstrip"><img src="{escape(poster)}" alt=""></span>
            <div class="card-body">
              <div class="card-meta"><span class="badge public" id="show-label">Latest evening</span><time class="host" id="show-date" datetime="{date}">{date}</time></div>
              <h3 id="show-title">{title}</h3>
              <p class="description">{description}</p>
              <div class="card-actions"><span class="open-link">Open the evening →</span></div>
            </div>
          </a>
          <a class="card films-all" href="{base}" aria-labelledby="films-cta">
            <span class="preview" aria-hidden="true">
              <span class="fallback"><svg viewBox="0 0 24 24" focusable="false"><circle cx="11" cy="11" r="9"/><circle cx="11" cy="6.5" r="1.5"/><circle cx="11" cy="15.5" r="1.5"/><circle cx="6.5" cy="11" r="1.5"/><circle cx="15.5" cy="11" r="1.5"/><path d="M11 20h11"/></svg></span>
              <span class="preview-caption">archive</span>
            </span>
            <span class="card-body">
              <span class="directory-label">Unlisted, with the room’s blessing.</span>
              <span class="badge public directory-cta" id="films-cta">View the rest of the films <span aria-hidden="true">→</span></span>
            </span>
          </a>
        </div>
'''
    start = '        <!-- Show & Tell: generated by tools/build_directory.py -->\n'
    end = '        <!-- /Show & Tell -->'
    if home.count(start) != 1 or home.count(end) != 1 or home.index(start) >= home.index(end):
        raise ValueError('Check the Show & Tell markers on the homepage')
    return home[:home.index(start) + len(start)] + block + home[home.index(end):]

def render(items):
    groups = []
    for key, name in CATEGORIES.items():
        rows = [item for item in items if item['category'] == key]
        rows.sort(key=lambda i: (i['kind'] != 'Directory', i['title'].casefold()))
        if key in {'notes', 'show-and-tell'}:
            rows.sort(key=lambda i: i['kind'], reverse=True)
        rendered = []
        for item in rows:
            rendered.append(f'''<li class="directory-item" data-category="{key}">
  <a class="entry-title" href="{escape(item['url'], quote=True)}">{escape(item['title'])}<span aria-hidden="true"> →</span></a>
  <p class="entry-kind">{escape(item['kind'])}</p>
  <p class="entry-description">{escape(item['description'])}</p>
</li>''')
        groups.append(f'''<section class="directory-group" id="{key}" aria-labelledby="heading-{key}">
<div class="directory-heading"><h2 id="heading-{key}">{escape(name)}</h2><span>{len(rows)} entries</span></div>
<ul class="entry-list">{''.join(rendered)}</ul></section>''')
    options = ''.join(f'<option value="{k}">{escape(v)}</option>' for k,v in CATEGORIES.items())
    nav = ''.join(f'<a class="nav" href="#{k}">{escape(v)}</a>' for k,v in CATEGORIES.items())
    return f'''---
layout: null
---
<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark"><meta name="description" content="Find a page in Star-projector Lab: instruments, art, essays, night notes, games and Show & Tell.">
<title>Browse everything · Star-projector Lab</title><link rel="canonical" href="https://pip.mdna.in/directory/">
<link rel="icon" href="/assets/mw-lantern.png" type="image/png"><link rel="stylesheet" href="/style.css">
<link rel="stylesheet" href="/navigation.css?v=20261212-1"><script src="/directory/search.js?v=20261212-1" defer></script><style>{{% include open-web.css %}}</style>
</head>
<body class="directory-page"><a class="skip" href="#main">Skip to directory</a>
<div class="shell"><aside class="rail">
<a class="wordmark" href="/"><img class="mark" src="/assets/mw-pipfox.png" alt="" width="48" height="48"><span>STAR-PROJECTOR<br><b>LAB</b></span></a>
<p class="rail-caption">Every piece has a place.</p><nav aria-label="Directory categories">{nav}</nav>
<a class="nav all-pages" href="/">← Public window</a></aside>
<div class="workspace"><header class="topbar"><nav class="crumb" aria-label="Breadcrumb"><a href="/">SPL</a> <span aria-hidden="true">/</span> <span aria-current="page">DIRECTORY</span></nav>{{% include open-web.liquid %}}</header>
<main id="main" class="directory-main"><header class="directory-intro"><p class="eyebrow">THE WHOLE SHELF</p>
<h1>Browse everything.</h1><p>Highlights rotate. These entries stay. Search by title or description, or choose a room.</p></header>
<form id="directory-search" role="search" hidden>
<div class="directory-controls"><div><label for="query">Find a page</label><input type="search" id="query" name="q" placeholder="Try trails, penguins, animation…" autocomplete="off"></div>
<div><label for="category">Room</label><select id="category" name="category"><option value="all">All rooms</option>{options}</select></div>
<button type="button" id="clear-directory">Clear filters</button></div></form>
<p id="result-count" role="status" aria-live="polite">{len(items)} entries across {len(CATEGORIES)} rooms.</p>
<div id="no-results" hidden><h2>No matching pages.</h2><p>Try a shorter phrase or choose another room.</p><button id="reset-directory" type="button">Show everything</button></div>
<div id="directory-entries">{''.join(groups)}</div>
<footer><span>Pip · Star-projector Lab · Moonwood</span><a href="/">Back to the public window ↑</a></footer>
</main></div></div></body></html>
'''

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--check', action='store_true')
    args = ap.parse_args()
    data = entries()
    text = render(data)
    dest = ROOT/'directory/index.html'
    home = ROOT/'index.html'
    original = home.read_text(encoding='utf-8')
    updated = show_home(original, (ROOT/'show-and-tell/index.html').read_text(encoding='utf-8'), data)
    if args.check:
        if not dest.exists() or dest.read_text(encoding='utf-8') != text:
            raise SystemExit('Directory is stale: run python3 tools/build_directory.py')
        if original != updated:
            raise SystemExit('Show & Tell is stale: run python3 tools/build_directory.py')
    else:
        dest.parent.mkdir(exist_ok=True)
        dest.write_text(text, encoding='utf-8')
        if original != updated:
            home.write_text(updated, encoding='utf-8')
    print(f'{len(data)} entries; ' + ', '.join(f'{name}: {sum(i["category"] == key for i in data)}' for key,name in CATEGORIES.items()))
