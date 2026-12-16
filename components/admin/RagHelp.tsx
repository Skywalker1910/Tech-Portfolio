"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CircleHelp } from "lucide-react";

export default function RagHelp({ label, children }:{label:string;children:string}) {
  const id=useId();
  const [expanded,setExpanded]=useState(false);
  const [dismissed,setDismissed]=useState(false);
  const button=useRef<HTMLButtonElement>(null);
  const [position,setPosition]=useState({left:0,top:0,above:false});
  function place(){
    const rect=button.current?.getBoundingClientRect();
    if(!rect)return;
    const width=Math.min(256,window.innerWidth-24);
    const above=window.innerHeight-rect.bottom<170&&rect.top>170;
    setPosition({left:Math.max(12,Math.min(rect.left,window.innerWidth-width-12)),top:above?rect.top-4:rect.bottom+4,above});
  }
  useEffect(()=>{
    if(!expanded)return;
    window.addEventListener("resize",place);
    window.addEventListener("scroll",place,true);
    return ()=>{
      window.removeEventListener("resize",place);
      window.removeEventListener("scroll",place,true);
    };
  },[expanded]);
  return <span className="group/help inline-flex align-middle" onMouseEnter={place} onMouseLeave={()=>setDismissed(false)}>
    <button type="button" aria-label={`Help for ${label}`} aria-describedby={id} aria-expanded={expanded}
      ref={button} onFocus={place}
      onClick={()=>{place();setExpanded(!expanded);setDismissed(expanded);}}
      onBlur={()=>{setExpanded(false);setDismissed(false);}}
      onKeyDown={event=>{if(event.key==="Escape"){setExpanded(false);setDismissed(true);}}}
      className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--muted)] hover:text-orange-500 focus-visible:outline-2 focus-visible:outline-orange-500">
      <CircleHelp size={15} aria-hidden="true" />
    </button>
    <span id={id} role="tooltip" style={{left:position.left,top:position.top,transform:position.above?"translateY(-100%)":undefined}} className={`pointer-events-none fixed z-50 w-64 max-w-[calc(100vw-24px)] rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 text-left text-xs font-normal leading-relaxed text-[var(--text)] shadow-lg transition-opacity ${expanded?"opacity-100":dismissed?"opacity-0":"opacity-0 group-hover/help:opacity-100 group-focus-within/help:opacity-100"}`}>
      {children}
    </span>
  </span>;
}
