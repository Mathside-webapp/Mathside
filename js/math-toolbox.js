/* Mathside Math Toolbox — local computation, no external services */
(function toolbox(){
"use strict";
const types=[["scientific","Scientific Calculator"],["graph","Graphing Calculator"],["units","Unit Converter"]];
const policyRE=/^Math Toolbox allowed:[ \t]*(.*)$/im;
const columns={scientific:"allow_scientific_calculator",graph:"allow_graphing_calculator",units:"allow_unit_converter"};
function permissions(a){return types.filter(([k])=>a?.[columns[k]]===true).map(([k])=>k)}
function fields(formData){return Object.fromEntries(types.map(([k])=>[columns[k],formData.get(columns[k])==="on"]))}
function copyFields(a){return Object.fromEntries(types.map(([k])=>[columns[k],a?.[columns[k]]===true]))}
function cleanInstructions(s){return String(s||"").replace(policyRE,"").trim()}
function prepareEditor(id,a){const form=document.getElementById(id);if(!form)return;for(const [k] of types){const c=form.elements.namedItem(columns[k]);if(c)c.checked=a?.[columns[k]]===true}}
const assessmentPermissions=new Map();
function setAssessment(id,a){assessmentPermissions.set(id,permissions(a));document.getElementById(id)?.dispatchEvent(new Event("mathside-toolbox-permissions"))}
function runChecks(){const results=[
["Square roots",compile("sqrt(144)+sqrt(81)")()===21],
["Fractions",Math.abs(compile("1/2+1/3")()-5/6)<1e-12],
["Exponent precedence",compile("-2^2")()===-4],
["Right-associative powers",compile("2^3^2")()===512],
["Degree trig",Math.abs(compile("sin(30)")()-.5)<1e-12],
["Radian trig",Math.abs(compile("sin(pi/2)",false)()-1)<1e-12],
["Quadratic",graphFns("y=x^2-4")[0].f(3)===5],
["Circle",graphFns("x^2+y^2=9")[0].f(3,0)===0],
["Length",convert(1,"Length","m","cm")===100],
["Temperature",convert(32,"Temperature","°F","°C")===0],
["Area",convert(1,"Area","m²","cm²")===10000],
["Default deny",permissions({}).length===0],
["Individual permissions",permissions({allow_scientific_calculator:true,allow_unit_converter:true}).join()==="scientific,units"]];
return results.map(([name,passed])=>({name,passed}))}
if(typeof window!=="undefined")window.MathsideToolbox={fields,copyFields,cleanInstructions,prepareEditor,setAssessment,runChecks};
function compile(raw,deg=true){
 const src=String(raw).trim().toLowerCase().replace(/π/g,"pi").replace(/×/g,"*").replace(/÷/g,"/").replace(/−/g,"-").replace(/√/g,"sqrt").replace(/²/g,"^2").replace(/³/g,"^3");
 if(!src||src.length>250)throw Error("Enter an expression (up to 250 characters).");
 const tokens=src.match(/\d*\.?\d+(?:e[+-]?\d+)?|[a-z]+|[()+*/^%-]|\S/g)||[];let i=0,depth=0;
 const angle=deg?Math.PI/180:1;
 const funcs={sin:x=>Math.sin(x*angle),cos:x=>Math.cos(x*angle),tan:x=>Math.abs(Math.cos(x*angle))<1e-12?NaN:Math.tan(x*angle),asin:x=>Math.asin(x)/angle,acos:x=>Math.acos(x)/angle,atan:x=>Math.atan(x)/angle,sqrt:Math.sqrt,cbrt:Math.cbrt,abs:Math.abs,log:Math.log10,ln:Math.log,exp:Math.exp};
 const peek=()=>tokens[i], take=()=>tokens[i++];
 function atom(){if(++depth>50)throw Error("Expression too deeply nested.");let t=take(),f;
 if(t==="("){f=add();if(take()!==")")throw Error("Missing closing parenthesis.");}
 else if(t==="pi")f=()=>Math.PI;else if(t==="e")f=()=>Math.E;else if(t==="x")f=x=>x;else if(t==="y")f=(x,y)=>y;
 else if(Object.prototype.hasOwnProperty.call(funcs,t)){if(take()!=="(")throw Error("Use parentheses after functions.");const a=add();if(take()!==")")throw Error("Missing closing parenthesis.");f=(x,y)=>funcs[t](a(x,y));}
 else if(t&&/^\d*\.?\d+(?:e[+-]?\d+)?$/.test(t)){const n=Number(t);f=()=>n;}else throw Error("Unexpected symbol: "+(t||"end"));depth--;return f}
 function pow(){let a=atom();if(peek()==="^"){take();const b=unary();return (x,y)=>a(x,y)**b(x,y)}return a}
 function unary(){if(peek()==="-"){take();let f=unary();return (x,y)=>-f(x,y)}if(peek()==="+"){take();return unary()}return pow()}
 function mul(){let a=unary();while(peek()==="*"||peek()==="/"||peek()==="%"||peek()==="("||/^[a-z]/.test(peek()||"")){let op=peek();if(["*","/","%"].includes(op))take();else op="*";const b=unary(),left=a;a=(x,y)=>op==="*"?left(x,y)*b(x,y):op==="/"?left(x,y)/b(x,y):left(x,y)%b(x,y)}return a}
 function add(){let a=mul();while(peek()==="+"||peek()==="-"){const op=take(),b=mul(),left=a;a=(x,y)=>op==="+"?left(x,y)+b(x,y):left(x,y)-b(x,y)}return a}
 const f=add();if(i!==tokens.length)throw Error("Unexpected symbol: "+peek());return f
}
const units={
 Length:{"mm":.001,"cm":.01,"m":1,"km":1000,"in":.0254,"ft":.3048,"yd":.9144,"mi":1609.344},
 Area:{"mm²":.000001,"cm²":.0001,"m²":1,"km²":1e6,"ha":1e4,"ft²":.09290304,"acre":4046.8564224},
 Volume:{"mL":.001,"L":1,"cm³":.001,"m³":1000,"US gal":3.785411784,"US fl oz":.0295735295625},
 Mass:{"mg":.000001,"g":.001,"kg":1,"t":1000,"oz":.028349523125,"lb":.45359237},
 Temperature:{"°C":1,"°F":1,"K":1},
 Time:{"s":1,"min":60,"h":3600,"day":86400,"week":604800},
 Speed:{"m/s":1,"km/h":1/3.6,"mph":.44704},
 Angles:{"degrees":1,"radians":180/Math.PI}
};
function convert(n,cat,a,b){if(cat==="Temperature"){const c=a==="°F"?(n-32)*5/9:a==="K"?n-273.15:n;if(c< -273.15-1e-8)throw Error("Below absolute zero.");return b==="°F"?c*9/5+32:b==="K"?c+273.15:c}return n*units[cat][a]/units[cat][b]}
function fmt(n){return Number.isFinite(n)?String(Number(n.toPrecision(12))):"Undefined"}
function graphFns(s){return s.split(/[\n;]/).filter(x=>x.trim()).slice(0,5).map(line=>{const parts=line.split("=");if(parts.length===1)return {f:compile(parts[0],false),implicit:false};if(parts.length!==2)throw Error("Use one equals sign.");if(parts[0].trim()==="y"&&!/\by\b/i.test(parts[1]))return {f:compile(parts[1],false),implicit:false};const a=compile(parts[0],false),b=compile(parts[1],false);return {f:(x,y)=>a(x,y)-b(x,y),implicit:true}})}
function init(){
 const $=id=>document.getElementById(id);
 const css=document.createElement("style");css.textContent=`#mathKeyboardModal:has(>.ms-tb:not([hidden])){overflow:visible} #mathKeyboardModal>.ms-tb .ms-tb-head{cursor:default;touch-action:auto} .ms-tool-launch{display:inline-flex;align-items:center;gap:7px;border:1px solid #f2cfb1;background:#fff5e9;color:#9a4515;border-radius:12px;padding:9px 13px;font:600 13px system-ui;cursor:pointer;min-height:40px}.ms-tool-launch:disabled{opacity:.7;cursor:default}.ms-tool-entry{margin:10px 0;display:flex;align-items:center;gap:8px;flex-wrap:wrap}.ms-tool-entry small{font-size:12px;color:#85654c}.ms-tb{box-sizing:border-box;position:fixed;right:18px;bottom:18px;width:min(420px,calc(100vw - 36px));max-height: min(78dvh,720px);overflow:auto;background:#fffaf5;color:#38291e;border:1px solid #efcfad;border-radius:18px;box-shadow:0 16px 55px #713c2540;z-index:2147483000;padding:14px;font:14px system-ui;overscroll-behavior:contain;isolation:isolate}.ms-tb[hidden],.ms-tb [hidden]{display:none!important}.ms-tb *{box-sizing:border-box}.ms-tb button,.ms-tb input,.ms-tb select,.ms-tb textarea{font:inherit;color:#38291e;min-width:0}.ms-tb button{border:1px solid #ead9c7;background:#fff;border-radius:9px;padding:9px;cursor:pointer;min-height:38px}.ms-tb button[aria-pressed=true],.ms-tb .ms-accent{background:#c75b16;color:white;border-color:#c75b16}.ms-tb input,.ms-tb textarea,.ms-tb select{display:block;width:100%;padding:9px;border:1px solid #e6cdb6;border-radius:8px;background:#fff;box-shadow:none}.ms-tb label{display:block;font-size:12px;font-weight:600;margin:5px 0}.ms-tb-head{display:flex;align-items:center;gap:8px;margin-bottom:10px;cursor:grab;touch-action:none}.ms-tb-head strong{flex:1;font-size:17px;color:#9e4515}.ms-tb-tabs,.ms-tb-row{display:flex;gap:6px;margin:7px 0}.ms-tb-tabs button,.ms-tb-row>*{flex:1}.ms-tb-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px}.ms-tb-output{display:block;min-height:38px;padding:8px;background:#fff0db;border-radius:9px;font-size:21px;font-weight:700;overflow-wrap:anywhere;text-align:right;margin:6px 0}.ms-tb canvas{display:block;width:100%;height:auto;background:#fff;border:1px solid #e6d0bb;border-radius:8px;touch-action:none}.ms-tb-note{color:#785c49;font-size:12px;line-height:1.4;margin:6px 0}.ms-tb-perms{border:1px solid #ecd2b8;border-radius:10px;padding:12px;margin:12px 0;color:#523923}.ms-tb-perms label{display:flex;align-items:center;gap:8px;font-weight:600;margin:6px 0}.ms-tb-perms input{width:18px!important;height:18px!important;flex:none}.ms-tb-perms p{font-size:12px;margin:6px 0}#msPracticeToolbox{position:fixed;bottom:100px;right:16px;z-index:100;background:#bd5518!important;color:#fff!important;font-weight:700!important;border-radius:12px!important;padding:12px 16px!important;min-height:44px!important;box-shadow:0 5px 16px #7a3b2533!important}.ms-tb-dialog{border:0;background:transparent;padding:0;max-width:100vw;max-height:100vh;overflow:visible}.ms-tb-dialog::backdrop{background:#2e1c1033}@media(max-width:650px){.ms-tb{left:8px;right:8px;bottom:max(8px,env(safe-area-inset-bottom));width:auto;max-height:70dvh;padding:12px;border-radius:18px 18px 12px 12px}.ms-tb-head{cursor:default}.ms-tb button{min-height:42px}#msPracticeToolbox{bottom:85px;right:10px}.ms-tb-tabs button{font-size:12px;padding:8px 4px}}`;document.head.append(css);
 const panel=document.createElement("section");panel.id="mathside-toolbox-panel";panel.className="ms-tb";panel.hidden=true;panel.setAttribute("aria-label","Math Toolbox");
 panel.innerHTML=`<div class="ms-tb-head"><strong>Math Toolbox</strong><button type="button" data-min aria-label="Minimize toolbox">−</button><button type="button" data-close-tool aria-label="Close toolbox">×</button></div><div class="ms-tb-tabs"></div><div data-page="scientific"><div class="ms-tb-row"><button type="button" data-angle aria-pressed="true">DEG</button><button type="button" data-clear>Clear</button></div><label>Expression<input data-expr autocomplete="off" placeholder="e.g. sqrt(144)+9"></label><output class="ms-tb-output" data-result aria-live="polite">0</output><div class="ms-tb-grid"></div><p class="ms-tb-note">Use parentheses for functions; ^ for powers. Results are not inserted into your answers.</p><div data-history class="ms-tb-note"></div></div><div data-page="graph" hidden><label>Equations (one per line, up to 5)<textarea rows="3" data-equations>y=x^2-4</textarea></label><div class="ms-tb-row"><button type="button" data-plot class="ms-accent">Plot</button><button type="button" data-zoom="in">Zoom +</button><button type="button" data-zoom="out">Zoom −</button><button type="button" data-reset-graph>Reset</button></div><canvas width="600" height="420" aria-label="Graph of your equations"></canvas><p data-graph-status class="ms-tb-note" aria-live="polite"></p><p class="ms-tb-note">Drag to pan. Angles use radians. Supports functions and implicit equations such as x^2+y^2=9.</p></div><div data-page="units" hidden><label>Measurement<select data-category></select></label><label>Value<input data-value type="number" step="any" value="1"></label><div class="ms-tb-row"><label>From<select data-from></select></label><label>To<select data-to></select></label></div><button type="button" data-swap>⇄ Swap units</button><output class="ms-tb-output" data-converted aria-live="polite"></output></div>`;
 const q=s=>panel.querySelector(s);let current="",owner=null,allowed=[],lastLaunch=null,deg=true,history=[],view={x:0,y:0,r:10},drag=null;
 const tabs=q(".ms-tb-tabs");for(const [k,n] of types){const b=document.createElement("button");b.type="button";b.dataset.tool=k;b.textContent=n.replace(" Calculator","");b.onclick=()=>show(k);tabs.append(b)}
 function show(k){if(!allowed.includes(k))return;current=k;for(const b of tabs.children)b.setAttribute("aria-pressed",String(b.dataset.tool===k));for(const p of panel.querySelectorAll("[data-page]"))p.hidden=p.dataset.page!==k;if(k==="graph")plot()}
 const practice=document.createElement("dialog");practice.className="ms-tb-dialog";practice.setAttribute("aria-label","Math Toolbox practice");document.body.append(practice);
 let revealAnimation=null,closing=false;
 const reduceMotion=()=>window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
 function stopReveal(){if(revealAnimation){revealAnimation.onfinish=null;revealAnimation.cancel();revealAnimation=null}closing=false;panel.style.pointerEvents=""}
 function markExpanded(button,value){if(button?.id==="mathKeyboardToolboxBtn"){button.setAttribute("aria-expanded",String(value));button.setAttribute("aria-label",value?"Close Math Toolbox":"Open Math Toolbox");button.title=value?"Close Math Toolbox":"Open Math Toolbox"}}
 function positionKeyboardPopup(button){
   const r=button.getBoundingClientRect(),w=Math.min(408,innerWidth-20),left=Math.max(10,Math.min(innerWidth-w-10,r.right-w)),below=innerHeight-r.bottom-16,above=r.top-16,useAbove=below<250&&above>below;
   const height=Math.max(100,Math.min(670,useAbove?above:below));
   panel.style.width=w+"px";panel.style.maxHeight=height+"px";panel.style.left=left+"px";panel.style.right="auto";
   panel.style.top=useAbove?"auto":(r.bottom+8)+"px";panel.style.bottom=useAbove?(innerHeight-r.top+8)+"px":"auto";
   const x=Math.max(0,Math.min(w,r.left+r.width/2-left));panel.style.transformOrigin=x+"px "+(useAbove?"100%":"0%");
   const l=Math.max(0,x-22),rr=Math.max(0,w-x-22);
   return {start:"inset("+(useAbove?"calc(100% - 42px)":"0px")+" "+rr+"px "+(useAbove?"0px":"calc(100% - 42px)")+" "+l+"px round 26px)",full:"inset(0px 0px 0px 0px round 18px)"};
 }
 function close(animate=false){
   const host=owner,launch=lastLaunch;stopReveal();markExpanded(launch,false);
   function finish(){panel.hidden=true;owner=null;closing=false;panel.style.pointerEvents="";if(practice.open)practice.close();if(launch?.isConnected&&host?.open)launch.focus({preventScroll:true})}
   if(animate===true&&host?.id==="mathKeyboardModal"&&host.open&&panel.animate&&!reduceMotion()){
     const c=positionKeyboardPopup(launch);closing=true;panel.style.pointerEvents="none";
     const a=panel.animate([{clipPath:c.full,opacity:1,transform:"scale(1)"},{clipPath:c.start,opacity:0,transform:"scale(.88)",borderRadius:"30px"}],{duration:210,easing:"cubic-bezier(.55,.05,.9,.55)",fill:"forwards"});
     revealAnimation=a;a.onfinish=()=>{if(revealAnimation!==a)return;finish();stopReveal()};launch.focus({preventScroll:true});
   }else finish();
 }
 q("[data-close-tool]").onclick=()=>close(true);q("[data-min]").onclick=()=>close(true);
 practice.addEventListener("close",()=>{if(owner===practice){panel.hidden=true;owner=null}});
 function open(host,keys,launch,preferred=current){if(!keys.length)return;const keyboardHost=host.id==="mathKeyboardModal";stopReveal();if(lastLaunch!==launch)markExpanded(lastLaunch,false);
   if(owner!==host){panel.style.left="";panel.style.top="";panel.style.right="";panel.style.bottom="";host.append(panel)}
   panel.style.width="";panel.style.maxHeight="";panel.style.transformOrigin="";owner=host;lastLaunch=launch;allowed=keys;for(const b of tabs.children)b.hidden=!keys.includes(b.dataset.tool);panel.hidden=false;show(keys.includes(preferred)?preferred:keys[0]);panel.scrollTop=0;
   if(keyboardHost){markExpanded(launch,true);const c=positionKeyboardPopup(launch);if(panel.animate&&!reduceMotion()){const a=panel.animate([{clipPath:c.start,opacity:0,transform:"scale(.72)",borderRadius:"32px",offset:0},{clipPath:c.full,opacity:1,transform:"scale(1.025,.985)",borderRadius:"21px",offset:.72},{clipPath:c.full,opacity:1,transform:"scale(1)",borderRadius:"18px",offset:1}],{duration:390,easing:"cubic-bezier(.17,.78,.27,1)",fill:"both"});revealAnimation=a;a.onfinish=()=>{if(revealAnimation===a)stopReveal()}}}else q("[data-close-tool]").focus({preventScroll:true});
 }
 const exp=q("[data-expr]"),result=q("[data-result]");function calc(){try{if(/\b[xy]\b/i.test(exp.value))throw Error("Use numeric expressions in this calculator.");const val=compile(exp.value,deg)(NaN,NaN);result.textContent=fmt(val);if(Number.isFinite(val)){history.unshift(exp.value+" = "+fmt(val));history=history.slice(0,3);q("[data-history]").textContent=history.join(" · ")}}catch(e){result.textContent=e.message}}
 const keys=["sin(","cos(","tan(","log(","ln(","asin(","acos(","atan(","sqrt(","^","7","8","9","/","(","4","5","6","*",")","1","2","3","-","⌫","0",".","pi","+","="];for(const key of keys){const b=document.createElement("button");b.type="button";b.textContent=key==="sqrt("?"√":key==="pi"?"π":key==="*"?"×":key==="/"?"÷":key;b.onclick=()=>{if(key==="=")calc();else if(key==="⌫")exp.value=exp.value.slice(0,-1);else exp.value+=key};if(key==="=")b.className="ms-accent";q(".ms-tb-grid").append(b)}
 exp.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();e.stopPropagation();calc()}});q("[data-angle]").onclick=()=>{deg=!deg;q("[data-angle]").textContent=deg?"DEG":"RAD";q("[data-angle]").setAttribute("aria-pressed",String(deg))};q("[data-clear]").onclick=()=>{exp.value="";result.textContent="0";history=[];q("[data-history]").textContent=""};
 const cat=q("[data-category]"),from=q("[data-from]"),to=q("[data-to]"),val=q("[data-value]");function opts(el,arr){el.replaceChildren(...arr.map(v=>{const o=document.createElement("option");o.value=o.textContent=v;return o}))}opts(cat,Object.keys(units));function resetUnits(){const a=Object.keys(units[cat.value]);opts(from,a);opts(to,a);from.value=cat.value==="Length"?"m":a[0];to.value=cat.value==="Length"?"cm":a[1];updateUnits()}function updateUnits(){try{if(val.value==="")throw Error("Enter a value.");q("[data-converted]").textContent=fmt(convert(Number(val.value),cat.value,from.value,to.value))+" "+to.value}catch(e){q("[data-converted]").textContent=e.message}}cat.onchange=resetUnits;for(const el of [from,to,val])el.addEventListener("input",updateUnits);q("[data-swap]").onclick=()=>{const a=from.value;from.value=to.value;to.value=a;updateUnits()};resetUnits();
 const canvas=q("canvas"),ctx=canvas.getContext("2d"),colors=["#c75b16","#287bc4","#29895c","#7851b5","#ad3859"];function plot(){const w=canvas.width,h=canvas.height,scale=w/(2*view.r),X=x=>(x-view.x)*scale+w/2,Y=y=>h/2-(y-view.y)*scale,wx=x=>(x-w/2)/scale+view.x,wy=y=>(h/2-y)/scale+view.y;ctx.clearRect(0,0,w,h);ctx.fillStyle="#fff";ctx.fillRect(0,0,w,h);let step=10**Math.floor(Math.log10(view.r/4));if(view.r/step>12)step*=2;if(view.r/step>12)step*=2.5;ctx.font="12px system-ui";ctx.lineWidth=1;for(let x=Math.ceil(wx(0)/step)*step;x<=wx(w);x+=step){ctx.strokeStyle="#eadfd4";ctx.beginPath();ctx.moveTo(X(x),0);ctx.lineTo(X(x),h);ctx.stroke();ctx.fillStyle="#896e5a";ctx.fillText(fmt(x),X(x)+3,Math.max(13,Math.min(h-4,Y(0)+14)))}for(let y=Math.ceil(wy(h)/step)*step;y<=wy(0);y+=step){ctx.strokeStyle="#eadfd4";ctx.beginPath();ctx.moveTo(0,Y(y));ctx.lineTo(w,Y(y));ctx.stroke();if(Math.abs(y)>step/100){ctx.fillStyle="#896e5a";ctx.fillText(fmt(y),Math.max(3,Math.min(w-50,X(0)+3)),Y(y)-3)}}ctx.strokeStyle="#786452";ctx.beginPath();ctx.moveTo(X(0),0);ctx.lineTo(X(0),h);ctx.moveTo(0,Y(0));ctx.lineTo(w,Y(0));ctx.stroke();try{const fs=graphFns(q("[data-equations]").value);fs.forEach(({f,implicit},idx)=>{ctx.strokeStyle=colors[idx];ctx.lineWidth=2.3;ctx.beginPath();if(!implicit){let prev=null;for(let px=0;px<=w;px+=2){const py=Y(f(wx(px),0));if(!Number.isFinite(py)||Math.abs(py)>h*10){prev=null;continue}if(prev===null||Math.abs(py-prev)>h*.8)ctx.moveTo(px,py);else ctx.lineTo(px,py);prev=py}}else{const d=10, rows=[];for(let py=0;py<=h+d;py+=d){const row=[];for(let px=0;px<=w+d;px+=d)row.push(f(wx(px),wy(py)));rows.push(row)}for(let j=0;j<rows.length-1;j++)for(let i=0;i<rows[j].length-1;i++){const a=[rows[j][i],rows[j][i+1],rows[j+1][i+1],rows[j+1][i]],p=[[i*d,j*d],[(i+1)*d,j*d],[(i+1)*d,(j+1)*d],[i*d,(j+1)*d]],hits=[];for(let k=0;k<4;k++){const l=(k+1)%4;if(Number.isFinite(a[k])&&Number.isFinite(a[l])&&(a[k]>=0)!==(a[l]>=0)){const t=a[k]/(a[k]-a[l]);hits.push([p[k][0]+t*(p[l][0]-p[k][0]),p[k][1]+t*(p[l][1]-p[k][1])])}}for(let k=0;k+1<hits.length;k+=2){ctx.moveTo(...hits[k]);ctx.lineTo(...hits[k+1])}}}ctx.stroke()});q("[data-graph-status]").textContent=fs.length+" equation(s) · range ±"+fmt(view.r)}catch(e){q("[data-graph-status]").textContent=e.message}}
 q("[data-plot]").onclick=plot;for(const b of panel.querySelectorAll("[data-zoom]"))b.onclick=()=>{view.r=Math.max(.05,Math.min(1e4,view.r*(b.dataset.zoom==="in"?.65:1.55)));plot()};q("[data-reset-graph]").onclick=()=>{view={x:0,y:0,r:10};plot()};canvas.addEventListener("pointerdown",e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,ox:view.x,oy:view.y}});canvas.addEventListener("pointermove",e=>{if(!drag)return;const sc=canvas.getBoundingClientRect().width/(2*view.r);view.x=drag.ox-(e.clientX-drag.x)/sc;view.y=drag.oy+(e.clientY-drag.y)/sc;plot()});for(const n of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(n,()=>drag=null);
 const head=q(".ms-tb-head");let move=null;head.addEventListener("pointerdown",e=>{if(e.target.closest("button")||innerWidth<=650||owner?.id==="mathKeyboardModal")return;const r=panel.getBoundingClientRect();move={dx:e.clientX-r.left,dy:e.clientY-r.top};head.setPointerCapture(e.pointerId)});head.addEventListener("pointermove",e=>{if(!move)return;panel.style.left=Math.max(0,Math.min(innerWidth-panel.offsetWidth,e.clientX-move.dx))+"px";panel.style.top=Math.max(0,Math.min(innerHeight-panel.offsetHeight,e.clientY-move.dy))+"px";panel.style.right="auto";panel.style.bottom="auto"});for(const ev of ["pointerup","pointercancel","lostpointercapture"])head.addEventListener(ev,()=>move=null);
 panel.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();close()}else if(e.key==="Enter"&&e.target.matches("input,select")){e.preventDefault();e.stopPropagation()}});
 // Mount inside each native assessment dialog so the tools remain in its top layer.
 for(const [id,instr] of [["answerModal","answerInstructions"],["performanceSubmitModal","performanceStudentInstructions"]]){
   const d=$(id),p=$(instr);
   if(!d||!p)continue;
   const row=document.createElement("div"),b=document.createElement("button"),hint=document.createElement("small");
   row.className="ms-tool-entry";
   b.type="button";
   b.className="ms-tool-launch";
   row.append(b,hint);
   p.after(row);
   const questions=d.querySelector("#answerQuestions");
   function sync(){
     const keys=assessmentPermissions.get(id)||[];
     const scientific=keys.includes("scientific");
     b.disabled=!keys.length;
     b.textContent=scientific?"Scientific Calculator":"Math Toolbox";
     hint.textContent=keys.length?"Teacher-approved tools available":"Tools not enabled for this assessment";
     if(!d.open&&owner===d)close();
     if(d.open&&owner===d&&!panel.hidden){
       if(!keys.length)close();
       else if(keys.join()!==allowed.join())open(d,keys,b);
     }
     if(!questions||!d.open)return;
     // The activity renderer replaces the question list on every open.
     for(const key of questions.querySelectorAll("[data-math-keyboard]")){
       const group=key.closest(".ms-answer-tools");
       if(group){
         if(!scientific)group.replaceWith(key);
         continue;
       }
       if(!scientific)continue;
       const actions=document.createElement("div"),calcButton=document.createElement("button");
       actions.className="ms-answer-tools";
       calcButton.className="math-keyboard-btn";
       calcButton.type="button";
       calcButton.dataset.scientific="";
       calcButton.textContent="Calculator";
       calcButton.title="Scientific Calculator";
       key.before(actions);
       actions.append(key,calcButton);
     }
   }
   function launch(button){
     const keys=assessmentPermissions.get(id)||[];
     if(!d.open||!keys.length)return;
     if(button.hasAttribute("data-scientific")&&!keys.includes("scientific"))return;
     if(owner===d&&!panel.hidden&&lastLaunch===button)close();
     else open(d,keys,button,"scientific");
   }
   b.onclick=()=>launch(b);
   questions?.addEventListener("click",event=>{
     const button=event.target.closest("[data-scientific]");
     if(button)launch(button);
   });
   d.addEventListener("mathside-toolbox-permissions",sync);
   new MutationObserver(sync).observe(d,{attributes:true,attributeFilter:["open"]});
   d.addEventListener("close",()=>{
     if(d.open)return;
     if(owner===d)close();
     assessmentPermissions.delete(id);
     sync();
   });
   sync();
 }
 // Math Keyboard is a separate native dialog; mount the toolbox in its top layer
 // without closing or replacing the student's math expression editor.
 const keyboard=$("mathKeyboardModal"),keyboardTool=$("mathKeyboardToolboxBtn"),activity=$("answerModal"),performance=$("performanceSubmitModal");
 if(keyboard&&keyboardTool){
   const lockedNote=document.createElement("p");lockedNote.className="ms-tool-lock-note";lockedNote.setAttribute("role","status");lockedNote.hidden=true;keyboardTool.closest(".ms-keyboard-header")?.append(lockedNote);
   function keyboardKeys(){if(activity?.open)return assessmentPermissions.get("answerModal")||[];if(performance?.open)return assessmentPermissions.get("performanceSubmitModal")||[];return types.map(([key])=>key)}
   function hideLocked(){lockedNote.hidden=true;markExpanded(keyboardTool,false);keyboardTool.setAttribute("aria-controls","mathside-toolbox-panel")}
   function syncKeyboardTool(){const keys=keyboardKeys();keyboardTool.hidden=false;keyboardTool.disabled=false;if(!keyboard.open||keys.length)hideLocked();keyboardTool.title=keys.length?(owner===keyboard&&!panel.hidden&&!closing?"Close Math Toolbox":"Open Math Toolbox"):"Math Toolbox — teacher permissions";if(owner===keyboard&&(!keyboard.open||!keys.length))close();else if(owner===keyboard&&keys.join()!==allowed.join())open(keyboard,keys,keyboardTool);if(owner===keyboard&&!panel.hidden&&!closing)markExpanded(keyboardTool,true)}
   lockedNote.id="mathside-toolbox-locked";keyboardTool.addEventListener("click",()=>{if(!keyboard.open)return;const keys=keyboardKeys();if(!keys.length){if(!lockedNote.hidden){hideLocked();return}lockedNote.textContent="Your teacher has not enabled any Math Toolbox tools for this activity. Ask your teacher to allow them in the assessment settings.";lockedNote.hidden=false;markExpanded(keyboardTool,true);keyboardTool.setAttribute("aria-controls",lockedNote.id);return}hideLocked();if(owner===keyboard&&!panel.hidden&&!closing)close(true);else open(keyboard,keys,keyboardTool)});window.addEventListener("resize",()=>{if(owner===keyboard&&!panel.hidden&&!closing)positionKeyboardPopup(keyboardTool)});
   new MutationObserver(syncKeyboardTool).observe(keyboard,{attributes:true,attributeFilter:["open"]});
   for(const parent of [activity,performance])if(parent){new MutationObserver(syncKeyboardTool).observe(parent,{attributes:true,attributeFilter:["open"]});parent.addEventListener("mathside-toolbox-permissions",syncKeyboardTool)}
   keyboard.addEventListener("close",()=>{hideLocked();if(owner===keyboard)close()});
   keyboard.addEventListener("cancel",e=>{if(owner===keyboard&&!panel.hidden){e.preventDefault();e.stopImmediatePropagation();close()}},true);
   syncKeyboardTool();
 }
 // Teacher settings are ordinary form fields persisted on mathside_assignments.
 for(const [formId,dialogId] of [["assignmentForm","assignmentModal"],["performanceTaskForm","performanceTaskModal"]]){const form=$(formId),d=$(dialogId),input=form?.elements.instructions;if(!input||!d)continue;const f=document.createElement("fieldset");f.className="ms-tb-perms";f.innerHTML="<legend>Math Toolbox permissions</legend><p>Choose which built-in tools students may use for this assessment. Unchecked tools are disabled.</p>";types.forEach(([k,n])=>{const l=document.createElement("label"),c=document.createElement("input");c.type="checkbox";c.name=columns[k];l.append(c,document.createTextNode(n));f.append(l)});const anchor=input.closest("label")||input;anchor.after(f)}
 const student=$("studentApp");if(student){let b=student.querySelector("[data-ms-practice]");if(!b){b=document.createElement("button");b.id="msPracticeToolbox";b.type="button";b.className="ms-tool-launch";b.textContent="▦ Math Toolbox";student.append(b)}b.addEventListener("click",e=>{e.preventDefault();if(document.querySelector("dialog[open]"))return;practice.showModal();open(practice,types.map(x=>x[0]),b,"scientific")});new MutationObserver(()=>{if(student.hidden){if(owner===practice)close();exp.value="";result.textContent="0";history=[];q("[data-history]").textContent="";q("[data-equations]").value="y=x^2-4";view={x:0,y:0,r:10};cat.value="Length";val.value="1";resetUnits()}}).observe(student,{attributes:true,attributeFilter:["hidden"]})}
}
if(typeof document!=="undefined"){if(document.readyState==="loading"&&!document.getElementById("studentApp"))document.addEventListener("DOMContentLoaded",init,{once:true});else init()}
return {compile,convert,permissions,graphFns};
})();
