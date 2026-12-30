var e=new URL(`barlow-latin-400-normal-qiz4-Cze.woff2`,import.meta.url).href,t=new URL(`barlow-latin-500-normal-BPAOfeC8.woff2`,import.meta.url).href,n=new URL(`barlow-latin-600-normal-DILqtrty.woff2`,import.meta.url).href,r=new URL(`barlow-condensed-latin-500-normal-BgYH2mbd.woff2`,import.meta.url).href,i=new URL(`barlow-condensed-latin-600-normal-DepVgxBB.woff2`,import.meta.url).href,a={bg:`#232325`,nav:`#1a1a1c`,card:`#2b2b2f`,border:`#36363b`,text:`#ece9e1`,"text-2":`#a3a19a`,"sw-off-bg":`#333338`,"sw-off-bd":`#44444a`,"sw-off-fg":`#cfccc3`,"sw-on":`#f2c14e`,"sw-on-fg":`#2a2108`,"st-on-bg":`#183323`,"st-on-bd":`#3f8f57`,"st-on-fg":`#9fe0b2`,"st-led":`#6fe08a`,"st-off-bd":`#4f4f56`,"warn-bg":`#3a1d1f`,"warn-bd":`#e5484d`,"warn-fg":`#ffb3b3`,co2:`#4aa3ff`,light:`#f2c14e`,"lock-open":`#e5484d`,"lock-closed":`#1f7a3a`,"radius-card":`18px`,"radius-tile":`14px`};function o(e){return`var(--${e}, ${a[e]})`}var s={text:`'Zuhause Barlow', Barlow, system-ui, sans-serif`,numbers:`'Zuhause Barlow Condensed', 'Barlow Semi Condensed', 'Barlow Condensed', system-ui, sans-serif`},c=`vis-2-widgets-zuhause-styles`,l=(e,t,n)=>`@font-face{font-family:'${e}';font-style:normal;font-weight:${t};font-display:swap;src:url(${n}) format('woff2');}`,u=`
${l(`Zuhause Barlow`,400,e)}
${l(`Zuhause Barlow`,500,t)}
${l(`Zuhause Barlow`,600,n)}
${l(`Zuhause Barlow Condensed`,500,r)}
${l(`Zuhause Barlow Condensed`,600,i)}
@keyframes zh-spin{to{transform:rotate(360deg)}}
@keyframes zh-rise{0%{transform:translateY(3px);opacity:0}40%{opacity:1}100%{transform:translateY(-5px);opacity:0}}
@keyframes zh-bubble{0%{transform:translateY(0);opacity:0}20%{opacity:1}100%{transform:translateY(-9px);opacity:0}}
@keyframes zh-swim{0%,100%{transform:translateX(-1.5px)}50%{transform:translateX(1.5px)}}
@keyframes zh-glow{0%,100%{opacity:.35}50%{opacity:1}}
@keyframes zh-twinkle{0%,100%{opacity:.2}50%{opacity:1}}
@keyframes zh-rec{0%,100%{opacity:1}50%{opacity:.25}}
@keyframes zh-sway{0%,100%{transform:skewY(0deg)}50%{transform:skewY(-6deg)}}
@keyframes zh-warnpulse{0%,100%{box-shadow:0 0 0 0 rgba(229,72,77,0)}50%{box-shadow:0 0 0 4px rgba(229,72,77,.35)}}
@keyframes zh-alarmflash{0%,49%{opacity:0}50%,100%{opacity:1}}
@keyframes zh-drift{0%,100%{transform:translateX(-1.5px)}50%{transform:translateX(1.5px)}}
@keyframes zh-rain{0%{transform:translateY(-2px);opacity:0}30%{opacity:1}100%{transform:translateY(4px);opacity:0}}
@keyframes zh-wobble{0%,100%{transform:rotate(0)}25%{transform:rotate(-8deg)}75%{transform:rotate(8deg)}}
@keyframes zh-flicker{0%,100%{opacity:.55}30%{opacity:.9}60%{opacity:.65}}
@keyframes zh-garage{0%{transform:translateY(0)}50%{transform:translateY(-6px)}100%{transform:translateY(0)}}
@keyframes zh-once{0%{transform:scale(1)}30%{transform:scale(1.12)}100%{transform:scale(1)}}
@keyframes zh-slats{0%,100%{transform:translateY(-3px)}50%{transform:translateY(3px)}}
@keyframes zh-led{0%,6%{opacity:1}8%,100%{opacity:.15}}
@keyframes zh-shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-2px)}40%{transform:translateX(2px)}60%{transform:translateX(-1px)}80%{transform:translateX(1px)}}
@keyframes zh-spinner{to{transform:rotate(360deg)}}
@keyframes zh-breathe{0%,100%{opacity:.82}50%{opacity:1}}
.zh-a-breathe{animation:zh-breathe 4s ease-in-out infinite}
@keyframes zh-flash{0%{opacity:.25}35%{opacity:1}55%{opacity:.5}100%{opacity:1}}
.zh-a-flash{animation:zh-flash 1.4s ease-out 1}
@keyframes zh-toast{0%{transform:translate(-50%,8px);opacity:0}100%{transform:translate(-50%,0);opacity:1}}
.zh-a-spin{transform-box:fill-box;transform-origin:center;animation:zh-spin 3.5s linear infinite}
.zh-a-spin-fast{transform-box:fill-box;transform-origin:center;animation:zh-spin 2.5s linear infinite}
.zh-a-rotor{animation:zh-spin 3s linear infinite}
.zh-a-slow{transform-box:fill-box;transform-origin:center;animation:zh-spin 14s linear infinite}
.zh-a-rise{animation:zh-rise 2.2s ease-in-out infinite}
.zh-a-bubble{animation:zh-bubble 2.4s ease-in infinite}
.zh-a-swim{animation:zh-swim 3s ease-in-out infinite}
.zh-a-glow{animation:zh-glow 2.6s ease-in-out infinite}
.zh-a-twinkle{stroke-width:2.6;animation:zh-twinkle 1.8s ease-in-out infinite}
.zh-a-rec{animation:zh-rec 1.6s ease-in-out infinite}
.zh-a-blink{animation:zh-rec 1s steps(2,jump-none) infinite}
.zh-a-sway{transform-box:fill-box;transform-origin:left center;animation:zh-sway 3s ease-in-out infinite}
.zh-a-warn{animation:zh-warnpulse 2.4s ease-in-out infinite}
.zh-a-drift{animation:zh-drift 5s ease-in-out infinite}
.zh-a-rain{animation:zh-rain 1.2s linear infinite}
.zh-a-wobble{transform-box:fill-box;transform-origin:center top;animation:zh-wobble 2.8s ease-in-out infinite}
.zh-a-flicker{animation:zh-flicker 1.4s ease-in-out infinite}
.zh-a-garage{animation:zh-garage .6s ease-in-out 1}
.zh-a-once{transform-box:fill-box;transform-origin:center;animation:zh-once 2.5s ease-in-out infinite}
.zh-a-slats{animation:zh-slats 1.6s ease-in-out infinite}
.zh-a-led{animation:zh-led 4s linear infinite}
@keyframes zh-ring{0%,100%{opacity:.55}50%{opacity:1}}
.zh-a-ring{animation:zh-ring 2.6s ease-in-out infinite}
@keyframes zh-dash{to{stroke-dashoffset:-14}}
.zh-a-dash{animation:zh-dash 1s linear infinite}
.zh-a-shake{animation:zh-shake .5s linear infinite}
@keyframes zh-fish{0%{transform:translateX(0) scaleX(-1)}45%{transform:translateX(15px) scaleX(-1)}50%{transform:translateX(15px) scaleX(1)}95%{transform:translateX(0) scaleX(1)}100%{transform:translateX(0) scaleX(-1)}}
.zh-a-fish{transform-box:fill-box;transform-origin:center;animation:zh-fish 7s ease-in-out infinite}
.zh-d-f2{animation-duration:9s;animation-delay:-3s}
.zh-d-f3{animation-duration:8s;animation-delay:-5s}
@keyframes zh-pearl{0%{transform:translateY(0);opacity:0}10%{opacity:.9}100%{transform:translateY(-15px);opacity:0}}
.zh-a-pearl{animation:zh-pearl 2.6s linear infinite}
@keyframes zh-ray{0%,100%{opacity:1}50%{opacity:.5}}
.zh-a-ray{animation:zh-ray 5s ease-in-out infinite}
.zh-d-r2{animation-delay:-2.5s}
@keyframes zh-plant{0%,100%{transform:skewX(0deg)}50%{transform:skewX(5deg)}}
.zh-a-plant{transform-box:fill-box;transform-origin:bottom;animation:zh-plant 4s ease-in-out infinite}
@keyframes zh-bregen{0%{transform:translateY(-7px);opacity:0}30%{opacity:1}100%{transform:translateY(12px);opacity:0}}
.zh-a-bregen{animation:zh-bregen 1.4s linear infinite}
@keyframes zh-bdampf{0%{transform:translateY(8px);opacity:0}40%{opacity:1}100%{transform:translateY(-14px);opacity:0}}
.zh-a-bdampf{animation:zh-bdampf 2.4s ease-in-out infinite}
@keyframes zh-bdrift{0%,100%{transform:translateX(-5px)}50%{transform:translateX(5px)}}
.zh-sym .zh-a-drift,.zh-sym .zh-a-swim{animation-name:zh-bdrift}
@keyframes zh-btor{0%,100%{transform:translateY(0)}50%{transform:translateY(-14px)}}
.zh-sym .zh-a-garage{animation-name:zh-btor}
.zh-wm-pause [class*="zh-a-"]{animation-play-state:paused!important}
.zh-panzer{transition:transform .6s ease}
.zh-d2{animation-delay:.4s}
.zh-d3{animation-delay:.8s}
.zh-alarm-layer{animation:zh-alarmflash .9s steps(1) infinite}
.zh-spinner{animation:zh-spinner .9s linear infinite}
@keyframes zh-rollo-zu{0%,100%{transform:translateY(0)}50%{transform:translateY(3px)}}
@keyframes zh-rollo-auf{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
.zh-rollo-pfeil-zu{display:inline-block;animation:zh-rollo-zu .8s ease-in-out infinite}
.zh-rollo-pfeil-auf{display:inline-block;animation:zh-rollo-auf .8s ease-in-out infinite}
.zh-rollo-faehrt{animation:zh-ray 1.2s ease-in-out infinite}
.zh-rollo-punkt{animation:zh-ray 1.2s ease-in-out infinite}
.zh-f3{display:block;position:relative;flex:none;width:1em;height:1em}
.zh-f3-raum{position:absolute;inset:-.05em .11em;perspective:2.6em}
.zh-f3-dreh{position:absolute;inset:0;transform-style:preserve-3d}
.zh-f3-rahmen,.zh-f3-fluegel{position:absolute;box-sizing:border-box}
.zh-f3-rahmen{inset:0;border:.075em solid currentColor;border-radius:.07em;background:linear-gradient(#050a12,#1b2f49)}
.zh-f3-fluegel{inset:.03em;border:.085em solid currentColor;border-radius:.05em;background:linear-gradient(125deg,rgba(190,225,255,.62),rgba(120,170,220,.22) 46%,rgba(210,235,255,.5) 50%,rgba(120,170,220,.2) 56%)}
.zh-f3-fluegel:after{content:'';position:absolute;right:.05em;top:44%;width:.055em;height:.17em;border-radius:.03em;background:currentColor}
.zh-f3-gekippt .zh-f3-dreh{transform:rotateX(-14deg) rotateY(-40deg) scale(1.06)}
.zh-f3-gekippt.zh-f3-klein .zh-f3-dreh{transform:translateX(.03em) rotateX(-14deg) rotateY(-40deg) scale(.9)}
.zh-f3-gekippt .zh-f3-fluegel{transform-origin:50% 100%;transform:translateZ(.03em) rotateX(-26deg);background:linear-gradient(125deg,rgba(190,225,255,.72),rgba(120,170,220,.4) 46%,rgba(225,242,255,.72) 50%,rgba(120,170,220,.38) 56%)}
.zh-f3-gekippt .zh-f3-fluegel:after{width:.16em;height:.055em;right:.03em;top:46%}
.zh-f3-offen .zh-f3-fluegel{transform-origin:0 50%;transform:rotateY(-57deg)}
@keyframes zh-f3-gekippt{0%,100%{transform:translateZ(.03em) rotateX(-20deg)}50%{transform:translateZ(.03em) rotateX(-31deg)}}
@keyframes zh-f3-offen{0%,100%{transform:rotateY(-48deg)}50%{transform:rotateY(-66deg)}}
.zh-a-f3-gekippt{animation:zh-f3-gekippt 6s ease-in-out infinite}
.zh-a-f3-offen{animation:zh-f3-offen 6s ease-in-out infinite}
.zh-f3-luft{position:absolute;inset:0;width:100%;height:100%;overflow:visible;fill:none;stroke:#9fd0ff;stroke-width:1.4;stroke-linecap:round;stroke-linejoin:round}
@keyframes zh-f3-luft{0%{transform:translate(0,0);opacity:0}30%,60%{opacity:1}100%{transform:translate(var(--zh-x),var(--zh-y));opacity:0}}
.zh-a-f3-luft{animation:zh-f3-luft 4s ease-in-out infinite}
.zh-m3 .zh-f3-fluegel:after{display:none}
.zh-sym-stumm{filter:grayscale(1) brightness(.82)}
.zh-f3-holz .zh-f3-fluegel{background:linear-gradient(100deg,#8a6a4c,#5e452f 60%,#735539)}
.zh-f3-holz .zh-f3-fluegel:before{content:'';position:absolute;inset:12% 18% 54% 18%;border-radius:.03em;background:rgba(20,12,6,.38);box-shadow:0 .46em 0 rgba(20,12,6,.38)}
.zh-f3-holz .zh-f3-fluegel:after{background:#f4e6c8}
.zh-sym{display:block;flex:none;overflow:visible}
.zh-zeichen{position:absolute;border-radius:50%;box-shadow:0 0 0 1.5px #1d1d20;pointer-events:none}
@keyframes zh-trommel{to{transform:rotate(360deg)}}
.zh-a-trommel{transform-box:fill-box;transform-origin:center;animation:zh-trommel 4s linear infinite}
@keyframes zh-rauch{0%{transform:translateY(7px);opacity:.2}40%,60%{opacity:1}100%{transform:translateY(-6px);opacity:.2}}
.zh-a-rauch{animation:zh-rauch 4s ease-in-out infinite}
.zh-r2{animation-delay:-1.3s}
.zh-r3{animation-delay:-2.6s}
.zh-sym-still [class*="zh-a-"]{animation:none!important}
.zh-m3-glas{position:absolute;inset:0;width:100%;height:100%;overflow:visible;fill:none;stroke-linecap:round;stroke-linejoin:round}
@keyframes zh-m3{0%,11%,100%{transform:none}1.5%,5%,8.5%{transform:translate(-.03em,.01em)}3.2%,6.8%,10%{transform:translate(.03em,-.01em)}}
.zh-a-m3{animation:zh-m3 5s linear infinite}
.zh-dezent [class*="zh-a-"],.zh-dezent.zh-a-warn{animation-duration:6s!important;opacity:.85}
.zh-still [class*="zh-a-"],.zh-still.zh-a-warn,.zh-still .zh-alarm-layer{animation:none!important}
.zh-tile:focus-visible,.zh-btn:focus-visible{outline:2px solid ${a[`sw-on`]};outline-offset:2px}
.zh-btn{font-family:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.zh-btn:active{transform:scale(.97)}
@media (prefers-reduced-motion:reduce){[class*="zh-a-"],[class*="zh-rollo-"],.zh-alarm-layer,.zh-spinner{animation:none!important}}
`;function d(){if(typeof document>`u`||document.getElementById(c))return;let e=document.createElement(`style`);e.id=c,e.textContent=u,document.head.appendChild(e)}var f=`vis-2-widgets-zuhause`,p=`${f}_`,m={visSet:f,visSetLabel:`set_label`,visSetColor:`#f2c14e`,visSetIcon:`widgets/${f}/img/zuhause.png`};function h(e,t,n){let r=n.getHours();return e===`aus`||t&&(r>=22||r<6)?`zh-still`:e===`dezent`?`zh-dezent`:``}function g(e){return e!==`zh-still`}var _=[{name:`animation`,type:`select`,label:`animation`,options:[{value:`auto`,label:`animation_auto`},{value:`keine`,label:`animation_none`}],default:`auto`},{name:`animationStufe`,type:`select`,label:`animation_level`,options:[{value:`voll`,label:`level_full`},{value:`dezent`,label:`level_subtle`},{value:`aus`,label:`level_off`}],default:`voll`},{name:`nachtAus`,type:`checkbox`,label:`night_off`,default:!1}],v=`zuhause-pin-oeffnen`,y={oidZiel:`0_userdata.0.vis.sicherheit.pinZiel`,oidEingabe:`0_userdata.0.vis.sicherheit.pinEingabe`,oidMeldung:`0_userdata.0.vis.sicherheit.meldung`};function b(){return window.zuhauseOhnePin===!0}function x(e){let t=new CustomEvent(v,{detail:e,cancelable:!0});return!window.dispatchEvent(t)}var S=`zuhause-reiter`;function C(e){let t=new CustomEvent(S,{detail:e,cancelable:!0});return!window.dispatchEvent(t)}function w(e,t){return!t||!t.nach||t.von!==e||t.nach===e?null:t.nach}var T=`zuhause-ebene`;function E(e,t,n){let r=new CustomEvent(T,{detail:{id:e,offen:t,schliessen:n},cancelable:!0});return!window.dispatchEvent(r)}var D=`zuhause-startseite`;function O(e){let t=new CustomEvent(D,{detail:{zuruecksetzen:e},cancelable:!0});return!window.dispatchEvent(t)}var k=`zuhause-ruecksprung-aktiv`;function A(){let e=new CustomEvent(k,{detail:null,cancelable:!0});return!window.dispatchEvent(e)}export{C as _,p as a,s as b,D as c,g as d,h as f,O as g,x as h,v as i,S as l,b as m,_ as n,k as o,w as p,y as r,m as s,T as t,E as u,A as v,o as x,d as y};