const assert=require('node:assert/strict'),fs=require('node:fs');
for(const f of ['dist/client/app.js','site-src/app.js']){
 const s=fs.readFileSync(f,'utf8');
 assert.ok(s.indexOf('class="bar compare-playbar"')>=0);
 assert.ok(s.indexOf('class="bar compare-playbar"')<s.indexOf('class="grid duo auto-comparison '));
 assert.equal(s.split('class="bar compare-playbar"').length-1,1);
}
console.log('Playback controls appear above the scenes in both the deployed bundle and source.');
