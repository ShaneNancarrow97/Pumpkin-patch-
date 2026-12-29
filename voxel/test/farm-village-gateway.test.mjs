import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { villageGateway, atVillageGateway, villageRoadDistance, onVillageExitCorridor, ROAD_LAMPS } from '../src/content/village-gateway.js';
import { buildVillageGateway } from '../src/farm-village-gate.js';
import { createPlayerControl, farmPlayerGeometry, playerPointFree, slidePlayer } from '../src/player-control.js';
import { inFarmPatch, ROUTE_OUT } from '../src/content/farm-layout.js';
import { MEADOW_EXIT } from '../src/content/festival-meadow.js';
import { TRUCK_EXIT_ROUTE } from '../src/content/cooking-visits.js';
import { COOKING_SITE } from '../src/content/cooking-layout.js';
import { freshState } from '../src/model.js';
import { LAYER } from '../src/farm-terrain.js';
import { solidBoxes } from './support/solid-boxes.mjs';
const state=(plots=0,kitchen=false,meadow=false,cocoa=0)=>({upgrades:{plots},kitchen:{purchased:kitchen},festival:{meadow,cocoa:{level:cocoa}}});
function samples(points){const list=[];for(let i=1;i<points.length;i++){const [ax,az]=points[i-1],[bx,bz]=points[i],n=Math.ceil(Math.hypot(bx-ax,bz-az)/.15);for(let j=0;j<=n;j++)list.push({x:ax+(bx-ax)*j/n,z:az+(bz-az)*j/n});}return list;}

test('village travel shares the existing guest exit before and after the service land opens',()=>{
 const base=villageGateway(state()),truck=villageGateway(state(0,true)),meadow=villageGateway(state(0,false,true));
 assert.deepEqual([base.x,base.z],ROUTE_OUT.at(-1));
 assert.deepEqual([truck.x,truck.z],MEADOW_EXIT.at(-1));assert.deepEqual([meadow.x,meadow.z],TRUCK_EXIT_ROUTE.at(-1));
 assert.deepEqual(base.lane,ROUTE_OUT);assert.deepEqual(truck.lane,MEADOW_EXIT);
 assert.ok(villageRoadDistance(base.approach.x,base.approach.z,base.lane)<1e-9);
 assert.equal(atVillageGateway({x:37.8,z:15.1},state()),false,'former side portal has no travel zone');
});

test('only the public exit corridor extends the farm across every expansion and service combination',()=>{
 for(const plots of [0,1,2,3,4])for(const kitchen of [false,true])for(const meadow of [false,true])for(const cocoa of [0,1,3,5]){
  const s=state(plots,kitchen,meadow,cocoa),g=villageGateway(s),geometry=farmPlayerGeometry(s),label=JSON.stringify({plots,kitchen,meadow,cocoa});
  for(const p of samples(g.corridor.points)){
   assert.equal(playerPointFree(p.x,p.z,geometry.bounds,geometry.obstacles),true,label+' road reachable');
   assert.equal(inFarmPatch(p.x,p.z,plots),false,label+' off pumpkins');
  }
  const walked=slidePlayer(g.approach,g.x-g.approach.x,g.z-g.approach.z,geometry.bounds,geometry.obstacles);
  assert.equal(atVillageGateway(walked,s),true,label+' actual eastward crossing');
  assert.equal(playerPointFree(g.x,10,geometry.bounds,geometry.obstacles),false,label+' not an unlocked meadow');
  assert.equal(atVillageGateway(g.approach,s),false,label+' approach is safely before travel');
  if(kitchen||meadow)for(const p of [{x:42.75,z:5.15},{x:42.75,z:6.6},{x:49,z:6.6}])assert.equal(atVillageGateway(p,s),false,label+' no travel while ordering/queuing');
 }
 assert.equal(onVillageExitCorridor(42.5,9,villageGateway(state()).corridor),false);
});

test('the gate and the exact continuation of the road follow purchased land without a portal',()=>{
 const s=state(),signs=[],build=buildVillageGateway((title,sub,width)=>{const sign=new THREE.Group();sign.userData={title,sub,width};signs.push(sign);return sign;},s);
 assert.equal(signs.length,1);assert.equal(signs[0].userData.title,'Mothlight');assert.ok(signs[0].rotation.y<-.5,'lettering faces arriving travellers');
 let boxes=0,lights=0;build.root.traverse(o=>{if(o.isInstancedMesh)boxes+=o.count;if(o.isLight)lights++;});assert.ok(boxes>200&&boxes<1100,`a proper gate, and still a cheap one: ${boxes}`);assert.equal(lights,0,'its lamps are painted into the farm’s own light');assert.equal(build.hit.userData.type,'village');
 let previous=null;
 for(const [kitchen,meadow,start] of [[false,false,40],[true,false,53.7],[true,true,54]]){
  s.kitchen.purchased=kitchen;s.festival.meadow=meadow;build.sync();const g=villageGateway(s),road=build.root.getObjectByName('Existing public road continuation'),ground=road.material.userData.ground;
  assert.equal(g.extension.x0,start);assert.equal(build.root.userData.gateway.x,g.x);assert.equal(signs.length,1,'reuse the same board texture');
  if(previous){assert.notEqual(road,previous);assert.equal(previous.parent,null);}previous=road;
  assert.ok(g.extension.z1-g.extension.z0<3.5,'only a roadside strip is added');
  for(const p of samples(g.lane).filter(p=>p.x>=start&&p.x<=g.x)){
   const i=Math.min(ground.w-1,Math.floor((p.x-g.extension.x0)*ground.perUnit)),j=Math.min(ground.h-1,Math.floor((p.z-g.extension.z0)*ground.perUnit)),k=(j*ground.w+i)*4;
   const [path,grass,soil]=ground.zones.slice(k,k+3);assert.equal(LAYER.path,1);assert.ok(path>230&&grass<26&&soil===0,`the farm's own flagstones, no grass over the road: ${path},${grass},${soil}`);
  }
 }
 assert.equal(villageGateway(state(0,true)).extension.x0,COOKING_SITE.pavingBounds.x1,'no overlap with the truck apron');
});

