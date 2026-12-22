import {cast,faceTexture} from './cast.js'

// Decode the bundled cast once. Restarting a ride reuses the cropped canvases.
const photos=new Map()
export const facesReady=Promise.all(Object.entries(cast).map(async ([role,person])=>{
 try{
  const img=new Image()
  img.src=person.src
  await img.decode()
  photos.set(role,faceTexture(role,img))
 }catch(error){console.warn('Could not load '+role,error)}
}))
export const portrait=role=>photos.get(role)
export const characterName=role=>photos.has(role)?cast[role].name:role
