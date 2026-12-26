// Optional regeneration for maintainers. All four images ship in extension/.
const sharp = require('sharp');
(async () => {
  for (const size of [16,32,48,128]) {
    await sharp('icon.svg').resize(size,size).png().toFile('extension/'+size+'.png');
  }
})();
