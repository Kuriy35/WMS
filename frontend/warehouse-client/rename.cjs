const fs = require('fs');
const path = require('path');

function walk(dir) {
    let results = [];
    const list = fs.readdirSync(dir);
    list.forEach(file => {
        file = path.join(dir, file);
        const stat = fs.statSync(file);
        if (stat && stat.isDirectory()) { 
            results = results.concat(walk(file));
        } else if (file.endsWith('.tsx') || file.endsWith('.ts')) { 
            results.push(file);
        }
    });
    return results;
}

const files = walk('./src');
files.forEach(file => {
    let content = fs.readFileSync(file, 'utf8');
    let changed = false;
    
    if (content.match(/import Pagination from/)) {
        content = content.replace(/import Pagination from ['\"]\.\.\/\.\.\/components\/Pagination['\"];/g, 'import TableFooter from \'../../components/TableFooter\';');
        content = content.replace(/import Pagination from ['\"]\.\.\/components\/Pagination['\"];/g, 'import TableFooter from \'../components/TableFooter\';');
        changed = true;
    }
    
    if (content.includes('<Pagination')) {
        content = content.replace(/<Pagination/g, '<TableFooter');
        changed = true;
    }

    if (content.includes('</Pagination>')) {
        content = content.replace(/<\/Pagination>/g, '</TableFooter>');
        changed = true;
    }
    
    if (changed) {
        fs.writeFileSync(file, content, 'utf8');
        console.log('Updated', file);
    }
});
