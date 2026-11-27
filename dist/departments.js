// Room purposes, size classes and department themes. Pure data: no rendering here.
export const ROOM_TYPES=['reception','command','training','bathroom','computer','server','armory','medical','cafeteria','kitchen','dormitory','laundry','library','archive','workshop','generator','laboratory','briefing','office','executive','security','communications','gym','lounge','storage','janitor','lockers','meeting','dispatch','vault','cubicles','atrium','auditorium','mailroom','gallery','copyroom'];
export const ROOM_NAMES={reception:'Reception',command:'Command center',training:'Training range',bathroom:'Restrooms',computer:'Computer room',server:'Server room',armory:'Armory',medical:'Medical bay',cafeteria:'Cafeteria',kitchen:'Kitchen',dormitory:'Barracks',laundry:'Laundry',library:'Library',archive:'Records archive',workshop:'Workshop',generator:'Power room',laboratory:'Research laboratory',briefing:'Briefing room',office:'Administration',executive:'Director’s office',security:'Security control',communications:'Communications',gym:'Fitness room',lounge:'Staff lounge',storage:'Supply storage',janitor:'Maintenance',lockers:'Changing room',meeting:'Conference room',dispatch:'Dispatch office',vault:'Secure vault',cubicles:'Open-plan office',atrium:'Atrium',auditorium:'Auditorium',mailroom:'Mail room',gallery:'Trophy gallery',copyroom:'Print room',hall:'Corridor',lobby:'Main lobby'};
// Rooms are matched to purposes that suit their floor area (in 4 m grid cells).
export const SIZE_CLASS={
 small:['bathroom','janitor','server','storage','copyroom','lockers','security','communications','dispatch','laundry','mailroom','archive','executive','medical','office','meeting','kitchen'],
 mid:['office','meeting','briefing','computer','medical','kitchen','laboratory','armory','lounge','executive','archive','workshop','dispatch','communications','server','lockers','security','generator','storage','laundry','gallery'],
 big:['cafeteria','gym','training','cubicles','auditorium','atrium','library','dormitory','command','workshop','armory','gallery','briefing','laboratory','generator','computer','lounge']
};
const profiles=[
 ['Arrival & visitor services',0x9f9989,0x425861,0xc2aa75,'stone',.24,['reception','lounge','cafeteria','gallery','meeting','atrium']],
 ['Security operations',0x71838b,0x263f50,0x6eafc1,'tile',.10,['security','command','armory','dispatch','lockers','communications']],
 ['Training academy',0x929080,0x4c5346,0xc99456,'rubber',.36,['training','gym','armory','lockers','dormitory','auditorium']],
 ['Technology division',0x758d98,0x263a49,0x79bfd0,'tile',.18,['computer','server','communications','cubicles','copyroom','laboratory']],
 ['Medical & research',0xa8b7b0,0x406d66,0x89c5b4,'tile',.23,['medical','laboratory','storage','kitchen','library','auditorium']],
 ['Logistics & engineering',0x94938a,0x4e5852,0xd3ad62,'concrete',.13,['workshop','generator','storage','mailroom','laundry','janitor']],
 ['Personnel & living quarters',0x9b9285,0x575e4b,0xc9ae88,'wood',.26,['dormitory','cafeteria','lounge','laundry','gym','kitchen']],
 ['Intelligence & records',0x8a9690,0x334b45,0x8db4a5,'carpet',.09,['library','archive','communications','briefing','cubicles','copyroom']],
 ['Executive administration',0xa69b8c,0x3c4740,0xd5b67d,'wood',.30,['executive','meeting','office','gallery','lounge','atrium']],
 ['Crown security',0x7b8586,0x253b42,0xd1b573,'stone',.16,['vault','security','command','gallery','executive','armory']]
];
export function departmentFor(floor){const band=Math.min(9,Math.floor((Math.max(1,floor)-1)/10)),p=profiles[band];return{name:p[0],wall:p[1],trim:p[2],accent:p[3],flooring:p[4],loops:p[5],favorites:p[6],level:floor,variant:(floor-1)%10,band};}
