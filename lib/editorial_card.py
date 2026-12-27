"""Original 1200x630 Haber Kadrajı editorial card. Local raster only; no network."""
import io
import hashlib
import json
import sys
import unicodedata
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps, __version__ as PIL_VERSION
if PIL_VERSION != "13.0.0":
    raise RuntimeError("Pillow 13.0.0 required for deterministic card rendering")

W, H = 1200, 630
FONT = Path(__file__).resolve().parents[1] / "assets" / "fonts" / "HKEditorialSans-Bold.ttf"
# Each palette is (dark base, deep category tint, pale accent, original geometry).
PALETTES = {
    "Gündem": ("#101B2D","#58263E","#F3B4C7","newspaper"),
    "Son Dakika": ("#151B29","#692331","#FFC1C5","clock"),
    "Ekonomi": ("#13251F","#1A5445","#B1E8CD","economy"),
    "Spor": ("#271D19","#693820","#FFD2A6","sport"),
    "Teknoloji": ("#171C35","#34396C","#BFCBFF","chip"),
    "Dünya": ("#102331","#1C5266","#ABDFEC","globe"),
    "Sağlık": ("#152B2B","#20564F","#B7EAE0","pulse"),
    "Kültür-Sanat": ("#292218","#674A2A","#FFE0A6","book"),
    "Magazin": ("#291C32","#603253","#F3C0E1","spark"),
    "Yaşam": ("#20291B","#485B30","#D3E7AF","leaf"),
    "Amasya": ("#2B261C","#5D482D","#F1DAAE","landscape"),
}
DEFAULT = ("#182332","#354C5C","#D1E0EA","newspaper")
LABEL_BOX=(465,32,735,86)
ICON_BOX=(472,108,728,363)

def font(size):
    return ImageFont.truetype(str(FONT), size)

def clean(value, limit=180):
    value = unicodedata.normalize("NFC", str(value or ""))
    # The self-contained font contains Latin, Turkish and standard punctuation.
    # Unsupported characters are rejected instead of rendering false or missing glyphs.
    value = " ".join(value.split())
    if len(value) > limit or not value or any(not (
        0x20 <= ord(c) < 0x250 or 0x2000 <= ord(c) < 0x2070
        or 0x20A0 <= ord(c) < 0x20D0 or ord(c) in (0x2190,0x2192,0x2212)) for c in value):
        return ""
    if any(unicodedata.category(c) in ("Cc", "Cf", "Cs") for c in value) or "<" in value or ">" in value:
        return ""
    return value

