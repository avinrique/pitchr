import { useMemo } from 'react';
import { Shape } from 'three';

// The seat and the dealer share a transform in both rooms.
export function DealerChair() {
  const back = useMemo(() => {
    const shape = new Shape();
    shape.moveTo(-.29,0);
    shape.quadraticCurveTo(-.397,.22,-.398,.57);
    shape.bezierCurveTo(-.398,.77,-.22,.835,0,.835);
    shape.bezierCurveTo(.22,.835,.398,.77,.398,.57);
    shape.quadraticCurveTo(.397,.22,.29,0);
    shape.closePath();
    return shape;
  },[]);
  const shell = {depth:.040,bevelEnabled:true,bevelSegments:4,bevelSize:.018,bevelThickness:.014,curveSegments:18};
  return <group name="Dealer chair" position={[0,0,.065]}>
    <group position={[0,.848,-.19]} rotation={[-.115,0,0]}>
      <mesh castShadow>
        <extrudeGeometry args={[back,shell]}/>
        <meshStandardMaterial color="#503323" roughness={.49}/>
      </mesh>
      <mesh position={[0,.016,.044]} scale={[.971,.968,1]}>
        <extrudeGeometry args={[back,shell]}/><meshStandardMaterial color="#b49457" metalness={.62} roughness={.45}/>
      </mesh>
      <mesh position={[0,.026,.062]} scale={[.934,.94,1]} castShadow>
        <extrudeGeometry args={[back,shell]}/><meshStandardMaterial color="#1c2c45" roughness={.82}/>
      </mesh>
    </group>
    <mesh position={[0,.780,.054]} scale={[.373,.071,.305]} receiveShadow>
      <sphereGeometry args={[1,36,16]}/><meshStandardMaterial color="#24334d" roughness={.82}/>
    </mesh>
    <mesh position={[0,.741,.054]} rotation={[-Math.PI/2,0,0]} scale={[1,.818,1]}>
      <torusGeometry args={[.354,.009,8,64]}/><meshStandardMaterial color="#ac8b54" metalness={.65} roughness={.4}/>
    </mesh>
    <mesh position={[0,.701,.06]} scale={[1,1,.82]}>
      <cylinderGeometry args={[.347,.313,.077,40]}/><meshStandardMaterial color="#513525" roughness={.54}/>
    </mesh>
    <mesh position={[0,.365,.06]}>
      <cylinderGeometry args={[.042,.067,.65,20]}/><meshStandardMaterial color="#89734e" metalness={.68} roughness={.36}/>
    </mesh>
    <mesh position={[0,.038,.06]}>
      <cylinderGeometry args={[.211,.255,.072,40]}/><meshStandardMaterial color="#493c30" metalness={.48} roughness={.43}/>
    </mesh>
    <mesh position={[0,.30,.19]} rotation={[-Math.PI/2,0,0]}>
      <torusGeometry args={[.325,.013,8,48]}/><meshStandardMaterial color="#aa8954" metalness={.66} roughness={.42}/>
    </mesh>
  </group>;
}
