// Shared by the standalone preview and the in-game dialog. Only the preview uses URL history.
function createTownGuide(root, { lines, goal, images, onRules, settings, paper }) {
const embedded = root !== document;
const $ = id => root.getElementById(id);
let { chapters, plain, html, numbers, values } = townChapters(lines, goal, settings);
const diagram = suffix => plain(chapters[page.index].key + '_diagram' + suffix);
let visible = !embedded;
const picture = $('guideScene');
const ctx = picture.getContext('2d');
const sprites = {};
let names;
const pine = '#153f37', rust = '#9b3c23', cream = '#fff9df';
const book = 'Pagella', regular = 'Ledger';
const page = { index:0, examples:chapters.map(c => c.initial || 0), paused:matchMedia('(prefers-reduced-motion: reduce)').matches };
const size = { w:700, h:460 };
const still = document.createElement('canvas');
still.width = picture.width;
still.height = picture.height;
const g = still.getContext('2d');
g.scale(2,2);
ctx.scale(2,2);
let paths = [];
let animateOverlay;
let clock = 0, last = 0, frame;
function randomSequence(seed) {
  return () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function box(x,y,w,h,r,fill,line,weight=1) {
  g.beginPath();g.roundRect(x,y,w,h,r);
  if (fill) {g.fillStyle=fill;g.fill()}
  if (line) {g.strokeStyle=line;g.lineWidth=weight;g.stroke()}
}
function words(text,x,y,fontSize,colour=pine,weight=700,face=book,align='center',maxWidth=640) {
  g.font = weight+' '+fontSize+'px '+face;
  g.fillStyle=colour;g.textAlign=align;g.textBaseline='middle';
  g.fillText(text,x,y,Math.min(maxWidth,align==='center'?2*Math.min(x,size.w-x)-6:size.w-10));
}
function sprite(key,x,base,w,context=g) {
  const img=sprites[key],h=w*img.naturalHeight/img.naturalWidth;
  context.drawImage(img,x-w/2,base-h,w,h);
}
function label(text,x,y,fill=pine,fontSize=21,maxWidth=124) {
  g.font='700 '+fontSize+'px '+book;
  const w=Math.min(maxWidth,Math.ceil(g.measureText(text).width+29));
  box(x-w/2,y-15,w,32,6,'#60431973');
  box(x-w/2,y-17,w,32,6,fill,'#f8dda0',1.5);

  words(text,x,y+fontSize*.07,fontSize,cream,700,book,'center',w-14);
}
function line(points,stroke,width=1,dash=[]) {
  g.beginPath(); g.moveTo(...points[0]);
  if (points.length===3) g.quadraticCurveTo(...points[1],...points[2]);
  else for (const p of points.slice(1)) g.lineTo(...p);
  g.lineWidth=width;g.lineCap='round';g.strokeStyle=stroke;g.setLineDash(dash);g.stroke();g.setLineDash([]);
}
// Water ripples and the paper atlas relief are drawn once, then only the moving payments are repainted.
function water() {
  const random=randomSequence(349);
  for(let i=0;i<60;i++){
    const x=12+random()*673,y=12+random()*435,length=5+random()*12;
    line([[x-length,y],[x,y+1.6],[x+length,y]],i%2?'#376f6d37':'#ffffee99',1.5);
    if(i%3===0)line([[x-3,y+5],[x+length*.7,y+5]],'#4d958440',1.4);
  }
}
function island(cx,cy,rx,ry,seed=1) {
  const random=randomSequence(seed);
  const shore=new Path2D();
  for(let i=0;i<=144;i++){
    const t=i*Math.PI/72;
    const r=1+.025*Math.sin(t*7+seed)+.021*Math.sin(t*10)+.013*Math.cos(t*14-seed)+.008*random();
    const x=rx*r*Math.cos(t),y=ry*r*Math.sin(t);
    if(i)shore.lineTo(x,y);else shore.moveTo(x,y);
  }
  shore.closePath();
  const depth=Math.min(16,ry*.19);
  g.save();g.translate(cx,cy);
  for(const [a,dy,c,stroke] of [[1.12,depth,'#7eb0a020','#69998773'],[1.075,depth,'#81baac35','#fffae495'],[1.038,depth,'#5b99834f','#fefad6']]){
    g.save();g.translate(0,dy);g.scale(a,a);g.fillStyle=c;g.fill(shore);g.strokeStyle=stroke;g.lineWidth=1.6;g.stroke(shore);g.restore();
  }
  for(let d=Math.ceil(depth);d>0;d--){
    g.save();g.translate(0,d);g.fillStyle=d>depth*.65?'#987446':d>depth*.3?'#c1985f':'#88a455';g.fill(shore);g.restore();
  }
  const grass=g.createLinearGradient(-rx,-ry*.7,rx,ry*.8);
  grass.addColorStop(0,'#a8c76d');grass.addColorStop(.52,'#d7dc92');grass.addColorStop(1,'#93b461');
  g.fillStyle=grass;g.fill(shore);g.lineWidth=2.2;g.strokeStyle='#e7e99d';g.stroke(shore);
  g.clip(shore);
  for(let k=0;k<rx*ry/42;k++){
    const x=(random()*2-1)*rx,y=(random()*2-1)*ry;
    g.fillStyle=['#7b975524','#fff6bd44','#fffcd739','#8ba54a3d'][k%4];
    g.fillRect(x,y,random()*7+1,random()*3+1);
    if(k%12===1){
      g.fillStyle='#748c33bb';g.fillRect(x,y,2,4);
      g.fillStyle=['#fff5b4','#fffef2','#e88345'][Math.floor(random()*3)];g.fillRect(x-1,y-2,4,3);
    }
  }
  g.restore();
}
function grove(x,y,s=1) {
  sprite('pine',x-11*s,y-9*s,36*s);
  sprite('oak',x+11*s,y,43*s);
  sprite('apple',x-10*s,y+8*s,26*s);
}
function stand(i,x,y,w=115) {
  sprite('stall'+i,x,y,w);
  label(names[i],x,y+4);
}
function curvePoint([a,b,c],t) {
  const k=1-t;
  return [a[0]*k*k+2*b[0]*t*k+c[0]*t*t,a[1]*k*k+2*b[1]*t*k+c[1]*t*t];
}
function roadBed(points) {
  line(points,'#98744152',24);line(points,'#f4d995',21);
  line(points,'#fff5cb88',16,[3,5]);
}
function route(points,{colour=pine,count=1,asset='coin',width=28,delay=0,road=false,spacing=.19}={}) {
  if(road)roadBed(points);
  line(points,'#fffdebcc',6);
  line(points,colour,3.8,[7,7]);
  const [,b,c]=points;
  g.save();g.translate(...c);g.rotate(Math.atan2(c[1]-b[1],c[0]-b[0]));
  g.beginPath();g.moveTo(6,0);g.lineTo(-11,-9);g.lineTo(-11,9);g.closePath();
  g.lineWidth=2;g.strokeStyle='#fff9dc';g.stroke();g.fillStyle=colour;g.fill();g.restore();
  if (count)paths.push({points,count,asset,width,delay,spacing});
}
function paymentFrame(ms) {
  ctx.clearRect(0,0,size.w,size.h);ctx.drawImage(still,0,0,size.w,size.h);
  for(const p of paths){
    for(let i=0;i<p.count;i++){
      const progress=(ms/3650+p.delay+i*p.spacing)%1;
      const t=.045+.91*progress;
      const [x,y]=curvePoint(p.points,t);
      ctx.save();
      ctx.globalAlpha=Math.min(1,progress*8,(1-progress)*8);
      ctx.shadowColor='#50290766';ctx.shadowBlur=5;ctx.shadowOffsetY=3;
      if (p.count-i<1) {
        // The last payment can be a fraction of a coin.
        ctx.beginPath();ctx.rect(x-p.width/2,y-p.width/2,p.width*(p.count-i),p.width);ctx.clip();
      }
      sprite(p.asset,x,y+p.width*.51,p.width,ctx);
      ctx.restore();
    }
  }
  if(animateOverlay)animateOverlay(ms);
}
// The same five routes are visible before and after the bank opens.
const lanes=[
  [[298,353],[212,353],[149,298]],
  [[115,180],[122,110],[173,96]],
  [[293,83],[350,53],[407,83]],
  [[526,94],[585,113],[586,180]],
  [[551,298],[490,350],[403,353]]
];
function town(underStalls) {
  island(350,242,306,176,3);
  for(const [x,y,s] of [[134,161,.88],[170,100,.88],[329,90,.83],[381,95,1],[564,159,.9],[642,255,.77],[65,276,.62],[173,353,.95],[545,350,.95],[274,405,.67],[421,402,.72]])grove(x,y,s);
  const stalls=[[350,394],[122,271],[231,132],[469,132],[578,271]];
  lanes.forEach((lane,i)=>route(lane,{road:true,delay:.24+i*.16,width:25}));
  if(underStalls)underStalls();
  stalls.forEach(([x,y],i)=>stand(i,x,y,108));
}
function oval(c,x,y,rx,ry,fill) {
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=fill;c.fill();
}
function green() {
  town();
  // A small fountain on the green keeps the middle of the first map free of financial symbols.
  grove(285,225,1.08);grove(412,213,1.16);
  oval(g,350,240,74,30,'#91693647');
  oval(g,350,236,71,29,'#ffe7ae');
  oval(g,350,232,61,26,'#997950');
  oval(g,350,226,61,26,'#e1bd87');
  oval(g,350,223,61,26,'#fff0c8');
  oval(g,350,223,53,21,'#8e7753');
  oval(g,350,225,51,19,'#64aeac');
  oval(g,350,225,40,13,'#95d4c6');
  oval(g,350,225,23,7,'#e9fff0');
  box(343,195,14,32,3,'#ba8d53'); box(345,194,6,32,2,'#ffe2a3');
  oval(g,350,199,22,10,'#b58750');oval(g,350,195,24,9,'#ffecb7');
  oval(g,350,195,20,6,'#76beb5');
  for(const dir of [-1,1]){
    line([[350,194],[350+dir*11,160],[350+dir*16,194]],'#c4f1ed',3.5);
    for(const dx of [18,25])line([[350+dir*18,197],[350+dir*dx,199],[350+dir*(dx+4),225]],'#e8fffe',2.4);
    oval(g,350+dir*26,225,9,2,'#eafff8');
  }
  grove(278,260,.67);grove(429,253,.74);
}

const toPurse=[[309,326],[360,158],[267,222]];
const fromPurse=[[267,222],[136,143],lanes[0][0]];
// The loan's coins and road run into Aggie's stall, and the road passes under it like the
// other roads. The arrow stops above the roof (whose top is at y 288 to 296 there).
const loanPath=[[350,216],[350,251],[350,289]];
const loanArrow=[[350,216],[350,246],[350,276]];
function funds(loan) {
  animateOverlay=loan ? ms=>loanFrame((ms%10000)/1000) : ms=>purseFrame(ms/1000);
  town(loan ? () => { roadBed(loanPath); route(loanArrow,{colour:rust,count:0}); } : null);
  if(loan) {
    sprite('bank',350,208,129);label(plain('bank'),350,205,rust);
    words(diagram('Loan'),440,255,21,rust,700,book,'center',124);
  } else {
    oval(g,267,278,55,12,'#60341d3a');
    line(toPurse,'#fff4cd',6);line(toPurse,'#98622a',3,[5,6]);
    line(fromPurse,'#fff4cd',6);line(fromPurse,pine,3,[5,6]);
  }
}

// Draw the two coins between the back and front of the purse, so that they
// visibly settle inside it and emerge from the very same spot the next day.
function purse(front) {
  const c=ctx;
  c.save();c.translate(267,228);
  if(!front){
    oval(c,0,1,39,13,'#daa749');oval(c,0,2,36,10,'#502315');
  } else {
    const leather=c.createLinearGradient(-46,0,42,38);
    for(const [t,col] of [[0,'#792e17'],[.26,'#cd6332'],[.52,'#b74924'],[1,'#702714']])leather.addColorStop(t,col);
    c.beginPath();c.moveTo(-38,1);c.bezierCurveTo(-55,47,-37,54,0,54);
    c.bezierCurveTo(37,54,55,47,38,1);c.quadraticCurveTo(0,20,-38,1);
    c.fillStyle=leather;c.fill();c.strokeStyle='#572717';c.lineWidth=2;c.stroke();
    c.beginPath();c.moveTo(-34,9);c.bezierCurveTo(-50,61,50,61,34,9);
    c.setLineDash([3,4]);c.strokeStyle='#ffc674';c.lineWidth=1.5;c.stroke();c.setLineDash([]);
    c.beginPath();c.moveTo(-38,1);c.quadraticCurveTo(0,21,38,1);
    c.strokeStyle='#8b4e17';c.lineWidth=7;c.stroke();c.strokeStyle='#ffdc78';c.lineWidth=4;c.stroke();
    for(const x of [-5,5]){
      oval(c,x,9,5.6,6,'#874515');oval(c,x,7,5,5,'#ffcb5c');oval(c,x-1,5,2,2,'#fff3b7');
    }
    c.fillStyle='#ffdc93';c.font='bold 22px Georgia';c.textAlign='center';c.fillText('✦',0,39);
  }
  c.restore();
}
function focusCoin(point,opacity=1,glow=0) {
  const [x,y]=point;
  ctx.save();
  ctx.globalAlpha=Math.max(0,Math.min(1,opacity));
  ctx.shadowColor='#754e2e77';ctx.shadowBlur=6;ctx.shadowOffsetY=3;
  if(glow) {
    ctx.shadowColor='#ffcc2c';ctx.shadowBlur=22;
    oval(ctx,x,y,16,16,'#fff2a3');
    ctx.fillStyle='#fffce7';
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      oval(ctx,x+23*Math.cos(a),y+23*Math.sin(a),glow*3,glow*3,'#fffce7');
    }
  }
  sprite('coin',x,y+16,31,ctx);ctx.restore();
}
function circulate(t) {
  // A short handoff at each stall separates paying from spending the receipt.
  const leg=Math.floor(t), u=t-leg;
  if(leg<0 || leg>=lanes.length)return;
  focusCoin(curvePoint(lanes[leg],u),Math.min(leg===0?1:u,1-u)*7);
}
function purseFrame(t) {
  // Four stops after leaving the purse, each coin starts the return trip to Aggie.
  const cycle=6.65+4*1.35;
  const tomorrow=t%cycle>=5.2;
  const c=ctx;
  c.save();
  c.fillStyle=tomorrow?pine:rust;c.textAlign='center';c.font='bold 29px '+book;
  c.fillText(diagram(tomorrow?'Tomorrow':'Today'),407,222,164);
  c.fillRect(343,232,128,1.5);
  c.fillStyle=pine;c.font='bold 25px '+regular;
  c.fillText(diagram(tomorrow?'Spent':'Saved'),407,263,164);
  c.restore();
  purse(false);
  for(let i=0;i<2;i++) {
    const u=(t+cycle-i*.44)%cycle, seat=[252+30*i,222];
    if(u<1.38)circulate(4+u/1.38);
    else if(u<2.86) {
      const k=(u-1.38)/1.48;
      focusCoin(curvePoint([toPurse[0],toPurse[1],seat],k),k*6);
    } else if(u<5.2)focusCoin(seat);
    else if(u<6.65) {
      const k=(u-5.2)/1.45;
      focusCoin(curvePoint([seat,fromPurse[1],fromPurse[2]],k));
    } else circulate((u-6.65)/1.35);
  }
  purse(true);
}
function loanFrame(t) {
  for(let i=0;i<2;i++){
    const u=t-i*.92;
    if(u<0)continue;
    if(u<2.05) {
      const k=u/2.05;
      focusCoin(curvePoint(loanPath,k),Math.min(k,1-k)*7,Math.max(0,1-k*2));
    } else circulate((u-2.05)/1.35);
  }
}
function sale(reverse) {
  island(133,276,116,68,1);island(567,276,116,68,2);
  grove(67,254,.99);grove(637,252,1.14);
  const coins=[[223,168],[350,81],[477,168]];
  const goods=[[468,249],[350,337],[232,249]];
  if(reverse){coins.reverse();goods.reverse()}
  const count=Math.ceil(numbers.share);
  if(count)route(coins,{count:numbers.share,delay:.33,width:Math.min(34,220/count),spacing:1/count});
  if(count)route(goods,{asset:reverse?'food':'craftsmanship',colour:rust,delay:.61,width:53});
  stand(0,137,284,172);stand(1,563,284,172);
  words(diagram('Price'),350,74,28);
  words(reverse?diagram('Food'):diagram('Tools'),350,347,27,rust);
  words(!reverse?diagram('Spends'):diagram('Earns'),136,381,25);
  words(!reverse?diagram('Earns'):diagram('Spends'),564,381,25);
}
function capacity(extra) {
  island(350,168,242,73,10);
  grove(161,173,1);grove(212,202,.76);grove(515,203,1.15);grove(560,163,.85);
  sprite('stall0',350,218,196);
  words(diagram('Orders'),350,289,28);
  const step=594/numbers.make, w=step-Math.min(6,step*.17);
  for(let i=0;i<numbers.make;i++){
    const x=53+i*step, fill=n=>w*Math.min(1,Math.max(0,n-i));
    box(x,322,w,53,4,'#f5f2d8','#7d9d80',1.45);
    g.save();
    g.beginPath();g.roundRect(x,322,w,53,4);g.clip();
    const base=fill(numbers.sold);
    g.fillStyle='#24735c';g.fillRect(x,322,base,53);
    if(extra){
      g.fillStyle='#ae572e';g.fillRect(x+base,322,fill(numbers.soldMore)-base,53);
    }
    g.restore();
  }
  words(diagram('Sold'),53,407,25,pine,700,book,'left',260);
  if(extra)words(diagram('Extra'),409,407,25,rust,700,book,'center',128);
  words(diagram('Possible'),646,407,23,pine,700,book,'right',155);
}
function credit(borrow) {
  island(143,216,122,63,2);island(557,216,122,63,4);
  grove(64,215,.82);grove(640,216,.85);
  if(borrow)route([[238,160],[350,99],[462,160]],{count:Math.min(2,numbers.extra),width:34,delay:.36,colour:rust});
  sprite('bank',148,219,170);
  sprite('stall0',553,226,160);
  label(plain('bank'),143,232,rust,23);label(names[0],557,232,pine,23);
  words(borrow?diagram('Loan'):diagram('NoLoan'),350,77,27,borrow?rust:pine);
  words(borrow?diagram('Creates'):diagram('NoCoins'),148,315,24);
  words(borrow?diagram('Spending'):diagram('OwnMoney'),554,315,24);
  line([[55,348],[645,348]],'#8f865c99',1.5);
  words(diagram('Money'),60,391,25,pine,700,book,'left',390);
  words(borrow?diagram('Increase'):diagram('Unchanged'),641,391,31,borrow?rust:pine,700,regular,'right',178);
}
// Keep both families and their trays in place when the lender changes.
// Each coin is drawn once, whether it is at rest or passing between them.
function lending(bank) {
  const left=124, right=576, y=276;
  for(const [x,stall] of [[left,1],[right,0]]){
    island(x,168,104,50,stall+2);
    grove(x+(stall?-1:1)*67,170,.77);
    stand(stall,x,178,143);
    box(x-68,y-30,136,64,15,'#85562464');
    box(x-68,y-32,136,63,15,'#fff8df','#a67d43',1.6);
  }
  g.save();
  if(!bank)g.globalAlpha=.48;
  island(350,121,96,43,4);
  sprite('bank',350,133,145);
  label(plain('bank'),350,140,rust);
  g.restore();
  const source=[350,199], bend=[350,y];
  route([bank?source:[left+81,y],bend,[right-81,y]],{colour:bank?rust:pine,count:0,road:true});
  words(diagram(bank?'Loan':'Savings'),350,328,25,bank?rust:pine);
  line([[55,366],[645,366]],'#8f865c99',1.5);
  words(diagram('Money'),60,411,27,pine,700,book,'left',390);
  words(diagram(bank?'Increase':'Unchanged'),641,411,32,bank?rust:pine,700,regular,'right',178);

  const coins=Array.from({length:numbers.loanSize},(_,i)=>{
    const dx=numbers.loanSize===1?0:22-44*i;
    const saved=[left+dx,y], received=[right+dx,y];
    for(const [x] of [saved,received])oval(g,x,y,17,17,'#b1915536');
    return {saved, path:[bank?source:saved,bend,received]};
  });
  animateOverlay=ms=>{
    const t=ms%6000;
    coins.forEach(({saved,path},i)=>{
      if(bank)focusCoin(saved);
      const u=(t-850-650*i)/1900;
      if(bank && u<0)return;
      const k=Math.max(0,Math.min(1,u));
      const progress=k*k*(3-2*k);
      const opacity=Math.min(bank?k*8:1,(6000-t)/300);
      focusCoin(curvePoint(path,progress),opacity,bank?Math.max(0,1-2*k):0);
    });
  };
}
function saving(cut) {
  const amount=cut?numbers.less:numbers.usual;
  island(111,185,91,49,5);island(588,185,91,49,1);
  sprite('stall0',111,198,144);label(names[0],111,206);
  sprite('bank',588,198,145);label(plain('bank'),588,206,rust);
  words(diagram('Income'),350,45,25);
  const rowsNeeded=Math.max(2,Math.ceil(Math.sqrt(amount/2)));
  const cols=Math.ceil(amount/rowsNeeded), step=Math.min(50,100/rowsNeeded,188/Math.max(1,cols));
  for(let i=0;i<amount;i++){
    const col=i%cols,row=Math.floor(i/cols);
    const inRow=Math.min(cols,amount-row*cols);
    sprite('coin',350+step*(col-(inRow-1)/2),120+step*(row-(rowsNeeded-1)/2+.43),step*.86);
  }
  if(cut && numbers.paid){
    route([[449,112],[486,105],[515,163]],{count:Math.min(2,numbers.paid),width:28,delay:.19,spacing:.41,colour:rust});
  }
  words(diagram(cut?'SpendSix':'SpendEight'),350,209,26);
  const rows=[[diagram('Morning'),diagram('OpeningDebt')],[diagram('Paid'),cut?diagram('Repaid'):diagram('NoRepayment')],[diagram('Tonight'),cut?diagram('LowerDebt'):diagram('OpeningDebt')]];
  rows.forEach(([label,value],i)=>{
    const y=301+52*i;
    line([[69,y-29],[631,y-29]],'#7a8b676e',1.4);
    words(label,73,y,i===2?27:23,pine,i===2?700:400,book,'left',390);
    words(value,626,y,i===2?27:23,i===2?rust:pine,700,regular,'right',178);
  });
}
function cutbacks(choice) {
  const examples=chapters[page.index].cutbacks;
  const {count,lost,otherLost,saved,before,after,change,writeOff}=examples[choice];
  $('salesHeading').textContent=diagram('Sales');
  island(350,121,323,47,2);
  for(let i=0;i<5;i++){
    const x=90+130*i;
    const y=i%2?106:119;
    const saver=i<count && numbers.cut>0, amount=i<count?lost:otherLost;
    sprite('stall'+i,x,y,110);
    label(names[i],x,y+7,saver?pine:'#686549',21);
    if(saver)sprite('coin',x+43,y-1,24);
    box(x-46,160,92,44,11,'#fff8dd','#ad9567',1.5);
    words(amount?'−'+Number(amount.toFixed(3)):'0',x,186,30,amount?rust:pine,700,regular,'center',82);
  }
  // Keep the ruler fixed across all choices so a growing loss is visible.
  const scale=Math.max(...examples.flatMap(e=>[e.lost,e.saved])) || 1;
  const signed=n=>(n<0?'−':n>0?'+':'')+townCoins(Math.abs(n));
  const ledger=$('thriftLedger');
  ledger.classList.toggle('still',page.paused);
  ledger.style.setProperty('--lost',lost/scale);
  ledger.style.setProperty('--saved',saved/scale);
  $('whoseIncome').textContent=diagram(['One','Three','All'][choice])+(writeOff?' · '+diagram('Before'):'');
  $('lostLabel').textContent=diagram('Lost');
  $('savedLabel').textContent=diagram('Saved');
  $('netLabel').textContent=diagram('Net');
  $('salesChange').textContent=signed(-lost);
  $('interestChange').textContent=signed(saved);
  $('incomePair').textContent=townCoins(before)+' → '+townCoins(after);
  $('incomeChange').textContent=signed(change);
  $('incomeChange').classList.toggle('negative',change<0);
}
function state(open) {
  island(350,237,307,168,2);
  grove(146,167,.85);grove(565,190,.9);grove(487,149,1.2);grove(239,128,1.03);
  grove(86,259,.84);grove(618,284,.84);
  const shops=[[113,308],[218,356],[350,380],[482,356],[587,308]];
  if(open){
    shops.forEach(([x,y],i)=>{
      const outer=i===0 || i===4;
      const start=outer ? [350+(i-2)*42,128] : [350+(i-2)*47,184];
      route([start,[350+(x-350)*.77,outer?158:204],[x,y-103]],
        {count:numbers.townShare, spacing:.44, delay:.22+Math.abs(i-2)*.025, width:23});
    });
    sprite('hall',350,156,163);
    label(diagram('Hall'),350,154,rust);
  } else {
    grove(350,130,1.45);
  }
  shops.forEach(([x,y],i)=>{
    sprite('stall'+i,x,y,97);
    label(open?values.combinedOrders:values.familyOrders,x,y+5,open?pine:rust,24);
  });
}
const artists={town:green,funds,sale,capacity,credit,lending,saving,thrift:cutbacks,state};

const motionIcons=[
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" stroke-width="3.5"/></svg>',
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 4 14 8-14 8Z" fill="currentColor"/></svg>'
];
function run(t) {
  if(last)clock+=Math.min(100,t-last);
  last=t;
  paymentFrame(clock);
  frame=requestAnimationFrame(run);
}
function setMotion(){
  cancelAnimationFrame(frame);last=0;
  const label=plain(page.paused?'play':'pause');
  $('motion').innerHTML=motionIcons[Number(page.paused)]+'<span></span>';
  $('motion').lastElementChild.textContent=label;
  $('motion').title=label;
  $('motion').setAttribute('aria-label',label);
  const animated=paths.length>0 || !!animateOverlay;
  $('motion').hidden=!animated;
  paymentFrame(clock);
  if(visible && !page.paused && animated)frame=requestAnimationFrame(run);
}
function illustrate(choice,{enter=false,resume=false}={}){
  page.examples[page.index]=choice;
  const c=chapters[page.index];
  $('figure').dataset.scene=c.key;
  // The thrift comparison uses the lower half for a readable, responsive ledger.
  // Keep the full drawing surface for the other chapters and the rulebook.
  $('salesHeading').hidden=$('thriftLedger').hidden=!c.cutbacks;
  const height=c.cutbacks?218:size.h;
  if(picture.height!==2*height){picture.height=2*height;ctx.scale(2,2)}
  for(const [i,button] of [...$('options').children].entries())button.setAttribute('aria-pressed',i===choice);
  if(enter || c.loan) {
    const story=choice && c.loan ? c.loan : c;
    $('story').innerHTML='<div class="eyebrow">'+c.topic+'</div><h1>'+c.title+'</h1>'+
      story.paragraphs.map(p=>'<p>'+p+'</p>').join('')+'<p class="thought">'+story.thought+'</p>';
  }
  $('nextLabel').innerHTML=c.secondStep && !choice ? c.secondStep : c.next;
  $('summary').innerHTML=c.key==='town'?'<div class="key"><span><i></i>'+html('town_diagramSpending')+'</span></div>':c.caption[choice];
  $('guideScene').setAttribute('aria-label',c.descriptions[choice]);
  paths=[];
  animateOverlay=null;
  // With reduced motion, show each comparison at its most informative frame.
  if(!resume)clock=!page.paused ? 0 : c.key==='lending' ? 4200 : c.loan ? (choice?1485:3800) : 0;
  g.clearRect(0,0,size.w,size.h);water();artists[c.key](choice);
  setMotion();
}
function menu(show) {
  $('chapters').hidden=!show;
  $('index').setAttribute('aria-expanded',show);
  if(show){
    const current=$('chapters').children[page.index];
    current.focus({preventScroll:true});
    current.scrollIntoView({block:'nearest'});
  }
}
function display(i,resume=false){
  page.index=i;
  const c=chapters[i];
  root.querySelector('.sheet').dataset.chapter=c.key;
  $('options').innerHTML=(c.comparison===null?c.choices:[]).map((text,j)=>'<button data-example="'+j+'">'+text+'</button>').join('');
  if(i===0 && root.activeElement===$('back'))$('next').focus({preventScroll:true});
  $('back').disabled=i===0;
  $('counter').textContent=(i+1)+' / '+chapters.length;
  for(const button of root.querySelectorAll('[data-page]')){
    const j=Number(button.dataset.page);
    button.classList.toggle('past',j<i);
    if(i===j)button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  }
  illustrate(page.examples[i],{enter:true,resume});
  if(!page.paused){
    $('story').animate([{opacity:.25,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:270,easing:'ease-out'});
    $('landscape').animate([{opacity:.15},{opacity:1}],{duration:350});
  }
  if(embedded)root.host.scrollTop=0;
  else window.scrollTo(0,0);
}
function goTo(i){
  menu(false);
  i=(i+chapters.length)%chapters.length;
  if(embedded)return display(i);
  const hash='#'+chapters[i].key;
  if(window !== parent){history.replaceState(null,'',hash);return display(i)}
  if(location.hash===hash)display(i);
  else location.hash=hash;
}
function readChapter(){
  menu(false);
  const index=chapters.findIndex(c=>c.key===location.hash.slice(1));
  display(Math.max(0,index));
}
function refreshLabels(){
  names=['Aggie', 'Barnaby', 'Cosima', 'Dottie', 'Gideon'].map(name => plain('name'+name));
  root.querySelector('.atlas').style.setProperty('--guideCoin', 'url("'+sprites.coin.src+'")');
  $('guideTitle').innerHTML=html('title');
  $('backLabel').innerHTML=html('back');
  $('chapterLabel').innerHTML=html('chapters');
  $('chapters').setAttribute('aria-label',plain('chapters'));
  $('index').setAttribute('aria-label',plain('chapters'));
  $('index').title=plain('chapters');
  if(onRules){
    $('rules').hidden=false;
    $('rulesLabel').innerHTML=html('rules');
    $('rules').setAttribute('aria-label',plain('rules'));
    $('rules').title=plain('rules');
    $('rules').onclick=onRules;
  }
  $('trail').innerHTML=chapters.map((c,i)=>'<button data-page="'+i+'"></button>').join('')+'<span id="counter"></span>';
  chapters.forEach((c,i)=>{
    const button=$('trail').children[i];
    button.title=c.menuLabel;
    button.setAttribute('aria-label',c.menuLabel);
  });
  $('chapters').innerHTML=chapters.map((c,i)=>'<button data-page="'+i+'"><span>'+(i+1)+'</span>'+c.topic+'</button>').join('')
    +(paper?'<a id="paperLink" href="'+paper+'" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2h9l5 5v15H6ZM15 2v5h5M9.5 12h7m-7 4h7"/></svg><span>'+html('paper')+'<small>'+html('paperBy')+'</small></span></a>':'');
}
function selectExample(choice){
  if(page.examples[page.index]===choice)return;
  illustrate(choice);
  if(!page.paused){
    $('summary').animate([{opacity:0,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:230});
    if(chapters[page.index].loan)$('story').animate([{opacity:.25},{opacity:1}],{duration:230});
  }
}
function hasSecondStep(){
  return chapters[page.index].secondStep && !page.examples[page.index];
}
function advance(){
  if(hasSecondStep()) {
    menu(false);
    selectExample(1);
  } else goTo(page.index+1);
}
function init(){
  if(!embedded)refreshLabels();
  $('motion').onclick=()=>{page.paused=!page.paused;setMotion()};
  $('index').onclick=()=>menu($('chapters').hidden);
  $('back').onclick=()=>goTo(page.index-1);
  $('next').onclick=advance;
  $('options').onclick=e=>{
    const button=e.target.closest('button');
    if(button)selectExample(Number(button.dataset.example));
  };
  root.addEventListener('click',e=>{
    const item=e.target.closest('[data-page]');
    if(item){
      if(item.closest('#chapters'))$('index').focus();
      goTo(Number(item.dataset.page));
    }else if(!e.target.closest('#index,#chapters'))menu(false);
  });
  root.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(!$('chapters').hidden) {
      if(e.key==='Escape'){e.preventDefault();menu(false);$('index').focus()}
      if(['ArrowDown','ArrowUp'].includes(e.key)){
        e.preventDefault();
        const from=Number(root.activeElement?.dataset.page ?? page.index);
        $('chapters').children[(from+(e.key==='ArrowDown'?1:-1)+chapters.length)%chapters.length].focus();
      }
      return;
    }
    if(e.key==='ArrowRight' && (page.index<chapters.length-1 || hasSecondStep()))advance();
    if(e.key==='ArrowLeft' && page.index>0)goTo(page.index-1);
  });
  if(!embedded)window.addEventListener('hashchange',readChapter);
}
async function loadSprites(){
  const files={coin:'coin',bank:'bank',hall:'hall',oak:'oak',apple:'apple',pine:'pine'};
  for(let i=0;i<5;i++)files['stall'+i]='stall'+i;
  const sources=Object.fromEntries(Object.entries(files).map(([id,path])=>[id,'art/'+path+'.webp']));
  for(const name of ['food','craftsmanship'])sources[name]='../assets/small/'+name+'.webp';
  await Promise.all(Object.entries(images || sources).map(async([name,path])=>{
    const image=new Image();image.src=path;await image.decode();sprites[name]=image;
  }));
}
const ready=Promise.all([document.fonts.load('700 26px Pagella'),document.fonts.load('400 22px Pagella'),
  document.fonts.load('700 22px Ledger'),loadSprites()]).then(init);
if(!embedded)ready.then(readChapter);
return {
  async open(resume, currentSettings) {
    // Reuse the decoded sprites and listeners, but never an earlier game's figures.
    if (!resume) {
      ({ chapters, plain, html, numbers, values } = townChapters(lines, goal, currentSettings));
      page.examples=chapters.map(c => c.initial);
    }
    visible=true;
    await ready;
    if(!visible)return;
    if(!resume)refreshLabels();
    menu(false);
    display(resume?page.index:0,resume);
    if(resume)$('rules').focus({preventScroll:true});
  },
  // The guide is paused while its rulebook is open. Reuse its drawing
  // surface and decoded sprites, then redraw the chapter when returning.
  drawMarket(canvas, trade) {
    g.clearRect(0,0,size.w,size.h);
    water();
    island(350,204,296,80,31);
    grove(138,190,1.22);grove(195,167,.99);grove(549,185,1.38);grove(618,217,1.14);
    const path=[[112,218],[222,248],[332,219],[422,233],[533,192]];
    line(path,'#a9815899',29);line(path,'#f2d69e',24);line(path,'#fff0c7',15,[2,6]);
    line([[332,219],[368,200],[403,156]],'#f2d69e',24);
    sprite('bank',401,176,197);
    sprite('stall'+trade,218,237,182);
    sprite('stall'+((trade+1)%5),529,250,146);
    grove(98,239,.86);grove(317,261,.66);grove(591,236,.77);
    canvas.getContext('2d').drawImage(still,0,0);
  },
  hide(){
    visible=false;
    cancelAnimationFrame(frame);
    menu(false);
  }
};
}
