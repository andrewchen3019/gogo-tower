export const MAX_FLOOR=100;
export function floorConfig(floor){const f=Math.max(1,Math.min(MAX_FLOOR,Math.floor(floor)||1));return{floor:f,boss:f===100,health:40+Math.floor(f*.32),damage:9+Math.floor(f/20),burst:3+Math.floor(f/35),fireInterval:Math.max(.65,1.35-f*.006),zone:Math.min(4,Math.floor((f-1)/20))};}
export function blastDamage(distance,radius,maxDamage){return distance>=radius?0:Math.round(maxDamage*Math.pow(1-distance/radius,1.15));}
export function safeCheckpoint(value){const n=Number(value);return Number.isInteger(n)&&n>=1&&n<=100?n:1;}
