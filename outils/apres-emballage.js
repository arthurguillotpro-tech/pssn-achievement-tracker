// Après l'emballage par electron-builder : met l'icône PSSN et les informations de version sur le .exe de l'app.
// (L'outil habituel, rcedit, demande Windows ; resedit fait la même chose en JavaScript, depuis n'importe quel système.)
const fs = require("fs");
const path = require("path");
exports.default = async function (ctx) {
  if (ctx.electronPlatformName !== "win32") return;
  const ResEdit = await import("resedit");
  const PE = await import("pe-library");
  const exe = path.join(ctx.appOutDir, `${ctx.packager.appInfo.productFilename}.exe`);
  const fichier = PE.NtExecutable.from(fs.readFileSync(exe), { ignoreCert: true });
  const res = PE.NtExecutableResource.from(fichier);
  const ico = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(ctx.packager.projectDir, "app", "icone.ico")));
  for (const groupe of ResEdit.Resource.IconGroupEntry.fromEntries(res.entries))
    ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, groupe.id, groupe.lang, ico.icons.map((i) => i.data));
  const [vi] = ResEdit.Resource.VersionInfo.fromEntries(res.entries);
  const v = ctx.packager.appInfo.version.split(".").map(Number);
  vi.setFileVersion(...v, 0); vi.setProductVersion(...v, 0);
  vi.setStringValues({ lang: 1036, codepage: 1200 }, {
    ProductName: "PSSN Achievement Tracker", FileDescription: "PSSN Achievement Tracker", CompanyName: "Passione",
    LegalCopyright: "Passione", OriginalFilename: "PSSN Achievement Tracker.exe",
  });
  vi.outputToResourceEntries(res.entries);
  res.outputResource(fichier);
  fs.writeFileSync(exe, Buffer.from(fichier.generate()));
  console.log("  • icône et version PSSN posées sur", path.basename(exe));
};
