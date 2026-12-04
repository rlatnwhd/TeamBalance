import { useState, type ReactNode } from 'react';
import { modes } from '../functions/domain.mjs';
import { Avatar, Brand, Button, Field, Icon, PanelHead, Progress, type IconName } from './ui';
import { TeamFiles } from './team-files';
import { TeamChat } from './team-chat';
import { SubmissionAttachment } from './submission';
import { canManage, completed, completion, dateLabel, displayName, isTeamLeader, memberName, membersOf, taskCreator, type Room, type SharedFile, type Store, type Tab, type Task, type Team, type User } from './model';
import './workspace.css';

export type ModalKind = 'create' | 'join' | 'assignment' | 'brief' | 'policy' | 'choose' | 'shuffle' | 'profile' | 'task' | 'draft' | 'transferLeader' | 'submitTask' | 'deleteTask' | 'removeTaskFile';
export type Open = (kind: ModalKind, task?: Task, file?: SharedFile, targetTeam?: Team) => void;

const navigation: {tab: Tab; label: string; icon: IconName}[] = [
  {tab:'overview', label:'개요', icon:'home'},
  {tab:'members', label:'팀원', icon:'users'},
  {tab:'board', label:'진행판', icon:'board'}
];

export function Workspace({user, rooms, room, tab, demo, error, open, navigate, profile, logout, children}: {
  user: User; rooms: Room[]; room?: Room; tab: Tab; demo: boolean; error: string; open: Open;
  navigate: (tab: Tab, code?: string) => void; profile: ()=>void; logout: () => void; children: ReactNode;
}) {
  const professor = user.role === 'professor';
  const role = professor ? '교수' : '학생';
  return <div className="shell">
    <aside className="rail" aria-label="작업실 메뉴">
      <a href="#/" className="wordmark" aria-label="TeamBalance 홈"><Brand /></a>
      <div className="rail-work"><Icon name="book" /><span>{role} 작업실</span></div>
      <nav className="nav" aria-label="작업실"><button className={tab==='rooms'?'active':''} aria-current={tab==='rooms'?'page':undefined} type="button" onClick={()=>navigate('rooms')}><Icon name="folder" />내 프로젝트</button></nav>
      <div className="rail-rooms"><div className="rail-label">참여 중인 방</div>
        {rooms.map(item=><button key={item.code} type="button" className="room-link" aria-current={item.code===room?.code} onClick={()=>navigate('overview',item.code)}><span className="room-dot" /><span>{item.title}</span></button>)}
      </div>
      <div className="profile">
        <button type="button" className="profile-open" aria-label="프로필 수정" title="프로필 수정" onClick={profile}>
          <Avatar name={user.displayName || user.name} image={user.avatar} />
          <span className="profile-name"><b>{user.displayName || user.name}</b><small>{role} 계정</small></span>
        </button>
        <Button variant="icon" icon="exit" aria-label="로그아웃" title="로그아웃" onClick={logout} />
      </div>
    </aside>
    <div className="body">
      <header className="top"><div className="crumb"><Icon name="home" /> {role} 작업실</div>
        <div className="top-actions">{demo && <span className="demo">브라우저 체험</span>}{!professor && <Button icon="key" onClick={()=>open('join')}>코드로 참여</Button>}<Button variant="primary" icon="plus" onClick={()=>open('create')}>{professor ? '수업방 만들기' : '팀방 만들기'}</Button></div>
      </header>
      <main className="wrap" id="main">{error && <p className="form-error" role="alert">{error}</p>}{children}</main>
    </div>
  </div>;
}

