#!/usr/bin/env python3
"""Build index.html: market_body.html with its two fonts (TeX Gyre Pagella and Schola), the goods sprites,
the wall emblems, the music and the rules engine (../engine/thrift-amounts.js) spliced in,
so the game is one file that plays offline (also from file://).

The fonts and the goods sprites go in as small copies, kept in assets/small/:
- each font as WOFF2 with only the letters the game can show (all of Latin-1
  and Latin Extended-A, the punctuation block, and every other character in
  the game's text, so a Bulgarian text brings its letters in by itself);
- each goods sprite as WebP at quality 92, transparency kept.
A copy is made again only when its original, the letters or the recipe change
(made-from.json says what each was made from). Fonts need fontTools and
brotli; when fontTools is missing, `python3 -m pip install --target
.tools/python fonttools` puts it where this script looks. Without its tool, a
file goes in as it is, and the script says so.

Run:  python3 -B build.py          the current version: index.html, one file
      python3 -B build.py --web    the version for the web: the folder web/

Both come from market_body.html. What only one of them has stands there between //[full] and //[/full], or
//[web] and //[/web] (in the markup <!--[full]--> and so on). The web version keeps its start pictures, tunes and film as
files beside its page, so that a visitor loads only what they see and hear, and its page goes out without comments.
"""
import base64
import hashlib
import io
import json
import pathlib
import re
import struct
import sys

HERE = pathlib.Path(__file__).resolve().parent
SMALL = HERE / 'assets' / 'small'
FONT_DIR = HERE / 'assets' / 'fonts'
# TeX Gyre Pagella and Schola, which may be passed on in a page (assets/fonts/README.txt), in place of
# their near twins P052 and C059 (whose licence allows that only in PDF and PostScript files). For each: the source,
# the copy's name, and the line it is given: ascent, descent, gap and the two clipping heights of the font it replaced,
# so that no text of the game moved.
FONTS = {
    '@@FONT_ROMAN@@': ('texgyrepagella-regular', 'ThriftPagella-Regular', (726, -274, 200, 1109, 283)),
    '@@FONT_BOLD@@': ('texgyrepagella-bold', 'ThriftPagella-Bold', (720, -280, 200, 1120, 301)),
    '@@FONT_ITALIC@@': ('texgyrepagella-italic', 'ThriftPagella-Italic', (733, -267, 200, 1098, 305)),
    '@@FONT_BOLD_ITALIC@@': ('texgyrepagella-bolditalic', 'ThriftPagella-BoldItalic', (726, -274, 200, 1107, 314)),
    # the interface's own letters (Ledger and brass, 2026-10-27)
    '@@FONT_LEDGER_ROMAN@@': ('texgyreschola-regular', 'ThriftSchola-Regular', (737, -263, 200, 1116, 302)),
    '@@FONT_LEDGER_BOLD@@': ('texgyreschola-bold', 'ThriftSchola-Bold', (737, -263, 200, 1170, 372)),
    '@@FONT_LEDGER_ITALIC@@': ('texgyreschola-italic', 'ThriftSchola-Italic', (737, -263, 200, 1090, 329)),
    '@@FONT_LEDGER_BOLD_ITALIC@@': ('texgyreschola-bolditalic', 'ThriftSchola-BoldItalic', (736, -264, 200, 1140, 371)),
}
NAMES = ('food', 'craftsmanship', 'research', 'art', 'religion')
START_ART = ('phone-tall', 'portrait', 'tablet-portrait', 'square', 'tablet-landscape', 'landscape', 'wide', 'ultrawide')
START_ART_DIR = HERE / 'assets' / 'start-screen' / 'garden-arch'
PREGAME_ART_DIR = HERE / 'assets' / 'pregame'
BUST_DIR = HERE / 'assets' / 'busts'
BUSTS = ('aggie', 'barnaby', 'cosima', 'dottie', 'gideon', 'mortimer')
# always kept in the fonts, whether the game's text uses them yet or not
# the same letters with their capitals centred in the line (centred_caps): the interface's text and the
# guide's buttons sit in the middle of their boxes. Each is made from the copy above it, so it needs only brotli.
MID_FONTS = {
    '@@FONT_LEDGER_MID_ROMAN@@': '@@FONT_LEDGER_ROMAN@@',
    '@@FONT_LEDGER_MID_BOLD@@': '@@FONT_LEDGER_BOLD@@',
    '@@FONT_LEDGER_MID_ITALIC@@': '@@FONT_LEDGER_ITALIC@@',
    '@@FONT_LEDGER_MID_BOLD_ITALIC@@': '@@FONT_LEDGER_BOLD_ITALIC@@',
    '@@FONT_MID_ROMAN@@': '@@FONT_ROMAN@@',
    '@@FONT_MID_BOLD@@': '@@FONT_BOLD@@',
}
MID_RECIPE = 'capitals centred v1'
LETTERS = [(0x20, 0x7E), (0xA0, 0x17F), (0x2000, 0x206F), (0x20AC, 0x20AC), (0x2212, 0x2212)]
FONT_FEATURES = ('kern', 'liga', 'ccmp', 'locl', 'mark', 'mkmk')
FONT_RECIPE = 'woff2, renamed, features ' + ' '.join(FONT_FEATURES)
WEBP_RECIPE = 'webp, quality 92, method 6, alpha 100'
WEB = HERE / 'web'
PAPER = HERE.parent.parent / 'paper' / 'keynesian-thrift-paper.pdf'   # the companion paper, beside the web version's page


