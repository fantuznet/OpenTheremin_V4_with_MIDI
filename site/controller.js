'use strict';
const $ = id => document.getElementById(id);
const clamp = (x, max=127) => Math.min(max, Math.max(0, x));
const names = 'C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ');
const letters = 'AWSEDFTGYHUJK';
const noteName = n => names[n%12] + (Math.floor(n/12)-1);
const hex = n => n.toString(16).toUpperCase().padStart(2,'0');
const keys = $('keys'), pad = $('pad'), scope = $('scope');
const ctx = scope.getContext('2d');
let session=null, pointer=null, held=null, audio=null, oscillator, gain;
let rod=74, loop=0, pitch=69, redrawQueued=false;
const buttons=[];
const hasSerial=!!navigator.serial;

function showStatus(message) {
  $('status').textContent=message;
}
function audioStart(){
  const AC=window.AudioContext||window.webkitAudioContext;
  if(!AC)return;
  try{
    if(!audio){
      audio=new AC();
      oscillator=audio.createOscillator();
      gain=audio.createGain();
      gain.gain.value=0;
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start();
    }
    if(audio.state==='suspended')audio.resume().catch(()=>{});
  }catch{showStatus('Audio unavailable. The monitor still works.')}
}
function volume(){
  const v=Number($('vol').value);
  $('gain').textContent=v+'%';
  if(gain)gain.gain.setTargetAtTime((session&&!session.seenPitch?0:loop)/127*v/100*.25,audio.currentTime,.012);
}
$('vol').oninput=volume;
function render(){
  const frequency=440*2**((pitch-69)/12);
  if(oscillator)oscillator.frequency.setTargetAtTime(frequency,audio.currentTime,.012);
  volume();
  $('source').textContent=session?(session.reader?'V4 USB':'Connecting'):'Touch demo';
  $('lamp').classList.toggle('on',!!loop);
  $('hint').hidden=!!loop||!!session;
  const waiting=session&&!session.seenPitch;
  $('note').textContent=waiting?'—':noteName(Math.round(pitch));
  $('freq').textContent=waiting?'':Math.round(frequency)+' Hz';
  for(const [id,cc,value] of [['rod',18,rod],['loop',7,loop]]){
    const pending=session&&!(cc===18?session.seenPitch:session.seenLoop);
    $(id).value=pending?0:value;
    $(id+'Val').textContent=pending?'—':value;
    $(id+'Hex').textContent='B1 '+hex(cc)+' '+(pending?'—':hex(value));
  }
  buttons.forEach((button,i)=>button.classList.toggle('active',!!loop&&!waiting&&Math.round(pitch)===60+i));
  scheduleDraw();
}
function scheduleDraw(){
  if(!redrawQueued){redrawQueued=true;requestAnimationFrame(draw)}
}
function draw(){
  redrawQueued=false;
  const w=scope.clientWidth,h=scope.clientHeight,dpr=Math.min(window.devicePixelRatio||1,2);
  if(!w||!h)return;
  scope.width=Math.round(w*dpr);scope.height=Math.round(h*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  function line(x1,y1,x2,y2,color){
    ctx.strokeStyle=color;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
  }
  for(let i=0;i<=36;i++)line(i*w/36,0,i*w/36,h,i%12===0?'#45443a':'#282c26');
  for(let j=1;j<8;j++)line(0,h*j/8,w,h*j/8,'#282c26');
  const x=rod*w/127,y=h-(loop/127)*(h-14)-7;
  const cycles=2**((pitch-48)/12)*1.25;
  for(let i=3;i>=0;i--){
    ctx.beginPath();
    for(let a=0;a<=w;a++){
      const u=a/w;
      const amp=h*(loop?loop/127*.38:.16)*(.28+.72*Math.sin(u*Math.PI));
      const v=h/2+amp*Math.sin(2*Math.PI*cycles*u+i*.32)*(.96-i*.09);
      if(!a)ctx.moveTo(a,v);else ctx.lineTo(a,v);
    }
    ctx.lineWidth=i?1:2;ctx.strokeStyle=i?'#ffa45e40':'#ffab66';
    ctx.stroke();
  }
  if(loop&&(!session||session.seenPitch)){
    line(x,0,x,h,'#ffab6690');line(0,y,w,y,'#7bdfc680');
    ctx.fillStyle='#a0ffe2';ctx.beginPath();ctx.arc(x,y,5,0,2*Math.PI);ctx.fill();
  }
}
new ResizeObserver(scheduleDraw).observe(scope);
function play(note,level){
  if(session)return;
  pitch=note;rod=Math.round((note-48)*127/36);loop=Math.round(level);
  render();
}
function release(){
  held=pointer=null;
  loop=0;render();
}
let white=0;
for(const [i,l] of Array.from(letters).entries()){
  const button=document.createElement('button');
  button.textContent=l;
  button.setAttribute('aria-label',noteName(i+60)+' ('+l+')');
  button.dataset.i=i;
  if(names[i%12].includes('♯')){
    button.className='black';
    button.style.left=white*12.5+'%';
  }else{button.className='white';white++}
  button.onclick=e=>{
    if(e.detail!==0||session||pointer!==null)return;
    const token={};held=token;audioStart();play(60+i,93);
    setTimeout(()=>{if(held===token)release()},380);
  };
  buttons.push(button);keys.append(button);
}
function gesture(el,e){
  if(el===pad){
    const r=pad.getBoundingClientRect();
    play(48+36*clamp((e.clientX-r.left)/r.width,1),127*clamp(1-(e.clientY-r.top)/r.height,1));
  }else{
    const key=document.elementFromPoint(e.clientX,e.clientY)?.closest('button[data-i]');
    if(key&&keys.contains(key))play(60+Number(key.dataset.i),93);
  }
}
for(const el of [pad,keys]){
  el.onpointerdown=e=>{
    if(session||pointer!==null||e.button!==0)return;
    e.preventDefault();el.setPointerCapture(e.pointerId);pointer=e.pointerId;
    held=null;audioStart();gesture(el,e);
  };
  el.onpointermove=e=>{if(e.pointerId===pointer)gesture(el,e)};
  el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>{if(e.pointerId===pointer)release()};
}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){stop();return}
  if(session||pointer!==null||e.metaKey||e.ctrlKey||e.altKey||e.target.matches('input'))return;
  const index=letters.indexOf(e.key.toUpperCase());
  if(index>=0&&!e.repeat){
    e.preventDefault();audioStart();held=e.code||e.key;play(index+60,93);
  }else if(e.target===pad&&e.key.startsWith('Arrow')){
    e.preventDefault();audioStart();held=e.code||e.key;
    const dn=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft');
    const dv=Number(e.key==='ArrowUp')-Number(e.key==='ArrowDown');
    play(48+clamp(Math.round(pitch-48)+dn,36),clamp((loop||64)+dv*6));
  }
});
document.addEventListener('keyup',e=>{if(held===(e.code||e.key))release()});
window.addEventListener('blur',()=>{if(!session)release()});
window.addEventListener('pagehide',stop);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});

