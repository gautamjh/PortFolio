const $ = id => document.getElementById(id);
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let moving = !reduced.matches, visible = true, phase = 0, last = 0, tilt = 0, aim = 0;
let frame;
function draw(time=0) {
    cancelAnimationFrame(frame);
    if (moving && visible) frame=requestAnimationFrame(draw);
    if (time && time-last<32) return;
    if (time) phase+=Math.min(50,time-last)/1000;
    last=time;
    tilt+=(aim-tilt)*.07;
    const w=canvas.width,h=canvas.height,s=Math.min(w*.34,h*.46);
    const x=w*(innerWidth<=700?.5:.625),y=h*.5;
    ctx.clearRect(0,0,w,h);
    const halo=ctx.createRadialGradient(x,y,0,x,y,s*1.2);
    halo.addColorStop(0,'#42112477');halo.addColorStop(.6,'#63201544');halo.addColorStop(1,'#25092400');
    ctx.fillStyle=halo;ctx.fillRect(0,0,w,h);
    ctx.save();ctx.translate(x,y);ctx.rotate(-.55+tilt*.18);
    ctx.globalCompositeOperation='lighter';
    // Sample a twisted band in 3D and project each point onto the canvas.
    const count=innerWidth<700?230:360;
    for(let i=0;i<count;i++){
        const u=i/count*Math.PI*2, a=u+phase*.12, twist=1.5*u+phase*.42+tilt;
        const ca=Math.cos(a),sa=Math.sin(a),ct=Math.cos(twist),st=Math.sin(twist);
        const light=.5+.5*Math.sin(u*3+phase*.84);
        ctx.fillStyle='rgb(255,'+Math.round(65+92*light)+','+Math.round(40+116*(1-light))+')';
        for(let j=0;j<=52;j++){
            const v=(j/26-1)*.34;
            const r=.69+ct*v+.06*Math.sin(3*u+phase*.84);
            const z=v*st+.19*Math.cos(3*u+phase*.84);
            const depth=r*sa*.55+z*.84, perspective=1+depth*.19;
            const px=r*ca*s*perspective*1.12,py=(r*sa*.84-z*.55)*s*perspective;
            const size=s*(.0047+.002*depth+(j%13===0?.002:0));
            ctx.globalAlpha=Math.min(1,.43+depth*.3+(j%13===0?.31:0));
            ctx.fillRect(px,py,size,size);
        }
    }
    ctx.restore();
}
new ResizeObserver(()=>{
    const ratio=Math.min(devicePixelRatio,2);
    canvas.width=Math.round(canvas.clientWidth*ratio);canvas.height=Math.round(canvas.clientHeight*ratio);draw();
}).observe(canvas);
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;draw()}).observe(canvas);
document.querySelector('.hero').onpointermove=e=>aim=e.clientY/innerHeight-.35;
function motionLabel(){
    $('motion').textContent=moving?'Ⅱ':'▶';
    $('motion').setAttribute('aria-label',moving?'Pause animation':'Play animation');
}
$('motion').onclick=()=>{moving=!moving;motionLabel();draw()};
motionLabel();

