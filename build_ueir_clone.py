"""Build a static, offline-capable clone of ueirorganic.com from the browser capture.

Usage: python3 build.py <capture_dir> <out_dir>
"""
import json, os, re, shutil, sys, posixpath

CAP, OUT = sys.argv[1], sys.argv[2]
DOMAIN = 'ueirorganic.com'
LIVE = 'https://ueirorganic.com'
# public Shopify CDN path for this store's files (shop id 74432315690); not behind Cloudflare
CDN_BASE = 'https://cdn.shopify.com/s/files/1/0744/3231/5690'

def remote_asset(p):
    p = p.split('?')[0]
    return CDN_BASE + p[len('/cdn/shop'):] if p.startswith('/cdn/shop/') else LIVE + p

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
            return rel(cur, loc) if loc else remote_asset(mo.group(1))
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
                          r"clarity\(|dataLayer\.push|_learnq|gokwik|kwikpass|googletagmanager\.com/gtm\.js|google_analytics_4", re.I)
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
ABS_SITE = re.compile(r'(?<=["\'])(?:https?:)?//' + re.escape(DOMAIN) + r'(/[^"\'\s]*)?\s*(?=["\'])')

def link_target(cur, path):
    path = path.strip()
    base, sep, frag = path.partition('#')
    clean = base.split('?')[0]
    if clean.endswith('/') and clean != '/':
        clean = clean.rstrip('/')
    if clean in pages:
        return rel(cur, page_file(clean)) + (('#' + frag) if frag else '')
    if clean.startswith('/cdn/shop/'):
        loc = asset_local(clean)
        return rel(cur, loc) if loc else remote_asset(clean)
    return LIVE + path  # not captured: open the live site

# ---------- theme "sections" responses (mega menu, mini cart, login sidebar ...) ----------
def root_link(path):
    """Root-absolute URL for content injected at runtime (depth-independent)."""
    path = path.strip()
    base, sep, frag = path.partition('#')
    clean = base.split('?')[0]
    if clean.endswith('/') and clean != '/':
        clean = clean.rstrip('/')
    if clean.startswith('/cdn/shop/'):
        return asset_local(clean) or remote_asset(clean)
    if clean in pages:
        return '/' + page_file(clean) + (('#' + frag) if frag else '')
    return LIVE + path

def fix_fragment(html):
    html = strip_tracking(html)
    html = re.sub(r'(?:https?:)?//ueirorganic\.com/cdn/shopifycloud/', 'https://cdn.shopify.com/shopifycloud/', html)
    def a_sub(mo):
        loc = asset_local(mo.group(1))
        return loc if loc else remote_asset(mo.group(1))
    html = ABS_ASSET_Q.sub(a_sub, html)
    html = ABS_SITE.sub(lambda mo: root_link(mo.group(1) or '/'), html)
    html = HREF_RE.sub(lambda mo: f'{mo.group(1)}={mo.group(2)}{root_link(mo.group(3))}{mo.group(2)}', html)
    return html

