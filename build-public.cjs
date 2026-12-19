// Publish browser files only. Never copy server data, dependencies or secrets.
const fs = require('node:fs');
fs.mkdirSync('dist', {recursive:true});
for (const file of fs.readdirSync('.')) {
  if (file === 'assets' || file === 'css2' || file.startsWith('photo-') ||
      (/\.(html|css|js|svg|webmanifest|png)$/.test(file) && !/(^server|-api|\.test)\.js$/.test(file))) {
    fs.cpSync(file, 'dist/' + file, {recursive:true});
  }
}
