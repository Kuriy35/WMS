const fs = require('fs');
const https = require('https');

function download(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      if (res.statusCode === 302 || res.statusCode === 301) {
        return resolve(download(res.headers.location));
      }
      const data = [];
      res.on('data', (chunk) => data.push(chunk));
      res.on('end', () => resolve(Buffer.concat(data)));
      res.on('error', reject);
    }).on('error', reject);
  });
}

async function main() {
  console.log('Downloading fonts...');
  try {
    const reg = await download('https://github.com/google/fonts/raw/main/ofl/roboto/Roboto-Regular.ttf');
    const bold = await download('https://github.com/google/fonts/raw/main/ofl/roboto/Roboto-Bold.ttf');
    
    if (reg.length < 1000) throw new Error('Regular font too small');
    
    const tsContent = `export const RobotoRegular = '${reg.toString('base64')}';\nexport const RobotoBold = '${bold.toString('base64')}';\n`;
    fs.writeFileSync('src/utils/fonts.ts', tsContent);
    console.log('Saved fonts.ts (' + reg.length + ' bytes)');
  } catch (e) {
    console.error(e);
  }
}
main();
