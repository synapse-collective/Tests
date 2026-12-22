// Payout simulation. Usage: node sim.js index.html <spins> [seed]
const fs=require('fs');const src=fs.readFileSync(process.argv[2],'utf8').match(/<script id="math">([\s\S]*?)<\/script>/)[1];
const m=new Function(src+';return {spinGrid,evaluate,all,freeSpinsFor,newBonus,bonusStep,rollBoosts,twist,BUY}')();
let seed=+process.argv[4]||1;const rand=()=>{seed=(seed+0x6D2B79F5)|0;let t=Math.imul(seed^seed>>>15,1|seed);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296};
const N=+process.argv[3];
const play=f=>{const boost=m.rollBoosts(rand),b=m.newBonus(f,boost);let n=0;while(b.left>0&&n++<500)m.bonusStep(b,m.twist(m.spinGrid(rand,boost,true),rand).grid);return b.won};
let base=0,bon=0,hits=0,trig=0;
for(let i=0;i<N;i++){const g=m.spinGrid(rand),w=m.evaluate(g).total;base+=w;if(w)hits++;
 const f=m.freeSpinsFor(m.all(g,'lantern').length);if(f){trig++;bon+=play(f)}}
let buy=0;const B=N/20;for(let i=0;i<B;i++)buy+=play(8);
console.log(JSON.stringify({base:base/N,bonus:bon/N,rtp:(base+bon)/N,hit:hits/N,oneIn:N/trig,avg8:buy/B,buyRtp:buy/B/m.BUY}));
