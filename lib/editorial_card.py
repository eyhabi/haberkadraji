"""Original 1200x630 Haber Kadrajı editorial card. Local raster only; no network."""
import io
import json
import sys
import unicodedata
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, __version__ as PIL_VERSION
if PIL_VERSION != "13.0.0":
    raise RuntimeError("Pillow 13.0.0 required for deterministic card rendering")

W, H = 1200, 630
FONT = Path(__file__).resolve().parents[1] / "assets" / "fonts" / "HKEditorialSans-Bold.ttf"
PALETTES = {
    "Gündem": ("#AC2538", "#F8E6E6", "newspaper"),
    "Son Dakika": ("#B51F31", "#FAE2E6", "clock"),
    "Ekonomi": ("#176950", "#E4F3EA", "economy"),
    "Spor": ("#A64B18", "#FCEBDD", "sport"),
    "Teknoloji": ("#3C50A1", "#E8EDFA", "chip"),
    "Dünya": ("#186C80", "#E1F2F4", "globe"),
    "Sağlık": ("#21736B", "#E4F3F0", "pulse"),
    "Kültür-Sanat": ("#88531F", "#F7ECDD", "book"),
    "Magazin": ("#923B73", "#F8E7F1", "spark"),
    "Yaşam": ("#556B31", "#EDF1DF", "leaf"),
    "Amasya": ("#66512D", "#F0E9D9", "landscape"),
}
DEFAULT = ("#334A5D", "#E9F0F2", "newspaper")
BG, INK, SUB, BRAND = "#FCFAF7", "#192431", "#425364", "#A72738"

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

def txt(draw, point, value, size, fill=INK):
    draw.text(point, value, font=font(size), fill=fill, anchor="lt")

def wrap_title(draw, value, max_width=720):
    for size in (58, 54, 50, 46, 42, 38):
        f = font(size)
        lines, line = [], ""
        for word in value.split(" "):
            proposed = f"{line} {word}".strip()
            if draw.textlength(proposed, font=f) <= max_width:
                line = proposed
            elif line and draw.textlength(word, font=f) <= max_width:
                lines.append(line)
                line = word
            else:
                lines = []
                line = ""
                break
        if line:
            lines.append(line)
        if 1 <= len(lines) <= 4 and " ".join(lines) == value:
            return size, lines
    return 44, ["Haberin ayrıntıları", "Haber Kadrajı'nda"]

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
    title = clean(payload.get("title"))
    category = clean(payload.get("category"), 32)
    if not title:
        raise ValueError("unsupported title")
    if category not in PALETTES:
        category = "Haber"
    accent, pale, kind = PALETTES.get(category, DEFAULT)
    image = Image.new("RGB", (W,H), BG)
    draw = ImageDraw.Draw(image)
    draw.rectangle((0,0,W,10), fill=BRAND)
    draw.rounded_rectangle((846,53,1152,577), radius=32, fill=pale)
    draw.line((874,132,1124,132), fill=accent, width=3)
    draw.line((874,460,1124,460), fill=accent, width=3)
    icon(draw,kind,accent)
    # Plain original brand typography: no downloaded logo or third-party media.
    txt(draw,(57,49),"HABER",32,BRAND)
    txt(draw,(196,49),"KADRAJI",32,INK)
    draw.line((58,92,775,92), fill="#D9DCE0", width=2)
    badge_font=font(22)
    # Use category itself (with original Turkish spelling) for display.
    badge=category
    badge_width=int(draw.textlength(badge,font=badge_font))+36
    draw.rounded_rectangle((58,126,58+badge_width,169),radius=16,fill=accent)
    txt(draw,(76,137),badge,22,"#FFFFFF")
    size, lines=wrap_title(draw,title)
    top=202 if len(lines)>=3 else 227
    f=font(size)
    for i,line in enumerate(lines):
        point=(58,top+i*(size+14))
        draw.text(point,line,font=f,fill=INK,anchor="lt")
        assert draw.textbbox(point,line,font=f,anchor="lt")[2] <= 810
    draw.line((58,514,775,514),fill="#D9DCE0",width=2)
    txt(draw,(58,535),"TEMSİLİ • ÖZGÜN HABER KARTI",23,SUB)
    txt(draw,(872,485),"HABER",21,accent)
    txt(draw,(872,516),"KADRAJI",21,accent)
    # No EXIF/source claims; deterministic raster generated entirely in memory.
    out=io.BytesIO();image.save(out,format="PNG",compress_level=8)
    return out.getvalue()

if __name__ == "__main__":
    raw=sys.stdin.buffer.read(4097)
    if len(raw)>4096:
        raise SystemExit("card request too large")
    sys.stdout.buffer.write(render_card(json.loads(raw.decode("utf-8"))))
