# Fabrique app/icone.png, app/icone-mini.png et app/icone.ico depuis logo.html (il faut playwright et Chrome).
import pathlib
from PIL import Image
from playwright.sync_api import sync_playwright
ici = pathlib.Path(__file__).parent; app = ici.parent.parent / "app"
with sync_playwright() as p:
    n = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); g = n.new_page(viewport={"width": 1024, "height": 1024}); vues = {}
    for nom, suite in (("plein", ""), ("simple", "?simple")):
        g.goto(f"file://{ici}/logo.html{suite}"); g.screenshot(path=f"/tmp/{nom}.png", omit_background=True); vues[nom] = Image.open(f"/tmp/{nom}.png").convert("RGBA")
    n.close()
t = lambda v, x: vues[v].resize((x, x), Image.LANCZOS)
t("plein", 512).save(app / "icone.png"); t("simple", 64).save(app / "icone-mini.png")
# en dessous de 48 pixels l'anneau devient illisible : version simple
im = {x: t("simple" if x < 48 else "plein", x) for x in (16, 24, 32, 48, 64, 128, 256)}
im[256].save(app / "icone.ico", sizes=[(x, x) for x in im], append_images=[im[x] for x in im if x != 256])
