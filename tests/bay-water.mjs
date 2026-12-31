import assert from 'node:assert/strict';
import {waterways} from '../drive/water.js';

const wet=waterways([[1,-40,-400,40,-400,40,400,-40,400],[1,0,0,80,0,80,80,0,80]]);
assert(wet(0,-90));
assert(wet(7,5)); // two overlapping rings
assert(wet(18,19));
assert(!wet(18,24));
assert(!wet(-11,67));
assert(wet(-11,67,1.2));
assert(wet(0,101,2));
assert(!wet(0,104,2));
assert(!wet(-50,-45));
assert(!wet(0,400));
console.log('Water boundaries, shared banks and shoreline setbacks checked');
