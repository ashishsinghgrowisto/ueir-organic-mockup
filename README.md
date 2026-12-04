# Ueir Organic — static site replica

Pixel-match static clone of ueirorganic.com: the home page plus every page linked from the header and footer
(38 pages), captured from the live Shopify storefront on 2026-12-04, with theme CSS/JS, images, fonts and
videos stored locally under `cdn/shop/`.

- Product links and pages that were not captured open on the live site.
- No backend: cart, search results, filters and app widgets that call Shopify APIs show their empty/default state.
- Analytics, ad and pixel requests are stripped and blocked by a Content-Security-Policy (only self, Shopify CDN, Google Fonts, YouTube and Judge.me are allowed).

`build_ueir_clone.py <capture_dir> <out_dir>` regenerates the site from a browser capture.
