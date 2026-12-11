"""Check release metadata, asset references and JavaScript syntax without a server."""
import json
import re
import subprocess
import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]

class Assets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts = []
        self.styles = []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'script' and a.get('src'):
            self.scripts.append((a['src'], 'defer' in a))
        if tag == 'link' and a.get('rel') == 'stylesheet':
            self.styles.append(a['href'])

def assets():
    parser = Assets()
    parser.feed((ROOT / 'index.html').read_text(encoding='utf-8'))
    return parser

def relative_path(url):
    return urlsplit(url).path.removeprefix('./')

class StructureTests(unittest.TestCase):
    def test_assets_and_cache(self):
        meta = json.loads((ROOT / 'boiler-room.json').read_text(encoding='utf-8'))
        version = meta['version']
        parser = assets()
        refs = [*parser.styles, *(url for url, _ in parser.scripts)]
        self.assertTrue(all(deferred for _, deferred in parser.scripts))
        self.assertEqual(relative_path(parser.scripts[-1][0]), 'app.js')
        self.assertEqual(len(refs), len(set(refs)))
        self.assertEqual({relative_path(x) for x in refs},
                         {x for x in meta['files'] if x.endswith(('.js','.css'))})
        for url in refs:
            self.assertEqual(urlsplit(url).query, f'v={version}', url)
        sw = (ROOT / 'sw.js').read_text(encoding='utf-8')
        cache = re.search(r'const PRECACHE = \[(.*?)\]\.map', sw, re.S)
        self.assertIsNotNone(cache)
        precache = re.findall(r"'([^']+)'", cache.group(1))
        self.assertEqual(len(precache), len(set(precache)))
        self.assertEqual(set(precache), {x + (f'?v={version}' if x.endswith(('.js','.css')) else '') for x in meta['files']})
        self.assertRegex(sw, rf"const CACHE_NAME = 'radio-shell-[^']+-v{version}'")
        for name in meta['files']:
            self.assertTrue((ROOT / name).is_file(), name)
        self.assertEqual({str(x.relative_to(ROOT)) for x in (ROOT / 'js').rglob('*.js')},
                         {relative_path(x) for x,_ in parser.scripts} - {'app.js'})
        self.assertEqual({str(x.relative_to(ROOT)) for x in (ROOT / 'css').rglob('*.css')},
                         {relative_path(x) for x in parser.styles} - {'style.css'})

    def test_javascript_syntax(self):
        for url, _ in assets().scripts:
            subprocess.run(['node', '--check', str(ROOT / relative_path(url))], check=True)
        subprocess.run(['node', '--check', str(ROOT / 'sw.js')], check=True)

    def test_pwa_identity_and_storage(self):
        manifest = json.loads((ROOT / 'manifest.webmanifest').read_text(encoding='utf-8'))
        self.assertEqual(manifest['id'], './')
        self.assertEqual(manifest['start_url'], './')
        self.assertEqual(manifest['scope'], './')
        for icon in manifest['icons']:
            self.assertTrue((ROOT / relative_path(icon['src'])).is_file())
        config = (ROOT / 'js/core/config.js').read_text(encoding='utf-8')
        for literal in ["DB_NAME = 'weltwelle-radio'", 'DB_VERSION = 2', "SETTINGS_KEY = 'weltwelleRadio'"]:
            self.assertIn(literal, config)
        self.assertIn("weltwelleRadioStreamDiagnosticsV24", (ROOT / 'js/audio/diagnostics.js').read_text(encoding='utf-8'))

if __name__ == '__main__':
    unittest.main(verbosity=2)
