const stages = [...document.querySelectorAll('[data-stage]')];
const explanation = document.querySelector('#flow .explanation');
const story = [
  ['Педагог публикует оценку', 'В журнале педагог выбирает действие публикации черновиков для учебной группы.'],
  ['Сервер проверяет права', 'FastAPI проверяет роль пользователя и право работать с группой. Только после этого сервис выбирает черновики для публикации.'],
  ['Оценка и событие сохраняются вместе', 'В одной транзакции PostgreSQL фиксирует время публикации и добавляет событие grade_published в outbox.'],
  ['Семья получает уведомление', 'Воркер Taskiq обрабатывает событие после фиксации транзакции. При временной ошибке доставка повторяется.']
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
const annotation=document.querySelector('#annotation');
const triggers=[...document.querySelectorAll('[data-start]')];
const briefStages=[...annotation.querySelectorAll('[data-brief]')];
let opener;
function showBrief(index){
  briefStages.forEach((stage,i)=>stage.setAttribute('aria-pressed',String(i===index)));
  const note=annotation.querySelector('.explanation');
  note.querySelector('strong').textContent=story[index][0];
  note.querySelector('p').textContent=story[index][1];
  reveal(note,4);
}
function toggleAnnotation(open){
  annotation.hidden=!open;
  triggers.forEach(b=>b.setAttribute('aria-expanded',String(open)));
  if(open){showBrief(0);briefStages[0].focus({preventScroll:true});}
  else opener.focus({preventScroll:true});
}
triggers.forEach(button=>button.addEventListener('click',()=>{opener=button;toggleAnnotation(annotation.hidden);}));
briefStages.forEach((button,i)=>button.addEventListener('click',()=>showBrief(i)));
document.querySelector('#dismiss').addEventListener('click',()=>toggleAnnotation(false));
annotation.addEventListener('keydown',e=>{if(e.key==='Escape')toggleAnnotation(false);});
const plates=[...document.querySelectorAll('.plate')];
const modal=document.querySelector('dialog');
let selected=0;
function display(index) {
  selected=(index+plates.length)%plates.length;
  const image=plates[selected].querySelector('img');
  const large=modal.querySelector('.large');
  const changed=modal.open && large.src!==image.src;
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
modal.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();moveSlide(e.key==='ArrowRight'?1:-1);}});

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
  anchor.addEventListener('click',()=>{details.open=true;});
  anchor.textContent=title.textContent;
  title.replaceChildren(anchor);
});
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
