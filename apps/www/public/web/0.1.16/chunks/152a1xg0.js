function k(n){let r=null,e=n.ownerDocument?.defaultView,t=()=>{r=null};return e?.addEventListener("scroll",t,{capture:!0,passive:!0}),e?.addEventListener("resize",t,{passive:!0}),{get:()=>(r??=n.getBoundingClientRect(),r),stop:()=>{e?.removeEventListener("scroll",t,{capture:!0}),e?.removeEventListener("resize",t)}}}
export{k};
