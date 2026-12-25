import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {NtExecutable,NtExecutableResource} from 'pe-library'
import {Data,Resource} from 'resedit'
const file=path.resolve(process.argv[2]||'release/win-unpacked/Boardwise.exe')
const dir=path.dirname(file)
const exe=NtExecutable.from(fs.readFileSync(file))
const r=NtExecutableResource.from(exe)
const groups=Resource.IconGroupEntry.fromEntries(r.entries)
assert(groups.length>0)
const ico=Data.IconFile.from(fs.readFileSync('build/icon.ico'))
const items=groups[0].getIconItemsFromEntries(r.entries)
assert.equal(items.length,7)
for(const [i,item] of items.entries()){
 assert.deepEqual(Buffer.from(item.generate()),Buffer.from(ico.icons[i].data.generate()))
}
assert(!fs.existsSync(path.join(dir,'resources','BoardwiseVoice.exe')), 'Unexpected voice helper')
for (const f of fs.readdirSync('engine')){
 assert.deepEqual(fs.readFileSync(path.join(dir,'resources','engine',f)),fs.readFileSync(path.join('engine',f)))
}
for(const f of ['app.asar','notices/SOURCES.md','docs/LICENSE','docs/README.md','docs/docs/tour.md','docs/COACH.md','docs/snapshot.schema.json','docs/reply.schema.json','docs/samples/reply.json','docs/FIRST_WEEK.md']){
 assert(fs.statSync(path.join(dir,'resources',f)).size>0)
}
console.log('Verified all seven embedded knight icon sizes, matching engine files and documentation in',dir)