SECTIONS_SRC = os.path.join(CAP, 'sections.json')
SHIM = ''
if os.path.exists(SECTIONS_SRC):
    secs = json.load(open(SECTIONS_SRC, encoding='utf-8'))
    os.makedirs(os.path.join(OUT, '_sections'), exist_ok=True)
    have = []
    for key, body in secs.items():
        if body.lstrip().startswith('{'):
            data = {k: fix_fragment(v) for k, v in json.loads(body).items()}
            open(os.path.join(OUT, '_sections', 'multi__' + key.replace(',', '__') + '.json'), 'w', encoding='utf-8').write(json.dumps(data))
            have.append('multi__' + key.replace(',', '__'))
        else:
            open(os.path.join(OUT, '_sections', key + '.html'), 'w', encoding='utf-8').write(fix_fragment(body))
            have.append(key)
    # Static hosts ignore ?sections= / ?section_id=, so route those theme requests to the captured files.
    SHIM = ('<script>(function(){var H=' + json.dumps(sorted(have)) + ',F=window.fetch;'
            'window.fetch=function(u,o){try{var s=typeof u==="string"?u:(u&&u.url)||"",x=new URL(s,location.href);'
            'if(x.origin===location.origin){var m=x.searchParams.get("sections"),i=x.searchParams.get("section_id");'
            'if(m){var k="multi__"+m.split(",").join("__");if(H.indexOf(k)>-1)return F("/_sections/"+k+".json",o)}'
            'if(i&&H.indexOf(i)>-1)return F("/_sections/"+i+".html",o);'
            # anything else that needs the Shopify backend gets an empty reply, never the HTML page itself
            'if(m||i||x.searchParams.get("view")||/^\\/(apps|recommendations|search)\\b/.test(x.pathname)){'
            'var j=!!m||/^\\/apps\\b/.test(x.pathname);'
            'return Promise.resolve(new Response(j?"{}":"",{status:200,headers:{"Content-Type":j?"application/json":"text/html"}}))}'
            '}}catch(e){}return F.apply(this,arguments)}})();</script>')

JM = 'https://*.judge.me https://judge.me'
CSP = ('<meta http-equiv="Content-Security-Policy" content="'
       "default-src 'self'; "
       "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.shopify.com " + JM + "; "
       "style-src 'self' 'unsafe-inline' https://cdn.shopify.com https://fonts.googleapis.com " + JM + "; "
       "font-src 'self' data: https://cdn.shopify.com https://fonts.gstatic.com " + JM + "; "
       "img-src 'self' data: blob: https://cdn.shopify.com https://ueirorganic.com " + JM + "; "
       "media-src 'self' blob: https://cdn.shopify.com; "
       "connect-src 'self' https://cdn.shopify.com " + JM + "; "
       "frame-src https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com" + '">')

for path, f in pages.items():
    out_name = page_file(path)
    html = open(os.path.join(CAP, f), encoding='utf-8').read()
    html = strip_tracking(html)
    html = re.sub(r'(?:https?:)?//ueirorganic\.com/cdn/shopifycloud/', 'https://cdn.shopify.com/shopifycloud/', html)
    html = html.replace('\\/\\/ueirorganic.com\\/cdn\\/shopifycloud\\/', 'https:\\/\\/cdn.shopify.com\\/shopifycloud\\/')

    def a_sub(mo):
        loc = asset_local(mo.group(1))
        return rel(out_name, loc) if loc else remote_asset(mo.group(1))
    html = ABS_ASSET_Q.sub(a_sub, html)

    def e_sub(mo):
        p = mo.group(1).replace('\\/', '/')
        loc = asset_local(p)
        if loc:
            return rel(out_name, loc).replace('/', '\\/')
        return remote_asset(p).replace('/', '\\/')
    html = ESC_ASSET.sub(e_sub, html)

    def s_sub(mo):
        p = mo.group(1) or '/'
        return link_target(out_name, p)
    html = ABS_SITE.sub(s_sub, html)

    html = HREF_RE.sub(lambda mo: f'{mo.group(1)}={mo.group(2)}{link_target(out_name, mo.group(3))}{mo.group(2)}', html)
    # srcset / data-src with root-relative asset paths
    html = re.sub(r'(?<=[\s"\',])(/cdn/shop/[^"\'\s,)]+)',
                  lambda mo: (rel(out_name, asset_local(mo.group(1))) if asset_local(mo.group(1)) else remote_asset(mo.group(1))), html)

    # url() in inline styles / CSS variables resolves against the stylesheet, so use root paths there
    html = re.sub(r'url\((["\']?)(?:\.\./)*(cdn/shop/)', r'url(\1/\2', html)
    head_inject = CSP + SHIM
    html = re.sub(r'(<head[^>]*>)', lambda mo: mo.group(1) + head_inject, html, count=1)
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
