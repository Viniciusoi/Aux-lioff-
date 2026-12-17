const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const source = path.join(__dirname, '..', 'assets', 'vortx_hub-1.png');
const resRoot = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'res');

// The original artwork is kept whole inside Android's adaptive-icon safe zone.
const densities = {
  'mipmap-mdpi': 108,
  'mipmap-hdpi': 162,
  'mipmap-xhdpi': 216,
  'mipmap-xxhdpi': 324,
  'mipmap-xxxhdpi': 432
};

(async () => {
  for (const [folder, canvasSize] of Object.entries(densities)) {
    const dir = path.join(resRoot, folder);
    fs.mkdirSync(dir, { recursive: true });

    // Legacy launcher icon.
    await sharp(source)
      .resize(canvasSize, canvasSize, { fit: 'contain', background: '#080608' })
      .png()
      .toFile(path.join(dir, 'ic_launcher.png'));

    // Adaptive icon foreground: shrink artwork to safe 2/3 area and keep transparent margins.
    const artSize = Math.round(canvasSize * 2 / 3);
    const art = await sharp(source)
      .resize(artSize, artSize, { fit: 'contain' })
      .png()
      .toBuffer();

    await sharp({
      create: {
        width: canvasSize,
        height: canvasSize,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      }
    })
      .composite([{ input: art, gravity: 'centre' }])
      .png()
      .toFile(path.join(dir, 'ic_launcher_foreground.png'));
  }

  const adaptiveDir = path.join(resRoot, 'mipmap-anydpi-v26');
  fs.mkdirSync(adaptiveDir, { recursive: true });
  fs.writeFileSync(
    path.join(adaptiveDir, 'ic_launcher.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
`
  );

  const valuesDir = path.join(resRoot, 'values');
  fs.mkdirSync(valuesDir, { recursive: true });
  fs.writeFileSync(
    path.join(valuesDir, 'ic_launcher_background.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#080608</color>
</resources>
`
  );

  console.log('Original VORTX HUB image applied to legacy and adaptive Android launcher icons.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
