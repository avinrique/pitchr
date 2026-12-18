import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const file=readFileSync(new URL('../public/assets/dealer/executive-dealer-shuffle.glb',import.meta.url));
const size=file.readUInt32LE(12);
const gltf=JSON.parse(file.subarray(20,20+size).toString());
const binary=file.subarray(28+size);
function values(accessor,index,components,bytes,reader){
  const a=gltf.accessors[accessor],v=gltf.bufferViews[a.bufferView];
  const offset=(v.byteOffset??0)+(a.byteOffset??0)+index*(v.byteStride??components*bytes);
  return Array.from({length:components},(_,i)=>binary[reader](offset+i*bytes));
}
function vertexNear(point){
  let best=null,distance=Infinity;
  for(const mesh of gltf.meshes)for(const primitive of mesh.primitives){
    const a=primitive.attributes;
    for(let i=0;i<gltf.accessors[a.POSITION].count;i++){
      const position=values(a.POSITION,i,3,4,'readFloatLE');
      const d=position.reduce((sum,v,j)=>sum+(v-point[j])**2,0);
      if(d<distance){distance=d;best={
        joints:values(a.JOINTS_0,i,4,2,'readUInt16LE'),
        weights:values(a.WEIGHTS_0,i,4,4,'readFloatLE'),
      };}
    }
  }
  assert.ok(distance<1e-10,'fixture must identify the original portrait vertex');
  return best;
}

test('jacket lapel vertices stay with the torso instead of stretching to the hand',()=>{
  // Actual dark lapel and purple-trim vertices incorrectly caught by the old
  // broad front-of-chest hand mask. Their textures and locations are distinct
  // from the nearby hand, despite occupying the same bounding box.
  for(const point of [[-.0015141377,.31224528,.22532156]]){
    const v=vertexNear(point);
    const bodyWeight=v.weights.reduce((sum,w,i)=>sum+(v.joints[i]===0?w:0),0);
    assert.ok(bodyWeight>.99,'lapel must follow the body, not the drawing wrist');
  }
});

test('the replacement palm and fingers deform independently of the jacket',()=>{
  const mesh=gltf.meshes[0].primitives.find(p=>gltf.materials[p.material].name==='Hands');
  assert.ok(mesh,'articulated hand surfaces must be present');
  const attr=mesh.attributes, bound=new Set();
  for(let i=0;i<gltf.accessors[attr.POSITION].count;i++){
    const joints=values(attr.JOINTS_0,i,4,2,'readUInt16LE');
    const weights=values(attr.WEIGHTS_0,i,4,4,'readFloatLE');
    joints.forEach((joint,j)=>{if(weights[j]>.01)bound.add(gltf.nodes[gltf.skins[0].joints[joint]].name);});
  }
  assert.ok(!bound.has('body'),'no hand vertex should stay on the jacket');
  for(const side of ['L','R'])for(const bone of ['hand','thumb','index','middle','ring','pinky'])
    assert.ok(bound.has(bone+'_'+side),'the visible hand must follow '+bone+'_'+side);
});

test('the seated mesh brings its knees forward of the hips', () => {
  const positions=gltf.meshes.flatMap(mesh=>mesh.primitives.map(p=>gltf.accessors[p.attributes.POSITION]));
  const forward=Math.max(...positions.map(a=>a.max[2]));
  assert.ok(forward>.43,'the knees should project over the front of the cushion');
  assert.ok(Math.min(...positions.map(a=>a.min[1]))>-.87,'the feet should be lifted from the original standing pose');
});

test('each thumb and all four finger bases can move with their own hand', () => {
  for (const side of ['L', 'R']) {
    const wrist = gltf.nodes.find(node => node.name === 'hand_' + side);
    const children = (wrist.children ?? []).map(i => gltf.nodes[i].name);
    for (const digit of ['thumb', 'index', 'middle', 'ring', 'pinky'])
      assert.ok(children.includes(digit + '_' + side), digit + ' must articulate from the palm');
  }
});

test('each fingertip has a separate visible pad touching the card face in the resting grip',async()=>{
  const {Vector3}=await import('three');
  const {wristGripPose,cardGripPose,openFan}=await import('../src/handShuffle.ts');
  const attr=gltf.meshes[0].primitives.find(p=>gltf.materials[p.material].name==='Hands').attributes;
  const joints=gltf.skins[0].joints;
  function bindPosition(node){
    const at=new Vector3().fromArray(gltf.nodes[node].translation);
    const parent=gltf.nodes.findIndex(n=>n.children?.includes(node));
    return parent<0?at:at.add(bindPosition(parent));
  }
  const card=cardGripPose(openFan,0);
  for(const side of ['L','R']){
    const wristNode=gltf.nodes.findIndex(n=>n.name==='hand_'+side);
    const origin=bindPosition(wristNode);
    const wrist=wristGripPose(openFan,side==='R');
    let previous;
    for(const name of ['index','middle','ring','pinky']){
      const id=joints.findIndex(j=>gltf.nodes[j].name===name+'_bend_'+side);
      const pad=[];
      for(let i=0;i<gltf.accessors[attr.POSITION].count;i++){
        if(values(attr.JOINTS_0,i,4,2,'readUInt16LE')[0]!==id)continue;
        const v=new Vector3().fromArray(values(attr.POSITION,i,3,4,'readFloatLE'));
        v.sub(origin).multiplyScalar(1.18).applyQuaternion(wrist.rotation).add(wrist.position)
          .sub(card.position).applyQuaternion(card.rotation.clone().invert());
        if(Math.abs(v.x)<.068&&Math.abs(v.y)<.097)pad.push(v);
      }
      const label=side+' '+name;
      assert.ok(pad.length>12,label+' must wrap visibly onto the card');
      const front=Math.max(...pad.map(v=>v.z)), nearest=Math.min(...pad.map(v=>v.z));
      assert.ok(front>.009,label+' must show a distinct fingertip above the card');
      assert.ok(nearest>=-.00025 && nearest<.0025,label+' pad must touch the stock without cutting into it: '+nearest);
      const centerY=pad.reduce((s,v)=>s+v.y,0)/pad.length;
      if(previous!==undefined)assert.ok(previous-centerY>.014,label+' needs a separate contact from its neighbour');
      previous=centerY;
    }
  }
});
