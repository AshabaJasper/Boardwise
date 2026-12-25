const path = require('node:path')
const fs = require('node:fs')
module.exports = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return
  const { NtExecutable, NtExecutableResource } = await import('pe-library')
  const { Data, Resource } = await import('resedit')
  const file = path.join(context.appOutDir, 'Boardwise.exe')
  const exe = NtExecutable.from(fs.readFileSync(file), { ignoreCert: true })
  const r = NtExecutableResource.from(exe)
  const ico = Data.IconFile.from(fs.readFileSync('build/icon.ico'))
  for (const group of Resource.IconGroupEntry.fromEntries(r.entries)) {
    Resource.IconGroupEntry.replaceIconsForResource(
      r.entries,
      group.id,
      group.lang,
      ico.icons.map((i) => i.data),
    )
  }
  const vi = Resource.VersionInfo.fromEntries(r.entries)[0]
  const version = context.packager.appInfo.version
  vi.setFileVersion(version, 1033)
  vi.setProductVersion(version, 1033)
  for (const lang of vi.getAllLanguagesForStringValues()) {
    vi.setStringValues(lang, {
      CompanyName: 'Boardwise',
      ProductName: 'Boardwise',
      FileDescription: 'Boardwise chess study',
      InternalName: 'Boardwise',
      OriginalFilename: 'Boardwise.exe',
      FileVersion: version,
      ProductVersion: version,
    })
  }
  vi.outputToResourceEntries(r.entries)
  r.outputResource(exe)
  fs.writeFileSync(file, Buffer.from(exe.generate()))
}
