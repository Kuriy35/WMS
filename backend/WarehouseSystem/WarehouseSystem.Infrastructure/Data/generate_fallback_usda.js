const https = require('https');
const fs = require('fs');

async function fetchPage(page) {
    return new Promise((resolve, reject) => {
        const url = `https://api.nal.usda.gov/fdc/v1/foods/list?api_key=DEMO_KEY&dataType=Branded&pageSize=200&pageNumber=${page}&fields=description,brandedFoodCategory,gtinUpc,packageWeight`;
        https.get(url, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                if (res.statusCode === 200) {
                    try { resolve(JSON.parse(data)); }
                    catch (e) { reject(e); }
                } else {
                    reject(new Error(`Status ${res.statusCode}`));
                }
            });
        }).on('error', reject);
    });
}

function mapUnit(weight) {
    if (!weight) return 'pcs';
    const w = weight.toLowerCase();
    if (w.includes('kg') || w.includes('g')) return 'kg';
    if (w.includes('ml') || w.includes('l')) return 'l';
    if (w.includes('pack') || w.includes('box')) return 'pack';
    return 'pcs';
}

async function main() {
    try {
        console.log("Fetching USDA FDC page 1...");
        const p1 = await fetchPage(1);
        console.log(`Fetched ${p1.length} items`);
        
        console.log("Fetching USDA FDC page 2...");
        const p2 = await fetchPage(2);
        console.log(`Fetched ${p2.length} items`);
        
        console.log("Fetching USDA FDC page 3...");
        const p3 = await fetchPage(3);
        console.log(`Fetched ${p3.length} items`);
        
        console.log("Fetching USDA FDC page 4...");
        const p4 = await fetchPage(4);
        console.log(`Fetched ${p4.length} items`);

        const all = [...p1, ...p2, ...p3, ...p4];
        let csvContent = "Name,Category,Code,BaseUnit\n";
        
        for (const item of all) {
            const name = item.description;
            const cat = item.brandedFoodCategory;
            const code = item.gtinUpc || "";
            const weight = item.packageWeight || "";

            if (!name || name.trim() === '') continue;
            if (!cat || cat.trim() === '') continue;

            const safeName = `"${name.replace(/"/g, '""')}"`;
            const safeCat = `"${cat.replace(/"/g, '""')}"`;
            const mappedUnit = mapUnit(weight);

            csvContent += `${safeName},${safeCat},${code},${mappedUnit}\n`;
        }

        fs.writeFileSync('c:/Users/Kuriy/Desktop/Бази_Даних_Курсова/backend/WarehouseSystem/WarehouseSystem.Infrastructure/Data/fallback.csv', csvContent, 'utf8');
        console.log("fallback.csv generated successfully!");

    } catch (e) {
        console.error(e);
    }
}

main();
