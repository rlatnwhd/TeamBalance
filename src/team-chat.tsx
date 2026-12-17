import { Fragment, useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { Avatar, Button, Icon } from './ui';
import { displayName, errorMessage, membersOf, type ChatMessage, type Room, type Store, type Team, type User } from './model';

const chatDay = new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'full'});
const chatTime = new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',hour:'numeric',minute:'2-digit',hour12:true});

export function TeamChat({room,team,user,store}: {room:Room;team:Team;user:User;store:Store}) {
  const [selectedTeam,setSelectedTeam] = useState(team.id);
  const chatTeam = room.teacher ? room.teams.find(entry=>entry.id===selectedTeam) ?? team : team;
  const peers = membersOf(room,chatTeam).filter(member=>member.id!==user.id);
  const [facultyChat,setFacultyChat] = useState(false);
  const [peer,setPeer] = useState('');
  const [mobile,setMobile] = useState(()=>window.matchMedia('(max-width: 680px)').matches);
  const [opened,setOpened] = useState(false);
  const [height,setHeight] = useState(0);
  const [resizing,setResizing] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const faculty = room.teacher || (room.type==='class' && facultyChat);
  const recipient = faculty ? undefined : peers.find(member=>member.id===peer);
  useEffect(()=>{
    const query = window.matchMedia('(max-width: 680px)');
    const change = ()=>{setMobile(query.matches);setOpened(false);setHeight(0);};
    query.addEventListener('change',change);
    return ()=>query.removeEventListener('change',change);
  },[]);
  useEffect(()=>{
    const panel = dialog.current;
    if (!mobile || !opened || !panel) return;
    panel.showModal();
    return ()=>panel.close();
  },[mobile,opened]);
  const style = height ? {'--chat-height':height+'dvh'} as CSSProperties : undefined;

  const content = (!mobile || opened) && <>
    <header className="chat-head"><Icon name="chat" /><h2 id="team-chat-title">{room.teacher ? '학생 팀 채팅' : '팀 채팅'}</h2>
      <Button onClick={()=>setResizing(value=>!value)} aria-expanded={resizing}>크기 조절</Button>
      {mobile && <Button variant="icon" icon="close" aria-label="채팅 닫기" onClick={()=>setOpened(false)} />}
    </header>
    {resizing && <label className="chat-size">채팅창 높이 <input type="range" min={mobile ? 42 : 20} max={mobile ? 95 : 70}
      value={height || (mobile ? 72 : 29)} onChange={event=>setHeight(Number(event.currentTarget.value))} /></label>}
    <div className="chat-channels">
      {room.teacher ? <div className="chat-channel-tabs" role="group" aria-label="팀별 채팅">
        {room.teams.map(entry=><button type="button" className="chat-channel-tab" aria-pressed={entry.id===chatTeam.id}
          key={entry.id} onClick={()=>setSelectedTeam(entry.id)}><span>{entry.name}</span>
          <UnreadDot room={room} team={entry} user={user} store={store} faculty /></button>)}
      </div> : <>
        <div className="chat-channel-tabs" role="group" aria-label="채팅 종류">
          <button type="button" className="chat-channel-tab" aria-pressed={!recipient && !faculty}
            onClick={()=>{setFacultyChat(false);setPeer('');}}><span>팀 전체</span>
            <UnreadDot room={room} team={chatTeam} user={user} store={store} /></button>
          {room.type==='class' && <button type="button" className="chat-channel-tab" aria-pressed={faculty}
            onClick={()=>{setFacultyChat(true);setPeer('');}}><span>교수와 대화</span>
            <UnreadDot room={room} team={chatTeam} user={user} store={store} faculty /></button>}
        </div>
        <div className="chat-channel-tabs chat-peer-tabs" role="group" aria-label="1:1 채팅 팀원">
          <span className="chat-tabs-label">1:1</span>
          {peers.length ? peers.map(member=><button type="button" className="chat-channel-tab" aria-pressed={peer===member.id}
            key={member.id} onClick={()=>{setFacultyChat(false);setPeer(member.id);}}><span>{displayName(member)}</span>
            <UnreadDot room={room} team={chatTeam} user={user} store={store} peer={member.id} /></button>)
            : <span className="chat-no-peers">채팅할 팀원이 없어요</span>}
        </div>
      </>}
    </div>
    <Conversation key={chatTeam.id+'/'+(faculty ? 'faculty' : recipient?.id ?? 'group')} room={room} team={chatTeam} user={user} store={store} peer={recipient?.id} faculty={faculty} />
  </>;

  return mobile ? <>
    <Button className="chat-launcher" variant="primary" icon="chat" aria-haspopup="dialog" onClick={()=>setOpened(true)}>채팅</Button>
    {opened && <dialog ref={dialog} style={style} className="chat-dialog" aria-labelledby="team-chat-title" onCancel={event=>{event.preventDefault();setOpened(false);}}>
      {content}
    </dialog>}
  </> : <section className="panel team-chat" style={style} aria-labelledby="team-chat-title">{content}</section>;
}

function UnreadDot({room,team,user,store,peer,faculty=false}: {
  room:Room;team:Team;user:User;store:Store;peer?:string;faculty?:boolean;
}) {
  const [unread,setUnread] = useState(false);
  useEffect(()=>{
    if (store.demo) { setUnread(false); return; }
    const channel = {code:room.code,team:team.id,peer,faculty};
    let messages:ChatMessage[] = [];
    let reads:Record<string,number> = {};
    const update = ()=>setUnread(messages.some(message=>!message.pending && message.sender!==user.id && message.createdAt>(reads[user.id] ?? 0)));
    const stopMessages = store.watchChat(channel,(items,error)=>{messages=error ? [] : items;update();});
    const stopReads = store.watchChatReads(channel,value=>{reads=value;update();});
    return ()=>{stopMessages();stopReads();};
  },[room.code,team.id,user.id,store,peer,faculty]);
  return unread ? <span className="chat-new-dot" role="img" aria-label="새 메시지" title="새 메시지" /> : null;
}

