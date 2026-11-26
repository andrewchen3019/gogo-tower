export const MAX_FLOOR=100;
export function floorConfig(floor){const f=Math.max(1,Math.min(MAX_FLOOR,Math.floor(floor)||1));return{floor:f,boss:f===100,count:f===100?2:Math.min(3+Math.floor(f/20),7),health:40+Math.floor(f*.32),damage:5+Math.floor(f/25),fireInterval:Math.max(1.1,2.8-f*.013),zone:Math.min(4,Math.floor((f-1)/20))};}
export function blastDamage(distance,radius,maxDamage){return distance>=radius?0:Math.round(maxDamage*Math.pow(1-distance/radius,1.15));}
export function canAscend(floor,remaining,bossAlive){return floor<MAX_FLOOR&&remaining===0&&!bossAlive;}
export function safeCheckpoint(value){const n=Number(value);return Number.isInteger(n)&&n>=1&&n<=100?n:1;}
