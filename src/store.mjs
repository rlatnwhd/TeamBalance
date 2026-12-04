import { firebaseConfig } from './firebase-config.mjs';
import { schoolLoginOrigin } from './school-login-config.mjs';
import { passwordChecks, SignupEmailError } from './registration.mjs';
import { canPlan, makeRoom, newClassInvite, normalizeCode, prepareSharedFiles, removeRoomMember, roomView, taskFileIds, updateRoom, validateTasks } from '../functions/domain.mjs';

const demoUsers = {
  professor:{id:'demo-prof',name:'김교수',role:'professor'},
  student:{id:'demo-min',name:'김민지',role:'student'}
};
const demoKey = 'teambalance:workspace:v1';
const sessionKey = 'teambalance:session:v1';
const demoCode = 'TBWORK2626';
const demoProfilesKey = 'teambalance:profiles:v1';
const chatKey = 'teambalance:chat:';

function chatPath(uid,{code,team,peer,faculty},collection='messages') {
  const base = ['rooms',code,'teams',team];
  if (faculty) return [...base,collection==='reads' ? 'facultyReads' : 'facultyMessages'];
  if (!peer) return [...base,collection];
  const [first,second] = [uid,peer].sort();
  return [...base,'direct',first,'peers',second,collection];
}

function seed() {
  const room = makeRoom(demoUsers.professor, {
    title:'메타버스 콘텐츠 프로젝트', mode:'manual', count:3, deadline:'2026-12-18',
    assignment:'지역 문화 공간을 소개하는 인터랙티브 콘텐츠를 제작하세요. 대상 공간 조사, 기획안, 동작하는 프로토타입과 시연 발표를 포함하세요. 기획안에는 주요 사용자와 이용 흐름을 정리하고, 발표에서는 팀원별 담당 업무를 설명하세요.'
  }, demoCode);
  const names = ['김민지','이준호','박서연','최현우','정하은','김도윤','윤서진','오지우'];
  room.members = names.map((name, i) => ({
    name, id:i === 0 ? 'demo-min' : 'member-' + i, team:'t' + (i < 3 ? 1 : i < 6 ? 2 : 3), hours:6 + i % 3, skills:['기획','개발','디자인'][i % 3]
  }));
  const rows = [
    [['레퍼런스 조사','완료'],['사용자 여정 정리','완료'],['프로토타입 화면 제작','진행 중'],['데모 발표 자료 작성','할 일']],
    [['지역 문화 공간 리서치','완료'],['콘텐츠 흐름 구성','진행 중'],['인터랙션 구현','진행 중'],['사용성 점검','할 일']],
    [['핵심 콘셉트 정리','완료'],['와이어프레임 제작','완료'],['콘텐츠 장면 배치','완료'],['시연 리허설','진행 중']]
  ];
  room.teams.forEach((team,i) => {
    const members = room.members.filter(m => m.team === team.id);
    team.tasks = rows[i].map(([title,status], j) => ({
      id:team.id+'-'+j,title,status,assignee:members[j % members.length].id,hours:2+j,
      details:'팀 회의에서 결과물을 함께 검토합니다.', reason:'', due:room.deadline
    }));
  });
  return {[room.code]:room};
}

