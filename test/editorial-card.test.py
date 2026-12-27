import hashlib
import importlib.util
import io
from pathlib import Path
from PIL import Image, ImageOps
file=Path(__file__).resolve().parents[1]/"lib"/"editorial_card.py"
spec=importlib.util.spec_from_file_location("hkcard",file)
module=importlib.util.module_from_spec(spec); spec.loader.exec_module(module)
def contained(box,size):
    w,h=size
    scale=max(w/1200,h/630)
    xoff=(1200-w/scale)/2; yoff=(630-h/scale)/2
    return box[0]>=xoff and box[2]<=1200-xoff and box[1]>=yoff and box[3]<=630-yoff
def test():
    seen=set()
    title="İstanbul’da çevre ve ulaşım için yeni çalışma açıklandı"
    for category in module.PALETTES:
        data=module.render_card({"title":title,"category":category})
        img=Image.open(io.BytesIO(data));assert img.size==(1200,630) and img.mode=="RGB"
        assert 1000<len(data)<650000
        digest=hashlib.sha256(data).hexdigest();assert digest not in seen;seen.add(digest)
        assert data==module.render_card({"title":title,"category":category})
        for size in ((370,312),(92,64)):
            assert contained(module.LABEL_BOX,size) and contained(module.ICON_BOX,size)
            crop=ImageOps.fit(img,size)
            assert crop.size==size
    # The headline is only a deterministic seed; it is not drawn.
    assert module.render_card({"title":title,"category":"Gündem"})!=module.render_card({"title":"Başka bir haber","category":"Gündem"})
    for title in ("İıĞğÜüŞşÖöÇç ve ₺","Bir başlık ve yeni haber "*6):
        assert Image.open(io.BytesIO(module.render_card({"title":title.strip(),"category":"Gündem"}))).size==(1200,630)
    assert module.clean("<img>")=="" and module.clean("A"*181)==""
    print("P0b hibrit B: 11 kategori, PNG, 370x312 + 92x64 merkez crop kutuları, determinism ve Türkçe seed OK.")
if __name__=="__main__":
    test()
