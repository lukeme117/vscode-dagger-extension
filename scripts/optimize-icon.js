const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const iconPath = path.join(__dirname, '..', 'icon.png');
const outputPath = path.join(__dirname, '..', 'icon-optimized.png');

async function optimizeIcon() {
    try {
        // 獲取原始圖片信息
        const originalStats = fs.statSync(iconPath);
        const originalSize = (originalStats.size / 1024 / 1024).toFixed(2);
        console.log(`原始 icon 大小: ${originalSize} MB`);

        // 讀取原始圖片並獲取尺寸
        const metadata = await sharp(iconPath).metadata();
        console.log(`原始尺寸: ${metadata.width}x${metadata.height} 像素`);

        // 優化圖片：調整為 256x256（VS Code 推薦尺寸），並壓縮
        // 將透明部分替換為 #1E1E1E（深灰色）
        // 使用 flatten 選項來移除透明度並填充背景色
        await sharp(iconPath)
            .resize(256, 256, {
                fit: 'contain',
                background: { r: 0x1E, g: 0x1E, b: 0x1E, alpha: 1 } // #1E1E1E 背景
            })
            .flatten({ background: { r: 0x1E, g: 0x1E, b: 0x1E } }) // 移除透明度，填充 #1E1E1E
            .png({
                quality: 90,
                compressionLevel: 9,
                adaptiveFiltering: true,
                palette: true // 如果可能，使用調色板模式以減小文件大小
            })
            .toFile(outputPath);

        // 獲取優化後的圖片信息
        const optimizedStats = fs.statSync(outputPath);
        const optimizedSize = (optimizedStats.size / 1024 / 1024).toFixed(2);
        const reduction = ((1 - optimizedStats.size / originalStats.size) * 100).toFixed(1);

        console.log(`\n優化完成！`);
        console.log(`優化後大小: ${optimizedSize} MB`);
        console.log(`減少了: ${reduction}%`);

        // 備份原始文件並替換
        const backupPath = path.join(__dirname, '..', 'icon-original.png');
        if (!fs.existsSync(backupPath)) {
            fs.copyFileSync(iconPath, backupPath);
            console.log(`\n原始文件已備份為: icon-original.png`);
        }

        // 替換原始文件
        fs.copyFileSync(outputPath, iconPath);
        fs.unlinkSync(outputPath);
        console.log(`\n✅ icon.png 已優化並替換！`);

    } catch (error) {
        console.error('優化失敗:', error);
        process.exit(1);
    }
}

optimizeIcon();