function localStore() {
  const saved = sessionStorage.getItem(sessionKey);
  let user = saved === null ? null : JSON.parse(saved);
  let observer;
  const profiles = () => JSON.parse(localStorage.getItem(demoProfilesKey) ?? '{}');
  function rooms() {
    const stored = localStorage.getItem(demoKey);
    if (stored) return JSON.parse(stored);
    const initial = seed();
    localStorage.setItem(demoKey, JSON.stringify(initial));
    return initial;
  }
  function emit() {
    observer?.(user, user ? Object.values(rooms()).map(room => roomView(room,user.id)).filter(Boolean) : []);
  }
  function demoChatKey(channel) {
    const room = user && rooms()[channel.code];
    const view = room && roomView(room,user.id);
    const facultyTeacher = channel.faculty && view?.teacher && view.teams.some(team=>team.id===channel.team);
    if (!facultyTeacher && (!view?.self || view.self.team!==channel.team || (channel.faculty && view.type!=='class') ||
      (channel.peer && !view.members.some(member=>member.id===channel.peer && member.id!==user.id)))) {
      throw new Error('이 대화에 접근할 수 없어요.');
    }
    return chatKey+chatPath(user.id,channel).join('/');
  }
  window.addEventListener('storage', event => { if (event.key === demoKey) emit(); });
  return {
    demo:true,
    watchChatReads(channel,listener) {
      demoChatKey(channel);
      listener({});
      return ()=>{};
    },
    async markChatRead() {},
    watchChat(channel,listener) {
      const key = demoChatKey(channel);
      const read = ()=>listener(JSON.parse(localStorage.getItem(key) ?? '[]'));
      const storage = event=>{if (event.key===key) read();};
      window.addEventListener('storage',storage);
      read();
      return ()=>window.removeEventListener('storage',storage);
    },
    async sendChat(channel,text) {
      const key = demoChatKey(channel);
      const messages = JSON.parse(localStorage.getItem(key) ?? '[]');
      messages.push({id:crypto.randomUUID(),sender:user.id,text,createdAt:Date.now()});
      localStorage.setItem(key,JSON.stringify(messages.slice(-50)));
      window.dispatchEvent(new StorageEvent('storage',{key}));
    },
    watch(listener) { observer = listener; emit(); return () => { observer = undefined; }; },
    async login(data) {
      if (data.method === 'school') throw new Error('실제 학번 로그인은 Firebase와 학번 로그인 서버 연결 후 사용할 수 있어요.');
      if (data.method !== 'demo') throw new Error('실제 가입과 로그인은 Firebase 프로젝트 연결 후 사용할 수 있어요.');
      const demo = demoUsers[data.role];
      user = {...demo,...profiles()[demo.id]};
      sessionStorage.setItem(sessionKey, JSON.stringify(user));
      emit();
    },
    async logout() { user = null; sessionStorage.setItem(sessionKey,'null'); emit(); },
    async updateProfile(data) {
      if (!user) throw new Error('로그인이 필요해요.');
      localStorage.setItem(demoProfilesKey,JSON.stringify({...profiles(),[user.id]:data}));
      user = {...user,...data};
      sessionStorage.setItem(sessionKey,JSON.stringify(user));
      emit();
    },
    async deleteAccount() {
      if (!user) throw new Error('로그인이 필요해요.');
      const all = rooms();
      for (const [code,room] of Object.entries(all)) {
        if ((room.owner===user.id || room.members.some(member=>member.id===user.id)) && !removeRoomMember(room,user.id)) delete all[code];
      }
      const remainingProfiles = profiles();
      delete remainingProfiles[user.id];
      localStorage.setItem(demoProfilesKey,JSON.stringify(remainingProfiles));
      localStorage.setItem(demoKey,JSON.stringify(all));
      user = null;
      sessionStorage.setItem(sessionKey,'null');
      emit();
    },
    async command(action, data) {
      if (!user) throw new Error('로그인이 필요해요.');
      const all = rooms();
      const code = normalizeCode(data.code);
      if (action === 'create') {
        const room = makeRoom(user,data);
        if (room.type==='class') room.invite = newClassInvite();
        all[room.code] = room;
        localStorage.setItem(demoKey, JSON.stringify(all));
        emit();
        return {code:room.code};
      }
      const room = action==='join' ? Object.values(all).find(room=>room.type==='class' ? room.invite===code : room.code===code) : all[code];
      if (!room) throw new Error('이 코드로 참여할 수 있는 방을 찾지 못했어요.');
      if (action === 'memberProfiles' || action === 'downloadFile') {
        const view = roomView(room,user.id);
        if (!view) throw new Error('이 방에 접근할 수 없어요.');
        if (action === 'memberProfiles') {
          const records = profiles();
          return {code,instructorId:view.instructorId,profiles:Object.fromEntries(view.members.map(member=>[member.id,records[member.id] ?? {}]))};
        }
        const team = view.teams.find(team=>team.id===data.team);
        const file = team?.files?.find(entry=>entry.id===data.file) ??
          team?.tasks.flatMap(task=>task.files ?? []).find(entry=>entry.id===data.file);
        if (!file) throw new Error('파일을 찾을 수 없어요.');
        return {code,content:room.fileContents?.[file.id]};
      }
      const uploads = action==='uploadFile' ? prepareSharedFiles([data]) : action==='submitTask' || action==='task' ? prepareSharedFiles(data.attachments ?? []) : [];
      if (action==='uploadFile') data = {...data,...uploads[0]};
      if (action==='submitTask' || action==='task') data = {...data,attachments:uploads};
      const previousFiles = action==='deleteTask' || action==='removeTaskFile' ? taskFileIds(room) : undefined;
      if (action === 'issueInvite') {
        if (room.type!=='class' || room.owner!==user.id) throw new Error('수업을 만든 교수만 초대 코드를 발급할 수 있어요.');
        room.invite ??= newClassInvite();
      } else if (action === 'generate') {
        const team = room.teams.find(t => t.id === data.team);
        if (!team || !canPlan(room,user.id,team.id)) throw new Error('분담안을 생성할 권한이 없어요.');
        if (team.draft) throw new Error('기존 분담안을 먼저 검토하세요.');
        const members = room.members.filter(m => m.team === team.id);
        if (!members.length) throw new Error('먼저 이 팀에 팀원을 배정하세요.');
        const parts = room.assignment.split(/[\n。.!?]+/).map(line=>line.trim()).filter(Boolean).slice(0,8);
        const loads = new Map(members.map(member=>[member.id,0]));
        team.draft = validateTasks(parts.map((part,i)=>{
          const member = [...members].sort((a,b)=>loads.get(a.id)/a.hours-loads.get(b.id)/b.hours)[0];
          const hours = 2 + i % 2;
          loads.set(member.id, loads.get(member.id)+hours);
          return {title:part.slice(0,55),details:part,assignee:member.id,hours,reason:'체험용 가용 시간 기준 배정'};
        }),room,team.id);
      } else updateRoom(room,user,action,data);
      for (const file of uploads) (room.fileContents ??= {})[file.file] = file.content;
      if (action === 'removeFile' && room.fileContents) delete room.fileContents[data.file];
      if (previousFiles && room.fileContents) {
        for (const file of taskFileIds(room)) previousFiles.delete(file);
        for (const file of previousFiles) delete room.fileContents[file];
      }
      localStorage.setItem(demoKey, JSON.stringify(all));
      emit();
      return {code:room.code};
    }
  };
}

