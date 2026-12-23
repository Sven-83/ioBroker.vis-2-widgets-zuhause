import{a as e,n as t,o as n}from"./mf-CwpNcoq7.js";import{y as r}from"./vis-B5mSuaJN.js";import{a as i,o as a}from"./Schmal-BCNqvAqT.js";var o=`zh-schmalseite-styles`,s=`
.zss{position:fixed;z-index:1500;overflow:hidden;background:var(--bg,#232325);border-radius:18px;transform-origin:0 0;font-family:${r.text};color:var(--text,#ece9e1);user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
.zss *{box-sizing:border-box}
.zss-roll{position:absolute;inset:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;scrollbar-width:none;display:flex;flex-direction:column;gap:10px;padding:0 4px 22px}
.zss-roll>*{flex:none}
.zss-kopf{position:sticky;top:0;z-index:6;display:flex;align-items:center;gap:10px;background:var(--bg,#232325);padding:4px 4px 8px 8px}
.zss-titel{flex:1;min-width:0}
.zss-titel h1{margin:0;font-size:22px;font-weight:700;line-height:1.2;display:flex;align-items:center;gap:8px}
.zss-titel small{display:block;font-size:12.5px;line-height:1.3;color:var(--text-2,#a3a19a)}
.zss-titel small.warn{color:var(--warn-fg,#ffb3b3);font-weight:600}
.zss-x{flex:none;width:46px;height:46px;padding:0;border-radius:13px;border:1px solid #5a5a62;background:#3b3b42;color:#f4f1ea;font-size:19px;line-height:1;cursor:pointer;touch-action:manipulation}
.zss-x:active{transform:scale(.94)}
`;function c(){if(typeof document>`u`||document.getElementById(o))return;let e=document.createElement(`style`);e.id=o,e.textContent=s,document.head.appendChild(e)}function l(e,t,n){return!n&&i(window.location.hash)===t?e:null}function u(e,t=30){return Math.max(200,Math.round(a(e,[window.innerWidth,window.innerHeight]).width-8-t))}function d({lage:r,className:i=``,titel:o,unter:s,warn:l,onZurueck:u,onTouch:d,children:f}){c();let p=a(r,[window.innerWidth,window.innerHeight]);return t(e(`div`,{className:`zss ${i}`,style:{left:p.left,top:p.top,width:p.width,height:p.maxHeight,transform:`scale(${p.zoom})`},onPointerDownCapture:d,onPointerUpCapture:d,children:n(`div`,{className:`zss-roll`,children:[n(`header`,{className:`zss-kopf`,children:[n(`div`,{className:`zss-titel`,children:[e(`h1`,{children:o}),s?e(`small`,{className:l?`warn`:void 0,children:s}):null]}),e(`button`,{type:`button`,className:`zss-x`,"aria-label":`Zurück zur Startseite`,onClick:u,children:`✕`})]}),f]})}),document.body)}export{l as n,u as r,d as t};