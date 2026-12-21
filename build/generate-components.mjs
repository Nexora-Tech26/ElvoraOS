import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {componentContract,parityFixtures} from '../image/ubuntu/material-expressive/components.mjs';
if(process.argv.length!==3)throw new Error('Usage: generate-components.mjs OUTPUT');
const out=process.argv[2];mkdirSync(out,{recursive:true});
writeFileSync(join(out,'components.json'),JSON.stringify(componentContract(),null,2)+'\n');
writeFileSync(join(out,'component-parity.json'),JSON.stringify(parityFixtures())+'\n');