async function firebaseStore() {
  const base = 'https://www.gstatic.com/firebasejs/11.10.0/';
  const [app, auth, fs, fn] = await Promise.all(['app','auth','firestore','functions'].map(name=>import(/* @vite-ignore */ base+'firebase-'+name+'.js')));
  const instance = app.initializeApp(firebaseConfig);
  const identity = auth.getAuth(instance);
  const db = fs.getFirestore(instance);
  const functions = fn.getFunctions(instance,'asia-northeast3');
  const command = fn.httpsCallable(functions,'workspace');
  const generate = fn.httpsCallable(functions,'generatePlan',{timeout:65000});
  let profile, observer, stop, accountRequest, ready = false, signingIn = false, projects = [];

  function subscribe() {
    stop?.();
    projects = [];
    if (!profile) { observer?.(null, []); return; }
    observer?.(profile, []);
    stop = fs.onSnapshot(fs.collection(db,'accounts',profile.id,'rooms'), snapshot => {
      projects = snapshot.docs.map(doc=>doc.data());
      observer?.(profile,projects);
    }, error=>observer?.(profile,[],'실시간 연결에 실패했어요. ' + error.code));
  }

  auth.onAuthStateChanged(identity, async current => {
    if (signingIn) return;
    const request = Symbol();
    accountRequest = request;
    try {
      const record = current ? (await fs.getDoc(fs.doc(db,'accounts',current.uid))).data() : null;
      if (accountRequest !== request) return;
      profile = record && (record.role === 'student' || current.emailVerified) ? record : null;
      ready = true;
      subscribe();
    } catch {
      if (accountRequest === request) observer?.(null,[],'계정 정보를 불러오지 못했어요.');
    }
  });
  return {
    demo:false,
    watchChat(channel,listener) {
      const uid = identity.currentUser?.uid;
      if (!uid) { listener([],'로그인한 뒤 채팅을 이용해 주세요.'); return ()=>{}; }
      const messages = fs.collection(db,...chatPath(uid,channel));
      return fs.onSnapshot(fs.query(messages,fs.orderBy('createdAt','desc'),fs.limit(50)),{includeMetadataChanges:true},snapshot=>{
        listener(snapshot.docs.map(doc=>{
          const {sender,text,createdAt} = doc.data({serverTimestamps:'estimate'});
          return {id:doc.id,sender,text,createdAt:Math.floor(createdAt?.toMillis() ?? Date.now()),pending:doc.metadata.hasPendingWrites};
        }).reverse());
      },()=>listener([],'채팅을 불러오지 못했어요. 팀 소속을 확인해 주세요.'));
    },
    watchChatReads(channel,listener) {
      const uid = identity.currentUser?.uid;
      if (!uid) return ()=>{};
      return fs.onSnapshot(fs.collection(db,...chatPath(uid,channel,'reads')),snapshot=>{
        listener(Object.fromEntries(snapshot.docs.map(doc=>[doc.id,doc.data().through.toMillis()])));
      },()=>listener({}));
    },
    async markChatRead(channel,through) {
      const uid = identity.currentUser?.uid;
      if (!uid) return;
      const reference = fs.doc(db,...chatPath(uid,channel,'reads'),uid);
      await fs.setDoc(reference,{through:fs.Timestamp.fromMillis(through)});
    },
    async sendChat(channel,text) {
      const uid = identity.currentUser?.uid;
      if (!uid) throw new Error('로그인한 뒤 채팅을 이용해 주세요.');
      await fs.addDoc(fs.collection(db,...chatPath(uid,channel)),{sender:uid,text,createdAt:fs.serverTimestamp()});
    },
    watch(listener) {
      observer = listener;
      if (ready) subscribe();
      return () => { observer = undefined; stop?.(); };
    },
    async login(data) {
      signingIn = true;
      accountRequest = Symbol();
      let authenticated = false;
      try {
        const email = data.email?.trim().toLowerCase();
        let registration;
        if (data.signup) {
          registration = {name:data.name?.trim(),school:data.school?.trim(),department:data.department?.trim(),schoolId:data.schoolId?.trim()};
          if (!registration.name || registration.name.length>32 || !registration.school || registration.school.length>80 ||
            !registration.department || registration.department.length>80 || !/^[A-Za-z0-9-]{3,32}$/.test(registration.schoolId || '') ||
            !email || !data.password || !passwordChecks(data.password).every(check=>check.passed)) {
            throw new Error('가입 정보와 비밀번호 조건을 확인하세요.');
          }
        }
        let credential;
        if (data.method==='school') {
          const token = await schoolLoginToken(data);
          credential = await auth.signInWithCustomToken(identity,token);
        } else if (data.signup) {
          try {
            credential = await auth.createUserWithEmailAndPassword(identity,email,data.password);
          } catch (error) {
            if (error.code !== 'auth/email-already-in-use') throw error;
            try {
              credential = await auth.signInWithEmailAndPassword(identity,email,data.password);
            } catch (retryError) {
              if (!['auth/invalid-credential','auth/wrong-password','auth/user-not-found'].includes(retryError.code)) throw retryError;
              throw new SignupEmailError('이미 사용 중인 이메일이에요. 기존 계정으로 로그인하세요.');
            }
          }
        } else {
          credential = await auth.signInWithEmailAndPassword(identity,email,data.password);
        }
        authenticated = true;
        const account = credential.user;
        const reference = fs.doc(db,'accounts',account.uid);
        let record = (await fs.getDoc(reference)).data();
        if (record && registration) throw new SignupEmailError('이미 가입한 이메일이에요. 로그인 화면에서 접속하세요.');
        if (!record) {
          if (!registration) throw new Error('가입 정보가 없어요. 아래 회원가입에서 계정 유형을 선택하세요.');
          if (data.role==='professor' && !account.emailVerified) {
            await auth.sendEmailVerification(account);
            throw new Error('인증 메일을 보냈어요. 이메일을 확인한 뒤 회원가입을 다시 진행하세요.');
          }
          if (data.role==='professor') await account.getIdToken(true);
          const profileData = {...registration,id:account.uid,role:data.role,email:account.email};
          record = await fs.runTransaction(db,async transaction=>{
            if ((await transaction.get(reference)).exists()) throw new SignupEmailError('이미 가입한 이메일이에요. 로그인 화면에서 접속하세요.');
            transaction.set(reference,profileData);
            return profileData;
          });
        }
        if (record.role !== data.role) throw new Error('가입할 때 선택한 계정 유형으로 로그인하세요.');
        if (record.role === 'professor' && !credential.user.emailVerified) {
          throw new Error('이메일 인증 후 다시 로그인하세요.');
        }
        profile = record;
        subscribe();
      } catch (error) {
        if (authenticated) {
          await auth.signOut(identity);
          profile = null;
          subscribe();
        }
        const messages = {
          'auth/invalid-credential':'이메일과 비밀번호를 확인하세요.',
          'auth/email-already-in-use':'이미 가입한 이메일이에요. 로그인으로 전환하세요.',
          'auth/weak-password':'비밀번호를 6자 이상 입력하세요.',
          'auth/too-many-requests':'인증 요청이 많아요. 잠시 후 다시 시도하세요.',
          'auth/unauthorized-domain':'이 주소가 Firebase의 승인된 도메인에 등록되어 있어야 해요.',
          'auth/operation-not-allowed':'Firebase에서 이 로그인 제공자를 활성화하세요.',
          'permission-denied':data.role==='professor'
            ? '교수 계정 등록에 실패했어요. 이메일 인증을 마친 뒤 다시 시도해 주세요.'
            : 'Firestore 가입 규칙이 배포되었는지 확인하세요.'
        };
        throw messages[error.code] ? new Error(messages[error.code]) : error;
      } finally {
        signingIn = false;
      }
    },
    logout:()=>auth.signOut(identity),
    async updateProfile(data) {
      const uid = identity.currentUser?.uid;
      if (!uid || profile?.id!==uid) throw new Error('로그인이 필요해요.');
      await fs.updateDoc(fs.doc(db,'accounts',uid),data);
      if (profile?.id===uid) {
        profile = {...profile,...data};
        observer?.(profile,projects);
      }
    },
    async deleteAccount(password) {
      const current = identity.currentUser;
      if (!current?.email || !schoolLoginOrigin) throw new Error('계정에 연결할 수 없어요. 다시 로그인해 주세요.');
      try {
        await auth.reauthenticateWithCredential(current,auth.EmailAuthProvider.credential(current.email,password));
      } catch (error) {
        if (['auth/invalid-credential','auth/wrong-password','auth/invalid-login-credentials'].includes(error.code)) {
          throw new Error('현재 비밀번호를 다시 확인해 주세요.');
        }
        throw new Error('비밀번호를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.');
      }
      const token = await current.getIdToken(true);
      while (identity.currentUser?.uid===current.uid) {
        const result = await workspaceRequest(token,{action:'deleteAccount'});
        if (result.done===true) {
          await auth.signOut(identity);
          return;
        }
        if (result.done!==false) throw new Error('탈퇴 응답을 확인할 수 없어요.');
      }
      throw new Error('로그인 상태가 바뀌었어요. 다시 확인해 주세요.');
    },
    async command(action,data) {
      if (action!=='generate' && schoolLoginOrigin) {
        const token = await identity.currentUser?.getIdToken();
        if (!token) throw new Error('로그인한 뒤 다시 시도해 주세요.');
        const result = await workspaceRequest(token,{...data,action});
        if (action==='memberProfiles' || action==='downloadFile') return {...result,code:data.code};
        if (typeof result.code==='string') return result;
        throw new Error('작업실 응답을 확인할 수 없어요.');
      }
      try {
        const result = await (action === 'generate' ? generate(data) : command({...data,action}));
        return result.data;
      } catch(error) {
        if (error.code==='functions/internal') throw new Error(action==='generate'
          ? 'AI 분담 생성 서비스를 연결하지 못했어요. 업무 추가에서 직접 등록할 수 있어요.'
          : '작업실에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.');
        throw error;
      }
    }
  };
}

