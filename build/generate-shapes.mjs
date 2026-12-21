import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {shapes,stateShapes,contour,contourPath,attachedPanel,shapeStyles,POINTS} from '../image/ubuntu/material-expressive/shapes.mjs';
if(process.argv.length!==3)throw new Error('Usage: generate-shapes.mjs OUTPUT');
const out=process.argv[2];mkdirSync(out,{recursive:true});
const names=Object.keys(shapes);
const examples=Object.fromEntries(names.map(name=>[name,contourPath(contour(name,112,84))]));
writeFileSync(join(out,'shapes.json'),JSON.stringify({version:1,points:POINTS,shapes,stateShapes,examples,attachment:attachedPanel(95,94)},null,2)+'\n');
writeFileSync(join(out,'shapes.css'),shapeStyles());
const rows=names.map((name,i)=>{
    const x=22+(i%4)*156,y=24+Math.floor(i/4)*126;
    return `<g transform="translate(${x} ${y})"><path d="${examples[name]}" fill="${['#D6BDF7','#B9CFEB','#F3B9C9'][i%3]}"/><text x="56" y="106" fill="#F0E9F7" font-family="sans-serif" font-size="12" text-anchor="middle">${name}</text></g>`;
});
rows.push(`<g transform="translate(490 276)"><rect width="16" height="84" rx="4" fill="#D6BDF7"/><path transform="translate(16 8) scale(.8)" d="${attachedPanel(95,84,20,10)}" fill="#D6BDF7"/><text x="56" y="106" fill="#F0E9F7" font-family="sans-serif" font-size="12" text-anchor="middle">attached panel</text></g>`);
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="454" viewBox="0 0 640 454">
<rect width="640" height="454" fill="#211D29"/>${rows.join('')}
<g transform="translate(22 438)"><text font-size="12" fill="#F0E9F7" font-family="sans-serif">Elvora Material Expressive — vector shape library</text></g></svg>\n`;
writeFileSync(join(out,'shape-preview.svg'),svg);
