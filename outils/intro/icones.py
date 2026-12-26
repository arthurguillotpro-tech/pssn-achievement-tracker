# Fabrique app/icone.png et app/icone.ico depuis logo.html (il faut playwright et Chrome).
import pathlib
from PIL import Image
from playwright.sync_api import sync_playwright
ici = pathlib.Path(__file__).parent; app = ici.parent.parent / "app"
with sync_playwright() as p:
    n = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); g = n.new_page(viewport={"width": 1024, "height": 1024})
    g.goto(f"file://{ici}/logo.html"); g.screenshot(path="/tmp/logo.png", omit_background=True); n.close()
logo = Image.open("/tmp/logo.png").convert("RGBA"); t = lambda x: logo.resize((x, x), Image.LANCZOS)
t(512).save(app / "icone.png")
tailles = (16, 24, 32, 48, 64, 128, 256)
t(256).save(app / "icone.ico", sizes=[(x, x) for x in tailles], append_images=[t(x) for x in tailles[:-1]])
