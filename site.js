const stages = [...document.querySelectorAll('[data-stage]')];
const explanation = document.querySelector('#flow .explanation');
const story = [
  ['Педагог выбирает группу', 'В журнале он нажимает «Опубликовать все черновики». До публикации ученики и родители этих оценок не видят.'],
  ['Сервер проверяет доступ', 'Сервер проверяет, может ли педагог работать с этой группой, и выбирает её черновики за выбранную четверть.'],
  ['Оценки и события сохраняются вместе', 'В одной транзакции сервер отмечает оценки как опубликованные и для каждой записывает событие grade_published в таблицу исходящих событий (outbox).'],
  ['Семья получает уведомление', 'После завершения транзакции фоновая задача читает события и создаёт уведомления для ученика и родителей. При временном сбое она повторяет попытку.']
];
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const author = document.body.classList.contains('motion-b');
function reveal(element, distance) {
  if (!motion.matches) element.animate([{opacity:.32, transform:'translateY('+distance+'px)'}, {opacity:1,transform:'none'}],{duration:author?400:240,easing:'cubic-bezier(.16,1,.3,1)'});
}
function showStage(index) {
  stages.forEach((stage,i)=>stage.setAttribute('aria-pressed',String(i===index)));
  explanation.querySelector('strong').textContent=story[index][0];
  explanation.querySelector('p').textContent=story[index][1];
  reveal(explanation,6);
}
stages.forEach((stage,i)=>stage.addEventListener('click',()=>navigateStage(i)));
const plates=[...document.querySelectorAll('.plate')];
const modal=document.querySelector('dialog');
const viewer=modal.querySelector('.viewer');
const large=modal.querySelector('.large');
const smaller=modal.querySelector('.smaller');
const bigger=modal.querySelector('.bigger');
const reset=modal.querySelector('.reset');
const pointers=new Map();
let scale=1, shiftX=0, shiftY=0, gesture, tap;
const limit=(n,min,max)=>Math.max(min,Math.min(n,max));
function place(s,x,y){
  scale=s;
  const {clientWidth:w,clientHeight:h}=viewer;
  const thumb=plates[selected].querySelector('img');
  const ratio=Number(thumb.getAttribute('width'))/Number(thumb.getAttribute('height'));
  // Clamp to the visible bitmap, excluding the empty object-fit margins.
  const maxX=Math.max(0,(Math.min(w,h*ratio)*s-w)/2);
  const maxY=Math.max(0,(Math.min(h,w/ratio)*s-h)/2);
  shiftX=limit(x,-maxX,maxX);
  shiftY=limit(y,-maxY,maxY);
  large.style.transform='translate('+shiftX+'px,'+shiftY+'px) scale('+s+')';
  viewer.classList.toggle('magnified',s>1);
  reset.textContent=Number(s.toFixed(1)).toLocaleString('ru')+'×';
  smaller.setAttribute('aria-disabled',String(s===1));
  bigger.setAttribute('aria-disabled',String(s===5));
}
function zoomTo(value,x=0,y=0){
  const s=limit(value,1,5);
  const from=getComputedStyle(large).transform;
  place(s,x+(shiftX-x)*s/scale,y+(shiftY-y)*s/scale);
  travel(large,[{transform:from},{transform:large.style.transform}],180);
}
smaller.onclick=()=>zoomTo(scale-1);
bigger.onclick=()=>zoomTo(scale+1);
reset.onclick=()=>zoomTo(1);
window.addEventListener('resize',()=>{if(modal.open)place(scale,shiftX,shiftY);});

