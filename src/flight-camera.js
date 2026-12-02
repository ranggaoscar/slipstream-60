// Keep the whole racer, including the outer wing, inside the phone frame in all lanes.
export function frameCamera(camera, width, height, active, laneX, aim, pan=0) {
  const aspect=width/height, phone=aspect<=1, z=-1.15;
  camera.aspect=aspect;
  if(active){
    camera.clearViewOffset();camera.fov=phone?66:59;
    const x=phone?laneX*.22+aim*.61:laneX*.10+aim*.65;
    camera.position.set(x,phone?5:3.25,phone?Math.max(9.8,15.2*.46/aspect):5.25*Math.max(1,1.55/aspect));
    camera.lookAt(x*(phone?.72:.65),phone?.82:1.15,-12.1);
  }else{
    const d=phone?2.07*Math.max(1,.46/aspect):1.10*Math.max(1,1.58/aspect);
    camera.fov=phone?46:34;
    camera.position.set((3.72+pan)*d,2.62*d,z-(4.70-pan)*d);camera.lookAt(0,.85,z-.10);
    camera.setViewOffset(width,height,phone?-width*.072:-width*.205,phone?height*.162:-height*.042,width,height);
  }
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
}
