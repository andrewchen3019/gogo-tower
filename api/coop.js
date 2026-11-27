// Co-op rooms need the D1-compatible database the Cloudflare Worker and local server provide.
// Vercel has no such binding, so report that clearly instead of crashing; solo play is unaffected.
const unavailable=()=>Response.json({error:'Co-op is not available on this deployment. Solo play works; run npm run dev locally for co-op.'},{status:503,headers:{'Cache-Control':'no-store'}});
export function GET(){return unavailable();}
export function POST(){return unavailable();}
