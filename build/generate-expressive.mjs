import {mkdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tokens, shellStyles} from '../image/ubuntu/material-expressive/foundation.mjs';
if (process.argv.length !== 3) throw new Error('Usage: generate-expressive.mjs OUTPUT');
const out = process.argv[2];
mkdirSync(out, {recursive:true});
writeFileSync(join(out,'tokens.json'), JSON.stringify(tokens,null,2)+'\n');
writeFileSync(join(out,'shell.css'), shellStyles());
