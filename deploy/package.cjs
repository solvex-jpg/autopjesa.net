// Assemble the public files and Node runtime only, never a local account database.
const fs = require('node:fs');
const path = require('node:path');
process.chdir(path.join(__dirname,'..'));

const out = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'autopjesa-release-'));
const tracked = require('node:child_process').execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0');
for (const name of tracked) {
  if (!/^(assets\/|photo-|css2$|[\w.-]+\.(?:js|html|css|webmanifest|png|svg)$)/.test(name) || name.endsWith('.test.js')) continue;
  fs.mkdirSync(path.dirname(path.join(out,name)),{recursive:true});
  fs.copyFileSync(name,path.join(out,name));
}
if (process.argv.includes('--local')) fs.mkdirSync(path.join(out,'data'),{mode:0o700});
else fs.symlinkSync('/var/lib/autopjesa',path.join(out,'data'));
console.log(out);
