"""Vérifie le site statique local ou publié, sans lancer de navigateur."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from urllib.parse import unquote, urljoin, urlsplit
from urllib.request import HTTPRedirectHandler, build_opener
import xml.etree.ElementTree as ET

ORIGIN = "https://lecontinentstore.github.io"
ROOT = Path(__file__).resolve().parent.parent
NAMESPACE = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
VERIFY = re.compile(r"google[0-9a-f]+\.html$", re.I)


class Page(HTMLParser):
    def __init__(self, content):
        super().__init__(convert_charrefs=True)
        self.refs = []
        self.ids = set()
        self.canonicals = []
        self.descriptions = []
        self.robots = []
        self.images_without_alt = []
        self.data = {"title": [], "h1": [], "script": []}
        self.active = None
        self.feed(content)

    def handle_starttag(self, tag, attributes):
        attr = dict(attributes)
        if attr.get("id"):
            self.ids.add(attr["id"])
        if tag == "link" and attr.get("rel") == "canonical":
            self.canonicals.append(attr.get("href"))
            return
        if tag == "meta":
            if attr.get("name", "").lower() in {"robots", "googlebot"}:
                self.robots.append(attr.get("content", ""))
            if attr.get("name") == "description":
                self.descriptions.append(attr.get("content", ""))
        if tag in {"a", "link"} and attr.get("href"):
            self.refs.append(attr["href"])
        if tag in {"img", "source", "script", "video"} and attr.get("src"):
            self.refs.append(attr["src"])
        if tag == "img" and "alt" not in attr:
            self.images_without_alt.append(attr.get("src"))
        if tag in {"title", "h1"} or tag == "script" and attr.get("type") == "application/ld+json":
            self.active = tag
            self.data[tag].append("")

    def handle_data(self, data):
        if self.active:
            self.data[self.active][-1] += data

    def handle_endtag(self, tag):
        if tag == self.active:
            self.active = None


class DirectResponse(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", help="Adresse HTTP du site de test ou de production")
    args = parser.parse_args()
    base = args.base.rstrip("/") if args.base else None

    def get(route, mime=None):
        if not base:
            return (ROOT / unquote(urlsplit(route).path).lstrip("/") / "index.html").read_bytes() if urlsplit(route).path.endswith("/") else (ROOT / unquote(urlsplit(route).path).lstrip("/")).read_bytes()
        with build_opener(DirectResponse()).open(base + route, timeout=20) as response:
            assert response.status == 200, (route, response.status)
            assert not re.search(r"\b(?:noindex|nofollow|none)\b", response.headers.get("X-Robots-Tag", ""), re.I), route
            if mime:
                assert response.headers.get_content_type() in mime, (route, response.headers.get_content_type())
            return response.read()

    sitemap = ET.fromstring(get("/sitemap.xml", {"application/xml", "text/xml"}))
    assert sitemap.tag == NAMESPACE + "urlset", "Espace de noms du sitemap"
    urls = [row.findtext(NAMESPACE + "loc") for row in sitemap]
    assert len(set(urls)) == len(urls), "Doublons dans le sitemap"
    routes = []
    for url in urls:
        parts = urlsplit(url)
        assert f"{parts.scheme}://{parts.netloc}" == ORIGIN and not parts.query and not parts.fragment, url
        assert parts.path != "/index.html", url
        routes.append(parts.path)
    expected_root = {"/" if p.name == "index.html" else "/" + p.name for p in ROOT.glob("*.html") if p.name != "404.html" and not p.name.startswith("_") and not VERIFY.fullmatch(p.name)}  # _proto.html : brouillon
    expected_products = {"/maillots/" + p.name for p in (ROOT / "maillots").glob("*.html")}
    assert set(routes) == expected_root | expected_products, set(routes) ^ (expected_root | expected_products)
    robots = get("/robots.txt", {"text/plain"}).decode("utf-8")
    assert re.search(r"(?im)^Sitemap:\s*" + re.escape(ORIGIN) + r"/sitemap\.xml\s*$", robots)
    assert not re.search(r"(?im)^Disallow:\s*\S", robots), "Restriction d’exploration"

    def read_page(route):
        page = Page(get(route, {"text/html"}).decode("utf-8"))
        assert page.canonicals == [ORIGIN + route], (route, page.canonicals)
        for field in [page.data["title"], page.data["h1"], page.descriptions]:
            assert len(field) == 1 and field[0].strip(), (route, field)
        assert not any(re.search(r"\b(?:noindex|nofollow|none)\b", value, re.I) for value in page.robots), route
        assert not page.images_without_alt, (route, page.images_without_alt)
        structured = [json.loads(value) for value in page.data["script"]]
        if route in expected_products:
            assert len(structured) == 1
            product = structured[0]
            offer = product["offers"]
            assert product["@type"] == "Product" and offer["@type"] == "Offer", route
            assert product["url"] == offer["url"] == ORIGIN + route, route
            assert product["name"] == page.data["h1"][0] and offer["priceCurrency"] == "EUR" and offer["price"] > 0, route
            assert "/?maillot=" + product["sku"] + "#pays" in page.refs, route
            assert any(urljoin(ORIGIN + route, ref).split("?")[0] in product["image"] for ref in page.refs), route
        return route, page

    with ThreadPoolExecutor(max_workers=12) as executor:
        pages = dict(executor.map(read_page, routes))
        for field in ("title", "description"):
            values = [p.descriptions[0] if field == "description" else p.data[field][0] for p in pages.values()]
            assert len(set(values)) == len(values), f"{field} dupliqué"
        linked_products = {urlsplit(urljoin(ORIGIN + "/maillots.html", ref)).path for ref in pages["/maillots.html"].refs}
        assert expected_products <= linked_products, expected_products - linked_products
        assert "/maillots.html" in {urlsplit(urljoin(ORIGIN + "/", ref)).path for ref in pages["/"].refs}
        assets = set()
        for route, page in pages.items():
            for ref in page.refs:
                target = urlsplit(urljoin(ORIGIN + route, ref))
                if target.scheme != "https" or target.netloc != urlsplit(ORIGIN).netloc:
                    continue
                target_page = pages.get(target.path)
                if target.fragment and target_page:
                    assert unquote(target.fragment) in target_page.ids, (route, ref)
                if target.path not in pages:
                    assets.add(target.path)
        assets.update("/" + p.name for p in ROOT.glob("google*.html") if VERIFY.fullmatch(p.name))
        for _ in executor.map(get, sorted(assets)):
            pass
    print(f"{len(pages)} pages canoniques ({len(expected_products)} produits), {len(assets)} ressources et fichiers de vérification, sitemap et robots validés.")


if __name__ == "__main__":
    main()
