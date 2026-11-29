import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
const patterns=[/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,/AIza[0-9A-Za-z_-]{35}/,/gh[pousr]_[A-Za-z0-9]{30,}/];
let failed=false;
for(const f of files){if(/\.(png|zip|jar|pdf)$/.test(f))continue;const s=readFileSync(f,'utf8');if(patterns.some(p=>p.test(s))){console.error(`Potential credential: ${f}`);failed=true;}}
if(failed)process.exit(1);console.log('No matching credentials found in tracked/candidate source.');
