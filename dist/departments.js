export const ROOM_TYPES=['reception','command','training','bathroom','computer','server','armory','medical','cafeteria','kitchen','dormitory','laundry','library','archive','workshop','generator','laboratory','briefing','office','executive','security','communications','gym','lounge','storage','janitor','lockers','meeting','dispatch','vault'];
export const ROOM_NAMES={reception:'Reception',command:'Command center',training:'Training range',bathroom:'Restrooms',computer:'Computer room',server:'Server room',armory:'Armory',medical:'Medical bay',cafeteria:'Cafeteria',kitchen:'Kitchen',dormitory:'Barracks',laundry:'Laundry',library:'Library',archive:'Records archive',workshop:'Workshop',generator:'Power room',laboratory:'Research laboratory',briefing:'Briefing room',office:'Administration',executive:'Director’s office',security:'Security control',communications:'Communications',gym:'Fitness room',lounge:'Staff lounge',storage:'Supply storage',janitor:'Maintenance',lockers:'Changing room',meeting:'Conference room',dispatch:'Dispatch office',vault:'Secure vault'};
const profiles=[
 ['Arrival & visitor services',0x9f9989,0x425861,0xc2aa75,'stone',.24],
 ['Security operations',0x71838b,0x263f50,0x6eafc1,'tile',.10],
 ['Training academy',0x929080,0x4c5346,0xc99456,'rubber',.36],
 ['Technology division',0x758d98,0x263a49,0x79bfd0,'tile',.18],
 ['Medical & research',0xa8b7b0,0x406d66,0x89c5b4,'tile',.23],
 ['Logistics & engineering',0x94938a,0x4e5852,0xd3ad62,'concrete',.13],
 ['Personnel & living quarters',0x9b9285,0x575e4b,0xc9ae88,'wood',.26],
 ['Intelligence & records',0x8a9690,0x334b45,0x8db4a5,'carpet',.09],
 ['Executive administration',0xa69b8c,0x3c4740,0xd5b67d,'wood',.30],
 ['Crown security',0x7b8586,0x253b42,0xd1b573,'stone',.16]
];
export function departmentFor(floor){const band=Math.min(9,Math.floor((floor-1)/10)),p=profiles[band];return{name:p[0],wall:p[1],trim:p[2],accent:p[3],flooring:p[4],loops:p[5],level:floor,variant:(floor-1)%10};}
