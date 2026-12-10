import { finishAccountDeletion, generatePlan, prepareAccountDeletion, roomCommand, roomWriterUid } from './rooms.mjs';

const tokenEndpoint = 'https://oauth2.googleapis.com/token';
const firebaseAudience = 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit';
const encoder = new TextEncoder();
const credentialsCache = new WeakMap();

function base64Url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}

function keyFromPem(pem) {
  const bytes = Uint8Array.from(atob(pem.replace(/-----[^-]+-----|\s/g,'')),character=>character.charCodeAt(0));
  return crypto.subtle.importKey('pkcs8',bytes,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
}

async function sign(key, claims) {
  const header = base64Url(encoder.encode(JSON.stringify({alg:'RS256',typ:'JWT'})));
  const body = base64Url(encoder.encode(JSON.stringify(claims)));
  const input = header+'.'+body;
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,encoder.encode(input));
  return input+'.'+base64Url(new Uint8Array(signature));
}

function credentials(env) {
  let cached = credentialsCache.get(env);
  if (!cached) {
    const service = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
    if (service.project_id !== env.FIREBASE_PROJECT_ID || !service.client_email || !service.private_key) {
      throw new Error('Firebase service account project mismatch');
    }
    cached = { email:service.client_email,key:keyFromPem(service.private_key) };
    credentialsCache.set(env,cached);
  }
  return cached;
}

async function accessToken(service) {
  const iat = Math.floor(Date.now()/1000);
  if (service.access && service.expires>iat+60) return service.access;
  const assertion = await sign(await service.key,{
    iss:service.email,scope:'https://www.googleapis.com/auth/datastore',aud:tokenEndpoint,iat,exp:iat+3600
  });
  const response = await fetch(tokenEndpoint,{method:'POST',body:new URLSearchParams({
    grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion
  })});
  if (!response.ok) throw new Error('Google service authentication failed');
  const result = await response.json();
  service.access = result.access_token;
  service.expires = iat+Number(result.expires_in);
  return service.access;
}

const authUrl = (method,env) => 'https://identitytoolkit.googleapis.com/v1/accounts:'+method+'?key='+encodeURIComponent(env.FIREBASE_WEB_API_KEY);
const jsonRequest = (method,body,token) => ({
  method,headers:{'Content-Type':'application/json',...(token ? {Authorization:'Bearer '+token} : {})},body:JSON.stringify(body)
});

async function customToken(service, uid, claims) {
  const iat = Math.floor(Date.now()/1000);
  return sign(await service.key,{iss:service.email,sub:service.email,aud:firebaseAudience,iat,exp:iat+300,uid,...(claims ? {claims} : {})});
}

async function roomWriteToken(env, service) {
  const now = Date.now();
  if (service.roomToken && service.roomTokenExpires>now+60000) return service.roomToken;
  const token = await customToken(service,roomWriterUid,{teamBalanceRoomWriter:true});
  const response = await fetch(authUrl('signInWithCustomToken',env),jsonRequest('POST',{token,returnSecureToken:true}));
  if (!response.ok) throw new Error('Room writer authentication failed');
  const result = await response.json();
  if (!result.idToken) throw new Error('Missing room writer token');
  service.roomToken = result.idToken;
  service.roomTokenExpires = now+Number(result.expiresIn)*1000;
  return service.roomToken;
}

async function handleRoom(request, input, env, respond) {
  const idToken = request.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9._-]+)$/)?.[1];
  if (!idToken || idToken.length>12000) return respond(401,{error:'로그인한 뒤 다시 시도해 주세요.'});
  const lookup = await fetch(authUrl('lookup',env),jsonRequest('POST',{idToken}));
  if (!lookup.ok) return respond(lookup.status>=500 ? 503 : 401,{error:'로그인 상태를 확인할 수 없어요. 다시 로그인해 주세요.'});
  const user = (await lookup.json()).users?.[0];
  if (!user || user.disabled || !/^[A-Za-z0-9_-]{1,128}$/.test(user.localId ?? '') || user.localId===roomWriterUid) {
    return respond(401,{error:'로그인한 뒤 다시 시도해 주세요.'});
  }
  if (!(await env.ROOM_LIMIT.limit({key:user.localId})).success) return respond(429,{error:'변경 요청이 많아요. 잠시 후 다시 시도해 주세요.'});
  const service = credentials(env);
  const root = 'projects/'+encodeURIComponent(env.FIREBASE_PROJECT_ID)+'/databases/(default)/documents';
  const endpoint = 'https://firestore.googleapis.com/v1/'+root;
  const database = {
    root,
    async read(path) {
      const response = await fetch(endpoint+'/'+path,{headers:{Authorization:'Bearer '+await accessToken(service)}});
      if (response.status===404) return null;
      if (!response.ok) throw new Error('Room or profile read failed');
      return response.json();
    },
    async profiles(ids) {
      if (!ids.length) return [];
      const response = await fetch(endpoint+':batchGet',jsonRequest('POST',{
        documents:ids.map(id=>root+'/accounts/'+id),mask:{fieldPaths:['displayName','avatar']}
      },await accessToken(service)));
      if (!response.ok) throw new Error('Member profiles could not be read');
      return (await response.json()).flatMap(row=>row.found ? [row.found] : []);
    },
    async list(path,limit) {
      const response = await fetch(endpoint+'/'+path+'?pageSize='+limit,{headers:{Authorization:'Bearer '+await accessToken(service)}});
      if (!response.ok) throw new Error('Room links could not be listed');
      return (await response.json()).documents ?? [];
    },
    async commit(writes) {
      const response = await fetch(endpoint+':commit',jsonRequest('POST',{writes},await roomWriteToken(env,service)));
      if (response.ok) return true;
      const result = await response.json().catch(()=>({}));
      if (['ABORTED','FAILED_PRECONDITION','ALREADY_EXISTS'].includes(result.error?.status)) return false;
      throw new Error('Room write failed');
    }
  };
  if (input?.action==='deleteAccount') {
    const body = idToken.split('.')[1]?.replaceAll('-','+').replaceAll('_','/');
    const issued = JSON.parse(atob(body)).auth_time;
    if (!Number.isFinite(issued) || Math.abs(Math.floor(Date.now()/1000)-issued)>300) {
      return respond(401,{error:'비밀번호를 다시 확인한 뒤 탈퇴해 주세요.'});
    }
    if (!await prepareAccountDeletion(user.localId,database)) return respond(200,{done:false});
    const deleted = await fetch(authUrl('delete',env),jsonRequest('POST',{idToken}));
    if (!deleted.ok) return respond(503,{error:'계정 탈퇴를 완료하지 못했어요. 잠시 후 같은 화면에서 다시 시도해 주세요.'});
    for (let attempt=0;attempt<3;attempt++) {
      try {
        if (await finishAccountDeletion(user.localId,database)) return respond(200,{done:true});
      } catch {
        if (attempt===2) console.error('Account profile cleanup failed after Firebase Auth deletion',user.localId);
      }
    }
    return respond(503,{error:'로그인 계정은 삭제됐지만 프로필 정리가 남았어요.'});
  }
  const result = input?.action==='generate'
    ? await generatePlan(input,user.localId,user.emailVerified===true,database,env.GEMINI_API_KEY,env.GEMINI_MODEL)
    : await roomCommand(input,user.localId,user.emailVerified===true,database);
  const {status,...body} = result;
  return respond(status,body);
}