export function ProjectHeader({room, tab, go, copy, issueInvite}: {room?: Room; tab: Tab; go: (tab: Tab)=>void; copy: (code: string) => void; issueInvite:()=>void}) {
  const invite = room?.type==='class' ? room.invite : room?.code;
  return <>
    <section className="project-header"><div>
      <div className="project-kind"><Icon name={room?.type==='class' ? 'book' : 'folder'} />{room?.type==='class' ? '수업 프로젝트' : room ? '독립 팀 프로젝트' : '프로젝트 작업실'}</div>
      <h1>{room?.title ?? '팀 프로젝트를 시작하세요'}</h1>
      {room ? <p className="project-meta"><Icon name="calendar" /> 제출 마감 {dateLabel(room.deadline)}{room.type==='independent' && room.owner && <span className="leader-label">팀장</span>}</p>
        : <p className="project-meta">새 방을 만들거나 초대 코드로 참여하세요.</p>}
    </div>{room && (room.type==='independent' || room.teacher) && (invite
      ? <Button className="invite-button" icon="copy" aria-label={`초대 코드 ${invite} 복사`} onClick={()=>copy(invite)}>초대 코드 <b>{invite}</b></Button>
      : <Button className="invite-button" icon="key" onClick={issueInvite}>초대 코드 발급</Button>)}</section>
    {room && <nav className="project-nav" aria-label="선택한 프로젝트">
      {navigation.map(item=><button key={item.tab} type="button" aria-current={tab===item.tab?'page':undefined} onClick={()=>go(item.tab)}><Icon name={item.icon} />{item.tab==='members' && room.teacher?'팀 구성':item.label}</button>)}
    </nav>}
  </>;
}

function Stats({room, team}: {room: Room; team?: Team}) {
  const tasks = team ? team.tasks : room.teams.flatMap(item=>item.tasks);
  const tiles: [IconName,string,string][] = room.teacher
    ? [['users','참여 학생',room.members.length+'명'],['board','전체 팀',room.teams.length+'팀'],['chart','전체 완료율',completion(tasks)+'%']]
    : [['users','팀원',(team ? membersOf(room,team).length : 0)+'명'],['board','등록 업무',tasks.length+'개'],['chart','완료율',completion(tasks)+'%']];
  return <div className="stats">{tiles.map(([icon,label,value])=><div className="stat" key={label}><div><small>{label}</small><strong>{value}</strong></div><div className="stat-icon"><Icon name={icon} /></div></div>)}</div>;
}

export function Due({date}: {date: string}) {
  return <div className="due"><Icon name="calendar" /> 제출 마감 · {dateLabel(date)}</div>;
}

function Assignment({room, open}: {room: Room; open: Open}) {
  return <section className="panel assignment-panel">
    <PanelHead title="과제 안내" actions={room.owner && <Button icon="edit" onClick={()=>open('assignment')}>수정</Button>} />
    <div className="panel-body"><p className="brief brief-summary">{room.assignment}</p><Due date={room.deadline} /><Button variant="text" onClick={()=>open('brief')}>과제 전문 보기</Button></div>
  </section>;
}

function TeamPolicy({room, open}: {room: Room; open: Open}) {
  const descriptions = {free:'학생이 참여할 팀을 직접 선택해요.',manual:'교수가 학생별 소속 팀을 지정해요.',random:'참여 학생을 팀별로 고르게 무작위 배정해요.'};
  return <section className="panel"><PanelHead title="팀 배정 방식" /><div className="panel-body">
    <div className="policy"><Icon name="settings" />{modes[room.mode]}</div><p className="muted">{descriptions[room.mode]}</p>
    {room.teacher && <div className="actions policy-controls">
      <Button onClick={()=>open('policy')}>팀 배정 설정</Button>
      {room.mode==='random' && <Button variant="primary" disabled={!room.members.length} onClick={()=>open('shuffle')}>랜덤 배정</Button>}
    </div>}
  </div></section>;
}