def edition(text, keep):
    """The text of one version: 'full' (the current version) or 'web'."""
    for name in ('full', 'web'):
        for o, c in ((rf'(?m)^//\[{name}\]\n', rf'(?m)^//\[/{name}\]\n'), (rf'<!--\[{name}\]-->\n?', rf'<!--\[/{name}\]-->\n?')):
            starts, ends = len(re.findall(o, text)), len(re.findall(c, text))
            assert starts == ends, f'{name}: {starts} blocks open, {ends} close'
            if name == keep:
                text = re.sub(c, '', re.sub(o, '', text))
            else:
                text = re.sub(o + '.*?' + c.replace('(?m)', ''), '', text, flags=re.S)
    return text


JS_TOKEN = re.compile(r"""(?P<space>\s+)|(?P<line>//[^\n]*)|(?P<block>/\*.*?\*/)|(?P<string>'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*")"""
                      r"""|(?P<word>[\w$]+)|(?P<other>.)""", re.S)
JS_REGEX = re.compile(r'/(?:[^/\\\[\n]|\\.|\[(?:[^\]\\\n]|\\.)*\])+/[a-z]*')
JS_TEXT = re.compile(r'(?:[^`\\$]|\\.|\$(?!\{))*', re.S)
BEFORE_REGEX = {'return', 'typeof', 'case', 'in', 'of', 'delete', 'void', 'throw', 'new', 'else', 'do', 'await', 'yield'}


def js_plain(code):
    """JavaScript without its comments; a run of spaces and comments that holds a line break becomes one line break."""
    out, gap, last, depth, i = [], '', '', [], 0

    def put(text):
        nonlocal gap
        if gap:
            out.append('\n' if '\n' in gap else ' ')
            gap = ''
        out.append(text)
    while i < len(code):
        m = JS_TOKEN.match(code, i)
        kind, text = m.lastgroup, m.group()
        if kind in ('space', 'line', 'block'):
            gap += text if kind != 'line' else ' '
            i = m.end()
            continue
        if text == '/' and (not last or last in BEFORE_REGEX or not re.match(r"[\w$)\]}'\"`]", last[-1])):
            text = JS_REGEX.match(code, i).group()
        elif text == '`' or (text == '}' and depth and depth[-1] == 0):
            if text == '}':
                depth.pop()
            body = JS_TEXT.match(code, i + 1).group()
            text += body
            if code[i + len(text)] == '`':
                text += '`'
            else:
                text += '${'
                depth.append(0)
        elif depth and text in '{}':
            depth[-1] += 1 if text == '{' else -1
        put(text)
        last = '(' if text.endswith('${') else text
        i += len(text)
    return ''.join(out).strip('\n') + '\n'


def css_plain(code):
    code = re.sub(r'[ \t]*/\*(?:(?!\*/).)*\*/[ \t]*', ' ', code, flags=re.S)
    return '\n'.join(s for s in (x.strip() for x in code.split('\n')) if s) + '\n'


