// Disposable loopback-only demo. No production data, credentials or email delivery.
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http');
if(process.env.NODE_ENV==='production')throw Error('Local tests only');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'autopjesa-login-'));
const source=path.resolve(__dirname,'..');
for(const file of fs.readdirSync(source)){
  if(file==='assets'||file==='css2'||file.startsWith('photo-')||/^[\w.-]+\.(js|html|css|svg|webmanifest|png)$/.test(file)){
    fs.cpSync(path.join(source,file),path.join(root,file),{recursive:true});
  }
}
fs.mkdirSync(path.join(root,'data'),{mode:0o700});
const host='127.0.0.1',port=8891;
const base='http://'+host+':'+port;
process.env={NODE_ENV:'test',HOST:host,PORT:String(port),RESEND_API_KEY:'local-test',AUTOPJESA_MAIL_FROM:'test@example.test'};
const localFetch=global.fetch;
let message='';
global.fetch=async(url,options)=>{
  if(String(url).startsWith(base+'/'))return localFetch(url,options);
  if(url!=='https://api.resend.com/emails')throw Error('No external delivery');
  const data=JSON.parse(options.body);
  message=data.subject+'\n\n'+data.text;
  return Response.json({id:'local'});
};
const inbox=http.createServer((req,res)=>{
  if(req.headers.host!==host+':8892'||req.url!=='/'){res.writeHead(404);return res.end()}
  res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  res.end('AUTOPJESA.NET — Vetëm për test lokal\n\n'+(message||'Nuk ka mesazhe. Hyr në llogarinë e provës dhe rifresko faqen.'));
});
inbox.listen(8892,host,async()=>{
  const listen=http.Server.prototype.listen;
  let app;
  http.Server.prototype.listen=function(...args){app=this;return listen.apply(this,args)};
  try{require(path.join(root,'server.js'))}finally{http.Server.prototype.listen=listen}
  if(!app.listening)await require('node:events').once(app,'listening');
  const data={name:'Test Lokal',phone:'00000000',email:'prova@example.test',password:'Prova-2FA-2026'};
  const call=(route,method,payload,cookie='')=>fetch(base+'/api/auth/'+route,{method,headers:{'content-type':'application/json',cookie},body:JSON.stringify(payload)});
  const registration=await call('register','POST',data);
  if(registration.status!==201||message)throw Error('Unexpected registration result');
  const cookie=registration.headers.get('set-cookie').split(';')[0];
  await call('logout','POST',{},cookie);
  console.log('Ready: '+base+'/#kycje | http://127.0.0.1:8892/');
});