const icons=[
'M4 6a8 3 0 1 0 16 0a8 3 0 1 0-16 0M4 6v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',
'M12 2 3 6v5q0 7 9 11 9-4 9-11V6ZM8 11l3 3 5-5',
'M3 7h5q3 0 4 5t4 5h5m-4-4 4 4-4 4M3 17h4l2-2m6-7 2-1h4m-4-4 4 4-4 4',
'M4 16v5h16v-5M12 3v13m-5-5 5 5 5-5',
'M3 20h18M6 16v-5m6 5V4m6 12V8',
'M4 4h16v13H9l-5 4ZM8 9h8m-8 4h5',
'M4 5h3v3H4ZM11 6h9M4 15h3v3H4ZM11 16h9',
'M12 3q0 9 9 9-9 0-9 9 0-9-9-9 9 0 9-9Z'
];
const tasks={
    dag:[
        ['Extract',0,'Read six sample orders from a local dataset.'],
        ['Validate',1,'Check that every order has a numeric amount.'],
        ['Transform',2,'Group the orders by product and sum their amounts.'],
        ['Load',3,'Save the grouped totals in browser memory for this run.'],
        ['Report',4,'Compare the product totals and report the top seller by revenue.']
    ],
    agent:[
        ['Goal',5,'Read the selected question about the sample orders.'],
        ['Plan',6,'Choose a calculation based on the question.'],
        ['Use tool',7,'Run a local JavaScript calculation on the sample orders.'],
        ['Verify',1,'Cross-check the result with a second calculation.'],
        ['Answer',5,'Return a short answer based on the verified result.']
    ]
};
const options={dag:['Daily orders','Missing amount'],agent:['Which product led sales?','What was total revenue?','How many orders arrived?']};
const orders=[['Lamp',42],['Chair',120],['Desk',220],['Lamp',38],['Desk',180],['Chair',80]];
const group=rows=>rows.reduce((acc,[key,value])=>{acc[key]=(acc[key]||0)+value;return acc},{});
const leader=rows=>Object.entries(group(rows)).sort((a,b)=>b[1]-a[1])[0];
let mode='dag',timer,step,rows,totals,table,result,running,failed;
const scenario=$('scenario'),graph=$('graph'),log=$('log'),run=$('run');
function inspect(index){
    [...graph.querySelectorAll('button')].forEach((el,i)=>el.setAttribute('aria-pressed',i===index));
    $('detail').textContent=tasks[mode][index][2];
}
function write(message,style=''){
    const line=document.createElement('div');
    line.textContent=message;line.className=style;log.append(line);log.scrollTop=log.scrollHeight;
}
function reset(){
    clearTimeout(timer);step=0;running=failed=false;scenario.disabled=false;
    graph.replaceChildren();log.replaceChildren();
    rows=orders.map(row=>[...row]);
    if(mode==='dag'&&scenario.selectedIndex===1) rows[1][1]=null;
    tasks[mode].forEach(([label,icon],i)=>{
        if(i){const edge=document.createElement('div');edge.className='edge';graph.append(edge)}
        const node=document.createElement('button');
        node.className='node';node.style.setProperty('--tone',['#86baff','#c49dff','#ff8763','#f6c867','#66e1bc'][i]);
        node.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[icon]+'"/></svg>'+label+'<small>Waiting</small>';
        node.onclick=()=>inspect(i);graph.append(node);
    });
    run.textContent=mode==='dag'?'▶ Run DAG':'▶ Run agent';
    $('status').textContent='Ready · 0/5';
    write(mode==='dag'?'Sample pipeline ready. Select a task to inspect it.':'Rule-based agent demo · local tools only. Choose a question to begin.');
    inspect(0);
}
function switchMode(next){
    mode=next;
    for(const key of Object.keys(tasks)) $(key).setAttribute('aria-pressed',key===mode);
    document.querySelector('label').textContent=mode==='dag'?'Scenario':'Goal';
    scenario.replaceChildren(...options[mode].map(text=>new Option(text,text)));
    reset();
}
function execute(){
    if(mode==='dag'){
        switch(step){
            case 0:return rows.length+' orders extracted.';
            case 1:if(rows.some(row=>!Number.isFinite(row[1])))throw Error('Order #2 has no amount. Restore the sample value and retry.');
                return 'All amounts are numeric.';
            case 2:totals=group(rows);return Object.entries(totals).map(([k,v])=>k+' $'+v).join(' · ');
            case 3:table=new Map(Object.entries(totals));return table.size+' product totals loaded into memory.';
            case 4:const [product,value]=[...table].sort((a,b)=>b[1]-a[1])[0];return 'Top seller by revenue: '+product+' ($'+value+').';
        }
    }
    const q=scenario.selectedIndex;
    switch(step){
        case 0:return scenario.value;
        case 1:return 'Selected tool: '+['rankByRevenue','sumAmounts','countOrders'][q]+'()';
        case 2:result=[()=>leader(rows),()=>rows.reduce((a,r)=>a+r[1],0),()=>rows.length][q]();return 'Tool output: '+JSON.stringify(result);
        case 3:{
            const sums=[...new Set(rows.map(r=>r[0]))].map(name=>[name,rows.filter(r=>r[0]===name).reduce((a,r)=>a+r[1],0)]);
            const valid=[()=>sums.every(([name,v])=>name===result[0]?v===result[1]:v<=result[1]),()=>sums.reduce((a,r)=>a+r[1],0)===result,()=>rows.reduce(a=>a+1,0)===result][q]();
            if(!valid)throw Error('Verification failed.');
            return 'Verified against the sample orders.';
        }
        case 4:return [result[0]+' led sales with $'+result[1]+'.','Total revenue was $'+result+'.',result+' orders arrived.'][q];
    }
}
function advance(){
    if(step===5){
        running=false;scenario.disabled=false;run.textContent='↻ Run again';$('status').textContent='Success · 5/5';return;
    }
    const node=graph.querySelectorAll('button')[step];
    const state=node.querySelector('small');
    inspect(step);node.className='node active';state.textContent='Running';
    $('status').textContent='Running · '+step+'/5';
    timer=setTimeout(()=>{
        try{
            write('0'+(step+1)+'  '+execute(),step===4?'success':'');
            node.className='node done';state.textContent='Success';step++;advance();
        }catch(error){
            write(error.message,'error');running=false;failed=true;scenario.disabled=false;
            node.className='node failed';state.textContent='Failed';$('status').textContent='Failed · '+step+'/5';
            run.textContent='Fix & retry';
        }
    },950);
}
run.onclick=()=>{
    if(running){reset();return}
    if(step===5)reset();
    if(failed){rows[1][1]=orders[1][1];write('Restored $120 for order #2. Retrying validation.');failed=false}
    running=true;scenario.disabled=true;run.textContent='■ Stop';advance();
};
$('dag').onclick=()=>switchMode('dag');
$('agent').onclick=()=>switchMode('agent');
$('reset').onclick=scenario.onchange=reset;
document.querySelectorAll('[data-demo]').forEach(link=>link.onclick=()=>switchMode(link.dataset.demo));
switchMode('dag');