def page_plain(html):
    """The page without the comments in its markup, styles and scripts."""
    out, at = [], 0
    markup = lambda s: re.sub(r'\n\s*\n+', '\n', re.sub(r'<!--.*?-->', '', s, flags=re.S))
    for m in re.finditer(r'(<(style|script)\b[^>]*>)(.*?)(</\2>)', html, re.S):
        out += [markup(html[at:m.start()]), m[1], '\n' + (css_plain if m[2] == 'style' else js_plain)(m[3]), m[4]]
        at = m.end()
    return ''.join(out) + markup(html[at:])


def data_uri(data, mime):
    return f'data:{mime};base64,' + base64.b64encode(data).decode()


def sha(data):
    return hashlib.sha256(data).hexdigest()


class Copies:
    """The small copies in assets/small/ and what each was made from."""

    def __init__(self):
        self.log = SMALL / 'made-from.json'
        self.made = json.loads(self.log.read_text()) if self.log.exists() else {}
        self.changed = False

    def get(self, name, source, recipe, make):
        """The copy's bytes, made again when its source or recipe changed; None without its tool."""
        key = {'source': source.name, 'sha256': sha(source.read_bytes()), 'recipe': recipe}
        out = SMALL / name
        if self.made.get(name) == key and out.exists():
            return out.read_bytes()
        try:
            data = make(source)
        except ImportError as e:
            print(f'  {name}: {e.name or e} is missing, so {source.name} goes in as it is')
            return None
        SMALL.mkdir(parents=True, exist_ok=True)
        out.write_bytes(data)
        self.made[name] = key
        self.changed = True
        print(f'  made {name}: {source.stat().st_size // 1024} KB -> {len(data) // 1024} KB')
        return data

    def save(self):
        if self.changed:
            self.log.write_text(json.dumps(self.made, indent=1, sort_keys=True) + '\n')


def font_maker(unicodes, name, line):
    def make(source):
        try:
            import fontTools  # noqa: F401
        except ImportError:
            sys.path.insert(0, str(HERE / '.tools' / 'python'))
        from fontTools import subset
        from fontTools.ttLib import TTFont
        font = TTFont(source)
        opt = subset.Options()
        opt.layout_features = list(FONT_FEATURES)
        opt.name_IDs = ['*']
        opt.name_languages = ['*']
        opt.notdef_outline = True
        sub = subset.Subsetter(opt)
        sub.populate(unicodes=unicodes)
        sub.subset(font)
        ascent, descent, gap, win_up, win_down = line
        hhea, os2, cmap = font['hhea'], font['OS/2'], font.getBestCmap()
        hhea.ascent, hhea.descent, hhea.lineGap = ascent, descent, gap
        os2.sTypoAscender, os2.sTypoDescender, os2.sTypoLineGap = ascent, descent, gap
        os2.usWinAscent, os2.usWinDescent = win_up, win_down
        os2.fsSelection &= ~128
        if 0xA0 in cmap:                                    # a space that does not break is as wide as one that does
            font['hmtx'][cmap[0xA0]] = font['hmtx'][cmap[0x20]]
        family, style = re.sub('([a-z])([A-Z])', r'\1 \2', name).split('-')   # renamed, as the licence asks of changed copies
        for rec in list(font['name'].names):
            new = {1: family, 3: name, 4: f'{family} {style}', 6: name, 16: family}.get(rec.nameID)
            if new:
                font['name'].setName(new, rec.nameID, rec.platformID, rec.platEncID, rec.langID)
        if 'CFF ' in font:
            font['CFF '].cff.fontNames = [name]
        font.flavor = 'woff2'
        buf = io.BytesIO()
        font.save(buf)
        return buf.getvalue()
    return make


# WOFF2's own short names for the common tables (its specification, 5.1)
WOFF2_TAGS = ('cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ',
              'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS',
              'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc',
              'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar', 'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop',
              'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill')


def _b128(data, i):
    value = 0
    for _ in range(5):
        byte = data[i]
        i += 1
        value = value << 7 | byte & 0x7F
        if not byte & 0x80:
            return value, i
    raise ValueError('bad UIntBase128')


def _b128_bytes(value):
    out = [value & 0x7F]
    value >>= 7
    while value:
        out.insert(0, value & 0x7F | 0x80)
        value >>= 7
    return bytes(out)