// Track the gesture midpoint in coordinates relative to the image centre.
function measure(){
  const [a,b=a]=pointers.values();
  const rect=viewer.getBoundingClientRect();
  return {
    x:(a.clientX+b.clientX-rect.width)/2-rect.left,
    y:(a.clientY+b.clientY-rect.height)/2-rect.top,
    distance:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)),
    scale,shiftX,shiftY
  };
}
viewer.addEventListener('pointerdown',e=>{
  if(e.button!==0 || pointers.size===2)return;
  viewer.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,e);
  large.getAnimations().forEach(a=>a.cancel());
  gesture=measure();
  tap=pointers.size===1;
});
viewer.addEventListener('pointermove',e=>{
  if(!pointers.has(e.pointerId))return;
  pointers.set(e.pointerId,e);
  const point=measure();
  if(tap && Math.hypot(point.x-gesture.x,point.y-gesture.y)<5)return;
  tap=false;
  const s=limit(gesture.scale*point.distance/gesture.distance,1,5);
  place(s,point.x+(gesture.shiftX-gesture.x)*s/gesture.scale,
          point.y+(gesture.shiftY-gesture.y)*s/gesture.scale);
});
function release(e){
  if(!pointers.delete(e.pointerId))return;
  if(tap && e.type==='pointerup')zoomTo(scale===1?3:1,gesture.x,gesture.y);
  tap=false;
  if(pointers.size)gesture=measure();
}
['pointerup','pointercancel','lostpointercapture'].forEach(name=>viewer.addEventListener(name,release));
let selected=0;
function display(index) {
  selected=(index+plates.length)%plates.length;
  const image=plates[selected].querySelector('img');
  const changed=modal.open && large.src!==image.src;
  pointers.clear();
  place(1,0,0);
  large.src=image.src;
  if(changed) travel(large,[{transform:'translateX('+slideDirection*14+'px)'},{transform:'none'}],190);
  large.alt=image.alt;
  modal.querySelector('#zoomtitle').textContent=image.alt+' · '+(selected+1)+' / '+plates.length;
}
plates.forEach((plate,i)=>plate.addEventListener('click',()=>{display(i);modal.showModal();document.documentElement.style.overflow='hidden';zoomFrom(plate);}));
modal.addEventListener('close',()=>document.documentElement.style.removeProperty('overflow'));
modal.querySelector('.close').addEventListener('click',()=>modal.close());
modal.querySelector('.prev').addEventListener('click',()=>moveSlide(-1));
modal.querySelector('.next').addEventListener('click',()=>moveSlide(1));
modal.addEventListener('click',e=>{if(e.target===modal)modal.close();});
modal.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey)return;
  const key=e.key;
  if(key==='+'||key==='=')zoomTo(scale+1);
  else if(key==='-')zoomTo(scale-1);
  else if(key==='0')zoomTo(1);
  else if(scale>1 && key.startsWith('Arrow')){
    place(scale,shiftX+(key==='ArrowLeft'?80:key==='ArrowRight'?-80:0),
                shiftY+(key==='ArrowUp'?80:key==='ArrowDown'?-80:0));
  }else if(key==='ArrowRight'||key==='ArrowLeft')moveSlide(key==='ArrowRight'?1:-1);
  else return;
  e.preventDefault();
});

