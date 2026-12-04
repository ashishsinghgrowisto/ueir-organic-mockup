"""Build a static, offline-capable clone of ueirorganic.com from the browser capture.

Usage: python3 build.py <capture_dir> <out_dir>
"""
import json, os, re, shutil, sys, posixpath

CAP, OUT = sys.argv[1], sys.argv[2]
DOMAIN = 'ueirorganic.com'
LIVE = 'https://ueirorganic.com'

m = json.load(open(os.path.join(CAP, 'manifest.json')))
pages = {v: k for k, v in m['pages'].items()}          # path -> captured file
assets = {v: k for k, v in m['assets'].items()}        # /cdn/shop/... -> captured file

def page_file(path):
    if path == '/':
        return 'index.html'
    return path.strip('/') + '.html'

if os.path.exists(OUT):
    shutil.rmtree(OUT)
os.makedirs(OUT)

# ---------- assets: keep original folder structure (minus leading slash) ----------
VIDEO_720 = {}
for p, f in assets.items():
    dst = os.path.join(OUT, p.lstrip('/'))
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copyfile(os.path.join(CAP, f), dst)
    mm = re.search(r'/([0-9a-f]{20,})\.HD-720p', p)
    if mm:
        VIDEO_720[mm.group(1)] = p

def asset_local(path):
    """Return local root-relative path for a /cdn/shop asset, or None if not captured."""
    path = path.split('?')[0].split('#')[0]
    if path in assets:
        return path
    mm = re.search(r'/([0-9a-f]{20,})\.(SD-480p|HD-1080p)[^/]*\.mp4$', path)
    if mm and mm.group(1) in VIDEO_720:
        return VIDEO_720[mm.group(1)]
    return None

def rel(from_file, root_path):
    """Relative URL from an output file (posix, relative to OUT) to a root path."""
    start = posixpath.dirname(from_file) or '.'
    return posixpath.relpath(root_path.lstrip('/') or '.', start)

# ---------- CSS files: rewrite absolute asset refs relative to the css file ----------
ABS_ASSET = re.compile(r'(?:https?:)?//' + re.escape(DOMAIN) + r'(/cdn/shop/[^"\'\s)>,]+)')
for p in assets:
    if p.endswith('.css') or p.endswith('.js'):
        fp = os.path.join(OUT, p.lstrip('/'))
        s = open(fp, encoding='utf-8', errors='ignore').read()
        def css_sub(mo, cur=p.lstrip('/')):
            loc = asset_local(mo.group(1))
            return rel(cur, loc) if loc else LIVE + mo.group(1)
        if p.endswith('.css'):
            s2 = ABS_ASSET.sub(css_sub, s)
        else:
            s2 = s  # JS: leave untouched
        if s2 != s:
            open(fp, 'w', encoding='utf-8').write(s2)

# ---------- tracking scripts to strip ----------
TRACK_SRC = re.compile(r'googletagmanager|google-analytics|gokwik|facebook\.net|connect\.facebook|clarity\.ms|hotjar|'
                       r'perf-kit|trekkie|web-pixels|monorail|/checkouts/internal/preloads|doubleclick', re.I)
TRACK_INLINE = re.compile(r"gtag\(|fbq\(|trekkie|web-pixels|webPixelsManager|monorail|GoogleAnalyticsObject|"
                          r"clarity\(|dataLayer\.push|_learnq|gokwik|kwikpass", re.I)
SCRIPT_RE = re.compile(r'<script\b([^>]*)>(.*?)</script>', re.S | re.I)
NOSCRIPT_RE = re.compile(r'<noscript>\s*<img[^>]*(facebook|google)[^>]*>\s*</noscript>', re.I)

def strip_tracking(html):
    def sub(mo):
        attrs, body = mo.group(1), mo.group(2)
        src = re.search(r'src="([^"]*)"', attrs)
        if src and TRACK_SRC.search(src.group(1)):
            return ''
        if not src and 'Shopify.shop =' in body:
            return mo.group(0)  # core storefront config (routes, currency) the theme depends on
        if not src and TRACK_INLINE.search(body) and 'application/json' not in attrs and 'ld+json' not in attrs:
            return ''
        return mo.group(0)
    html = SCRIPT_RE.sub(sub, html)
    return NOSCRIPT_RE.sub('', html)

