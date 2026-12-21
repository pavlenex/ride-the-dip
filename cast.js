import lagarde from './faces/lagarde.jpg'
import schiff from './faces/schiff.webp'
import dimon from './faces/dimon.jpg'
import nakamoto from './faces/nakamoto.webp'

// Draw the face from each supplied photo in its native coordinates. The
// silhouette doubles as an outline against both trees and bright skies.
export const cast={
 'Central Banker':{
  name:'Christine Lagarde',src:lagarde,center:[171,132],span:171,
  shape:`M103 117 Q98 96 108 78 Q120 58 146 51 Q167 44 187 50
   Q203 54 217 68 Q239 78 240 92 Q244 104 238 125
   Q240 145 232 162 L226 174 Q222 182 212 182
   Q202 197 189 206 Q177 216 161 215 Q142 214 128 203
   Q119 194 119 180 Q116 173 116 161 Q107 158 108 146
   L108 135 Q104 130 103 117 Z`
 },
 'Gold Bug':{
  name:'Peter Schiff',src:schiff,center:[730,236],span:377,
  shape:`M613 236 L607 170 L610 131 L618 117 L612 106 L627 98
   Q633 84 666 63 L697 58 L722 51 L739 58 L761 61
   L787 68 L810 81 L828 103 Q844 146 839 220
   Q857 216 863 239 Q865 250 856 267 Q853 310 831 315
   Q830 356 808 380 Q780 412 742 420 Q718 425 695 416
   Q672 408 657 388 Q638 364 629 330 Q603 326 602 283
   Q589 231 613 236 Z`
 },
 'Bank CEO':{
  name:'Jamie Dimon',src:dimon,center:[124,119],span:211,
  shape:`M53 134 Q47 105 53 79 Q56 61 69 42 Q80 19 99 16
   Q116 14 137 25 Q154 21 171 37 Q188 50 191 80 L197 113
   Q202 116 196 135 Q195 167 184 166 Q180 188 163 204
   Q148 223 124 222 Q103 223 87 208 Q70 197 65 179
   L59 156 Q55 151 53 134 Z`
 },
 'Mystery miner':{
  name:'Dorian Nakamoto',src:nakamoto,center:[497,178],span:382,
  shape:`M317 143 Q309 124 316 94 L309 74 Q309 62 329 43
   L327 32 L341 23 L353 1 L631 1 L638 27
   Q686 64 684 111 Q684 149 641 185 Q629 227 599 249
   Q590 257 577 279 Q550 305 511 322 Q487 337 448 346
   Q403 349 377 330 L345 283 Q333 264 339 194
   Q320 184 318 156 L309 155 L309 150 Z`
 }
}

export function faceTexture(role,img){
 const {shape,center,span}=cast[role]
 const texture=document.createElement('canvas')
 texture.width=texture.height=320
 const g=texture.getContext('2d'),scale=292/span,path=new Path2D(shape)
 g.translate(160,160);g.scale(scale,scale);g.translate(-center[0],-center[1])
 g.lineJoin='round'
 g.strokeStyle='#191727';g.lineWidth=23/scale;g.stroke(path)
 g.strokeStyle='#fffbef';g.lineWidth=14/scale;g.stroke(path)
 g.clip(path);g.imageSmoothingQuality='high'
 g.drawImage(img,0,0)
 return texture
}
