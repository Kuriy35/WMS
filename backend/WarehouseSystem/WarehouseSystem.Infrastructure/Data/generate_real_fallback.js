const https = require('https');
const fs = require('fs');

async function fetchRealProducts(page) {
    return new Promise((resolve, reject) => {
        const url = `https://world.openfoodfacts.org/cgi/search.pl?action=process&json=1&tagtype_0=countries&tag_0=united_states&page_size=200&page=${page}&fields=product_name_en,categories_tags,code,quantity`;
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

function capitalizeFirstLetter(string) {
    if (!string) return '';
    return string.charAt(0).toUpperCase() + string.slice(1);
}

async function main() {
    try {
        console.log("Fetching real products from Open Food Facts for fallback...");
        const p1 = await fetchRealProducts(1);
        const p2 = await fetchRealProducts(2);
        const p3 = await fetchRealProducts(3);
        const products = [...(p1.products || []), ...(p2.products || []), ...(p3.products || [])];
        console.log(`Fetched ${products.length} items total.`);
        
        let csvContent = "Name,Category,Code,BaseUnit\n";
        let count = 0;
        
        for (const item of products) {
            const name = item.product_name_en;
            
            // Extract a realistic category
            let cat = "Branded Grocery";
            if (item.categories_tags && item.categories_tags.length > 0) {
                // Find a non-language prefix tag
                const validTags = item.categories_tags.filter(t => !/^[a-z]{2,3}:/i.test(t));
                if (validTags.length > 0) {
                    cat = validTags[0].replace(/-/g, ' ');
                    cat = capitalizeFirstLetter(cat);
                } else {
                   const t = item.categories_tags[0];
                   if (t.includes(':')) cat = t.split(':')[1].replace(/-/g, ' ');
                   cat = capitalizeFirstLetter(cat);
                }
            }
            
            const code = item.code || `00000${count}`;
            const weight = item.quantity || "";

            if (!name || name.trim() === '') continue;

            const safeName = `"${name.replace(/"/g, '""')}"`;
            const safeCat = `"${cat.replace(/"/g, '""')}"`;
            const mappedUnit = mapUnit(weight);

            csvContent += `${safeName},${safeCat},${code},${mappedUnit}\n`;
            count++;
        }

        fs.writeFileSync('c:/Users/Kuriy/Desktop/Бази_Даних_Курсова/backend/WarehouseSystem/WarehouseSystem.Infrastructure/Data/fallback.csv', csvContent, 'utf8');
        console.log(`fallback.csv generated successfully with ${count} real products!`);

    } catch (e) {
        console.error(e);
    }
}

main();