function TeamTable({room, open, showTeam, showMembers}: {room: Room; open:Open; showTeam: (id: string) => void; showMembers: () => void}) {
  const waiting = room.members.filter(member=>!member.team);
  return <section className="panel team-progress"><PanelHead title="팀별 진행 현황" description={`참여 학생 ${room.members.length}명 · 미배정 ${waiting.length}명`} actions={<div className="actions">
    <Button icon="users" onClick={showMembers}>팀 관리</Button><Button icon="plus" variant="primary" onClick={()=>open('task')}>업무 추가</Button>
  </div>} />
    {waiting.length>0 && <div className="waiting-students">
      <strong>미배정 학생</strong>
      <div className="team-table-people">{waiting.map(member=><span key={member.id}><Avatar name={displayName(member)} image={member.avatar} />{displayName(member)}</span>)}</div>
    </div>}
    <div className="table-scroll"><table><thead><tr>{['팀','팀원','완료 업무','진행률',''].map(label=><th scope="col" key={label}>{label}</th>)}</tr></thead>
      <tbody>{room.teams.map(team=>{
        const members = membersOf(room, team);
        return <tr key={team.id}><td><span className="team-label"><span><Icon name="users" /></span><strong>{team.name}</strong></span></td><td>{members.length ? <div className="team-table-people">{members.map((member,index)=><span key={member.id}><Avatar name={displayName(member)} image={member.avatar} index={index} />{displayName(member)}
          {isTeamLeader(room,member) && <small className="roster-leader"><Icon name="crown" />팀장</small>}</span>)}</div> : <span className="muted">미배정</span>}</td>
          <td>{completed(team.tasks)} / {team.tasks.length}</td><td><Progress value={completion(team.tasks)} /></td>
          <td><Button icon="chevron" aria-label={team.name+' 진행판 보기'} onClick={()=>showTeam(team.id)}>보기</Button></td></tr>;
      })}</tbody>
    </table></div></section>;
}

function Recent({room, open, onOpen}: {room: Room; open:Open; onOpen: () => void}) {
  const displayed = new Set<string>();
  const tasks = room.teams.flatMap(team=>team.tasks.filter(task=>task.status!=='완료').map(task=>({task,team})))
    .filter(({task})=>{
      if (!task.groupId) return true;
      if (displayed.has(task.groupId)) return false;
      displayed.add(task.groupId);
      return true;
    }).slice(0,5);
  return <section className="panel wide"><PanelHead title="남은 업무" actions={<Button icon="board" onClick={onOpen}>진행판 열기</Button>} />
    {tasks.length ? <div className="table-scroll"><table><thead><tr>{['업무','팀','담당','상태','관리'].map(label=><th scope="col" key={label}>{label}</th>)}</tr></thead>
      <tbody>{tasks.map(({task, team})=><tr key={task.id}><td><strong>{task.title}</strong></td><td>{task.groupId ? task.allTeams===false ? room.teams.filter(entry=>entry.tasks.some(item=>item.groupId===task.groupId)).map(entry=>entry.name).join(', ') : '전체 팀' : team.name}</td><td>{task.assignee ? memberName(room,task.assignee) : '전체'}</td><td><span className="tag" data-status="할 일">할 일</span></td>
        <td><div className="actions"><Button icon="edit" aria-label={task.title+' 수정'} onClick={()=>open('task',task,undefined,team)}>수정</Button>
          <Button className="danger-outline" aria-label={task.title+' 삭제'} onClick={()=>open('deleteTask',task,undefined,team)}>삭제</Button></div></td></tr>)}</tbody>
    </table></div> : <div className="empty">남은 업무가 없어요.</div>}
  </section>;
}

export interface BoardProps {
  room: Room; team?: Team; user: User; open: Open; demo: boolean; generating: boolean;
  selectTeam: (id: string) => void; generate: () => void;
  fileCommand: Store['command'];
}

