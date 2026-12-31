import assert from 'node:assert/strict'
import {duration,fill,median,network} from './math.mjs'
assert.equal(duration(2,6),20)
assert.equal(duration(2,10),12)
assert.equal(duration(5,10),30)
assert.equal(duration(10,6),100)
assert.equal(fill(6,2,6),.3)
assert.equal(fill(6,2,10),.5)
assert.equal(fill(15,2,10),1)
assert.equal(median([9,8,6]),8)
assert.ok(network(20,15,25,[8])>network(20,15,25,[8,6]))
assert.ok(network(20,15,25,[8])<network(20,20,25,[8]))
console.log('10 checks passed')

const {gradeStyle,comparisonMode}=await import('./math.mjs');
assert.equal(gradeStyle({proxy:{letter:'A'}}).level,5);
assert.equal(gradeStyle({proxy:{letter:'E'}}).level,1);
assert.equal(gradeStyle({proxy:{letter:null}}),null);
assert.equal(gradeStyle({proxy:{letter:'unknown'}}),null);
assert.equal(comparisonMode([{flow:{q:8}},{flow:{q:6}}]),'quantitative');
assert.equal(comparisonMode([{flow:{q:8},assessment:{proxy:{letter:'A'}}},{flow:{q:null},assessment:{proxy:{letter:'C'}}}]),'qualitative');
assert.equal(comparisonMode([{flow:{q:null},assessment:{proxy:{letter:'E'}}},{flow:{q:null}}]),'qualitative');
assert.equal(comparisonMode([{flow:{q:null}},{flow:{q:null}}]),'unavailable');
console.log('Comparison mode checks passed: no fabricated quantitative flow.');
