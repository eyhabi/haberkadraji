import ast
import html
import re
import textwrap
from pathlib import Path
from urllib.parse import urlencode

source = (Path(__file__).resolve().parents[1] / ".github/workflows/sosyal.yml").read_text(encoding="utf-8")
block = textwrap.dedent(source.split("        run: |\n", 1)[1])
tree = ast.parse(block)
# Load article/publish functions only. Never execute imports, state or network code.
only = ast.Module(body=[x for x in tree.body if isinstance(x, ast.FunctionDef)
                       and x.name in ("clean","clip","article","publish")], type_ignores=[])
calls = []
class Response:
    def json(self):
        return {"ok": True}
class Requests:
    class RequestException(Exception):
        pass
    def post(self, url, *, json, timeout):
        calls.append((url, json, timeout))
        assert url.endswith("/sendMessage")
        assert "photo" not in json and "media" not in json
        assert json["link_preview_options"]["is_disabled"]
        assert json["allow_paid_broadcast"] is False
        return Response()
g = {"html": html, "re": re, "urlencode": urlencode, "requests": Requests(),
     "base": "https://haberkadraji.blogspot.com/", "e": {"BOT": "offline", "CHANNEL": "@fixture"}}
exec(compile(only, "<social fixture>", "exec"), g)
fixture = {"title": {"$t": "Örnek haber"},
           "content": {"$t": "<img src='https://wire.example/unknown.jpg'><p>Örnek haberin açıklama metni burada, bu metin yeterince uzun.</p>"},
           "link": [{"rel":"alternate", "href":"https://haberkadraji.blogspot.com/fixture.html"}]}
caption, share = g["article"](fixture)
assert "wire.example" not in caption
assert g["publish"](fixture) is True
assert g["publish"](fixture, mid=12) is False
assert len(calls) == 1
assert "sendPhoto" not in source and "editMessageMedia" not in source
print("SOSYAL OFFLINE: metin mesajı, eskiye dokunmama, gerçek ağ çağrısı 0.")
