const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n?/g,'\n');
const parts = {
  license: read('LICENSE'),
  icon: Buffer.from(read('icon.svg')).toString('base64'),
  harbor: read('offline/harbor.svg'),
  css: ['extension/panel.css','offline/app.css'].map(read).join('\n'),
  js: ['extension/core.js','extension/messages.js','extension/panel.js','offline/app.js'].map(read).join('\n')
};
const html = read('offline/index.html').replace(/\{\{(\w+)\}\}/g,(_,key)=>parts[key]);
fs.writeFileSync(process.argv[2] || 'LXPatternGlimpse.html',require('./workspace.cjs')(html));
