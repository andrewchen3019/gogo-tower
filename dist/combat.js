export function grenadeStats(upgrades={}){const level=Math.max(0,Math.min(3,Math.floor(upgrades.grenade||0)));return{radius:5.5+level*.65,power:125*(1+level*.25),breach:210*(1+level*.2)};}
export function makeShield(){return{energy:100,active:false,delay:0};}
export function toggleShield(s){if(s.active){s.active=false;return false;}if(s.energy<15||s.delay>0)return false;s.active=true;return true;}
export function tickShield(s,dt){s.delay=Math.max(0,s.delay-dt);if(s.active){s.energy=Math.max(0,s.energy-12*dt);if(!s.energy){s.active=false;s.delay=3;}}else if(!s.delay)s.energy=Math.min(100,s.energy+16*dt);}
export function absorbShield(s,damage){if(!s.active||damage<=0)return Math.max(0,damage);const blocked=Math.min(s.energy,damage);s.energy-=blocked;s.delay=3;if(!s.energy)s.active=false;return damage-blocked;}
