/* The Catacombs already have an approved design: the third tab of the Burning Tower. This shows that page itself, untouched, so the review holds
   every screen in one place. Nothing here is drawn again. */
const CATA='../../2026-12-21/first-steps/town.html';
WINDOWS.cata={view:'bone',build(host){const [state,wing]={bone:['ready','bone'],flooded:['ready','flooded'],first:['first','bone'],running:['running','bone']}[this.view]||['ready','bone'];const f=el('iframe');f.id='cata';f.title='Catacombs';f.src=`${window.CATA_PAGE||CATA}#screen=tower&tab=catacombs&wing=${wing}&state=${state}&rev=0${Q.still?'&still=1':''}`;f.style.cssText='position:absolute;inset:0;width:100%;height:100%;border:0;display:block;background:#0b0a0c';host.appendChild(f)}};
