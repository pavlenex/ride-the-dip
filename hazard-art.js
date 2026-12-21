import * as T from 'three'
import {Poly,plane,texture} from './geo.js'
import {portrait,customPortrait} from './portraits.js'
import {hazardX} from './hazards.js'

export function altcoin(ticker){
 const root=new T.Group()
 const face=texture(256,256,g=>{
  g.translate(128,128)
  function disk(r,color){
   g.fillStyle=color;g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fill()
  }
  function shape(color,...pts){
   g.fillStyle=color;g.beginPath()
   for(let i=0;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1])
   g.closePath();g.fill()
  }
  disk(127,'#ff2a48');disk(115,'#fff1eb');disk(110,'#bb092d')
  disk(101,{ETH:'#332d78',XRP:'#151b2e',SOL:'#19182d',LTC:'#2856b1'}[ticker])
  if(ticker==='ETH'){
   shape('#fafaff',0,-80,-47,0,0,26)
   shape('#b7c1ff',0,-80,47,0,0,26)
   shape('#8386ed',-47,0,0,-20,47,0,0,26)
   shape('white',-47,10,0,37,47,10,0,80)
   shape('#b7c1ff',0,37,47,10,0,80)
  }else if(ticker==='SOL'){
   for(let i=-1;i<=1;i++){
    const d=i===0?-1:1
    shape(['#28ffd0','#4ba0fa','#b66aff'][i+1],-60*d,i*41+14,38*d,i*41+14,60*d,i*41-14,-38*d,i*41-14)
   }
  }else if(ticker==='XRP'){
   g.strokeStyle='white';g.lineWidth=17
   for(const s of [-1,1]){
    g.beginPath();g.moveTo(-61,51*s);g.lineTo(-28,23*s)
    g.bezierCurveTo(-12,8*s,12,8*s,28,23*s);g.lineTo(61,51*s);g.stroke()
   }
  }else{
   g.font='italic 900 152px Arial';g.fillStyle='white';g.textAlign='center';g.fillText('Ł',-5,54)
  }
 })
 const coin=new T.Mesh(new T.CylinderGeometry(.66,.66,.175,32),new T.MeshBasicMaterial({color:0xb41435}))
 coin.rotation.x=Math.PI/2;root.add(coin)
 plane(face,1.34,1.34,0,0,.095,root)
 return root
}

