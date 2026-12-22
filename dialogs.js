// Never put initial keyboard focus on Close. A jump held across the finish
// line must not activate a dialog control or immediately restart the game.
export function showDialog(html){
 const modal=document.getElementById('modal'),inside=document.getElementById('inside')
 document.getElementById('options')?.close()
 inside.innerHTML=html
 modal.scrollTop=0
 const heading=inside.querySelector('h2')
 heading.tabIndex=-1
 modal.showModal()
 heading.focus({preventScroll:true})
}
export function protectFinish(modal){
 const controller=new AbortController()
 const stop=e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.target.matches('input,textarea,select,[contenteditable]'))return
  if(['Space','Enter','Escape','KeyR'].includes(e.code)){e.preventDefault();e.stopPropagation()}
 }
 modal.addEventListener('keydown',stop,{capture:true,signal:controller.signal})
 const release=()=>controller.abort()
 modal.addEventListener('close',release,{once:true,signal:controller.signal})
 setTimeout(release,1000)
}
