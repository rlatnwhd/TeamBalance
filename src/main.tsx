import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createStore } from './store.mjs';
import { RoomDialog, type DialogState } from './forms';
import { AuthScreen } from './auth';
import { Landing } from './landing';
import { Brand, Button } from './ui';
import { ProfileDialog, type ProfileDialogKind } from './profile-dialog';
import { Board, ProjectHeader, Overview, ProjectList, Roster, Workspace, type BoardProps, type Open } from './workspace';
import { errorMessage, type ProfileUpdate, type Room, type Store, type Tab, type Team, type User } from './model';
import './design.css';

interface Session {
  user: User | null;
  rooms: Room[];
  error: string;
}

function currentPage() {
  switch (window.location.hash) {
    case '#/login': return 'login';
    case '#/signup': return 'signup';
    case '#/workspace': return 'workspace';
    default: return 'home';
  }
}

function App() {
  const [page,setPage] = useState(currentPage);
  const [store,setStore] = useState<Store>();
  const [session,setSession] = useState<Session>();
  const [startupError,setStartupError] = useState('');
  const [tab,setTab] = useState<Tab>('overview');
  const [code,setCode] = useState<string>();
  const [teamId,setTeamId] = useState<string>();
  const [modal,setModal] = useState<DialogState>();
  const [accountDialog,setAccountDialog] = useState<ProfileDialogKind>();
  const [notice,setNotice] = useState('');
  const [generating,setGenerating] = useState<string>();
  const [readyDraft,setReadyDraft] = useState<string>();
  const noticeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const rooms = session?.rooms ?? [];
  const user = session?.user;
  const selectedRoom = code ? rooms.find(item=>item.code===code) : rooms[0];
  const roomCode = selectedRoom?.code;
  const classRoom = selectedRoom?.type==='class';
  const userId = user?.id;
  const profileIds = selectedRoom && new Set([
    ...selectedRoom.members.map(member=>member.id),
    ...selectedRoom.teams.flatMap(team=>team.tasks.flatMap(task=>task.createdBy ? [task.createdBy] : []))
  ]);
  const memberKey = profileIds && [...profileIds].sort().join(',');
  const [sharedProfiles,setSharedProfiles] = useState<{scope:string; profiles:Record<string, Partial<ProfileUpdate>>; instructorId?:string}>();
  const profileScope = JSON.stringify([userId,roomCode,memberKey]);
  const visibleProfiles = sharedProfiles?.scope===profileScope ? sharedProfiles.profiles : undefined;
  const room = selectedRoom && {
    ...selectedRoom,
    instructorId:selectedRoom.instructorId ?? (sharedProfiles?.scope===profileScope ? sharedProfiles.instructorId : undefined),
    profiles: {...visibleProfiles,...(user && {[user.id]:{displayName:user.displayName,avatar:user.avatar}})},
    members: selectedRoom.members.map(member=>({
      ...member,
      ...(member.id===user?.id
        ? {displayName:user.displayName,avatar:user.avatar}
        : visibleProfiles?.[member.id])
    }))
  };
  const team = room?.teams.find(item=>item.id===teamId) ?? room?.teams[0];
  const teamKey = room && team ? room.code+'/'+team.id : undefined;

  useEffect(()=>{
    if (page!=='workspace' || !store || !userId || !roomCode || (!classRoom && !memberKey?.split(',').some(id=>id!==userId))) return;
    let active = true;
    let pending = false;
    async function refresh() {
      if (!store || pending || document.hidden) return;
      pending = true;
      try {
        const result = await store.command('memberProfiles',{code:roomCode});
        if (active) setSharedProfiles({scope:profileScope,profiles:result.profiles ?? {},instructorId:result.instructorId});
      } catch {
        // Existing roster names still work while profile details are unavailable.
      } finally { pending = false; }
    }
    void refresh();
    window.addEventListener('focus',refresh);
    const timer = window.setInterval(refresh,60000);
    return ()=>{
      active = false;
      window.removeEventListener('focus',refresh);
      window.clearInterval(timer);
    };
  },[page,store,userId,roomCode,classRoom,memberKey,profileScope]);

  useEffect(()=>{
    const onHashChange = ()=>{
      setPage(currentPage());
      setModal(undefined);
      setAccountDialog(undefined);
      window.scrollTo({top:0,behavior:'instant'});
    };
    window.addEventListener('hashchange',onHashChange);
    return ()=>window.removeEventListener('hashchange',onHashChange);
  },[]);

  useEffect(()=>{
    let live = true;
    let unsubscribe: (()=>void) | undefined;
    async function connect() {
      try {
        const source: Store = await createStore();
        if (!live) return;
        setStore(source);
        unsubscribe = source.watch((user,rooms,error='')=>setSession({user,rooms,error}));
      } catch {
        if (live) setStartupError('작업실을 열지 못했어요. Firebase 설정과 브라우저 연결을 확인하세요.');
      }
    }
    void connect();
    return ()=>{ live=false; unsubscribe?.(); clearTimeout(noticeTimer.current); };
  },[]);

  useEffect(()=>{
    if (!readyDraft || !room || !team?.draft || readyDraft!==teamKey || modal) return;
    setModal({kind:'draft',room,team});
    setReadyDraft(undefined);
  },[readyDraft,room,team,teamKey,modal]);

  function notify(message: string) {
    clearTimeout(noticeTimer.current);
    setNotice(message);
    noticeTimer.current = setTimeout(()=>setNotice(''),4500);
  }

  function navigate(next: Tab, targetCode = room?.code, targetTeam?: string) {
    setTab(next);
    setCode(targetCode);
    setTeamId(targetTeam);
    setReadyDraft(undefined);
  }

  const open: Open = (kind,task,file,targetTeam=team)=>setModal({kind,room,team:targetTeam,task,file});

  async function command(action: string, data: Record<string,unknown>, targetRoom?: Room, targetTeam?: Team) {
    if (!store) throw new Error('작업실을 연결하는 중이에요.');
    return store.command(action,{code:targetRoom?.code,team:targetTeam?.id,...data});
  }

  async function update(action: string, data: Record<string,unknown>) {
    try {
      await command(action,data,room,team);
      notify('변경 사항을 저장했어요.');
    } catch (error) { notify(errorMessage(error)); }
  }

  async function submit(action: string, data: Record<string,unknown>) {
    if (!modal) return;
    const result = await command(action,data,modal.room,modal.team);
    setModal(undefined);
    if (action==='join' || action==='create') navigate('overview',result.code);
    if (action==='choose') navigate('overview',modal.room?.code,String(data.team));
    const message = action==='create' && user?.role==='student' ? '팀방을 만들었어요. 이제 이 방의 팀장이에요.'
      : action==='confirm' ? '분담을 확정하고 업무를 진행판에 등록했어요.'
      : action==='transferLeader' ? '팀장 권한을 넘겼어요.'
      : action==='submitTask' ? data.edit==='true' ? '제출 내용을 수정했어요.' : '업무를 제출했어요.'
      : action==='deleteTask' ? '업무를 삭제했어요.'
      : action==='removeTaskFile' ? '업무 첨부 파일을 삭제했어요.'
      : action==='discard' ? '초안을 삭제했어요.' : '변경 사항을 저장했어요.';
    notify(message);
  }

  async function generate() {
    if (!teamKey || generating) return;
    setGenerating(teamKey);
    try {
      await command('generate',{},room,team);
      setReadyDraft(teamKey);
      notify('분담안이 생성됐어요. 검토 후 확정하세요.');
    } catch (error) { notify(errorMessage(error)); }
    finally { setGenerating(undefined); }
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      notify('초대 코드를 복사했어요.');
    } catch { notify('초대 코드를 복사하지 못했어요. 화면의 코드를 직접 복사하세요.'); }
  }

  function leaveWorkspace() {
    setModal(undefined);
    setAccountDialog(undefined);
    setReadyDraft(undefined);
    setCode(undefined);
    setTeamId(undefined);
    setTab('overview');
    window.location.hash = '/login';
  }

  if (page==='home') return <Landing signedIn={!!user} />;
  if (!store || !session) return (
    <main className="boot" id="main">
      <div className="boot-panel">
        <Brand />
        {startupError ? <>
          <p className="boot-message" role="alert">{startupError}</p>
          <Button onClick={() => window.location.reload()}>다시 시도</Button>
        </> : <div className="boot-status" role="status">
          <div className="boot-track" aria-hidden="true"><span /></div>
          <p className="boot-message">작업실을 여는 중이에요</p>
        </div>}
      </div>
    </main>
  );
  if (!user) return <AuthScreen key={page} store={store} signup={page==='signup'} error={session.error} onSuccess={()=>{window.location.hash='/workspace';}} />;
  if (page!=='workspace') return <Landing signedIn />;

  const selectTeam = (id: string)=>navigate('board',room?.code,id);
  const board: BoardProps | undefined = room && {
    room,team,user,open,demo:store.demo,generating:generating===teamKey && !!teamKey,selectTeam,generate,
    fileCommand:(action,data)=>command(action,data,room,team)
  };
  const dialogState = modal?.kind==='submitTask' && modal.room?.code===room?.code && modal.team?.id===team?.id
    ? {...modal, room, team, task:team?.tasks.find(task=>task.id===modal.task?.id)}
    : modal;

  return <>
    <Workspace user={user} rooms={rooms} room={room} tab={tab} demo={store.demo} error={session.error} open={open} navigate={navigate}
      profile={()=>setAccountDialog('profile')} logout={()=>setAccountDialog('logout')}>
      {tab==='rooms' ? <ProjectList rooms={rooms} select={id=>navigate('overview',id)} /> : <>
        <ProjectHeader room={room} tab={tab} go={navigate} copy={copy} issueInvite={()=>void update('issueInvite',{})} />
        {board && tab==='overview' && <Overview board={board} store={store} showTeam={selectTeam} go={navigate} />}
        {board && tab==='board' && <div className="wide"><Board key={teamKey} {...board} /></div>}
        {room && tab==='members' && <Roster key={room.code} room={room} user={user} open={open} assign={(member,team)=>update('assign',{member,team})} />}
        {!room && rooms.length>0 && <div className="wide"><ProjectList rooms={rooms} select={id=>navigate('overview',id)} /></div>}
      </>}
    </Workspace>
    {dialogState && <RoomDialog state={dialogState} user={user} demo={store.demo} close={()=>setModal(undefined)} submit={submit}
      fileCommand={(action,data)=>command(action,data,dialogState.room,dialogState.team)} />}
    {accountDialog && <ProfileDialog key={accountDialog} kind={accountDialog} user={user} demo={store.demo}
      onClose={()=>setAccountDialog(undefined)} onDeleteClick={()=>setAccountDialog('delete')}
      save={async data=>{await store.updateProfile(data);notify('프로필을 저장했어요.');}}
      logout={async()=>{await store.logout();leaveWorkspace();}}
      deleteAccount={async password=>{await store.deleteAccount(password);leaveWorkspace();}} />}
    <div id="toast" role="status" aria-live="polite">{notice}</div>
  </>;
}

createRoot(document.getElementById('app')!).render(<App />);