test('the road stays dark until the letter has been read, then lights lamp by lamp to the moth over the gate',()=>{
 const s=state(),rung=[],make=()=>new THREE.Group(),gate=buildVillageGateway(make,s,{onLamp:(i,n)=>rung.push([i,n])}),wings=()=>{const lit=[];gate.root.traverse(o=>{if(o.userData.lit)lit.push(o.userData.lit.visible);});return lit;},glow=()=>gate.root.getObjectByName('Lit lamps on the village road').userData.marks?.glow?.length??0;
 s.village={letter:false,invited:false};for(let t=0;t<3;t+=.1)gate.tick(t);assert.equal(gate.lit,0,'dark before the letter');assert.deepEqual(wings(),[false,false]);assert.equal(glow(),0);
 s.village.letter=true;for(let t=3;t<6;t+=.1)gate.tick(t,{covered:true});assert.equal(gate.lit,0,'the lamps wait while a page covers the farm');
 const steps=[];for(let t=6;t<12;t+=.05){gate.tick(t);if(steps.at(-1)!==gate.lit)steps.push(gate.lit);}
 assert.deepEqual(steps,Array.from({length:gate.lamps+1},(_,i)=>i),'one after another');assert.deepEqual(rung.map(([i])=>i),Array.from({length:gate.lamps},(_,i)=>i));assert.deepEqual(wings(),[true,true],'the moth wakes last');assert.equal(glow(),gate.lamps+1,'and then they light the farm');
 const calm=buildVillageGateway(make,Object.assign(state(),{village:{letter:true}}));assert.equal(calm.lit,calm.lamps,'a saved farm opens with its road lit');
 const quiet=state();quiet.village={};const still=buildVillageGateway(make,quiet);still.tick(0);quiet.village.letter=true;still.tick(1,{still:true});assert.equal(still.lit,still.lamps,'all at once when less motion is asked for');
});

test('every lamp stands beside the road, clear of whoever walks it',()=>{
 for(const [kitchen,meadow] of [[false,false],[true,false],[false,true],[true,true]]){const g=villageGateway(state(0,kitchen,meadow));for(const [x,z] of ROAD_LAMPS[g.expanded?'far':'near']){assert.ok(villageRoadDistance(x,z,g.lane)>=1.15,`lamp ${x},${z}`);assert.ok(villageRoadDistance(x,z,g.lane)<3.2,`lamp ${x},${z} is still on the road`);}}
});

test('real controller teleports and clicked walks retain exit endpoints beyond the old yard bounds',async()=>{
 const previous=globalThis.document;globalThis.document={body:{classList:{contains:()=>false}}};
 try{
  for(const kitchen of [false,true])for(const meadow of [false,true]){
   const s=freshState();s.kitchen.purchased=kitchen;s.festival.meadow=meadow;
   const scene=new THREE.Scene(),actor=new THREE.Group();actor.add(new THREE.Group());actor.position.set(13.2,0,16.6);
   const camera=new THREE.OrthographicCamera(-10,10,10,-10,.1,100);camera.position.set(20,25,40);camera.lookAt(20,0,16);camera.updateMatrixWorld();
   const places={setControlled(){},playerActor(){return null;},clearPlayerRest(){}};
   const player=createPlayerControl({scene,state:s,actors:()=>({natalie:{model:actor}}),places,getPlace:()=>null,getCamera:()=>camera,animate(){}}),g=villageGateway(s);
   player.setEnabled(true,'natalie');player.teleport(g.approach.x,g.approach.z);assert.ok(Math.hypot(player.state().position.x-g.approach.x,player.state().position.z-g.approach.z)<1e-9,'safeSpot does not clamp exit approach');
   player.teleport(13.2,16.6);let arrived=0,time=0;assert.equal(player.walkTo({...g.approach,near:.3,reach:.5,then:()=>arrived++}),true);
   for(let i=0;i<1400&&player.state().travelling;i++){player.update(.05,time+=.05);await Promise.resolve();}
   await Promise.resolve();assert.equal(arrived,1,`clicked walk arrives kitchen=${kitchen},meadow=${meadow}`);assert.ok(Math.hypot(player.state().position.x-g.approach.x,player.state().position.z-g.approach.z)<.55);
  }
 }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
});
