const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const directory=path.join(root,'assets/pdf');
const manifest=JSON.parse(fs.readFileSync(path.join(directory,'manifest.json'),'utf8'));
const hash=data=>crypto.createHash('sha256').update(data).digest('hex');
for(const [name,expected] of Object.entries(manifest.sources)){
 const actual=hash(Buffer.from(fs.readFileSync(path.join(root,name),'utf8').replace(/\r\n/g,'\n')));
 if(actual!==expected)throw Error('PDF source changed; regenerate PDFs: '+name);
}
for(const [kind,file] of Object.entries(manifest.files)){
 if(path.basename(file.url)!==file.url)throw Error('Invalid PDF filename');
 const bytes=fs.readFileSync(path.join(directory,file.url));
 if(bytes.length!==file.bytes||hash(bytes)!==file.sha256)throw Error('PDF integrity mismatch: '+kind);
 if(kind==='submission'&&bytes.length>=10000000)throw Error('Submission PDF exceeds limit');
 console.log(kind+': '+bytes.length+' bytes; SHA-256 verified');
}
console.log(manifest.pages+' pages; source checksums verified');