// Exaggerated arcade faces for three fictional skeptics.
function expression(role){
 return texture(256,192,g=>{
  const ceo=role==='Bank CEO',miner=role==='Gold Bug'
  function oval(x,y,rx,ry,c){
   g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,0,0,7);g.fill()
  }
  const black='#181026'
  g.lineCap='round'
  for(const s of [-1,1]){
   const x=128+56*s
   oval(x,63,51,46,black)
   oval(x,63,43,38,ceo?'#105543':'#fff5e8')
   if(ceo){
    g.font='bold 75px Arial';g.fillStyle='#d2ff48';g.textAlign='center';g.fillText('$',x,90)
   }else{
    oval(x-9*s,miner?60:70,miner?11:18,miner?15:24,black)
    oval(x-9*s-3,miner?56:61,5,6,'white')
    g.strokeStyle=black;g.lineWidth=16;g.beginPath()
    g.moveTo(x-45*s,miner?13:47);g.lineTo(x+43*s,miner?34:11);g.stroke()
   }
  }
  if(miner){
   oval(128,146,45,40,black);oval(128,166,26,12,'#fa4662')
   oval(242,100,12,22,'#5afcff')
  }else{
   g.fillStyle=black;g.beginPath();g.moveTo(42,ceo?115:167)
   g.quadraticCurveTo(124,ceo?150:47,214,ceo?107:176);g.quadraticCurveTo(130,ceo?268:130,42,ceo?115:167);g.fill()
   g.strokeStyle='#fffbea';g.lineWidth=17;g.beginPath();g.moveTo(75,ceo?139:139)
   g.quadraticCurveTo(130,ceo?169:99,187,ceo?133:143);g.stroke()
  }
 })
}
export function defaultFace(role,g){
 if(role==='Mystery miner'){
  g.fillStyle='#142032';g.fillRect(0,0,96,96)
  g.fillStyle='#ff8914';g.fillRect(0,0,96,27)
  g.fillStyle='#f6ffb4';g.fillRect(38,7,20,19)
  g.fillStyle='#66ffff';g.fillRect(24,42,13,18);g.fillRect(59,42,13,18)
  g.fillStyle='#00d8ac';g.fillRect(0,79,96,18)
 }else{
  const map=expression(role)
  g.drawImage(map.image,5,15,86,65);map.dispose()
 }
}
function photoHead(role,parent,size,y,z){
 const img=portrait(role)
 const map=texture(320,320,g=>{
  if(!customPortrait(role)){g.drawImage(img,0,0);return}
  g.scale(1.25,1.25)
  g.beginPath();g.arc(128,128,127,0,Math.PI*2)
  g.fillStyle='#191727';g.fill()
  g.beginPath();g.arc(128,128,122,0,Math.PI*2)
  g.fillStyle='#fffbef';g.fill()
  g.beginPath();g.arc(128,128,114,0,Math.PI*2);g.clip()
  g.drawImage(img,14,14,228,228)
 })
 const face=plane(map,size,size,0,y,z,parent)
 face.material.alphaTest=.4;face.material.depthWrite=true;face.material.transparent=false
 face.material.alphaToCoverage=true
 return face
}

