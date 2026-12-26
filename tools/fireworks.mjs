/* Cuts the firework sounds out of six real recordings, all CC0, from Freesound (their high quality preview mp3):
   552699 jakubp.jp · 325667 sloppyjoe24 · 14742 Mr Sensible · 588199 el_boss · 455547 Kinoton · 505264 16FThumaF
   afconvert -f WAVE -d LEI16@48000 -c 2 552699.mp3 wav/552699.wav   (each one)
   node tools/fireworks.mjs wav/ fireworks.wav && afconvert -f m4af -d aac -b 96000 -q 127 -s 2 fireworks.wav assets/fireworks.m4a
   It prints start, length and level for src/bang.js. */
import { readFileSync, writeFileSync } from 'node:fs';
const F=process.argv[2],SR=48000,memo={};
const load=f=>memo[f]??=(()=>{const b=readFileSync(F+f+'.wav');let o=12,ds,dl,c;while(o<b.length){const id=b.toString('latin1',o,o+4),n=b.readUInt32LE(o+4);if(id==='fmt ')c=b.readUInt16LE(o+10);if(id==='data'){ds=o+8;dl=n;break}o+=8+n+(n&1)}const N=Math.floor(dl/2/c),a=new Float32Array(N);for(let i=0;i<N;i++)for(let k=0;k<c;k++)a[i]+=b.readInt16LE(ds+(i*c+k)*2)/32768/c;return a})();
const hp=(a,f,times=2)=>{for(let q=0;q<times;q++){const w=2*Math.PI*f/SR,al=Math.sin(w)/1.414,c=Math.cos(w),A=1+al;const b0=(1+c)/2/A,b1=-(1+c)/A,a1=-2*c/A,a2=(1-al)/A;let x1=0,x2=0,y1=0,y2=0;a=a.map(x=>{const y=b0*x+b1*x1+b0*x2-a1*y1-a2*y2;x2=x1;x1=x;y2=y1;y1=y;return y})}return a};
// name, file, from, to, high-pass, fade in (s), fade-out start (share of the length), find the bang itself
const CUTS=[['heavy1','14742',6.5,9.0,28,0,.45,1],['heavy2','325667',1.42,4.4,24,0,.5,1],['heavy3','14742',9.26,10.5,28,0,.35,1],['finale','14742',10.5,12.75,28,0,.6,1],
['shell1','552699',.02,3.6,28,0,.5,1],['shell2','14742',4.82,6.2,28,0,.4,1],['pop1','505264',53.82,55.1,45,0,.25,1],['pop2','505264',56.72,57.9,45,0,.25,1],['pop3','505264',46.0,46.95,45,0,.25,1],
['whistle1','588199',.14,1.28,900,.02,.6,0],['whistle2','588199',1.82,2.72,900,.04,.6,0],['whistle3','588199',2.85,4.15,900,.05,.7,0],['whistle4','588199',4.68,5.9,900,.04,.7,0],['whistle5','455547',.02,1.5,500,.02,.5,0],
['thump','325667',.04,.5,40,0,.2,1],['crackle','505264',63.25,65.0,1900,.1,.55,0]];
const out=[],map={};let at=0;const gap=new Float32Array(SR*.12);
for(const [name,f,a,b,cut,fi,fo,find] of CUTS){const src=load(f);let x=hp(src.slice(Math.max(0,Math.floor((a-.2)*SR)),Math.floor(b*SR)),cut).slice(Math.floor(Math.min(a,.2)*SR));let p=0;for(const v of x)p=Math.max(p,Math.abs(v));
 if(find){let i=x.findIndex(v=>Math.abs(v)>p*.16);x=x.slice(Math.max(0,i-Math.round(SR*.003)))}
 const n=x.length;p=0;for(let i=0;i<n;i++){const u=i/n;x[i]*=(fi?Math.min(1,i/(fi*SR)):Math.min(1,i/60))*(u>fo?Math.cos((u-fo)/(1-fo)*Math.PI/2)**2:1);p=Math.max(p,Math.abs(x[i]))}
 for(let i=0;i<n;i++)x[i]*=.92/p;const y=hp(x,120);let loud=0;for(let i=0;i<Math.max(1,n-SR*.3);i+=480){let z=0;for(let j=i;j<Math.min(n,i+SR*.3);j++)z+=y[j]*y[j];loud=Math.max(loud,z/(SR*.3))}const db=10*Math.log10(loud);map[name]=[+(at/SR).toFixed(3),+(n/SR).toFixed(3),+(10**((-20-db)/20*.62)).toFixed(2)];out.push(x,gap);at+=n+gap.length;let z=0;for(const v of x)z+=v*v;console.log(name.padEnd(9),map[name].join(' + '),'rms',(10*Math.log10(z/n)).toFixed(1),'gain x'+(.92/p).toFixed(1))}
const N=at,b=Buffer.alloc(44+N*2);b.write('RIFF',0);b.writeUInt32LE(36+N*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(SR,24);b.writeUInt32LE(SR*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(N*2,40);let k=44;for(const x of out)for(const v of x){b.writeInt16LE(Math.round(v*32767),k);k+=2}writeFileSync(process.argv[3],b);console.log('total',N/SR,'first peak at',out[0].findIndex(v=>Math.abs(v)>.3)/SR);