export function Board({room, team, user, open, demo, generating, selectTeam, generate, fileCommand}: BoardProps) {
  const [filter, setFilter] = useState('');
  if (!team) return <section className="panel"><PanelHead title="팀 배정" description="팀이 배정되면 업무와 진행 상황을 볼 수 있어요." /><div className="panel-body">
    {room.mode==='free' ? <Button variant="primary" icon="users" onClick={()=>open('choose')}>팀 선택</Button> : <p className="muted">교수의 팀 배정을 기다리고 있어요.</p>}
  </div></section>;
  const manage = canManage(room,team,user);
  const members = membersOf(room,team);
  const activeFilter = members.some(member=>member.id===filter) ? filter : '';
  const tasks = activeFilter ? team.tasks.filter(task=>task.assignee===activeFilter) : team.tasks;
  return <section className="panel board-panel">
    <PanelHead title={team.name+' 진행판'} description="담당자는 업무를 열어 결과를 작성하고 제출할 수 있어요." actions={manage && <div className="actions">
      <Button icon="plus" onClick={()=>open('task')}>업무 추가</Button>
      <Button variant="primary" disabled={generating} onClick={team.draft ? ()=>open('draft') : generate}>{generating ? '분담안 생성 중…' : team.draft ? '분담안 검토' : demo ? '체험 분담안 생성' : 'AI 분담안 생성'}</Button>
    </div>} />
    <div className="panel-body fields board-filters">{room.teacher && <Field label="확인할 팀"><select value={team.id} onChange={event=>selectTeam(event.target.value)}>
      {room.options.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>}
      <Field label="담당자"><select value={activeFilter} onChange={event=>setFilter(event.target.value)}><option value="">전체 담당자</option>
        {members.map(member=><option key={member.id} value={member.id}>{displayName(member)}</option>)}</select></Field></div>
    <div className="board">{(['할 일','완료'] as const).map(status=>{
      const lane = tasks.filter(task=>(task.status==='완료')===(status==='완료'));
      return <div className="lane" key={status} data-status={status}><h3>{status} <span>{lane.length}</span></h3>
        {!lane.length && <p className="lane-empty">{status==='완료' ? '완료된 업무가 없어요.' : '남은 업무가 없어요.'}</p>}
        {lane.map(task=>{
          const creator = taskCreator(room,task);
          const assignee = members.find(member=>member.id===task.assignee);
          const canSubmit = !task.submission && room.self?.team===team.id && (!task.assignee || task.assignee===user.id);
          const canEditTask = manage && (!task.groupId || room.teacher);
          return <article className="task" key={task.id}>
            <h4><button className="task-title-button" type="button" onClick={()=>open('submitTask',task)}>{task.title}</button></h4>
            {task.groupId && <span className="task-wide-label">{task.allTeams===false ? '여러 팀 공통 업무' : '전체 팀 업무'}</span>}
            {task.details && <p className="muted">{task.details}</p>}
            <div className="task-people">
              <div className="task-person"><Avatar name={displayName(creator)} image={creator.avatar} /><span><small>만든 사람</small><b>{displayName(creator)}</b></span></div>
              <div className="task-person">{assignee ? <Avatar name={displayName(assignee)} image={assignee.avatar} /> : <span className="avatar task-group-icon"><Icon name="users" /></span>}<span><small>담당자</small><b>{assignee ? displayName(assignee) : '전체'}</b></span></div>
            </div>
            <p className="task-foot"><Icon name="calendar" />{task.hours}시간{task.due && ' · 마감 '+dateLabel(task.due)}</p>
            {!!task.files?.length && <ul className="submission-attachments task-attachments" aria-label="업무 첨부 파일">
              {task.files.map(file=><SubmissionAttachment key={file.id} file={file} inline={false} command={fileCommand}
                remove={canEditTask ? ()=>open('removeTaskFile',task,file) : undefined} />)}
            </ul>}
            <div className="actions task-actions">
              <Button variant={canSubmit ? 'primary' : undefined} onClick={()=>open('submitTask',task)}>
                {task.submission ? '제출 내용 보기' : canSubmit ? '업무 열기 · 제출' : '업무 보기'}
              </Button>
              {canEditTask && <>
                <Button icon="edit" onClick={()=>open('task',task)}>업무 수정</Button>
                <Button className="danger-outline" aria-label={task.title+' 업무 삭제'} onClick={()=>open('deleteTask',task)}>삭제</Button>
              </>}
            </div>
          </article>;
        })}
      </div>;
    })}</div>
    <TeamFiles key={room.code+'/'+team.id} room={room} team={team} user={user} command={fileCommand} />
  </section>;
}

export function Overview({board, store, showTeam, go}: {board: BoardProps; store:Store; showTeam: (id: string)=>void; go: (tab: Tab)=>void}) {
  const {room, team, open, user} = board;
  return <><Stats room={room} team={room.teacher ? undefined : team} /><div className="grid">
    {room.teacher ? <div className="main-stack"><TeamTable room={room} open={open} showTeam={showTeam} showMembers={()=>go('members')} /><Recent room={room} open={open} onOpen={()=>go('board')} /></div> : <Board key={team?.id} {...board} />}
    <div className="side-stack">
      <Assignment room={room} open={open} />
      {team && (room.teacher || room.self?.team===team.id) && <TeamChat key={room.code+'/'+team.id} room={room} team={team} user={user} store={store} />}
      {room.type==='class' && <TeamPolicy room={room} open={open} />}
    </div>
  </div></>;
}

export function Roster({room, user, open, assign}: {room: Room; user: User; open: Open; assign: (id: string, team: string) => Promise<void>}) {
  const [pending, setPending] = useState('');
  const self = room.members.find(member => member.id === user.id);
  const canTransfer = self && isTeamLeader(room, self) && room.members.some(member => member.team === self.team && member.id !== self.id);
  return <section className="panel wide"><PanelHead title={room.teacher ? '학생 및 팀 배정' : '팀원과 가용 시간'}
    description={room.teacher ? room.mode==='manual' ? '학생별로 소속 팀을 선택하세요.' : room.mode==='random' ? '학생이 모두 참여한 뒤 랜덤 배정을 누르세요.' : '학생이 참여할 팀을 직접 선택해요.' : '가용 시간과 선호 역할이 분담안에 반영돼요.'}
    actions={<div className="actions">{room.teacher ? <>
      <Button icon="settings" onClick={()=>open('policy')}>팀 배정 설정</Button>{room.mode==='random' && <Button variant="primary" disabled={!room.members.length} onClick={()=>open('shuffle')}>랜덤 배정</Button>}
    </> : <>
      {canTransfer && <Button icon="crown" onClick={()=>open('transferLeader')}>팀장 넘기기</Button>}
      <Button icon="edit" onClick={()=>open('profile')}>내 정보 수정</Button>{room.type==='class' && room.mode==='free' && <Button icon="users" onClick={()=>open('choose')}>팀 변경</Button>}
    </>}</div>} />
    {room.members.length ? <div className="table-scroll"><table><thead><tr>{['이름','선호 역할','가용 시간','소속 팀'].map(label=><th scope="col" key={label}>{label}</th>)}</tr></thead>
      <tbody>{room.members.map((member,index)=>{
        const isSelf = member.id === user.id;
        const name = displayName(member);
        const isLeader = isTeamLeader(room, member);
        return <tr key={member.id}><td><div className="roster-identity">
          <Avatar name={name} index={index} image={member.avatar} />
          <strong>{name}</strong>
          {isSelf && <small className="roster-self">나</small>}
          {isLeader && <span className="roster-leader"><Icon name="crown" />팀장</span>}
        </div></td>
          <td>{member.skills || '미입력'}</td><td>{member.hours}시간</td><td>{room.teacher && room.mode==='manual' ? <select value={member.team} disabled={pending===member.id} aria-label={name+' 팀 배정'} onChange={async event=>{
            setPending(member.id);
            try { await assign(member.id,event.target.value); } finally { setPending(''); }
          }}><option value="">미배정</option>{room.options.map(team=><option value={team.id} key={team.id}>{team.name}</option>)}</select> : room.options.find(team=>team.id===member.team)?.name ?? '미배정'}</td></tr>;
      })}</tbody>
    </table></div> : <div className="empty">아직 참여한 학생이 없어요. 초대 코드를 공유하세요.</div>}
  </section>;
}

export function ProjectList({rooms, select}: {rooms: Room[]; select: (code: string)=>void}) {
  return <section className="panel"><PanelHead title="내 프로젝트" description="참여 중인 수업방과 독립 팀방을 열 수 있어요." />
    <div className="panel-body list">{rooms.length ? rooms.map(room=><button key={room.code} className="room-card" type="button" onClick={()=>select(room.code)}>
      <Icon name={room.type==='class' ? 'book' : 'folder'} /><span><strong>{room.title}</strong><small className="muted">{room.type==='class' ? '수업 프로젝트' : '독립 팀 프로젝트'} · 마감 {dateLabel(room.deadline)}</small></span></button>)
      : <p className="muted">참여 중인 방이 없어요.</p>}</div>
  </section>;
}