export function pedestrian(role){
 const root=new T.Group(),body=new T.Group()
 const ceo=role==='Bank CEO',banker=role!=='Gold Bug'
 const ink=0x161732,cloth=ceo?0x067451:banker?0x154b76:0xc45414,skin=ceo?0xe69d77:banker?0xda9373:0xf0aa76
 const gold=0xffbb0d,hair=ceo?0xa71034:banker?0x281b2b:0x5c291b,cream=0xfff7da
 const attach=(p,parent,x,y,z)=>{
  const o=p.mesh();o.position.set(x,y,z);parent.add(o);return o
 }
 root.add(body)
 let p=new Poly(841)
 p.box(0,.32,0,.66,.67,.43,cloth)
 p.box(0,.05,0,.64,.12,.45,ink)
 p.box(0,.63,0,.29,.23,.25,skin)
 if(banker){
  p.tri([-.265,.64,.222],[.265,.64,.222],[0,.19,.222],cream)
  p.box(0,.48,.25,.105,.28,.08,0xfa2540)
  p.box(0,.58,.25,.15,.09,.083,0xba001b)
  p.box(.211,.49,.226,.116,.064,.03,0xffc83a)
  for(const x of [-.085,.085])p.box(x,.18,.227,.036,.036,.036,gold)
 }else{
  p.box(0,.24,.18,.6,.38,.13,0x273148)
  for(const x of [-.205,.205]){
   p.box(x,.52,.22,.12,.27,.07,0x273148)
   p.box(x,.42,.265,.052,.052,.035,gold)
  }
  p.box(0,.12,.25,.18,.111,.064,gold)
 }
 attach(p,body,0,0,0)
 p=new Poly(114)
 p.box(0,.97,0,.61,.57,.545,skin)
 p.box(0,1.08,-.192,.636,.41,.21,hair)
 p.box(0,1.246,0,.66,.166,.588,hair)
 for(const side of [-1,1]){
  p.box(side*.32,.95,0,.09,.168,.14,skin)
 }
 if(ceo){
  for(let j=0;j<5;j++)p.box(-.23+.12*j,1.325+.032*j,0,.151,.22,.606,hair)
  p.box(.34,.95,0,.126,.246,.21,gold)
 }else if(banker){
  p.box(0,1.32,0,.86,.092,.78,ink)
  p.box(0,1.508,0,.61,.37,.58,ink)
  p.box(0,1.404,0,.63,.091,.603,0xb72f49)
 }else{
  p.box(0,.777,.137,.63,.27,.37,hair)
  p.box(0,.635,.19,.426,.109,.246,hair)
  p.box(0,1.247,.087,.81,.105,.79,gold)
  p.box(0,1.366,0,.67,.2,.62,0xff9911)
  p.box(0,1.439,0,.28,.156,.626,gold)
  p.box(0,1.377,.35,.194,.195,.11,ink)
  p.box(0,1.377,.412,.135,.135,.04,cream)
 }
 const head=new T.Group()
 const img=portrait(role)
 if(img)photoHead(role,head,customPortrait(role)?1.03:1.2,.174,.18)
 else{
  attach(p,head,0,-.97,0)
  plane(expression(role),.64,.483,0,-.023,.345,head)
 }
 head.scale.setScalar(1.26);head.position.y=1
 for(const s of [-1,1]){
  const thigh=new Poly(),shin=new Poly(),arm=new Poly()
  thigh.box(0,-.173,0,.252,.372,.258,ink)
  shin.box(0,-.141,0,.226,.33,.214,banker?0x202440:0x333f57)
  shin.box(0,-.313,.054,.259,.159,.38,banker?0x10111d:0x6f321c)
  shin.box(0,-.388,.059,.264,.044,.39,ink)
  const leg=attach(thigh,root,.168*s,.745,0)
  attach(shin,leg,0,-.348,0)
  arm.box(0,-.163,0,.19,.398,.233,cloth)
  arm.box(0,-.349,.04,.184,.111,.215,banker?cream:gold)
  arm.box(0,-.449,.091,.191,.181,.19,skin)
  // Briefcase or bars of gold. Both hands have a visible prop from either side.
  if(s===-1&&banker){
   arm.box(0,-.575,.09,.072,.159,.24,0x40232a)
   arm.box(0,-.802,.09,.195,.366,.555,0x772e25)
   arm.box(0,-.736,.09,.218,.052,.572,0xf4b735)
  }
  if(s===1&&!banker){
   for(let k=0;k<3;k++)arm.box(0,-.349+.106*k,.287,.326-k*.036,.104,.22,k===1?0xed9200:gold)
  }
  attach(arm,body,.417*s,.511,0)
 }
 body.add(head)
 const placard=texture(256,256,g=>{
  g.fillStyle=ceo?'#beff57':banker?'#fff9ec':'#ffce1f';g.fillRect(0,0,256,256)
  g.strokeStyle='#291a21';g.lineWidth=13;g.strokeRect(6,6,244,244)
  g.textAlign='center';g.fillStyle='#201a22'
  if(ceo){
   g.font='80px Anton';g.fillText('MORE',128,108,213)
   g.font='90px Anton';g.fillText('FEES!',128,217,213)
  }else if(banker){
   g.font='bold 160px Arial';g.fillText('₿',128,185)
   g.lineWidth=21;g.strokeStyle='#f42837';g.beginPath();g.arc(128,128,91,0,7);g.stroke()
   g.beginPath();g.moveTo(64,64);g.lineTo(192,192);g.stroke()
  }else{
   g.font='84px Anton';g.fillText('BUY',128,109)
   g.font='91px Anton';g.fillText('GOLD',128,217,208)
  }
 })
 // The board faces the rider while the protestor walks across the course.
 const sign=new T.Group(),pole=new Poly()
 pole.box(0,-.56,0,.056,1.03,.061,0x815334)
 attach(pole,sign,0,0,0)
 plane(placard,.79,.79,0,0,.047,sign)
 root.add(sign)
 return root
}

