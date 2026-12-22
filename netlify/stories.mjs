import {randomUUID} from 'node:crypto';
import images from '../image-api.js';
import rewards from '../rewards-api.js';

// Keep photos out of the feed response and store at most five active entries per account.
export async function storyRoute({route,store,user,body,url,reply,fail}) {
  const now = Date.now();
  const read = key => store.get(key,{type:'json'});
  if (route === 'GET /api/story-photo') {
    const id = url.searchParams.get('id');
    const photo = /^[a-f0-9-]{36}$/.test(id) && await read('story-images/'+id);
    if (!photo || photo.expiresAt <= now) return fail(404,'expired');
    const [header,content] = photo.src.split(',');
    return new Response(Buffer.from(content,'base64'),{headers:{
      'Content-Type':header.slice(5,-7),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'
    }});
  }
  if (route === 'GET /api/stories') {
    const {blobs} = await store.list({prefix:'stories/'});
    const groups = await Promise.all(blobs.map(async ({key})=>{
      const owner = key.slice('stories/'.length);
      const live = ((await read(key)) || []).filter(s=>s.expiresAt > now);
      if (!live.length) return [];
      const boostUntil = (await read('rewards/'+owner))?.boostUntil || 0;
      return live.map(s=>({...s,boostUntil,own:owner===user?.id,photo:'/api/story-photo?id='+s.id}));
    }));
    return reply(200,{stories:rewards.rankStories(groups.flat(),now)});
  }
  if (!user) return fail(401,'Hyr në llogari.');
  const key = 'stories/'+user.id;
  const old = await store.getWithMetadata(key,{type:'json'});
  const live = (old?.data || []).filter(s=>s.expiresAt > now);
  const removed = (old?.data || []).filter(s=>s.expiresAt <= now);
  const adding = route === 'POST /api/stories';
  let id;
  if (adding) {
    if (body.highlight) return fail(403,'Highlight kërkon pako aktive.');
    if (live.length >= 5) return fail(429,'Mund të kesh deri në 5 story aktive.');
    const src = images.validatedImageData(body.photo);
    if (!src) return fail(400,'Fotoja duhet të jetë JPG, PNG ose WebP deri në 1.5 MB.');
    id = randomUUID();
    const expiresAt = now+86400000;
    await store.setJSON('story-images/'+id,{src,expiresAt});
    live.push({id,created:now,expiresAt,seller:user.businessName || user.name,
      caption:String(body.caption || '').trim().slice(0,300),highlight:false});
  } else {
    const i = live.findIndex(s=>s.id===body.id);
    if (i<0) return fail(404,'Story nuk u gjet.');
    removed.push(...live.splice(i,1));
  }
  const saved = await store.setJSON(key,live,old?{onlyIfMatch:old.etag}:{onlyIfNew:true});
  if (!saved.modified) {
    if (adding) await store.delete('story-images/'+id);
    return fail(409,'Provo përsëri.');
  }
  await Promise.all(removed.map(s=>store.delete('story-images/'+s.id)));
  return adding ? reply(201,{id}) : reply(200,{deleted:true});
}