let slideDirection=1;
function travel(el, frames, duration){
  if(motion.matches || !el.animate) return;
  el.getAnimations().forEach(animation=>animation.cancel());
  el.animate(frames,{duration,easing:'cubic-bezier(.2,.8,.25,1)'});
}
function moveSlide(direction){
  slideDirection=direction;
  display(selected+direction);
}
function zoomFrom(plate){
  if(motion.matches)return;
  const image=modal.querySelector('.large');
  const box=image.getBoundingClientRect();
  const thumb=plate.getBoundingClientRect();
  const scale=Math.max(.35, Math.min(.95,thumb.width/box.width));
  const dx=thumb.left+thumb.width/2-box.left-box.width/2;
  const dy=thumb.top+thumb.height/2-box.top-box.height/2;
  travel(image,[{transform:'translate('+dx+'px,'+dy+'px) scale('+scale+')'},{transform:'none'}],author?310:225);
}
const flow=document.querySelector('#flow');
let chapters=[];
function navigateStage(index){
  if(!author){showStage(index);return;}
  chapters[index].scrollIntoView({block:'start',behavior:motion.matches?'instant':'smooth'});
  setChapter(index);
}
function setChapter(index){
  stages.forEach((stage,i)=>{
    stage.setAttribute('aria-pressed',String(i===index));
    stage.classList.toggle('passed',i<index);
    chapters[i].classList.toggle('active',i===index);
  });
}
if(author){
  const rail=document.createElement('div');
  rail.className='storyrail';
  rail.append(flow.querySelector('.flowheading'),flow.querySelector('.stages'));
  const list=document.createElement('ol');
  list.className='chapters';
  story.forEach(([title,note],i)=>{
    const step=document.createElement('li');
    step.className='chapter';step.id='operation-'+(i+1);
    const label=document.createElement('small');
    const channel=stages[i].textContent.replace(/^0[1-4]\s*/, '');
    label.textContent=String(i+1).padStart(2,'0')+' / '+channel;
    const heading=document.createElement('h5');heading.textContent=title;
    const body=document.createElement('p');body.textContent=note;
    step.append(label,heading,body);
    list.append(step);
    stages[i].setAttribute('aria-controls',step.id);
  });
  flow.replaceChildren(rail,list);
  chapters=[...list.children];
  setChapter(0);
  let frame=0;
  function update(){
    frame=0;
    const boundary=parseFloat(getComputedStyle(chapters[0]).scrollMarginTop)
      + (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0) + 2;
    let active=0;
    chapters.forEach((chapter,i)=>{if(chapter.getBoundingClientRect().top<=boundary) active=i;});
    if(!chapters[active].classList.contains('active'))setChapter(active);
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(update);}
  const sync=new IntersectionObserver(([entry])=>{
    if(entry.isIntersecting){
      window.addEventListener('scroll',schedule,{passive:true});
      window.addEventListener('resize',schedule);schedule();
    }else{
      window.removeEventListener('scroll',schedule);
      window.removeEventListener('resize',schedule);
    }
  });
  sync.observe(flow);
}
document.querySelectorAll('.projecthead h3').forEach(title=>{
  const anchor=document.createElement('a');
  const project=title.closest('article');
  const details=project.querySelector('details');
  details.id=project.id+'-details';
  anchor.href='#'+details.id;
  anchor.textContent=title.textContent;
  title.replaceChildren(anchor);
});
function openDetails(hash){
  const details=document.getElementById(hash.slice(1));
  if(details?.tagName==='DETAILS')details.open=true;
}
document.querySelectorAll('a[href$="-details"]').forEach(link=>{
  link.addEventListener('click',()=>openDetails(link.hash));
});
window.addEventListener('hashchange',()=>openDetails(location.hash));
openDetails(location.hash);
if('IntersectionObserver' in window){
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting)continue;
      const title=entry.target.querySelector('h3');
      if(author){
        travel(title,[{clipPath:'inset(0 0 22% 0)',transform:'translateY(9px)'},{clipPath:'inset(0)',transform:'none'}],350);
        travel(entry.target.querySelector('.number'),[{transform:'translateY(15px) skewY(-5deg)'},{transform:'none'}],430);
      }else travel(title,[{transform:'translateY(4px)'},{transform:'none'}],175);
      observer.unobserve(entry.target);
    }
  },{threshold:.12});
  document.querySelectorAll('.projecthead').forEach(el=>observer.observe(el));
}
motion.addEventListener('change',()=>{if(motion.matches)document.getAnimations().forEach(a=>a.cancel());});

const nextWork = document.querySelector('.next-work');
if (nextWork) {
  const count = document.querySelectorAll('.projects > .project').length;
  nextWork.querySelector('.next-index').textContent = String(count + 1).padStart(2, '0');
  if ('IntersectionObserver' in window) {
    const line = nextWork.querySelector('.next-line i');
    const onView = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      onView.disconnect();
      if (motion.matches) return;
      line.animate([
        {transform: 'translateX(150%)', easing: 'ease-in-out'},
        {transform: 'translateX(300%)', offset: .25, easing: 'ease-in-out'},
        {transform: 'translateX(0)', offset: .75, easing: 'ease-in-out'},
        {transform: 'translateX(150%)'}
      ], 4400);
    });
    onView.observe(line.parentElement);
  }
}
