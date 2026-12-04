import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Avatar, Button, Icon } from './ui';
import { dateTimeLabel, displayName, errorMessage, membersOf, type ChatMessage, type Room, type Store, type Team, type User } from './model';

export function TeamChat({room,team,user,store}: {room:Room;team:Team;user:User;store:Store}) {
  const peers = membersOf(room,team).filter(member=>member.id!==user.id);
  const [peer,setPeer] = useState('');
  const [mobile,setMobile] = useState(()=>window.matchMedia('(max-width: 680px)').matches);
  const [opened,setOpened] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const recipient = peers.find(member=>member.id===peer);
  useEffect(()=>{
    const query = window.matchMedia('(max-width: 680px)');
    const change = ()=>{setMobile(query.matches);setOpened(false);};
    query.addEventListener('change',change);
    return ()=>query.removeEventListener('change',change);
  },[]);
  useEffect(()=>{
    const panel = dialog.current;
    if (!mobile || !opened || !panel) return;
    panel.showModal();
    return ()=>panel.close();
  },[mobile,opened]);

  const content = (!mobile || opened) && <>
    <header className="chat-head"><Icon name="chat" /><h2 id="team-chat-title">팀 채팅</h2>
      {mobile && <Button variant="icon" icon="close" aria-label="채팅 닫기" onClick={()=>setOpened(false)} />}
    </header>
    <div className="chat-channels">
      <Button variant={recipient ? undefined : 'primary'} icon="users" aria-pressed={!recipient} onClick={()=>setPeer('')}>팀 전체</Button>
      <select aria-label="1:1 채팅 팀원" value={recipient?.id ?? ''} disabled={!peers.length} onChange={event=>setPeer(event.target.value)}>
        <option value="">{peers.length ? '1:1 채팅' : '1:1 채팅 팀원 없음'}</option>
        {peers.map(member=><option key={member.id} value={member.id}>{displayName(member)}</option>)}
      </select>
    </div>
    <Conversation key={recipient?.id ?? 'group'} room={room} team={team} user={user} store={store} peer={recipient?.id} />
  </>;

  return mobile ? <>
    <Button className="chat-launcher" variant="primary" icon="chat" aria-haspopup="dialog" onClick={()=>setOpened(true)}>채팅</Button>
    {opened && <dialog ref={dialog} className="chat-dialog" aria-labelledby="team-chat-title" onCancel={event=>{event.preventDefault();setOpened(false);}}>
      {content}
    </dialog>}
  </> : <section className="panel team-chat" aria-labelledby="team-chat-title">{content}</section>;
}

function Conversation({room,team,user,store,peer}: {room:Room;team:Team;user:User;store:Store;peer?:string}) {
  const [messages,setMessages] = useState<ChatMessage[]>([]);
  const [loaded,setLoaded] = useState(false);
  const [failure,setFailure] = useState('');
  const [sendError,setSendError] = useState('');
  const [text,setText] = useState('');
  const [sending,setSending] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const code = room.code;
  const teamId = team.id;
  useEffect(()=>store.watchChat({code,team:teamId,peer},(items,error)=>{
    setMessages(items);setFailure(error ?? '');setLoaded(true);
  }),[store,code,teamId,peer]);
  useEffect(()=>{
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  },[messages]);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!text.trim() || sending || failure) return;
    setSending(true);
    setSendError('');
    try {
      await store.sendChat({code,team:teamId,peer},text.trim());
      setText('');
    } catch (error) {setSendError(errorMessage(error));}
    finally {setSending(false);}
  }
  return <>
    <div className="chat-messages" ref={list} role="log" aria-label={peer ? '1:1 대화 메시지' : '팀 전체 대화 메시지'}>
      {failure ? <p className="form-error">{failure}</p> : !loaded ? <p className="chat-empty">대화를 불러오는 중이에요.</p>
        : !messages.length && <p className="chat-empty">아직 메시지가 없어요.</p>}
      {messages.map(message=>{
        const mine = message.sender===user.id;
        const sender = mine ? user : room.members.find(member=>member.id===message.sender);
        const name = sender ? displayName(sender) : '이전 팀원';
        return <article key={message.id} className="chat-message" data-mine={mine}>
          {!mine && <Avatar name={name} image={sender?.avatar} />}
          <div><strong>{mine ? '나' : name}</strong><div className="chat-bubble">{message.text}</div>
            <time dateTime={new Date(message.createdAt).toISOString()}>{dateTimeLabel(message.createdAt)}</time>
          </div>
        </article>;
      })}
    </div>
    <form className="chat-compose" onSubmit={send}>
      {sendError && <p className="form-error" role="alert">{sendError}</p>}
      <div><input aria-label="채팅 메시지" placeholder="메시지를 입력하세요" maxLength={1000} value={text}
        onChange={event=>setText(event.target.value)} disabled={sending || !!failure} />
        <Button variant="primary" type="submit" disabled={!text.trim() || sending || !!failure}>보내기</Button></div>
    </form>
  </>;
}
