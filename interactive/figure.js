'use strict';
// Each Reader pane owns its model, controls and current selection.
function createPlateControls($,element){
  const scenes={
    staircase:
      '<p>Adjust the gate count <i>m</i> and target probability <i>τ</i>. Compare unconstrained transfer with a prescribed final superposition.</p>' +
      '<div class="figure-controls">' +
      '<label class="slider-control"><i>m</i> = <span id="m-val">5</span><input id="m-slider" type="range" min="2" max="16" step="1" value="5" aria-label="Gate count m"></label>' +
      '<label class="slider-control"><i>τ</i> = <span id="tau-val">1.00</span><input id="tau-slider" type="range" min="0.10" max="1.00" step="0.05" value="1.00" aria-label="Target probability tau"></label>' +
      '</div>' +
      '<div class="figure-controls" id="mode-group" role="group" aria-label="Transfer mode">' +
      '<button id="mode-unconstrained" type="button" aria-pressed="true">Unconstrained</button>' +
      '<button id="mode-superposition" type="button" aria-pressed="false">Prescribed superposition</button>' +
      '</div>' +
      '<svg id="staircase-svg" viewBox="0 0 360 156" role="img"></svg>' +
      '<div class="lct-legend">' +
      '<span><i class="swatch swatch-s"></i>Source <i>s<sub>i</sub></i></span>' +
      '<span><i class="swatch swatch-r"></i>Outside <i>r<sub>i</sub></i></span>' +
      '<span><i class="swatch swatch-t"></i>Target <i>t<sub>i</sub></i></span>' +
      '</div>' +
      '<p id="result" class="figure-result" role="status"></p>' +
      '<p id="compare" class="lct-note"></p>' +
      '<details><summary>Step values</summary>' +
      '<table><thead><tr><th><i>i</i></th><th><i>s<sub>i</sub></i></th><th><i>r<sub>i</sub></i></th><th><i>t<sub>i</sub></i></th><th><i>ℓ<sub>i</sub></i></th></tr></thead>' +
      '<tbody id="rows"></tbody></table>' +
      '</details>',
    phase:
      '<p>Vary the input energy bound <i>β</i> and gate count <i>m</i> to compare the commuting-Hamiltonian scales across the transition at <i>β</i> = 1.</p>' +
      '<div class="figure-controls">' +
      '<label class="slider-control"><i>β</i> = <span id="beta-val">1.00</span><input id="beta-slider" type="range" min="0.10" max="2.00" step="0.05" value="1.00" aria-label="Input energy bound beta"></label>' +
      '<div id="beta-presets" role="group" aria-label="Beta presets">' +
      '<button type="button" data-beta="0.50">0.5</button>' +
      '<button type="button" data-beta="1.00">1.0</button>' +
      '<button type="button" data-beta="1.50">1.5</button>' +
      '</div>' +
      '</div>' +
      '<div class="figure-controls">' +
      '<label class="slider-control"><i>m</i> = <span id="pm-val">64</span><input id="pm-slider" type="range" min="2" max="256" step="1" value="64" aria-label="Gate count m"></label>' +
      '</div>' +
      '<svg id="phase-svg" viewBox="0 0 360 170" role="img"></svg>' +
      '<div class="lct-legend">' +
      '<span><i class="line-swatch line-f"></i><span class="figure-warm"><i>F</i>(<i>m</i>,<i>β</i>)</span></span>' +
      '<span><i class="line-swatch line-fc"></i><span class="figure-cool"><i>F</i><sub>c</sub>(<i>m</i>,<i>β</i>)</span></span>' +
      '<span><i class="line-swatch line-scalar"></i>Scalar</span>' +
      '<span><i class="line-swatch line-sound"></i>Soundness</span>' +
      '</div>' +
      '<p id="result" class="figure-result" role="status"></p>' +
      '<table><thead><tr><th>Quantity</th><th>Scale at (<i>m</i>, <i>β</i>)</th></tr></thead>' +
      '<tbody id="phase-rows"></tbody></table>'
  };

  let current;
  const fmt=(x,d=3)=>Number(x).toFixed(d);
  const raised=e=>String(e).replace('-','⁻').replace(/\d/g,d=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);
  const fmtSci=x=>{
    if(x===0)return '0';
    if(x>=0.01)return x.toFixed(4);
    const [digits,e]=x.toExponential(2).split('e');
    return digits+'×10'+raised(Number(e));
  };

  function show(scene){
    if(!scene||!scenes[scene]){current=null;return;}
    const model=$('model');
    const box=element('div','','figure-body lct');
    box.innerHTML=scenes[scene];
    model.replaceChildren(box);
    $('caption').textContent=scene==='staircase'
      ? 'Optimal peak \\(r_i=\\tau/(m-1)\\) and superposition threshold \\(2(m-2)\\tau\\le m-1\\).'
      : 'Theorem 5.1 scales for \\(F(m,\\beta)\\), \\(F_{\\mathrm{c}}(m,\\beta)\\), scalar \\(\\beta/(2(m-1))\\), and soundness \\(\\beta/(2(m^2-1))\\). The first two leave out constant factors, so their curves may lie above the scalar value.';
    const el=id=>box.querySelector('#'+id);
    const result=el('result');

    function staircase(){
      let m=5, tau=1.0, mode='unconstrained';
      const mSlider=el('m-slider'), tauSlider=el('tau-slider');
      const btnUnc=el('mode-unconstrained'), btnSup=el('mode-superposition');

      function compute(){
        const pOpt=tau/(m-1);
        const strictSup=mode==='superposition' && tau<0.9999;
        const thresholdOk=!strictSup || (2*(m-2)*tau <= m-1 + 1e-12);
        const useGap=strictSup && !thresholdOk;
        const pStep=useGap ? tau/(m-1-tau) : pOpt;

        const steps=[];
        const ell=new Array(m+1).fill(null);

        if(!useGap){
          if(!strictSup){
            for(let i=1;i<m;i++) ell[i]=(i*pOpt)/(1+pOpt);
          }else{
            ell[m-1]=0;
            for(let i=m-1;i>=2;i--){
              const a=(i-1)*pOpt;
              ell[i-1]=(a/(1-a))*(1-ell[i]);
            }
          }
          for(let i=0;i<=m;i++){
            if(i===0) steps.push({i,s:1,r:0,t:0,l:null});
            else if(i<m) steps.push({i,s:Math.max(0,1-i*pOpt),r:pOpt,t:(i-1)*pOpt,l:ell[i]});
            else if(strictSup) steps.push({i,s:1-tau,r:0,t:tau,l:null});
            // The last gate fixes only the overlap p/(1+p) of the other branch with 11, which leaves this part outside.
            else steps.push({i,s:(1-tau)/(1+pOpt),r:(1-tau)*pOpt/(1+pOpt),t:tau,l:null});
          }
        }else{
          // Proposition prop:gap upper-bound construction:
          // p = tau/(m-1-tau) through i = m-2, then q = p(1-(m-2)p)/(1+p) at i = m-1
          const q=pStep*(1-(m-2)*pStep)/(1+pStep);
          for(let i=1;i<=m-2;i++) ell[i]=(i*pStep)/(1+pStep);
          ell[m-1]=0;
          for(let i=0;i<=m;i++){
            if(i===0) steps.push({i,s:1,r:0,t:0,l:null});
            else if(i<=m-2) steps.push({i,s:Math.max(0,1-i*pStep),r:pStep,t:(i-1)*pStep,l:ell[i]});
            else if(i===m-1) steps.push({i,s:Math.max(0,1-(m-2)*pStep-q),r:q,t:(m-2)*pStep,l:0});
            else steps.push({i,s:Math.max(0,1-tau),r:0,t:tau,l:null});
          }
        }
        return {pOpt,pStep,strictSup,thresholdOk,useGap,steps};
      }

      function draw(){
        el('m-val').textContent=String(m);
        el('tau-val').textContent=tau.toFixed(2);
        btnUnc.setAttribute('aria-pressed',String(mode==='unconstrained'));
        btnSup.setAttribute('aria-pressed',String(mode==='superposition'));

        const {pOpt,pStep,strictSup,thresholdOk,useGap,steps}=compute();
        const W=360, H=156, padL=32, padR=12, padT=12, padB=26;
        const plotW=W-padL-padR, plotH=H-padT-padB;
        const nBars=m+1;
        const slot=plotW/nBars;
        const barW=Math.max(6,Math.min(26,slot*0.72));

        let svg='';
        // Y gridlines 0, 0.5, 1
        for(const yv of [0,0.5,1]){
          const y=padT+plotH*(1-yv);
          svg+='<line class="grid" x1="'+padL+'" y1="'+y.toFixed(1)+'" x2="'+(W-padR)+'" y2="'+y.toFixed(1)+'"/>';
          svg+='<text class="axis-label" x="'+(padL-5)+'" y="'+(y+3.5).toFixed(1)+'" text-anchor="end">'+(yv===0?'0':yv===1?'1':'0.5')+'</text>';
        }
        // Horizontal line at peak r
        const yPeak=padT+plotH*(1-pStep);
        svg+='<line class="peak-line" x1="'+padL+'" y1="'+yPeak.toFixed(1)+'" x2="'+(W-padR)+'" y2="'+yPeak.toFixed(1)+'"/>';

        for(let idx=0;idx<steps.length;idx++){
          const st=steps[idx];
          const cx=padL+(idx+0.5)*slot;
          const x=cx-barW/2;
          const hT=st.t*plotH, hR=st.r*plotH, hS=st.s*plotH;
          const yT=padT+plotH-hT;
          const yR=yT-hR;
          const yS=yR-hS;
          if(hT>0.2) svg+='<rect class="bar-t" x="'+x.toFixed(1)+'" y="'+yT.toFixed(1)+'" width="'+barW.toFixed(1)+'" height="'+hT.toFixed(1)+'"/>';
          if(hR>0.2) svg+='<rect class="bar-r" x="'+x.toFixed(1)+'" y="'+yR.toFixed(1)+'" width="'+barW.toFixed(1)+'" height="'+hR.toFixed(1)+'"/>';
          if(hS>0.2) svg+='<rect class="bar-s" x="'+x.toFixed(1)+'" y="'+yS.toFixed(1)+'" width="'+barW.toFixed(1)+'" height="'+hS.toFixed(1)+'"/>';
          if(m<=10 || idx===0 || idx===m || idx%2===0){
            svg+='<text class="axis-label" x="'+cx.toFixed(1)+'" y="'+(H-8)+'" text-anchor="middle">'+idx+'</text>';
          }
        }
        el('staircase-svg').innerHTML=svg;
        el('staircase-svg').setAttribute('aria-label',
          'Stacked probabilities for m='+m+' gates and target probability '+tau.toFixed(2)+
          '. The peak outside probability shown is '+fmt(pStep,4)+(useGap?', above the unconstrained optimum '+fmt(pOpt,4):', the optimum')+'.');

        const gsBound=1/(4*m*m);
        const lhs=2*(m-2)*tau, rhs=m-1;
        if(!strictSup){
          result.textContent='Peak outside probability rᵢ = τ/(m−1) = '+fmt(pOpt,4)+
            ' before the last gate (their sum is '+fmt(tau,2)+').';
          el('compare').innerHTML=tau>0.9999
            ? 'The earlier lower bound of Gharibian and Sikora for exact transfer is 1/(4<i>m</i>²) = '+fmt(gsBound,4)+
              '. The sharp value is <span class="figure-cool">'+(pOpt/gsBound).toFixed(1)+' times</span> as large.'
            : 'No circuit whose gates never lead directly from 000 to 111 has a smaller peak at this final probability.';
        }else if(thresholdOk){
          result.textContent='Threshold satisfied: 2(m−2)τ = '+fmt(lhs,2)+' ≤ '+rhs+
            ' = m−1. Peak rᵢ = '+fmt(pOpt,4)+' is attained with ℓₘ₋₁ = 0.';
          el('compare').innerHTML='Backward Gram recursion stays in [0, 1] with <i>ℓ</i><sub>1</sub> = '+
            (steps[1]&&steps[1].l!==null?fmt(steps[1].l,3):'0')+'.';
        }else{
          const gapHi=tau/(m-1-tau);
          result.textContent='Above threshold: 2(m−2)τ = '+fmt(lhs,2)+' > '+rhs+
            ' = m−1. Strict gap: '+fmt(pOpt,4)+' < ρ ≤ '+fmt(gapHi,4)+'.';
          el('compare').innerHTML='The bars show a circuit with peak '+fmt(gapHi,4)+'. It need not be the best one. For fixed <i>τ</i> the least peak exceeds <i>τ</i>/(<i>m</i>−1) by an amount of order <span class="figure-warm">1/<i>m</i>²</span> (Proposition 2.2).';
        }

        el('rows').innerHTML=steps.map(st=>
          '<tr><td>'+st.i+'</td><td>'+fmt(st.s,3)+'</td><td>'+fmt(st.r,3)+'</td><td>'+fmt(st.t,3)+'</td><td>'+
          (st.l===null?'—':fmt(st.l,3))+'</td></tr>'
        ).join('');
      }

      mSlider.oninput=()=>{m=Number(mSlider.value);draw()};
      tauSlider.oninput=()=>{tau=Number(tauSlider.value);draw()};
      btnUnc.onclick=()=>{mode='unconstrained';draw()};
      btnSup.onclick=()=>{mode='superposition';draw()};
      current={
        save:()=>({scene,m,tau,mode}),
        restore:s=>{
          m=s.m;tau=s.tau;mode=s.mode;
          mSlider.value=String(m);tauSlider.value=String(tau);
          draw();
        }
      };
      draw();
    }

    function phase(){
      let beta=1.0, m=64;
      const betaSlider=el('beta-slider'), pmSlider=el('pm-slider');
      const presetBtns=[...el('beta-presets').querySelectorAll('button')];

      function fScale(mv,bv){
        if(bv<=1) return bv/(mv*(Math.sqrt(mv)+(1-bv)*mv));
        return (Math.pow(mv,-0.5)+Math.sqrt(bv-1))/mv;
      }
      function fcScale(mv,bv){
        if(bv<=1) return Math.min(bv,Math.sqrt(bv/mv))/mv;
        return (Math.pow(mv,-0.5)+Math.sqrt(bv-1))/mv;
      }
      function scalarScale(mv,bv){ return bv/(2*(mv-1)); }
      function soundScale(mv,bv){ return bv/(2*(mv*mv-1)); }

      function draw(){
        el('beta-val').textContent=beta.toFixed(2);
        el('pm-val').textContent=String(m);
        for(const b of presetBtns){
          b.setAttribute('aria-pressed',String(Math.abs(Number(b.dataset.beta)-beta)<1e-6));
        }

        const W=360, H=170, padL=40, padR=14, padT=14, padB=28;
        const plotW=W-padL-padR, plotH=H-padT-padB;
        const logMMin=Math.log10(2), logMMax=Math.log10(256);
        const logYMin=-6, logYMax=0.2;
        const xOf=mv=>padL+((Math.log10(mv)-logMMin)/(logMMax-logMMin))*plotW;
        const yOf=yv=>{
          const ly=Math.max(logYMin,Math.min(logYMax,Math.log10(Math.max(1e-9,yv))));
          return padT+((logYMax-ly)/(logYMax-logYMin))*plotH;
        };

        let svg='';
        // Shaded scalar-optimal zone 2 <= m <= 6
        const x2=xOf(2), x6=xOf(6);
        svg+='<rect class="short-zone" x="'+x2.toFixed(1)+'" y="'+padT+'" width="'+(x6-x2).toFixed(1)+'" height="'+plotH+'"/>';
        svg+='<text class="zone-label" x="'+((x2+x6)/2).toFixed(1)+'" y="'+(padT+plotH-7)+'" text-anchor="middle">m≤6</text>';

        // Y gridlines 10^0, 10^-2, 10^-4, 10^-6
        for(const exp of [0,-2,-4,-6]){
          const y=yOf(Math.pow(10,exp));
          svg+='<line class="grid" x1="'+padL+'" y1="'+y.toFixed(1)+'" x2="'+(W-padR)+'" y2="'+y.toFixed(1)+'"/>';
          svg+='<text class="axis-label" x="'+(padL-5)+'" y="'+(y+3.5).toFixed(1)+'" text-anchor="end">'+(exp===0?'1':'10'+raised(exp))+'</text>';
        }
        // X ticks 2, 6, 16, 64, 256
        for(const mt of [2,6,16,64,256]){
          const x=xOf(mt);
          svg+='<line class="grid" x1="'+x.toFixed(1)+'" y1="'+padT+'" x2="'+x.toFixed(1)+'" y2="'+(padT+plotH)+'"/>';
          svg+='<text class="axis-label" x="'+x.toFixed(1)+'" y="'+(H-8)+'" text-anchor="middle">'+mt+'</text>';
        }

        const sampleM=[];
        for(let i=0;i<=60;i++){
          sampleM.push(Math.pow(10,logMMin+(logMMax-logMMin)*i/60));
        }
        const pathOf=fn=>'M'+sampleM.map(mv=>xOf(mv).toFixed(1)+' '+yOf(fn(mv,beta)).toFixed(1)).join(' L');

        svg+='<path class="curve-scalar" d="'+pathOf(scalarScale)+'"/>';
        svg+='<path class="curve-sound" d="'+pathOf(soundScale)+'"/>';
        svg+='<path class="curve-fc" d="'+pathOf(fcScale)+'"/>';
        svg+='<path class="curve-f" d="'+pathOf(fScale)+'"/>';

        // Vertical cursor at m
        const xm=xOf(m);
        svg+='<line class="cursor-line" x1="'+xm.toFixed(1)+'" y1="'+padT+'" x2="'+xm.toFixed(1)+'" y2="'+(padT+plotH)+'"/>';
        const valF=fScale(m,beta), valFc=fcScale(m,beta), valSc=scalarScale(m,beta), valSo=soundScale(m,beta);
        svg+='<circle class="dot-fc" cx="'+xm.toFixed(1)+'" cy="'+yOf(valFc).toFixed(1)+'" r="3.5"/>';
        svg+='<circle class="dot-f" cx="'+xm.toFixed(1)+'" cy="'+yOf(valF).toFixed(1)+'" r="3.5"/>';

        el('phase-svg').innerHTML=svg;
        el('phase-svg').setAttribute('aria-label',
          'Log-log energy scales for beta='+beta.toFixed(2)+' and gate count m='+m+
          '. F scale '+fmtSci(valF)+', Fc scale '+fmtSci(valFc)+'.');

        if(m<=6){
          result.innerHTML='Short-circuit zone (2 ≤ <i>m</i> ≤ 6): scalar choice is exact, <i>F</i> = <i>F</i><sub>c</sub> = β/(2(m−1)) = '+fmtSci(valSc)+'.';
        }else if(beta<0.999){
          result.innerHTML='Below β = 1, for fixed β and growing <i>m</i>: <i>F</i> has order 1/<i>m</i>² and <i>F</i><sub>c</sub>, for commuting layers, order 1/(<i>m</i>√<i>m</i>). Left transition width 1−β = '+(1-beta).toFixed(2)+' vs 1/√<i>m</i> = '+(1/Math.sqrt(m)).toFixed(3)+'.';
        }else if(beta<=1.001){
          result.innerHTML='Transition at β = 1: both <i>F</i> and <i>F</i><sub>c</sub> have order 1/(<i>m</i>√<i>m</i>) (Theorem 5.1).';
        }else{
          result.innerHTML='Above β = 1, for fixed β and growing <i>m</i>: both <i>F</i> and <i>F</i><sub>c</sub> have order 1/<i>m</i>. Right transition width β−1 = '+(beta-1).toFixed(2)+' vs 1/<i>m</i> = '+(1/m).toFixed(4)+'.';
        }

        el('phase-rows').innerHTML=
          '<tr><td class="figure-warm"><i>F</i>(<i>m</i>, <i>β</i>) scale (Thm 5.1)</td><td>'+fmtSci(valF)+'</td></tr>'+
          '<tr><td class="figure-cool"><i>F</i><sub>c</sub>(<i>m</i>, <i>β</i>) scale (Thm 5.1)</td><td>'+fmtSci(valFc)+'</td></tr>'+
          '<tr><td>Scalar <i>β</i>/(2(<i>m</i>−1)) (eq. 8)</td><td>'+fmtSci(valSc)+'</td></tr>'+
          '<tr><td>Soundness <i>β</i>/(2(<i>m</i>²−1)) (Thm 4.1)</td><td>'+fmtSci(valSo)+'</td></tr>';
      }

      betaSlider.oninput=()=>{beta=Number(betaSlider.value);draw()};
      pmSlider.oninput=()=>{m=Number(pmSlider.value);draw()};
      for(const b of presetBtns){
        b.onclick=()=>{beta=Number(b.dataset.beta);betaSlider.value=beta.toFixed(2);draw()};
      }
      current={
        save:()=>({scene,beta,m}),
        restore:s=>{
          beta=s.beta;m=s.m;
          betaSlider.value=beta.toFixed(2);pmSlider.value=String(m);
          draw();
        }
      };
      draw();
    }

    if(scene==='staircase')staircase();
    else phase();
  }
  return {show,save:()=>current?.save(),restore(scene,s){if(s&&s.scene===scene)current?.restore(s)}};
}