// Monitor only the V4's default channel-2 controls. A fresh status
// replaces any half message. Realtime bytes preserve running status.
function decoder(){
  let status=0,cc=null,seenPitch=false,total=0;
  return chunk=>{
    for(const byte of chunk){
      if(byte>=248)continue;
      if(byte>=128){status=byte;cc=null;continue}
      if(status!==177)continue;
      if(cc===null){cc=byte;continue}
      const controller=cc;cc=null;
      if(controller===7){loop=byte;session.seenLoop=true}
      else if(controller===18){rod=byte;pitch=48+36*rod/127;session.seenPitch=seenPitch=true}
      else if(controller===120||controller===123){loop=0;session.seenLoop=true}
      else continue;
      total++;
      render();
      showStatus('USB · '+total+' controls received'+(seenPitch?'':' · waiting for CC18'));
    }
  };
}
function stop(){
  release();
  if(!session)return;
  session.stopped=true;
  if(session.reader)session.reader.cancel().catch(()=>{});
  showStatus('Stopping USB. Close the port picker if it is still open.');
}
function reset(){
  $('connect').textContent='Connect USB';
  $('connect').disabled=!hasSerial;
  buttons.forEach(button=>button.disabled=false);
  pad.removeAttribute('aria-disabled');
}
$('stop').onclick=stop;
$('connect').onclick=async()=>{
  if(session){stop();return}
  if(!hasSerial)return;
  release();audioStart();
  const s={stopped:false};
  session=s;
  buttons.forEach(button=>button.disabled=true);
  pad.setAttribute('aria-disabled','true');
  $('connect').disabled=true;
  showStatus('Select the V4 USB serial port.');render();
  let port,opened=false,message='USB disconnected. Demo mode is ready.';
  try{
    port=await navigator.serial.requestPort({filters:[{usbVendorId:0x1a86,usbProductId:0x7523}]});
    if(s.stopped)return;
    await port.open({baudRate:31250,dataBits:8,stopBits:1,parity:'none',flowControl:'none'});
    opened=true;
    if(s.stopped)return;
    await port.setSignals({dataTerminalReady:true});
    if(s.stopped)return;
    s.reader=port.readable.getReader();
    $('connect').disabled=false;$('connect').textContent='Disconnect';
    const parse=decoder();
    render();showStatus('USB · waiting for channel 2 CC7 and CC18.');
    while(!s.stopped){
      const {value,done}=await s.reader.read();
      if(done||s.stopped)break;
      parse(value);
    }
  }catch(err){
    if(!s.stopped)message=err.name==='NotFoundError'?'No port selected. Demo mode is ready.':
      'USB unavailable. Close other serial apps, check the V4 cable and reconnect.';
  }finally{
    release();
    $('connect').disabled=true;
    if(s.reader)s.reader.releaseLock();
    if(opened)await port.close().catch(()=>{});
    session=null;reset();render();showStatus(message);
  }
};
reset();render();
if(!hasSerial)showStatus('Demo only. For USB, use desktop Chrome or Edge over HTTPS.');
