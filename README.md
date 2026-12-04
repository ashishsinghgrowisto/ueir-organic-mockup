# Ueir Organic — static site replica

Pixel-match static clone of ueirorganic.com: the home page plus every page linked from the header and footer
(38 pages), captured from the live Shopify storefront on 2026-12-04, with theme CSS/JS, images, fonts and
videos stored locally under `cdn/shop/`.

- Product links and pages that were not captured open on the live site.
- No backend: cart, search results, filters and app widgets that call Shopify APIs show their empty/default state.
- Analytics, ad and pixel requests are stripped and blocked by a Content-Security-Policy (only self, Shopify CDN, Google Fonts, YouTube and Judge.me are allowed).

`build_ueir_clone.py <capture_dir> <out_dir>` regenerates the site from a browser capture.

## CRO version

Every page has a floating **Original / CRO version** toggle (bottom-left). `?cro=1` opens a page in the CRO version
and remembers it; `?cro=0` switches back. The CRO layer lives in `cro_src/` (`cro.css`, `cro.js`) and is copied to
`/cro/` with `data.json` (sizes, prices, ratings, real Judge.me reviews, product copy) built from the live store.

| Area | Changes |
|---|---|
| Sitewide / home | Offer bar · trust strip under hero · Bestsellers rail + New Products as a rail · customer reviews with aggregate rating · deal countdown |
| Category pages / cards | % OFF badge · pack size + price per kg/100 g · one-tap "Choose size" sheet · 2-line titles · product count + sticky Filter/Sort · tags (Bestseller, Combo, Millet, Gluten-free) |
| Product page (rice, noodles combo) | Rating link under title · offers box · per-kg size buttons with Best value · pincode delivery check · trust strip · About / How to cook / Delivery & returns / FAQ · sticky section tabs · Frequently bought together · product story viewer |
| Cart drawer | Savings + total on the checkout button · free-delivery suggestions · visible coupon field · payment/replacement/delivery reassurance · empty state with bestsellers |

Mockup-only behaviour: the cart is kept in the browser, checkout is not connected, the pincode check uses the
store's published delivery windows (TN 3 days, rest of India 5–7 working days), and the deal countdown ends at
local midnight until a real end date is set.