export function walk(root,o,c,time){
 const phase=o.phase+time*o.rate,x=hazardX(o,time),dir=Math.tanh(7*Math.cos(phase))
 const step=x*4.05,amount=Math.abs(dir)
 const [body,legA,legB,sign]=root.children
 const bob=.048*Math.pow(Math.sin(step),2)*amount
 const ground=c.H(o.d,x)
 root.position.set(c.X(o.d)+x,ground+.028,-o.d)
 root.rotation.set(c.pitch(o.d)*.39,dir*.8,c.B(o.d),'ZXY')
 body.position.y=.75+bob
 body.rotation.z=.035*Math.sin(step)*amount
 body.children[3].rotation.y=-dir*.73
 body.children[3].rotation.z=Math.sin(step*.5)*.088
 const stride=.56*Math.sin(step)*dir
 for(let i=0;i<2;i++){
  const side=i?1:-1,leg=i?legB:legA
  leg.position.y=.75+bob
  const bend=.55*Math.max(0,side*Math.cos(step))*amount
  leg.rotation.x=side*stride-bend*.47
  leg.children[0].rotation.x=bend
  body.children[i+1].rotation.x=-side*stride*.69-.08
 }
 const side=o.label==='Gold Bug'?-1:1
 const yaw=root.rotation.y
 sign.position.set(.94*side*Math.cos(yaw),1.65+bob,.94*side*Math.sin(yaw))
 sign.rotation.set(c.pitch(o.d)*.28,-yaw,-.09+.045*Math.sin(step),'YXZ')
}

function bolt(ctx,x,y,size,color='#ffdf00'){
 ctx.save();ctx.translate(x,y);ctx.scale(size/100,size/100)
 ctx.beginPath()
 for(const [a,b] of [[24,-49],[-32,5],[-7,5],[-26,49],[33,-7],[7,-7]])ctx.lineTo(a,b)
 ctx.closePath();ctx.fillStyle=color;ctx.fill();ctx.restore()
}
export function lightningPad(){
 const map=texture(256,768,g=>{
  g.fillStyle='#121914';g.fillRect(0,0,256,768)
  for(let s of [-1,1]){
   g.fillStyle='#ffdc00';g.fillRect(128+s*117-6,0,12,768)
   for(let y=-60;y<820;y+=84){
    const x=128+s*107
    g.beginPath();g.moveTo(x,y);g.lineTo(x-21*s,y-26)
    g.lineTo(x-21*s,y+16);g.lineTo(x,y+42);g.fill()
   }
  }
  for(const y of [126,384,642]){
   for(const [r,color] of [[79,'#ffd600'],[74,'#25281b']]){
    g.fillStyle=color;g.beginPath();g.ellipse(128,y,r,r*1.39,0,0,Math.PI*2);g.fill()
   }
   g.save();g.translate(128,y);g.scale(1.17,1.4);bolt(g,0,0,139);g.restore()
  }
 })
 const geometry=new T.PlaneGeometry(2.68,5.4,4,18)
 return new T.Mesh(geometry,new T.MeshBasicMaterial({map,side:T.DoubleSide}))
}
export function fitPad(m,o,c){
 // Each pooled pad gets its own road-conforming surface, even on sharp crests.
 if(!m.userData.fitted){m.geometry=m.geometry.clone();m.userData.fitted=true}
 const pos=m.geometry.attributes.position,uv=m.geometry.attributes.uv
 m.position.set(c.X(o.d)+o.x,c.H(o.d,o.x),-o.d)
 m.rotation.set(0,0,0)
 for(let j=0;j<pos.count;j++){
  const d=o.d+(uv.getY(j)-.5)*5.4,x=o.x+(uv.getX(j)-.5)*2.68
  pos.setXYZ(j,c.X(d)+x-m.position.x,c.H(d,x)-m.position.y+.094,o.d-d)
 }
 pos.needsUpdate=true;m.geometry.computeBoundingSphere()
}

