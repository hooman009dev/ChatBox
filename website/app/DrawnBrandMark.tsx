"use client";
import {useId} from 'react';
import {CUP_DOTS, CUP_OUTLINE} from './cuptalk-geometry';

/** The same vector that the pointer draws, retained in the authentication form. */
export function DrawnBrandMark(){
  const id=useId().replace(/:/g,'');
  return <svg className="drawnBrandMark" viewBox="0 0 1080 1080" aria-hidden="true" fill="none">
    <defs><linearGradient id={`${id}-ink`} gradientUnits="userSpaceOnUse" x1="150" y1="450" x2="1000" y2="450"><stop stopColor="#04b9ee"/><stop offset=".3" stopColor="#04b9ee"/><stop offset=".53" stopColor="#7974ec"/><stop offset=".76" stopColor="#b744e5"/><stop offset="1" stopColor="#bd4bea"/></linearGradient></defs>
    <g fill={`url(#${id}-ink)`}><path d={CUP_OUTLINE} fill="none" stroke={`url(#${id}-ink)`} strokeWidth="61" strokeLinejoin="round" strokeLinecap="round"/>{CUP_DOTS.map(dot=><circle key={dot.x} cx={dot.x} cy={dot.y} r={dot.r}/>)}</g>
  </svg>;
}
