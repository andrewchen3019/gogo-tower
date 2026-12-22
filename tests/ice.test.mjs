import test from 'node:test';
import assert from 'node:assert/strict';
import {GET} from '../api/ice.js';
test('relay endpoint is optional, forwards TURN servers and never exposes the API token',async t=>{
 const realFetch=globalThis.fetch,env={...process.env};t.after(()=>{globalThis.fetch=realFetch;process.env=env;});
 delete process.env.TURN_KEY_ID;delete process.env.TURN_KEY_API_TOKEN;
 assert.deepEqual(await(await GET()).json(),{iceServers:[]});
 process.env.TURN_KEY_ID='key';process.env.TURN_KEY_API_TOKEN='secret-token';
 const turn={urls:['turn:relay.test:3478'],username:'u',credential:'c'};
 globalThis.fetch=async(url,o)=>{assert.match(url,/keys\/key\//);assert.equal(o.headers.Authorization,'Bearer secret-token');return Response.json({iceServers:[turn]},{status:201});};
 const text=await(await GET()).text();assert.deepEqual(JSON.parse(text),{iceServers:[turn]});assert.ok(!text.includes('secret-token'));
 t.mock.method(console,'error',()=>{});globalThis.fetch=async()=>new Response('no',{status:500});assert.equal((await GET()).status,502);
});