def font_tables(data):
    """A font's flavour and tables, from WOFF2 without transformed tables (our CFF copies) or from plain OpenType."""
    import brotli
    if data[:4] == b'wOF2':
        count, = struct.unpack('>H', data[12:14])
        packed, = struct.unpack('>I', data[20:24])
        i, entries = 48, []
        for _ in range(count):
            flags = data[i]
            i += 1
            if flags & 63 == 63:
                tag = data[i:i + 4].decode('latin-1')
                i += 4
            else:
                tag = WOFF2_TAGS[flags & 63]
            length, i = _b128(data, i)
            if flags >> 6 != (3 if tag in ('glyf', 'loca') else 0):
                raise ValueError(f'{tag} is transformed')
            entries.append((tag, length))
        stream, at, tables = brotli.decompress(data[i:i + packed]), 0, {}
        for tag, length in entries:
            tables[tag] = stream[at:at + length]
            at += length
        return data[4:8], tables
    count, = struct.unpack('>H', data[4:6])
    tables = {}
    for k in range(count):
        tag, _, offset, length = struct.unpack('>4sIII', data[12 + 16 * k:28 + 16 * k])
        tables[tag.decode('latin-1')] = data[offset:offset + length]
    return data[:4], tables


def woff2_of(flavor, tables):
    """WOFF2 bytes of these tables, none of them transformed."""
    import brotli
    directory = b''
    for tag, body in tables.items():
        index = WOFF2_TAGS.index(tag) if tag in WOFF2_TAGS else 63
        flags = index | (3 << 6 if tag in ('glyf', 'loca') else 0)
        directory += bytes([flags]) + (tag.encode('latin-1') if index == 63 else b'') + _b128_bytes(len(body))
    stream = brotli.compress(b''.join(tables.values()), mode=brotli.MODE_FONT, quality=11)
    sfnt = 12 + 16 * len(tables) + sum(len(b) + 3 & ~3 for b in tables.values())
    length = 48 + len(directory) + len(stream)
    pad = -length % 4
    header = struct.pack('>4s4sIHHIIHHIIIII', b'wOF2', flavor, length + pad, len(tables), 0, sfnt, len(stream), 1, 0, 0, 0, 0, 0, 0)
    return header + directory + stream + b'\0' * pad


def centred_caps(data):
    """The font with its ascent and descent moved, their sum kept, so that the capitals stand in the middle of the
    line: as far from its top as their baseline is from its bottom. The two fonts leave about .27em under the
    baseline but only .02-.04em over their capitals, so in an evenly padded box their text sits about .12em high.
    The line's height, and so every box's, is unchanged."""
    flavor, tables = font_tables(data)
    hhea, os2 = bytearray(tables['hhea']), bytearray(tables['OS/2'])
    cap, = struct.unpack('>h', os2[88:90])
    if not cap:
        raise ValueError('no capital height')
    for table, at in ((hhea, 4), (os2, 68)):
        ascent, descent = struct.unpack('>hh', table[at:at + 4])
        total = ascent - descent
        ascent = round((total + cap) / 2)
        table[at:at + 4] = struct.pack('>hh', ascent, ascent - total)
    tables['hhea'], tables['OS/2'] = bytes(hhea), bytes(os2)
    return woff2_of(flavor, tables)


def centred_from(copy, source):
    """centred_caps of the small copy, or of the original when there is none or its tables are transformed."""
    try:
        return centred_caps(copy or source.read_bytes())
    except ValueError:
        return centred_caps(source.read_bytes())


def webp(source):
    from PIL import Image, features
    if not features.check('webp'):
        raise ImportError('WebP', name='WebP in Pillow')
    buf = io.BytesIO()
    Image.open(source).save(buf, 'WEBP', quality=92, method=6, alpha_quality=100)
    return buf.getvalue()