# ---------- page rewriting ----------
HREF_RE = re.compile(r'(href|action)=(["\'])(/(?!/)[^"\']*)\2')
ESC_ASSET = re.compile(r'(?:https?:)?\\/\\/' + re.escape(DOMAIN) + r'(\\/cdn\\/shop\\/[^"\'\s?\\]*(?:\\/[^"\'\s?\\]*)*)(?:\?[^"\'\s]*)?')
ABS_ASSET_Q = re.compile(r'(?:https?:)?//' + re.escape(DOMAIN) + r'(/cdn/shop/[^"\'\s)>,?]+)(?:\?[^"\'\s)>,]*)?')
ABS_SITE = re.compile(r'(?<=["\'])(?:https?:)?//' + re.escape(DOMAIN) + r'(/[^"\']*)?(?=["\'])')

def link_target(cur, path):
    base, sep, frag = path.partition('#')
    clean = base.split('?')[0]
    if clean.endswith('/') and clean != '/':
        clean = clean.rstrip('/')
    if clean in pages:
        return rel(cur, page_file(clean)) + (('#' + frag) if frag else '')
    if clean.startswith('/cdn/shop/'):
        loc = asset_local(clean)
        if loc:
            return rel(cur, loc)
    return LIVE + path  # not captured: open the live site

for path, f in pages.items():
    out_name = page_file(path)
    html = open(os.path.join(CAP, f), encoding='utf-8').read()
    html = strip_tracking(html)
    html = re.sub(r'(?:https?:)?//ueirorganic\.com/cdn/shopifycloud/', 'https://cdn.shopify.com/shopifycloud/', html)
    html = html.replace('\\/\\/ueirorganic.com\\/cdn\\/shopifycloud\\/', 'https:\\/\\/cdn.shopify.com\\/shopifycloud\\/')

    def a_sub(mo):
        loc = asset_local(mo.group(1))
        return rel(out_name, loc) if loc else LIVE + mo.group(1)
    html = ABS_ASSET_Q.sub(a_sub, html)

    def e_sub(mo):
        p = mo.group(1).replace('\\/', '/')
        loc = asset_local(p)
        if loc:
            return rel(out_name, loc).replace('/', '\\/')
        return (LIVE + p).replace('/', '\\/')
    html = ESC_ASSET.sub(e_sub, html)

    def s_sub(mo):
        p = mo.group(1) or '/'
        return link_target(out_name, p)
    html = ABS_SITE.sub(s_sub, html)

    html = HREF_RE.sub(lambda mo: f'{mo.group(1)}={mo.group(2)}{link_target(out_name, mo.group(3))}{mo.group(2)}', html)
    # srcset / data-src with root-relative asset paths
    html = re.sub(r'(?<=[\s"\',])(/cdn/shop/[^"\'\s,)]+)',
                  lambda mo: (rel(out_name, asset_local(mo.group(1))) if asset_local(mo.group(1)) else LIVE + mo.group(1)), html)

    # url() in inline styles / CSS variables resolves against the stylesheet, so use root paths there
    html = re.sub(r'url\((["\']?)(?:\.\./)*(cdn/shop/)', r'url(\1/\2', html)
    dst = os.path.join(OUT, out_name)
    os.makedirs(os.path.dirname(dst) or OUT, exist_ok=True)
    open(dst, 'w', encoding='utf-8').write(html)

# static stubs so the theme's cart calls succeed (empty cart)
EMPTY_CART = json.dumps({"token":"mock","note":None,"attributes":{},"original_total_price":0,"total_price":0,
    "total_discount":0,"total_weight":0,"item_count":0,"items":[],"requires_shipping":False,"currency":"INR",
    "items_subtotal_price":0,"cart_level_discount_applications":[]})
for n in ['cart.js','cart.json']:
    open(os.path.join(OUT, n),'w').write(EMPTY_CART)
# mockup has no backend: make Vercel serve clean URLs and fall back gracefully
json.dump({"cleanUrls": False, "trailingSlash": False, "headers":[{"source":"/cart.(js|json)","headers":[{"key":"Content-Type","value":"application/json"}]}]}, open(os.path.join(OUT, 'vercel.json'), 'w'))
print('pages', len(pages), 'assets', len(assets))