function equality(fieldPath, stringValue) {
  return {fieldFilter:{field:{fieldPath},op:'EQUAL',value:{stringValue}}};
}

async function accountFor(input, env, service) {
  const project = encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const response = await fetch(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents:runQuery`,{
    method:'POST',
    headers:{Authorization:'Bearer '+await accessToken(service),'Content-Type':'application/json'},
    body:JSON.stringify({structuredQuery:{
      select:{fields:[{fieldPath:'id'},{fieldPath:'email'}]},
      from:[{collectionId:'accounts'}],
      where:{compositeFilter:{op:'AND',filters:[equality('school',input.school),equality('schoolId',input.schoolId),equality('role',input.role)]}},
      limit:2
    }})
  });
  if (!response.ok) throw new Error('Account query failed');
  const documents = (await response.json()).filter(row=>row.document).map(row=>row.document.fields);
  if (documents.length!==1) return null;
  const {id,email} = documents[0];
  return id?.stringValue && email?.stringValue ? {uid:id.stringValue,email:email.stringValue} : null;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const headers = {'Cache-Control':'no-store',Vary:'Origin'};
    const respond = (status,body)=>Response.json(body,{status,headers});
    if (!origin || !env.ALLOWED_ORIGINS?.split(',').map(value=>value.trim()).includes(origin)) {
      return respond(403,{error:'request_denied'});
    }
    Object.assign(headers,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization'});
    const path = new URL(request.url).pathname;
    if (path!=='/school-login' && path!=='/workspace') return respond(404,{error:'not_found'});
    const workspace = path==='/workspace';
    if (request.method==='OPTIONS') return new Response(null,{status:204,headers});
    if (request.method!=='POST') return respond(405,{error:'method_not_allowed'});

    try {
      const address = request.headers.get('CF-Connecting-IP') || 'unknown';
      if (!workspace && !(await env.LOGIN_LIMIT.limit({key:address})).success) return respond(429,{error:'too_many_requests'});
      const limit = workspace ? 2464000 : 12000;
      if (Number(request.headers.get('Content-Length'))>limit) return respond(400,{error:'invalid_request'});
      const raw = await request.text();
      if (raw.length>limit) return respond(400,{error:'invalid_request'});
      let input;
      try { input = JSON.parse(raw); } catch { return respond(400,{error:'invalid_request'}); }
      if (workspace) {
        if (!['uploadFile','submitTask','task'].includes(input?.action) && raw.length>96000) return respond(400,{error:'invalid_request'});
        return await handleRoom(request,input,env,respond);
      }
      const school = typeof input?.school==='string' ? input.school.trim() : '';
      const schoolId = typeof input?.schoolId==='string' ? input.schoolId.trim() : '';
      const {role,password} = input ?? {};
      if (!school || school.length>80 || !/^[A-Za-z0-9-]{3,32}$/.test(schoolId) ||
          !['student','professor'].includes(role) || typeof password!=='string' || password.length<6 || password.length>4096) {
        return respond(400,{error:'invalid_request'});
      }
      const service = credentials(env);
      const account = await accountFor({school,schoolId,role},env,service);
      if (!account) return respond(401,{error:'invalid_credentials'});
      const identity = await fetch(authUrl('signInWithPassword',env),jsonRequest('POST',{email:account.email,password,returnSecureToken:true}));
      if (!identity.ok) {
        const code = (await identity.json()).error?.message;
        if (identity.status===429 || code==='TOO_MANY_ATTEMPTS_TRY_LATER') return respond(429,{error:'too_many_requests'});
        return respond(401,{error:'invalid_credentials'});
      }
      if ((await identity.json()).localId!==account.uid) return respond(401,{error:'invalid_credentials'});
      const token = await customToken(service,account.uid);
      return respond(200,{token});
    } catch {
      return respond(503,{error:workspace ? '작업실에 저장하지 못했어요. 잠시 후 다시 시도해 주세요.' : 'service_unavailable'});
    }
  }
};

