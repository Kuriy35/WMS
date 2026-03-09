const fs = require('fs');
const https = require('https');

https.get('https://world.openfoodfacts.org/cgi/search.pl?action=process&sort_by=unique_scans_n&page_size=1000&json=1', (res) => {
    let body = '';
    res.on('data', d => body += d);
    res.on('end', () => {
        try {
            const json = JSON.parse(body);
            const products = json.products.filter(p => p.product_name && p.categories && p.code && p.quantity)
                .map(p => {
                    const name = p.product_name.replace(/"/g, '""');
                    const category = p.categories.split(',')[0].replace(/"/g, '""');
                    const code = p.code;
                    const quantity = p.quantity.replace(/"/g, '""');
                    return `"${name}","${category}","${code}","${quantity}"`;
                });
            
            // Generate fallback.csv
            fs.writeFileSync('fallback.csv', 'product_name,category,code,quantity\n' + products.join('\n'));
            console.log('Done, wrote ' + products.length + ' products.');
        } catch (e) {
            console.error('Error parsing JSON or writing file:', e);
        }
    });
}).on('error', e => console.error(e));