async function workspaceRequest(token,data) {
  let response;
  try {
    response = await fetch(new URL('/workspace',schoolLoginOrigin),{
      method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
      body:JSON.stringify(data),signal:AbortSignal.timeout(25000)
    });
  } catch { throw new Error('작업실에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.'); }
  const result = await response.json().catch(()=>null);
  if (response.ok && result) return result;
  if (result?.error && !/^[a-z_]+$/.test(result.error)) throw new Error(result.error);
  throw new Error('작업실에 저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
}

async function schoolLoginToken({school,schoolId,role,password}) {
  if (!schoolLoginOrigin) throw new Error('학번 로그인 서버 연결이 필요해요. 현재는 이메일로 로그인할 수 있어요.');
  let response;
  try {
    response = await fetch(new URL('/school-login',schoolLoginOrigin),{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({school,schoolId,role,password}),signal:AbortSignal.timeout(15000)
    });
  } catch { throw new Error('학번 로그인 서버에 연결할 수 없어요.'); }
  if (response.status===429) throw new Error('로그인 시도가 많아요. 잠시 후 다시 시도하세요.');
  if (response.status===400 || response.status===401) throw new Error('학교와 학번·교번, 비밀번호를 확인하세요. 접속이 어려우면 이메일로 로그인하세요.');
  if (!response.ok) throw new Error('학번 로그인 서버 설정을 확인하세요.');
  const result = await response.json();
  if (typeof result.token!=='string') throw new Error('로그인 응답을 확인할 수 없어요.');
  return result.token;
}

export const createStore = () => import.meta.env?.MODE !== 'demo' && firebaseConfig ? firebaseStore() : localStore();
