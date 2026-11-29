// Bear dialogue: in-person chatter between patrol members and walkie-talkie traffic between
// patrols. Templates use {me}, {you}, {room}, {floor} and {count}.
export const CALLSIGNS=['Bravo','Charlie','Delta','Echo','Foxtrot','Grizzly','Kodiak','Teddy','Honey','Paddington'];
export const LINES={
 search:['Check those rooms. Stay together.','Eyes open. Lion could be anywhere.','Sweep the corners, then the next room.','Nothing here. Moving on.','Check behind the furniture.','Quiet floor tonight. Too quiet.','Stay sharp. Gogo is watching the cameras.','I hate night shift.','Keep your paws off the trigger until you see him.','Check under the desks. He is small.','Somebody tell me why the lights keep flickering.','Watch the vents. Lions love vents.','I swear this corridor was shorter yesterday.','Look sharp. Gogo pays bonuses for lion pelts.','Remember the drill. Pairs only.'],
 contact:['Contact! Lion spotted! Move up!','There he is! Open fire!','Lion! Right there!','Intruder! Take him down!','Got eyes on the lion!','He is here! Light him up!','Lion at twelve o clock!','Intruder in sight! Hit the alarm!'],
 flank:['Cover me! Moving to flank!','Go around! Cut him off!','Push left, I will hold here!','Suppressing fire!','Keep him pinned!','Flank right! Now!','Pin him down, I am going around!','Push through the door!'],
 hit:['Oof! I am hit!','Ow! My stuffing!','He got me!','Agh! Just a scratch!','I am leaking fluff!','Ouch! That hurt!','I need a patch kit!','Just a flesh wound! Well, fluff wound!'],
 down:['Aah! Bear down!','Tell Gogo... I tried...','Not the stuffing...','Medic! Medic...','Bear down! Bear down!'],
 lost:['Where did he go?','Lost visual. Fan out.','He went quiet. Search the area.','Lost him. Back to patrol, but stay alert.','Check the last place we saw him.','He cannot have gone far. Check the doors.'],
 grenade:['Grenade! Take cover!','Incoming! Get down!','Grenade! Move, move!'],
 fire:['Fire! Something is burning!','Smoke! Get the extinguisher!','The room is on fire!','Who started a fire in here?'],
 burning:['I am on fire! I am on fire!','Hot! Hot! Hot!','Put me out! Somebody put me out!'],
 reload:['Reloading!','Changing magazines!','Cover me, reloading!'],
 door:['Who left this door open?','Door is open. Check the next room.'],
 underfire:['Taking fire!','Sniper! Get down!','Shots from over there!','Where is that coming from?','Return fire!','Contact, long range!','We are pinned! Push up!'],
 noise:['Gunfire! Over there!','That was an explosion! Move!','Shots fired, check it out!','Something blew up. Go, go!','Did you hear that? Weapons fire!'],
 gogo:['You will never take my treasure!','So the little lion made it to the top.','Guards! Bring me that lion!','One hundred floors and you still think you can win?','My treasure. Mine!']
};
// In-person conversations: [first speaker, reply].
export const CHATTER=[
 ['Did you hear that?','Probably just the air vents.'],
 ['How many floors have we checked?','I stopped counting after forty.'],
 ['Is it true the lion is a plush?','So are we, genius.'],
 ['My paws are killing me.','Walk it off. Gogo does not pay overtime.'],
 ['Anybody bring honey?','Not since the cafeteria incident.'],
 ['What is in the vault anyway?','Gogo says it is the Treasure of Doom.'],
 ['Think the lion will make it this far?','Not past us he will not.'],
 ['These hallways all look the same.','That is the point. Keeps intruders lost.'],
 ['Who rearranged this floor again?','Gogo. He gets bored.'],
 ['Hold up. Check that door.','Clear. Keep moving.'],
 ['I miss the forest.','Focus, rookie.'],
 ['Smell that?','It is the kitchen. Hopefully.'],
 ['Did you finish your report?','Report? I thought you were writing it.'],
 ['Why does Gogo need a hundred floors?','Ask him yourself. I dare you.'],
 ['My radio keeps crackling.','Mine too. Must be the lion jamming us.'],
 ['Shift change in ten.','Then stay alert for ten more.']
];
// Radio traffic: [caller, reply]. The caller transmits, every other patrol radio hears it.
export const RADIO_CHECKS=[
 ['{you}, this is {me}. Radio check, over.','{me}, {you}. Loud and clear, over.'],
 ['{me} to {you}. Status report, over.','{you} here. All quiet in the {room}, over.'],
 ['{you}, {me}. What is your position? Over.','{me}, we are sweeping the {room}. Over.'],
 ['{me} to all units. Stay alert on floor {floor}. Over.','{you} copies. Eyes open. Over.'],
 ['{you}, {me}. Anything on your end? Over.','Negative, {me}. Just dust bunnies. Over.'],
 ['{me} calling {you}. Swap patrol routes at the next door, over.','Copy {me}. Moving now, out.'],
 ['{you}, {me}. Did command send backup? Over.','Negative. We are on our own up here, over.'],
 ['{me} to {you}. Heard noises near the {room}. Can you confirm? Over.','{me}, nothing on our side. Will check it out, over.'],
 ['All units, {me}. Gogo wants this floor locked down. Over.','{you} copies. Nobody gets past us, over.'],
 ['{you}, {me}. Coffee run after this sweep? Over.','Focus, {me}. Radio discipline. Out.']
];
export const RADIO_CONTACT=['{me} to all units! Contact in the {room}! Lion spotted, over!','All units, all units! Intruder in the {room}! Converge, over!','{me} here! Engaging the lion near the {room}! Need backup!'];
export const RADIO_ACK=['{me} copies! Moving to the {room}!','{me} en route! Hold him there!','Copy that, {me} is coming!','{me} responding. Thirty seconds out!'];
export const RADIO_MISSING=['{you}, respond! {you}, come in!','{you} is not answering. Something is wrong, over.','We lost contact with {you}. Check the {room}!'];
export const RADIO_LOST=['{me} to all units. Lost the intruder. Resume patrol, over.','Lion has gone dark. All units, sweep your sectors, over.'];
export const RADIO_FIRE=['{me} to all units. Fire reported near the {room}, over!','We have a fire on floor {floor}! Somebody find an extinguisher!'];
export function fill(t,v){return t.replace(/\{(\w+)\}/g,(_,k)=>v[k]??'');}
// Picks lines without repeating the most recent few from each bank.
export class LinePicker{constructor(rand=Math.random){this.rand=rand;this.recent=new Map();}
 pick(key,list){const recent=this.recent.get(key)||[],options=list.filter((_,i)=>!recent.includes(i)),pool=options.length?options:list,item=pool[Math.floor(this.rand()*pool.length)],index=list.indexOf(item);recent.push(index);while(recent.length>Math.min(4,list.length-1))recent.shift();this.recent.set(key,recent);return item;}}
// Clip names for lines that have a recorded voice.
export const CLIP_FOR={'Contact! Lion spotted! Move up!':'contact','Check those rooms. Stay together.':'search','Cover me! Moving to flank!':'flank','Oof! I am hit!':'hit','Aah! Bear down!':'down','Copy that. Searching the next room.':'answer'};