def icon(draw, kind, color):
    # Original geometric pictograms, intentionally non-photographic and non-data-bearing.
    c, w = color, 11
    draw.ellipse((902, 176, 1134, 408), outline=c, width=3)
    if kind == "newspaper":
        draw.rounded_rectangle((941, 224, 1093, 362), radius=16, outline=c, width=w)
        draw.rectangle((962, 246, 1003, 282), fill=c)
        for y in (248, 271, 302, 328):
            draw.line((1020 if y < 290 else 963, y, 1070, y), fill=c, width=8)
    elif kind == "clock":
        draw.ellipse((946, 216, 1088, 358), outline=c, width=w)
        draw.line((1017, 287, 1017, 246), fill=c, width=w)
        draw.line((1017, 287, 1052, 310), fill=c, width=w)
        draw.ellipse((1008, 278, 1026, 296), fill=c)
    elif kind == "economy":
        # Three equal abstract tokens; no graph, direction, numbers or implied trend.
        draw.ellipse((949, 246, 1033, 330), outline=c, width=w)
        draw.ellipse((1001, 246, 1085, 330), outline=c, width=w)
        draw.line((967, 288, 1015, 288), fill=c, width=7)
        draw.line((1043, 270, 1043, 306), fill=c, width=7)
        draw.line((1025, 288, 1061, 288), fill=c, width=7)
    elif kind == "sport":
        draw.ellipse((945, 215, 1091, 361), outline=c, width=w)
        draw.polygon(((1017, 250),(1050,274),(1037,313),(998,313),(985,274)),outline=c,width=w)
        for a,b in (((1017,250),(1017,215)),((1050,274),(1089,262)),((1037,313),(1066,348)),((998,313),(970,348)),((985,274),(947,262))):
            draw.line((*a,*b), fill=c, width=w)
    elif kind == "chip":
        draw.rounded_rectangle((962, 234, 1074, 346), radius=15, outline=c, width=w)
        draw.rounded_rectangle((988, 260, 1048, 320), radius=8, fill=c)
        for d in (976,1004,1032,1060):
            draw.line((d,218,d,234), fill=c,width=7); draw.line((d,346,d,362),fill=c,width=7)
            draw.line((946,d-726,962,d-726),fill=c,width=7); draw.line((1074,d-726,1090,d-726),fill=c,width=7)
    elif kind == "globe":
        draw.ellipse((945, 215, 1091, 361), outline=c,width=w)
        draw.ellipse((982,215,1054,361),outline=c,width=7)
        draw.line((945,288,1091,288),fill=c,width=7)
        draw.arc((951,230,1085,285),0,180,fill=c,width=6)
        draw.arc((951,291,1085,346),180,360,fill=c,width=6)
    elif kind == "pulse":
        draw.line((937,292,984,292,1000,252,1021,329,1041,281,1099,281),fill=c,width=w,joint="curve")
    elif kind == "book":
        draw.polygon(((945,237),(1017,254),(1090,237),(1090,340),(1017,352),(945,340)),outline=c,width=w)
        draw.line((1017,254,1017,352),fill=c,width=w)
    elif kind == "spark":
        draw.polygon(((1017,218),(1030,271),(1083,288),(1030,305),(1017,358),(1003,305),(950,288),(1003,271)),fill=c)
        draw.ellipse((1069,224,1091,246),fill=c)
        draw.ellipse((949,330,967,348),fill=c)
    elif kind == "leaf":
        draw.ellipse((964,220,1072,352),outline=c,width=w)
        draw.line((981,334,1058,237),fill=c,width=w)
        draw.line((1003,307,979,270),fill=c,width=8)
        draw.line((1027,277,1050,296),fill=c,width=8)
    elif kind == "landscape":
        draw.polygon(((940,333),(983,253),(1027,320),(1056,270),(1097,333)),outline=c,width=w)
        draw.arc((944,300,1090,372),5,175,fill=c,width=7)

def render_card(payload):
    if not isinstance(payload, dict):
        raise ValueError("invalid card input")
    title=clean(payload.get("title"))
    category=clean(payload.get("category"),32)
    if not title:
        raise ValueError("unsupported title")
    base,tint,accent,kind=PALETTES.get(category,DEFAULT)
    # Headline is used only as a deterministic seed, never rasterized. The existing site theme draws titles and brand.
    seed=hashlib.sha256(title.encode("utf-8")).digest()
    field=Image.linear_gradient("L").resize((W,H)).rotate(180)
    image=ImageOps.colorize(field,black=base,white=tint)
    # Soft geometry, not a photograph, map, chart or statistic. The lower area stays dark for theme overlays.
    halo=Image.radial_gradient("L").resize((W,H),Image.Resampling.BICUBIC)
    halo=ImageOps.invert(halo).point(lambda v: v*0.16)
    layer=Image.new("RGB",(W,H),accent)
    image.paste(layer,(0,0),halo)
    draw=ImageDraw.Draw(image,"RGBA")
    for i in range(3):
        inset=30+i*86+(seed[i+2]%15)
        draw.line((inset,0,inset+280,410),fill=(*Image.new("RGB",(1,1),accent).getpixel((0,0)),16),width=2)
    # Category symbol above title overlay safe zone, horizontally centered for narrow center crop.
    symbol=Image.new("RGBA",(W,H),(0,0,0,0))
    icon(ImageDraw.Draw(symbol),kind,accent)
    cropped=symbol.crop((890,165,1146,420))
    image.paste(cropped,(ICON_BOX[0],ICON_BOX[1]),cropped)
    # Explicit representative label, in the upper center common to landscape and center-cropped cards.
    draw=ImageDraw.Draw(image)
    draw.rounded_rectangle(LABEL_BOX,radius=17,fill="#111B27",outline=accent,width=2)
    label="TEMSİLİ GÖRSEL"
    f=font(25)
    draw.text((600,59),label,font=f,fill="#FFFFFF",anchor="mm")
    # No text headline, logo, category word or event claim. Article figcaption repeats the representative status.
    out=io.BytesIO();image.save(out,format="PNG",compress_level=8)
    return out.getvalue()

if __name__ == "__main__":
    raw=sys.stdin.buffer.read(4097)
    if len(raw)>4096:
        raise SystemExit("card request too large")
    sys.stdout.buffer.write(render_card(json.loads(raw.decode("utf-8"))))
