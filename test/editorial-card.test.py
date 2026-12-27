import hashlib
import importlib.util
import io
from pathlib import Path
from PIL import Image
file = Path(__file__).resolve().parents[1] / "lib" / "editorial_card.py"
spec = importlib.util.spec_from_file_location("hkcard", file)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
def test():
    seen = set()
    title = "İstanbul’da çevre ve ulaşım için yeni çalışma açıklandı"
    for category in module.PALETTES:
        data = module.render_card({"title":title, "category":category})
        image = Image.open(io.BytesIO(data))
        assert image.size == (1200, 630) and image.mode == "RGB"
        assert 1000 < len(data) < 650000
        digest=hashlib.sha256(data).hexdigest()
        assert digest not in seen
        seen.add(digest)
        assert data == module.render_card({"title":title, "category":category})
    for title in ("İıĞğÜüŞşÖöÇç ve ₺", "Bir başlık ve yeni haber " * 6):
        data=module.render_card({"title":title.strip(), "category":"Gündem"})
        assert Image.open(io.BytesIO(data)).size == (1200,630)
    assert module.clean("<img>") == ""
    assert module.clean("A"*181) == ""
    print("P0b PNG çevrimdışı: 11 kategori, Türkçe, boyut, determinism ve uzun başlık OK.")
if __name__=="__main__":
    test()
