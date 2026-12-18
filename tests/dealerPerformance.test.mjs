import test from 'node:test';
import assert from 'node:assert/strict';
import * as performance from '../src/dealerPerformance.ts';
import * as shuffle from '../src/handShuffle.ts';

test('body and gaze move subtly over time and follow the active hand', () => {
  assert.equal(typeof performance.sampleDealerPerformance, 'function');
  const sample = performance.sampleDealerPerformance;
  const rest = {square:0, cut:0, lift:0};
  const a=sample(0,rest,null,false), b=sample(1.9,rest,null,false);
  assert.notDeepEqual(a.body,b.body,'breathing and weight shift must be visible');
  assert.notDeepEqual(a.head,b.head,'gaze must not be frozen');
  const active=sample(1.9,{square:1,cut:1,lift:1},null,false);
  assert.ok(active.head[0]>b.head[0],'head should look down toward the packet');
  assert.ok(Math.abs(active.head[1]-b.head[1])>.01,'head should follow the cutting hand');
  for(let t=0;t<15;t+=.01){
    const pose=sample(t,shuffle.sampleHandShuffle(t),null,false);
    assert.ok(pose.body.every(v=>Number.isFinite(v)&&Math.abs(v)<.065));
    assert.ok(pose.head.every(v=>Number.isFinite(v)&&Math.abs(v)<.18));
    const next=sample(t+.001,shuffle.sampleHandShuffle(t+.001),null,false);
    assert.ok(pose.body.every((v,i)=>Math.abs(next.body[i]-v)<.001));
    assert.ok(pose.head.every((v,i)=>Math.abs(next.head[i]-v)<.001));
  }
});

test('reduced motion holds a stable pose even during a shuffle or deal', () => {
  assert.equal(typeof performance.sampleDealerPerformance, 'function');
  const a=performance.sampleDealerPerformance(0,{square:0,cut:0,lift:0},null,true);
  const b=performance.sampleDealerPerformance(91,{square:1,cut:1,lift:1},null,true);
  assert.deepEqual(a,b);
  assert.deepEqual(performance.sampleDealerPerformance(0,shuffle.openFan,1700,true),
    performance.sampleDealerPerformance(91,shuffle.openFan,1700,true));
});

test('drawing hand meets each release then returns continuously without snapping', () => {
  assert.equal(typeof performance.sampleDealerPerformance, 'function');
  for(const release of [1080,1450,1820,2190,2560]){
    const at=performance.sampleDealerPerformance(2,shuffle.openFan,release,false);
    assert.ok(Math.abs(at.draw.x-.106/1.44)<1e-8);
    assert.ok(Math.abs(at.draw.y-.043/1.44)<1e-8);
    assert.ok(Math.abs(at.draw.z-.115/1.44)<1e-8);
    const before=performance.sampleDealerPerformance(2,shuffle.openFan,release-.01,false);
    const after=performance.sampleDealerPerformance(2,shuffle.openFan,release+.01,false);
    assert.ok(Math.abs(before.draw.x-after.draw.x)<.0001);
    const returned=performance.sampleDealerPerformance(2,shuffle.openFan,release+175,false);
    assert.deepEqual(returned.draw,{x:0,y:0,z:0});
  }
});

test('both wrists follow the corresponding stock as the packets clear each other',()=>{
  for(const t of [.14,.68,1.13,1.99,2.21,2.72]){
    const state=shuffle.sampleHandShuffle(t);
    const stock=Array.from({length:5},(_,i)=>shuffle.cardGripPose(state,i));
    for(const right of [false,true]){
      const wrist=shuffle.wristGripPose(state,right);
      const card=stock.filter(c=>c.moving===right).sort((a,b)=>a.layer-b.layer)[0];
      const local=wrist.position.clone().sub(card.position).applyQuaternion(card.rotation.clone().invert());
      assert.ok(Math.abs(Math.hypot(local.x,local.y)-.147)<.014,'packet must stay in reach of the fingers');
      const exposed=state.cut>.98;
      assert.ok(local.z>=-.0001&&local.z<.0125,'the hand must track the outer face of the stock');
      if(exposed)assert.ok(Math.abs(local.z)<.0001,'the hand must close onto the separated packet');
    }
    if(state.cut>.98){
      const a=stock.find(c=>c.moving), b=stock.find(c=>!c.moving);
      assert.ok(a.position.x-b.position.x>shuffle.stockWidthAtDealer,'packets must clear before their order changes');
    }
  }
});

test('a shuffle transfers successively smaller packets and changes the card order', () => {
  assert.equal(typeof shuffle.cardGripPose, 'function');
  const ranks = [], counts = new Set();
  let previous;
  for (let i=0; i<=4500; i+=5) {
    const state = shuffle.sampleHandShuffle(i/1000);
    const cards = Array.from({length:5}, (_, index) => shuffle.cardGripPose(state,index));
    const order = cards.map((card,index) => [index, card.layer]).sort((a,b)=>a[1]-b[1]).map(row=>row[0]);
    if (!i || i===4500) ranks.push(order);
    if (state.cut>.95) counts.add(cards.filter(card => card.moving).length);
    if (previous) cards.forEach((card,j)=>assert.ok(card.position.distanceTo(previous[j].position)<.007,'continuous card travel'));
    previous=cards;
  }
  assert.deepEqual([...counts].sort(),[1,3]);
  assert.notDeepEqual(ranks[0],ranks[1]);
});
