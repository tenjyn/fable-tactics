import test from 'node:test';
import assert from 'node:assert/strict';
import {createGrid} from '../src/combat/grid.mjs';
test('square geometry and cardinal distance',()=>{const g=createGrid();assert.ok(g.setGridShape('square',{width:8,height:8}));assert.equal(g.GRID.playable.size,64);assert.equal(g.dist({x:0,y:0},{x:2,y:2}),4);assert.equal(g.hexNeighbors(3,3).length,4);assert.equal(g.computeHexGeometry(48).width,384);assert.equal(g.hexPolygonPoints(24,24,23).split(' ').length,4);g.GRID.obstacles.add('1,0');assert.equal(g.clearLine({x:0,y:0},{x:2,y:0}),false);assert.equal(g.clearLine({x:0,y:0},{x:1,y:1}),false);g.setGridShape('hex',{radius:3});assert.equal(g.hexNeighbors(3,3).length,6);});
