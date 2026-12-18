import {randomUUID} from 'node:crypto';
import {ApiError,body,cors,failure,json,publicOrigin,query,rate,validateLead} from '../../server/core.mjs';
// A failed notification must never undo a saved request.
async function notifyAdmin(id){
  try{
    const response=await fetch('https://rendercreates.com/',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(4000),
      headers:{'Content-Type':'application/x-www-form-urlencoded'},
      body:new URLSearchParams({
        'form-name':'render-callback-alert',
        dashboard:'https://rendercreates.com/admin/',
        reference:id
      })
    });
    if(!response.ok)console.error('Callback alert declined',response.status);
  }catch{
    console.error('Callback alert unavailable');
  }
}
export default async function handler(req,context){
  let origin;
  try{
    origin=publicOrigin(req);
    if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{...cors(origin),'Cache-Control':'no-store'}});
    if(req.method!=='POST')throw new ApiError(405,'method_not_allowed');
    const input=await body(req);
    if(typeof input.website==='string'&&input.website.trim())return json({ok:true},202,cors(origin));
    const lead=validateLead(input);
    await rate(context,'callback',5,600);
    const [created]=await query('INSERT INTO render_leads(id,request_key,name,company,phone,email,contact_method,services,brief,language) VALUES($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10) ON CONFLICT(request_key) DO NOTHING RETURNING id',[randomUUID(),lead.requestKey,lead.name,lead.company,lead.phone,lead.email,lead.contactMethod,JSON.stringify(lead.services),lead.brief,lead.language]);
    if(created && ['https://rendercreates.com','https://www.rendercreates.com','https://render-studio-creates.netlify.app'].includes(new URL(req.url).origin)){
      await notifyAdmin(created.id);
    }
    return json({ok:true},201,cors(origin));
  }catch(error){return failure(error,cors(origin));}
}
export const config={path:'/api/callback'};