export function spectator(){
 const root=new T.Group(),p=new Poly(157)
 // A fluorescent mining suit, a mirrored visor, and a headlamp.
 const suit=0x00d8ac,dark=0x142032,accent=0xe4ff57
 for(const s of [-1,1]){
  p.box(.188*s,.456,0,.32,.83,.366,dark)
  p.box(.188*s,.43,0,.33,.11,.375,accent)
  p.box(.188*s,.116,.079,.347,.235,.51,0x132931)
 }
 p.box(0,1.187,0,.814,.774,.48,suit)
 p.box(0,1.019,0,.833,.133,.49,dark)
 p.box(0,1.019,.25,.18,.123,.04,0xffb000)
 p.box(0,1.336,.245,.266,.498,.03,dark)
 for(const s of [-1,1])p.box(.234*s,1.31,.252,.084,.541,.04,accent)
 const hasPortrait=portrait('Mystery miner')
 if(!hasPortrait){
  p.box(0,1.851,0,.718,.671,.644,0x21304a)
  p.box(0,1.856,.325,.736,.318,.098,0x060b21)
  for(const s of [-1,1]){
   p.box(.155*s,1.873,.38,.108,.142,.033,0x66ffff)
   p.box(.38*s,1.855,-.01,.12,.35,.21,0x128d89)
  }
  p.box(0,2.173,0,.81,.21,.761,0xff7e00)
  p.box(0,2.285,0,.51,.099,.609,0xffb113)
  p.box(0,2.115,.32,.883,.079,.36,0xffad00)
  p.box(0,2.233,.389,.263,.24,.157,dark)
  p.box(0,2.233,.478,.175,.154,.041,0xffffac)
 }
 root.add(p.mesh())
 // Model the miner on the right and reflect the entire rig for left-side handoffs.
 const wave=new Poly(),offer=new Poly()
 wave.box(.04,.31,0,.231,.72,.27,suit);wave.box(.04,.613,0,.24,.12,.28,accent)
 wave.box(.04,.827,.025,.25,.308,.27,dark)
 const waveMesh=wave.mesh();waveMesh.position.set(.461,1.4,0);root.add(waveMesh)
 offer.box(-.421,0,0,.918,.248,.288,suit)
 offer.box(-.76,0,0,.123,.266,.304,accent)
 offer.box(-1.042,.018,0,.413,.224,.351,dark)
 const arm=offer.mesh();arm.position.set(-.317,1.36,.066);root.add(arm)
 const can=new T.Group()
 for(const [y,r,h,color] of [[0,.278,.738,0x00ffbc],[.38,.25,.06,0xf1fbff],[-.38,.25,.063,0xf1fbff]]){
  const part=new T.Mesh(new T.CylinderGeometry(r,r,h,18),new T.MeshBasicMaterial({color}))
  part.position.y=y;can.add(part)
 }
 const label=texture(128,128,g=>{
  g.fillStyle='#141a17';g.beginPath();g.arc(64,64,62,0,7);g.fill()
  bolt(g,64,64,105)
 })
 plane(label,.52,.52,0,0,.283,can)
 can.position.set(-1.045,.513,0);arm.add(can)
 if(hasPortrait)photoHead('Mystery miner',root,1.38,2.05,.14)
 return root
}
export function offerDrink(root,o,c,time,taken){
 const x=5.09*o.side
 root.position.set(c.X(o.d)+x,c.H(o.d,x)+.03,-o.d)
 root.rotation.set(0,0,c.B(o.d))
 root.scale.x=o.side
 const [,wave,arm,face]=root.children,can=arm.children[0]
 if(face){face.scale.x=o.side;face.rotation.y=-.26}
 wave.rotation.z=-.49+.46*Math.sin(time*6)
 arm.rotation.z=taken?1.1:.19+Math.sin(time*3.5)*.079
 can.rotation.z=-arm.rotation.z
 can.scale.x=o.side
 can.visible=!taken
}