function Conversation({room,team,user,store,peer,faculty}: {room:Room;team:Team;user:User;store:Store;peer?:string;faculty:boolean}) {
  const [messages,setMessages] = useState<ChatMessage[]>([]);
  const [loaded,setLoaded] = useState(false);
  const [failure,setFailure] = useState('');
  const [sendError,setSendError] = useState('');
  const [text,setText] = useState('');
  const [sending,setSending] = useState(false);
  const [reads,setReads] = useState<Record<string,number>>({});
  const [visible,setVisible] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const code = room.code;
  const teamId = team.id;
  useEffect(()=>store.watchChat({code,team:teamId,peer,faculty},(items,error)=>{
    setMessages(items);setFailure(error ?? '');setLoaded(true);
  }),[store,code,teamId,peer,faculty]);
  useEffect(()=>store.watchChatReads({code,team:teamId,peer,faculty},setReads),[store,code,teamId,peer,faculty]);
  useEffect(()=>{
    if (!list.current) return;
    const observer = new IntersectionObserver(([entry])=>setVisible(entry.intersectionRatio>=.35),{threshold:.35});
    observer.observe(list.current);
    return ()=>observer.disconnect();
  },[]);
  useEffect(()=>{
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  },[messages]);
  const latest = [...messages].reverse().find(message=>!message.pending && message.sender!==user.id)?.createdAt ?? 0;
  const myRead = reads[user.id] ?? 0;
  useEffect(()=>{
    if (store.demo || failure || !visible || latest<=myRead) return;
    let pending = false;
    const mark = ()=>{
      if (document.hidden || !document.hasFocus() || pending) return;
      pending = true;
      void store.markChatRead({code,team:teamId,peer,faculty},latest).catch(()=>{}).finally(()=>{pending=false;});
    };
    mark();
    window.addEventListener('focus',mark);
    document.addEventListener('visibilitychange',mark);
    return ()=>{window.removeEventListener('focus',mark);document.removeEventListener('visibilitychange',mark);};
  },[store,failure,visible,latest,myRead,code,teamId,peer,faculty]);
  const recipients = peer ? [peer] : membersOf(room,team).filter(member=>member.id!==user.id).map(member=>member.id);
  if (faculty && room.instructorId && room.instructorId!==user.id) recipients.push(room.instructorId);
  function sameGroup(message: ChatMessage, other?: ChatMessage) {
    return other?.sender===message.sender && Math.floor(other.createdAt/60000)===Math.floor(message.createdAt/60000);
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!text.trim() || sending || failure) return;
    setSending(true);
    setSendError('');
    const draft = text;
    setText('');
    input.current?.focus();
    try {
      await store.sendChat({code,team:teamId,peer,faculty},draft.trim());
    } catch (error) {
      setText(current=>current || draft);
      setSendError(errorMessage(error));
    }
    finally {setSending(false);}
  }
  return <>
    <div className="chat-messages" ref={list} role="log" aria-label={faculty ? '교수와 팀 대화 메시지' : peer ? '1:1 대화 메시지' : '팀 전체 대화 메시지'}>
      {failure ? <p className="form-error">{failure}</p> : !loaded ? <p className="chat-empty">대화를 불러오는 중이에요.</p>
        : !messages.length && <p className="chat-empty">아직 메시지가 없어요.</p>}
      {messages.map((message,index)=>{
        const mine = message.sender===user.id;
        const sender = mine ? user : faculty && message.sender===room.instructorId
          ? {name:'교수',...room.profiles?.[message.sender]} : room.members.find(member=>member.id===message.sender);
        const name = sender ? displayName(sender) : '이전 팀원';
        const grouped = sameGroup(message,messages[index-1]);
        const showTime = !sameGroup(message,messages[index+1]);
        const unread = mine ? recipients.filter(id=>(reads[id] ?? 0)<message.createdAt).length : 0;
        const day = chatDay.format(message.createdAt);
        const previous = messages[index-1];
        return <Fragment key={message.id}>
          {(!previous || chatDay.format(previous.createdAt)!==day) && <div className="chat-date"><Icon name="calendar" />{day}</div>}
          <article className="chat-message" data-mine={mine} data-grouped={grouped}>
          {!mine && !grouped && <Avatar name={name} image={sender?.avatar} />}
          <div>{!mine && !grouped && <strong>{name}</strong>}
            <div className="chat-bubble-row">
              <div className="chat-bubble">{message.text}</div>
              {(unread>0 || showTime) && <div className="chat-message-meta">
                {unread>0 && <span className="chat-unread" aria-label={'안 읽은 사람 '+unread+'명'}>{unread}</span>}
                {showTime && <time dateTime={new Date(message.createdAt).toISOString()}>{chatTime.format(message.createdAt)}</time>}
              </div>}
            </div>
          </div>
        </article></Fragment>;
      })}
    </div>
    <form className="chat-compose" onSubmit={send}>
      {sendError && <p className="form-error" role="alert">{sendError}</p>}
      <div><input ref={input} aria-label="채팅 메시지" placeholder="메시지를 입력하세요" maxLength={1000} value={text}
        onChange={event=>setText(event.target.value)} disabled={!!failure} />
        <Button variant="primary" type="submit" disabled={!text.trim() || sending || !!failure}>보내기</Button></div>
    </form>
  </>;
}
