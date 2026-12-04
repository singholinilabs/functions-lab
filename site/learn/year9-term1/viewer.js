import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
/* mountViewer(el, url): drag to rotate, scroll or pinch to zoom, auto-spins until touched. Models are in mm, Y up. */
export function mountViewer(el, url, opts={}){
  const w=el.clientWidth||260,h=el.clientHeight||230;
  const r=new THREE.WebGLRenderer({antialias:true,alpha:true}); r.setPixelRatio(Math.min(devicePixelRatio,2)); r.setSize(w,h); el.prepend(r.domElement);
  const s=new THREE.Scene(); const cam=new THREE.PerspectiveCamera(32,w/h,.1,2000);
  s.add(new THREE.HemisphereLight(0xffffff,0xb8c7d6,1.1)); const d=new THREE.DirectionalLight(0xffffff,1.6); d.position.set(30,60,40); s.add(d);
  const d2=new THREE.DirectionalLight(0xbfe9ff,.7); d2.position.set(-40,20,-30); s.add(d2);
  const c=new OrbitControls(cam,r.domElement); c.enableDamping=true; c.autoRotate=!matchMedia('(prefers-reduced-motion:reduce)').matches; c.autoRotateSpeed=1.6; c.enablePan=false;
  c.addEventListener('start',()=>c.autoRotate=false);
  const ok=g=>{
    const m=g.scene; if(opts.rotY) m.rotation.y=opts.rotY; s.add(m);
    const b=new THREE.Box3().setFromObject(m), ctr=b.getCenter(new THREE.Vector3()), sz=b.getSize(new THREE.Vector3());
    m.position.sub(ctr); const R=Math.max(sz.x,sz.y,sz.z)*(opts.zoom||1.6);
    cam.position.set(R*.8,R*.55,R*1.1); c.target.set(0,0,0); c.minDistance=R*.4; c.maxDistance=R*3; c.update();
    el.dataset.size=sz.x.toFixed(2)+' x '+sz.y.toFixed(2)+' x '+sz.z.toFixed(2);
  };
  const bad=()=>el.insertAdjacentHTML('beforeend','<small>3D model could not load</small>');
  import(new URL(url.replace(/\.glb$/,'.js'),location.href).href).then(m=>{ const bin=atob(m.default), u=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i); new GLTFLoader().parse(u.buffer,'',ok,bad); }).catch(bad);
  let on=true; new IntersectionObserver(e=>on=e[0].isIntersecting).observe(el);
  r.setAnimationLoop(()=>{ if(on){ c.update(); r.render(s,cam);} });
}