def main(web=False):
    def asset(name, data, mime):
        """A picture or a tune: in the page itself, or in the web version a file beside it."""
        if not web:
            return data_uri(data, mime)
        out = WEB / 'assets' / name
        out.parent.mkdir(parents=True, exist_ok=True)
        if not out.exists() or out.read_bytes() != data:
            out.write_bytes(data)
        used.add(out)
        return f'assets/{name}?v={sha(data)[:8]}'
    used = set()
    html = (HERE / 'market_body.html').read_text()
    # your bank's card and the drum that sets its interest (banker-wheel.css and .js, the first drum, until
    # 2026-11-18; then bank-steelyard.js, the steelyard, until 2026-11-19)
    html = html.replace('@@BANK_CARD_CSS@@', (HERE / 'assets' / 'bank-card.css').read_text())
    html = html.replace('@@BANK_DRUM_JS@@', (HERE / 'assets' / 'bank-drum.js').read_text())
    # the River of Spending and the hill with the town hall; the river spirit and the town meeting on the hill
    html = html.replace('@@RIVER_HILL_JS@@', (HERE / 'assets' / 'river-hill.js').read_text())
    # the spirit of Keynes (what the town needs of him, then the figure), before the meeting on the hill
    html = html.replace('@@HILL_MEETING_JS@@', '\n'.join((HERE / 'assets' / f).read_text() for f in ('spirit-need.js', 'river-spirit.js', 'hill-meeting.js')))
    # the families' houses and companion buildings, at seven levels ("Fabric and Finery")
    html = html.replace('@@HOUSES_JS@@', (HERE / 'assets' / 'houses-fortune.js').read_text())
    # the families' market stalls, at seven levels on the 0.9 half-cube grid ("Booth and Bounty")
    html = html.replace('@@STALLS_JS@@', (HERE / 'assets' / 'stalls-fortune.js').read_text())
    # The town guide shares its view with the preview. Keep its assets inside the offline page,
    # and its editable words in the single WINDOW block replaced by both Talk Editor save paths.
    for ext in ('css', 'js'):
        html = html.replace(f'@@SEAL_{ext.upper()}@@', (HERE / 'assets' / f'town-seal.{ext}').read_text())
    guide = HERE / 'town-explained'
    layout = (guide / 'index.html').read_text().split('<!-- GUIDE START -->')[1].split('<!-- GUIDE END -->')[0]
    html = html.replace('@@GUIDE_HTML@@', layout)
    html = html.replace('@@GUIDE_CSS@@', (guide / 'atlas.css').read_text())
    html = html.replace('@@GUIDE_JS@@', '\n'.join((guide / f).read_text() for f in ('chapters.js', 'scenes.js')))
    for ext in ('html', 'css', 'js'):
        html = html.replace(f'@@RULEBOOK_{ext.upper()}@@', (guide / f'rulebook.{ext}').read_text())
    sprites = {f.stem: data_uri(f.read_bytes(), 'image/webp') for f in sorted((guide / 'art').glob('*.webp'))}
    html = html.replace('@@GUIDE_IMAGES@@', json.dumps(sprites))
    # what the neighbours say on the square (edited with talk-editor.html); before the letters are counted
    talk = (HERE / 'assets' / 'talk-lines.js').read_text().strip()
    assert talk.startswith('window.TALK_LINES = ') and talk.endswith(';'), 'talk-lines.js is not as talk-editor.html writes it'
    talk = json.loads(talk[len('window.TALK_LINES = '):-1])
    html = html.replace('@@TALK_LINES@@', json.dumps(talk, ensure_ascii=False).replace('<', '\\u003c'))
    # the words of the morning news (edited in the same page, its tab "The morning news")
    news = (HERE / 'assets' / 'news-lines.js').read_text().strip()
    assert news.startswith('window.NEWS_LINES = ') and news.endswith(';'), 'news-lines.js is not as talk-editor.html writes it'
    news = json.loads(news[len('window.NEWS_LINES = '):-1])
    html = html.replace('@@NEWS_LINES@@', json.dumps(news, ensure_ascii=False).replace('<', '\\u003c'))
    # what the banker says, and the bank's lines in the news (a bank that can fail)
    bank = (HERE / 'assets' / 'bank-lines.js').read_text().strip()
    assert bank.startswith('window.BANK_LINES = ') and bank.endswith(';'), 'bank-lines.js is not as expected'
    bank = json.loads(bank[len('window.BANK_LINES = '):-1])
    html = html.replace('@@BANK_LINES@@', json.dumps(bank, ensure_ascii=False).replace('<', '\\u003c'))
    # what the computer governor says, in each character's words, and the reasons for a new tax in the news
    gov = (HERE / 'assets' / 'governor-lines.js').read_text().strip()
    assert gov.startswith('window.GOVERNOR_LINES = ') and gov.endswith(';'), 'governor-lines.js is not as talk-editor.html writes it'
    gov = json.loads(gov[len('window.GOVERNOR_LINES = '):-1])
    html = html.replace('@@GOVERNOR_LINES@@', json.dumps(gov, ensure_ascii=False).replace('<', '\\u003c'))
    # the words of the tutorial's notes (the same page, its tab "The tutorial", 2026-11-09)
    tutor = (HERE / 'assets' / 'tutor-lines.js').read_text().strip()
    assert tutor.startswith('window.TUTOR_LINES = ') and tutor.endswith(';'), 'tutor-lines.js is not as talk-editor.html writes it'
    tutor = json.loads(tutor[len('window.TUTOR_LINES = '):-1])
    html = html.replace('@@TUTOR_LINES@@', json.dumps(tutor, ensure_ascii=False).replace('<', '\\u003c'))
    # the words of the in-game windows (talk-editor.html, tab "The windows")
    win = (HERE / 'assets' / 'window-lines.js').read_text().strip()
    assert win.startswith('window.WINDOW_LINES = ') and win.endswith(';'), 'window-lines.js is not as talk-editor.html writes it'
    win = json.loads(win[len('window.WINDOW_LINES = '):-1])
    html = html.replace('@@WINDOW_LINES@@', json.dumps(win, ensure_ascii=False).replace('<', '\\u003c'))
    engine = (HERE.parent / 'engine' / 'thrift-amounts.js').read_text()
    copies = Copies()
    # every letter the game can show: the kept ranges and all the game's text, but not what is only in comments
    unicodes = {c for a, b in LETTERS for c in range(a, b + 1)}
    unicodes |= {ord(ch) for ch in page_plain(html) + js_plain(engine) if ord(ch) >= 0x20}
    letters = hashlib.sha256(''.join(map(chr, sorted(unicodes))).encode()).hexdigest()[:16]
    html = edition(html, 'web' if web else 'full')   # after the letters are counted, so that both versions share the fonts
    for token, (file, name, line) in FONTS.items():
        source = FONT_DIR / f'{file}.otf'
        recipe = f'{FONT_RECIPE}, line {line}, letters {letters}'
        data = copies.get(name + '.woff2', source, recipe, font_maker(unicodes, name, line))
        src = (f"url({data_uri(data, 'font/woff2')}) format('woff2')" if data
               else f"url({data_uri(source.read_bytes(), 'font/otf')}) format('opentype')")
        html = html.replace(token, src)
        for mid, base in MID_FONTS.items():
            if base == token:
                made = copies.get(name + '-mid.woff2', source, f'{recipe}, {MID_RECIPE}',
                                  lambda s, d=data: centred_from(d, s))
                html = html.replace(mid, f"url({data_uri(made, 'font/woff2')}) format('woff2')" if made else src)
    for name in NAMES:
        source = HERE / 'assets' / 'goods' / f'{name}.png'
        data = copies.get(f'{name}.webp', source, WEBP_RECIPE, webp)
        html = html.replace(f'@@GOOD_{name.upper()}@@', data_uri(data, 'image/webp') if data else data_uri(source.read_bytes(), 'image/png'))
        html = html.replace(f'@@WALL_{name.upper()}@@', data_uri((HERE / 'assets' / 'wall-icons' / f'{name}.svg').read_bytes(), 'image/svg+xml'))
    html = html.replace('@@WALL_BANK@@', data_uri((HERE / 'assets' / 'wall-icons' / 'bank.svg').read_bytes(), 'image/svg+xml'))
    # The selected Garden Arch art and its clickable Play region share geometry.
    # Art and clickable geometry use identical media queries, including on resize.
    start_meta = json.loads((START_ART_DIR / 'manifest.json').read_text())['assets']
    start_rules = []
    start_sources = []
    loading_sources = []
    for name in START_ART:
        art = start_meta[name]
        source = START_ART_DIR / art['file']
        assert sha(source.read_bytes()) == art['sha256'], f'{name}: start art changed without updating its manifest'
        data = copies.get(f'start-garden-arch-{name}.webp', source, WEBP_RECIPE, webp)
        uri = asset(f'start/{name}.webp', data, 'image/webp') if data else asset(f'start/{name}.png', source.read_bytes(), 'image/png')
        html = html.replace(f'@@START_{name.upper().replace("-", "_")}@@', uri)
        if art.get('media'):
            start_sources.append(f'<source media="{art["media"]}" srcset="{uri}" data-art="{name}">')
        loading = art['loading']
        source = START_ART_DIR / loading['file']
        assert sha(source.read_bytes()) == loading['sha256'], f'{name}: loading art changed without updating its manifest'
        data = copies.get(f'start-garden-arch-loading-{name}.webp', source, WEBP_RECIPE, webp)
        uri = asset(f'start/{name}-loading.webp', data, 'image/webp') if data else asset(f'start/{name}-loading.png', source.read_bytes(), 'image/png')
        html = html.replace(f'@@START_LOADING_{name.upper().replace("-", "_")}@@', uri)
        if art.get('media'):
            loading_sources.append(f'<source media="{art["media"]}" srcset="{uri}" data-art="{name}">')
        x, y, w, h = art['play']
        assert 0 < x < 1 and 0 < y < 1 and 0 < w <= 1 and 0 < h <= 1
        rule = (f'.first-frame {{ --art-ratio:{art["width"] / art["height"]}; '
                f'--crop-y:{art.get("crop_y", 0.5)}; '
                f'--play-x:{x * 100}%; --play-y:{y * 100}%; '
                f'--play-w:{w * 100}%; --play-h:{h * 100}%; }}')
        start_rules.append('@media ' + art['media'] + ' { ' + rule + ' }' if art.get('media') else rule)
    # <picture> chooses the first matching source. Reverse the CSS cascade so
    # the same narrowest match wins, while ultrawide supplies the default.
    html = html.replace('@@START_GEOMETRY@@', '\n'.join(reversed(start_rules)))
    html = html.replace('@@START_SOURCES@@', '\n        '.join(start_sources))
    html = html.replace('@@START_LOADING_SOURCES@@', '\n        '.join(loading_sources))
    # Setup and pre-game help share the selected landscape illustration.
    pregame = json.loads((PREGAME_ART_DIR / 'manifest.json').read_text())
    source = PREGAME_ART_DIR / pregame['file']
    assert sha(source.read_bytes()) == pregame['sha256'], 'pre-game art changed without updating its manifest'
    data = copies.get('pregame-lanterns-on-the-green.webp', source, WEBP_RECIPE, webp)
    uri = asset('start/characters.webp', data, 'image/webp') if data else asset('start/characters.png', source.read_bytes(), 'image/png')
    html = html.replace('@@PREGAME_BACKGROUND@@', uri)
    # The character window's portraits: the design chosen for each is in the manifest.
    busts = json.loads((BUST_DIR / 'manifest.json').read_text())['chosen']
    for name in BUSTS:
        source = BUST_DIR / f'{name}.png'
        assert sha(source.read_bytes()) == busts[name]['sha256'], f'{name}: portrait changed without updating its manifest'
        data = copies.get(f'bust-{name}.webp', source, WEBP_RECIPE, webp)
        html = html.replace(f'@@BUST_{name.upper()}@@', data_uri(data, 'image/webp') if data else data_uri(source.read_bytes(), 'image/png'))
    copies.save()
    # The music: finished files, as text at the very end of the page, so that the first
    # page does not wait for them. Only the tune being played is decoded.
    music = json.loads((HERE / 'assets' / 'music' / 'manifest.json').read_text())
    blocks = []
    for track in music['tracks']:
        data = (HERE / 'assets' / 'music' / track['file']).read_bytes()
        assert sha(data) == track['sha256'], f"{track['file']}: changed without updating its manifest"
        if web:
            track['file'] = asset(f"music/{track['file']}", data, 'audio/mpeg')
        else:
            blocks.append(f'<script type="text/plain" id="tune-{track["id"]}">{base64.b64encode(data).decode()}</script>')
    variants = []
    for v in music.get('variants', []):
        data = (HERE / 'assets' / 'music' / v['file']).read_bytes()
        assert sha(data) == v['sha256'], f"{v['file']}: changed without updating its manifest"
        if web:
            v['file'] = asset(f"music/{v['file']}", data, 'audio/mpeg')
        else:
            blocks.append(f'<script type="text/plain" id="tune-{v["id"]}">{base64.b64encode(data).decode()}</script>')
        variants.append({k: v[k] for k in ('id', 'parent', 'mood', 'title', 'pad', 'loop') + (('file',) if web else ())})
    html = html.replace('@@MUSIC_DATA@@', '\n'.join(blocks))
    html = html.replace('@@MUSIC_TRACKS@@', json.dumps({
        'default': music['default'],
        'tracks': [{k: t[k] for k in ('id', 'title', 'pad', 'loop') + (('file',) if web else ())} for t in music['tracks']],
        'variants': variants,
    }))
    # Musical stingers and acoustic cues: decoded lazily on first play (fetched on demand in the web build).
    sfx_manifest = json.loads((HERE / 'assets' / 'sfx' / 'manifest.json').read_text())
    sfx_blocks = []
    sfx_map = {}
    for s in sfx_manifest.get('sfx', []):
        data = (HERE / 'assets' / 'sfx' / s['file']).read_bytes()
        assert sha(data) == s['sha256'], f"sfx/{s['file']}: changed without updating its manifest"
        entry = {'id': s['id'], 'duck': s.get('duck', 0.4), 'gain': s.get('gain', 1.0), 'dur': s.get('dur', 4.0)}
        if web:
            entry['file'] = asset(f"sfx/{s['file']}", data, 'audio/mpeg')
        else:
            sfx_blocks.append(f'<script type="text/plain" id="sfx-{s["id"]}">{base64.b64encode(data).decode()}</script>')
        sfx_map[s['id']] = entry
    html = html.replace('@@SFX_DATA@@', '\n'.join(sfx_blocks))
    html = html.replace('@@SFX_TRACKS@@', json.dumps(sfx_map))
    film = HERE / 'assets' / 'intro.mp4'
    html = html.replace('@@INTRO_SRC@@', asset('intro.mp4', film.read_bytes(), 'video/mp4') if web else 'assets/intro.mp4')
    html = html.replace('@@ENGINE@@', engine)
    # the villagers' voices : how a bubble is read, then the chosen design, Workshop Chatter. Code only,
    # no text the game shows, so it is put in after the fonts' letters were gathered
    voices = HERE / 'assets' / 'voices'
    html = html.replace('@@VOICES@@', (voices / 'voice-core.js').read_text() + '\n' + (voices / 'workshop-chatter.js').read_text())
    for token in ('@@RULEBOOK_', '@@GUIDE_', '@@FONT', '@@GOOD_', '@@WALL_', '@@START_', '@@PREGAME_', '@@BUST_', '@@TALK_', '@@NEWS_', '@@TUTOR_', '@@WINDOW_', '@@ENGINE', '@@MUSIC_', '@@SFX_', '@@VOICES', '@@HOUSES_JS', '@@STALLS_JS'):
        assert token not in html, f'unspliced {token}'
    assert '@@INTRO_' not in html and '//[full]' not in html and '//[web]' not in html
    page = '<!doctype html>\n<html lang="en">\n' + html + '\n</html>\n'
    out = (WEB if web else HERE) / 'index.html'
    if web:
        page = page_plain(page)
        for name in ('manifest.webmanifest', 'impressum.html', PAPER.name, 'assets/app-icon-180.png', 'assets/app-icon-192.png', 'assets/app-icon-512.png', 'assets/app-icon-maskable-512.png',
                     'assets/fonts/GUST-FONT-LICENSE.txt', 'assets/fonts/README.txt'):
            source = PAPER if name == PAPER.name else HERE / ('web-pages/impressum.html' if name == 'impressum.html' else name)
            copy = WEB / name
            copy.parent.mkdir(parents=True, exist_ok=True)
            copy.write_bytes(source.read_bytes())
            used.add(copy)
        extra = [f for f in WEB.rglob('*') if f.is_file() and f != out and f not in used]
        if extra:
            print('not part of this build, left where they are:', ', '.join(str(f.relative_to(WEB)) for f in extra))
    out.write_text(page)
    print('wrote', out, f'{out.stat().st_size // 1024} KB')


if __name__ == '__main__':
    main(web='--web' in sys.argv[1:])
