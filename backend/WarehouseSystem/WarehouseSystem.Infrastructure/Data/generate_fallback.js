const fs = require('fs');

async function run() {
  let rows = [];
  let page = 1;
  while (rows.length < 350 && page <= 5) {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/search?fields=product_name,categories_tags,code,quantity&page_size=1000&page=${page}`, {
      headers: { 'User-Agent': 'WarehouseSystemCourseProject/1.0' }
    });
    const data = await res.json();
    if (!data.products) break;
    
    const valid = data.products
      .filter(p => p.product_name && p.categories_tags?.length)
      .map(p => ({
        product_name: p.product_name.replace(/"/g, '""'),
        category: p.categories_tags[0].replace('en:','').replace(/-/g,' ').replace(/"/g, '""'),
        code: (p.code || '').replace(/"/g, '""'),
        quantity: (p.quantity || '').replace(/"/g, '""')
      }));
    
    rows = rows.concat(valid);
    console.log(`Page ${page}: got ${valid.length} items. Total: ${rows.length}`);
    page++;
  }
  
  const csv = 'product_name,category,code,quantity\n' +
    rows.map(r => `"${r.product_name}","${r.category}","${r.code}","${r.quantity}"`).join('\n');
  fs.writeFileSync('fallback.csv', csv);
  console.log(`Saved ${rows.length} real products`);
}
run();
