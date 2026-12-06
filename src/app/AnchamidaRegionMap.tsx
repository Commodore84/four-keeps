import {useEffect,useRef,useState} from 'react';
import type {PointerEvent,ReactNode,WheelEvent} from 'react';
import type {Campaign} from '../game/campaign';
import {visibleAnchamidaLocations} from '../game/anchamida';
import './dualMap.css';

type Point={x:number;y:number};
type Camera={zoom:number;x:number;y:number};
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));
export function boundedMapCamera(camera:Camera,width:number,height:number):Camera{
 const zoom=clamp(Number.isFinite(camera.zoom)?camera.zoom:1,1,2.5);
 const limitX=width*(zoom-1)/2,limitY=height*(zoom-1)/2;
 return {zoom,x:limitX===0?0:clamp(camera.x||0,-limitX,limitX),y:limitY===0?0:clamp(camera.y||0,-limitY,limitY)};
}
function MapPane({name,src,children}:{name:string;src:string;children?:ReactNode}){
 const ref=useRef<HTMLDivElement>(null);
 const pointers=useRef(new Map<number,Point>());
 const start=useRef<{camera:Camera;distance:number;mid:Point}|null>(null);
 const [camera,setCamera]=useState<Camera>({zoom:1,x:0,y:0});
 const current=useRef(camera);current.current=camera;
 const bound=(c:Camera)=>{const r=ref.current?.getBoundingClientRect();return boundedMapCamera(c,r?.width??0,r?.height??0)};
 useEffect(()=>{if(!ref.current)return;const observer=new ResizeObserver(()=>setCamera(c=>boundedMapCamera(c,ref.current?.clientWidth??0,ref.current?.clientHeight??0)));observer.observe(ref.current);return()=>observer.disconnect()},[]);
 const down=(e:PointerEvent<HTMLDivElement>)=>{if¶»§q«^