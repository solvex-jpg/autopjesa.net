import handles from '../usernames-api.js';
import images from '../image-api.js';

// Reserve the readable address atomically, without rewriting private account records.
export async function usernameFor(store,key,account) {
  const index = 'handles/'+account.id;
  const prior = await store.get(index,{type:'json'});
  if (prior) return prior;
  for (let n=1;n<=100;n++) {
    const username = n===100 ? 'user-'+account.id : handles.candidate(account,n);
    const path = 'public-names/'+username;
    const result = await store.setJSON(path,{key,id:account.id},{onlyIfNew:true});
    if (!result.modified && (await store.get(path,{type:'json'}))?.id!==account.id) continue;
    await store.setJSON(index,username,{onlyIfNew:true});
    return store.get(index,{type:'json'});
  }
  throw Error('Username unavailable');
}

export async function profile(store,username) {
  if (!handles.valid(username)) return null;
  const read = key=>store.get(key,{type:'json'});
  const lookup = 'public-names/'+username;
  let owner = await read(lookup);
  // Give accounts that predate public profiles an address even before their next login.
  if (!owner && !await read('migration/public-names-v1')) {
    const {blobs} = await store.list({prefix:'users/'});
    for (const {key} of blobs) {
      const user = await read(key);
      if (user) await usernameFor(store,key,user);
    }
    await store.setJSON('migration/public-names-v1',true);
    owner = await read(lookup);
  }
  if (!owner) return null;
  const user = await read(owner.key);
  if (user?.id!==owner.id || await read('handles/'+owner.id)!==username) return null;
  return {username,name:user.businessName || user.name.trim().split(/\s+/)[0],
    logo:images.validatedImageData(user.businessLogo || user.profilePhoto) || '',bio:'',items:[]};
}
