import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { matchingTaskCopies, maxSharedFileBytes, maxSubmissionFiles, modes } from '../functions/domain.mjs';
import { Button, Field, Progress } from './ui';
import { Due, type ModalKind } from './workspace';
import { validateForm } from './form-validation';
import { encodeFile, RichSubmissionText, SubmissionAttachment, SubmissionEditor, SubmissionText, type CaptureFiles, type PendingAttachment } from './submission';
import { dateLabel, dateTimeLabel, displayName, errorMessage, memberName, membersOf, taskCreator, type Room, type SharedFile, type Store, type Task, type Team, type User } from './model';

function AssignmentFields({room, report}: {room?: Room; report: (value: string)=>void}) {
  const [assignment,setAssignment] = useState(room?.assignment ?? '');
  return <>
    <Field label="과제 안내문"><textarea name="assignment" value={assignment} onChange={event=>setAssignment(event.target.value)} required maxLength={12000} placeholder="과제 공지를 복사해 붙여넣거나 직접 작성하세요." /></Field>
    <details className="assignment-import">
      <summary>파일에 적힌 과제 내용 붙여넣기 <span className="muted">(선택)</span></summary>
      <p className="muted">메모장 파일(.txt)이나 마크다운 파일(.md)을 고르면 파일 속 글이 위 과제 안내문에 채워져요. 이미 적은 글은 파일 내용으로 바뀝니다.</p>
      <input type="file" aria-label="과제 안내문 텍스트 파일 선택" accept=".txt,.md,text/plain,text/markdown" onChange={async event=>{
      const file = event.target.files?.[0];
      if (!file) return;
      try {
        if (file.size>48000) throw new Error('12,000자 이하의 UTF-8 텍스트 파일을 선택하세요.');
        const content = new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
        if (content.length>12000) throw new Error('12,000자 이하의 UTF-8 텍스트 파일을 선택하세요.');
        setAssignment(content);
        report('');
      } catch (error) { report(errorMessage(error)); }
      }} />
    </details>
    <Field label="제출 마감일"><input type="date" name="deadline" defaultValue={room?.deadline} /></Field>
  </>;
}

function ModeField({value='free'}: {value?: Room['mode']}) {
  return <Field label="팀 배정 방식"><select name="mode" defaultValue={value}>{Object.entries(modes).map(([code,label])=><option key={code} value={code}>{label}</option>)}</select></Field>;
}

function AssigneeOptions({room,team,unassigned}: {room?: Room;team?: Team;unassigned?: boolean}) {
  return <>{unassigned && <option value="">전체</option>}{room && team && membersOf(room,team).map(member=><option key={member.id} value={member.id}>{displayName(member)}</option>)}</>;
}

function DraftFields({room,team,demo}: {room: Room; team: Team; demo: boolean}) {
  const [tasks,setTasks] = useState(team.draft ?? []);
  const members = membersOf(room,team);
  function edit(index: number, changes: Partial<Task>) {
    setTasks(current=>current.map((task,i)=>i===index ? {...task,...changes} : task));
  }
  return <>
    <p className="muted">{demo ? '브라우저 체험에서 생성한 예시입니다.' : 'Gemini가 만든 초안입니다.'} 예상 시간과 담당자를 검토한 뒤 확정하세요.</p>
    <div aria-live="polite">{members.map(member=>{
      const hours = [...team.tasks.filter(task=>task.status!=='완료'), ...tasks].filter(task=>task.assignee===member.id).reduce((sum,task)=>sum+task.hours,0);
      return <div className="policy" key={member.id}><small>{displayName(member)} · {hours}/{member.hours}시간</small><Progress value={Math.round(hours/member.hours*100)} /></div>;
    })}</div>
    {tasks.map((task,index)=><div className="draft-item" key={task.id}>
      <Field label="업무명"><input name={'title-'+index} defaultValue={task.title} required maxLength={100} /></Field>
      <p className="muted">{task.details}{task.reason && ' · '+task.reason}</p>
      <div className="fields">
        <Field label="담당자"><select name={'assignee-'+index} value={task.assignee} onChange={event=>edit(index,{assignee:event.target.value})}><AssigneeOptions room={room} team={team} /></select></Field>
        <Field label="예상 시간"><input name={'hours-'+index} type="number" min=".5" max="80" step=".5" required defaultValue={task.hours} onChange={event=>edit(index,{hours:Number(event.target.value)})} /></Field>
      </div>
    </div>)}
  </>;
}

export interface DialogState { kind: ModalKind; room?: Room; team?: Team; task?: Task; file?: SharedFile }

export function RoomDialog({state, user, demo, close, submit, fileCommand}: {
  state: DialogState; user: User; demo: boolean; close: ()=>void;
  submit: (action: string, data: Record<string,unknown>) => Promise<void>;
  fileCommand: Store['command'];
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [failure,setFailure] = useState('');
  const [pending,setPending] = useState(false);
  const [attachments,setAttachments] = useState<PendingAttachment[]>([]);
  const [editingSubmission,setEditingSubmission] = useState(false);
  const [taskScope,setTaskScope] = useState('all');
  const [targetTeams,setTargetTeams] = useState<string[]>(()=>state.team ? [state.team.id] : []);
  const [taskFiles,setTaskFiles] = useState<File[]>([]);
  const [linkMatching,setLinkMatching] = useState(false);
  const {kind,room,team,task,file} = state;
  const canLinkMatches = !!(room?.teacher && task && !task.groupId && task.createdBy===user.id && matchingTaskCopies(room,task).length>1);
  const bulkTask = !!task?.groupId || linkMatching;
  const targetTeam = !task && room?.teacher && taskScope==='selected' && targetTeams.length===1
    ? room.teams.find(entry=>entry.id===targetTeams[0]) : team;
  const matchingOption = canLinkMatches && <Field label="모든 팀의 동일한 업무에 적용">
    <input type="checkbox" checked={linkMatching} onChange={event=>setLinkMatching(event.target.checked)} />
  </Field>;
  const professor = user.role==='professor';
  const mayEditSubmission = !!task?.submission && (task.submission.submittedBy || task.assignee)===user.id;
  const canSubmitTask = kind==='submitTask' && !!task && (task.submission ? mayEditSubmission && editingSubmission :
    !!team && room?.self?.team===team.id && (!task.assignee || task.assignee===user.id));
  const retainedCount = task?.submission?.attachments?.length ?? 0;
  const captures: CaptureFiles = {};
  for (const attachment of task?.submission?.attachments ?? []) {
    const file = team?.files?.find(entry=>entry.id===attachment.id);
    if (attachment.inline && attachment.key && file) captures[attachment.key] = file;
  }
  useEffect(()=>{
    const dialog = ref.current;
    dialog?.showModal();
    return ()=>dialog?.close();
  },[]);
  let title = '';
  let label = '저장';
  let content: ReactNode;
  switch (kind) {
    case 'create':
      title = professor ? '수업방 만들기' : '팀방 만들기'; label = '방 만들기';
      content = <>{!professor && <p className="room-leader-note"><strong>방을 만드는 사람이 자동으로 팀장이 돼요.</strong> 방을 만든 뒤 초대 코드를 팀원에게 공유하세요.</p>}
        <Field label="프로젝트 이름"><input name="title" required maxLength={100} placeholder="프로젝트 이름을 입력하세요." /></Field>
        <AssignmentFields report={setFailure} />
        {professor && <div className="fields"><Field label="팀 수"><input type="number" name="count" min={2} max={12} defaultValue={3} required /></Field><ModeField /></div>}</>;
      break;
    case 'assignment':
      title = '과제 안내 수정'; content = <AssignmentFields room={room} report={setFailure} />; break;
    case 'brief':
      title = '과제 안내'; content = <><p className="brief">{room?.assignment}</p><Due date={room?.deadline ?? ''} /></>; break;
    case 'join':
      title = '코드로 참여'; label = '참여';
      content = <Field label="초대 코드"><input name="code" required maxLength={20} autoComplete="off" autoCapitalize="characters" placeholder="받은 초대 코드를 입력하세요" /></Field>;
      break;
    case 'policy':
      title = '팀 배정 설정';
      content = <><ModeField value={room?.mode} />
        <Field label="팀 수"><input type="number" name="count" min={2} max={12} step={1} defaultValue={room?.options.length} required /></Field>
        <p className="muted">팀 수를 줄이면 마지막 팀부터 제거돼요. 학생, 업무, 자료가 있는 팀은 먼저 비워 주세요.</p>
      </>;
      break;
    case 'choose':
      title = '팀 선택'; label = '팀 선택';
      content = <Field label="참여할 팀"><select name="team" defaultValue={room?.self?.team || room?.options[0]?.id}>{room?.options.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>;
      break;
    case 'shuffle':
      title = '랜덤 배정'; label = title;
      content = <p className="muted">참여 학생 전체를 다시 배정합니다. 이동하는 학생의 기존 업무는 미배정으로 바뀌어요.</p>;
      break;
    case 'transferLeader':
      title = '팀장 넘기기'; label = '팀장 권한 넘기기';
      content = <>
        <p className="muted">선택한 팀원이 팀장이 되고, 내 계정은 일반 팀원으로 남아요.</p>
        <Field label="새 팀장"><select name="member" required defaultValue="">
          <option value="">팀원을 선택하세요</option>
          {room?.members.filter(member => member.team === room.self?.team && member.id !== room.self?.id)
            .map(member => <option key={member.id} value={member.id}>{displayName(member)}</option>)}
        </select></Field>
      </>;
      break;
    case 'profile':
      title = '내 팀원 정보';
      content = <><Field label="선호 역할"><input name="skills" maxLength={180} defaultValue={room?.self?.skills} placeholder="예: 자료 조사, UI 디자인" /></Field>
        <Field label="가용 시간 (시간)"><input type="number" name="hours" min=".5" max="80" step=".5" required defaultValue={room?.self?.hours ?? 5} /></Field></>;
      break;
    case 'task':
      title = task ? '업무 수정' : '업무 추가';
      content = <><input type="hidden" name="id" value={task?.id ?? ''} /><Field label="업무명"><input name="title" required maxLength={100} defaultValue={task?.title} /></Field>
        <Field label="완료 조건"><textarea name="details" maxLength={300} defaultValue={task?.details} /></Field>
        {matchingOption}
        {task && bulkTask && <><input type="hidden" name="scope" value="matching" /><p className="muted">같은 업무를 받은 모든 팀에 수정 사항이 적용돼요. 팀별 제출 내용은 유지돼요.</p></>}
        {room?.teacher && !task && <Field label="대상 팀"><select name="scope" value={taskScope} onChange={event=>setTaskScope(event.target.value)}>
          <option value="all">전체 팀</option><option value="selected">특정 팀 선택</option>
        </select></Field>}
        {room?.teacher && !task && taskScope==='selected' && <fieldset className="task-targets">
          <legend>업무를 전달할 팀</legend>
          {room.options.map(entry=><label key={entry.id}><input type="checkbox" name="targetTeams" value={entry.id} checked={targetTeams.includes(entry.id)}
            onChange={event=>setTargetTeams(current=>event.target.checked ? [...current,entry.id] : current.filter(id=>id!==entry.id))} />{entry.name}</label>)}
        </fieldset>}
        {room?.teacher && !task && taskScope==='all' && <p className="muted">모든 팀에 같은 업무를 등록하고 팀별로 제출을 받아요.</p>}
        <div className="fields">{!bulkTask && (!room?.teacher || task || (taskScope==='selected' && targetTeams.length===1)) && <Field label="담당자">{task?.submission && <input type="hidden" name="assignee" value={task.assignee} />}<select key={targetTeam?.id} name={task?.submission ? undefined : 'assignee'} disabled={!!task?.submission} defaultValue={task?.assignee ?? ''}><AssigneeOptions room={room} team={targetTeam} unassigned /></select></Field>}
          <Field label="예상 시간"><input name="hours" type="number" min=".5" max="80" step=".5" required defaultValue={task?.hours ?? 1} /></Field></div>
        <Field label="업무 안내 파일 첨부"><input type="file" multiple disabled={pending} onChange={event=>{
          const selected = [...(event.currentTarget.files ?? [])];
          event.currentTarget.value = '';
          if ((task?.files?.length ?? 0)+taskFiles.length+selected.length>maxSubmissionFiles ||
              selected.some(file=>!file.size || file.size>maxSharedFileBytes)) {
            setFailure('업무 하나에 파일을 최대 3개, 각각 600KB까지 첨부할 수 있어요.');
            return;
          }
          setFailure('');
          setTaskFiles([...taskFiles,...selected]);
        }} /></Field>
        {!!taskFiles.length && <ul className="submission-attachments">{taskFiles.map((file,index)=><li key={index}>
          <span>{file.name}</span><Button disabled={pending} onClick={()=>setTaskFiles(taskFiles.filter((_,position)=>position!==index))}>제거</Button>
        </li>)}</ul>}
      </>;
      break;
    case 'submitTask':
      title = task?.title ?? '업무 상세';
      label = editingSubmission ? '수정 저장' : '제출하기';
      content = task && room && <>
        <div className="task-detail-meta">
          <span>만든 사람 <b>{displayName(taskCreator(room,task))}</b></span>
          <span>담당자 <b>{task.assignee ? memberName(room,task.assignee) : '전체'}</b></span>
          <span>마감 <b>{dateLabel(task.due)}</b></span>
        </div>
        {task.details && <section className="task-detail-section"><h3>업무 안내</h3><p>{task.details}</p></section>}
        {!!task.files?.length && <section className="task-detail-section"><h3>업무 안내 파일</h3><ul className="submission-attachments">
          {task.files.map(file=><SubmissionAttachment key={file.id} file={file} inline={false} command={fileCommand} />)}
        </ul></section>}
        {task.submission && !editingSubmission ? <section className="task-detail-section submission-result">
          <div className="submission-result-head">
            <div><h3>제출 내용</h3>
              {task.submission.submittedBy && <small className="muted">제출자 {room.members.some(member=>member.id===task.submission?.submittedBy) ? memberName(room,task.submission.submittedBy) : '이전 팀원'}</small>}
              <small className="muted">{dateTimeLabel(task.submission.submittedAt)} 제출</small>
              {task.submission.updatedAt && <small className="muted">{dateTimeLabel(task.submission.updatedAt)} 수정</small>}
            </div>
            {mayEditSubmission && <Button icon="edit" onClick={()=>setEditingSubmission(true)}>제출 내용 수정</Button>}
          </div>
          <div className="submission-result-body">{task.submission.body
            ? <RichSubmissionText body={task.submission.body} captures={captures} command={fileCommand} />
            : task.submission.text && <SubmissionText text={task.submission.text} />}</div>
          <ul className="submission-attachments">{task.submission.attachments?.map(attachment=>{
            if (attachment.inline && attachment.key) return null;
            const file = team?.files?.find(entry=>entry.id===attachment.id);
            return file && <SubmissionAttachment key={file.id} file={file} inline={attachment.inline} command={fileCommand} />;
          })}</ul>
        </section> : canSubmitTask ? <>
          <input type="hidden" name="id" value={task.id} />
          {editingSubmission && <input type="hidden" name="edit" value="true" />}
          <SubmissionEditor attachments={attachments} setAttachments={setAttachments} pending={pending}
            initialText={task.submission?.text} initialBody={task.submission?.body} retainedCount={retainedCount} captures={captures} command={fileCommand} />
          <p className="muted">{editingSubmission ? `기존 첨부 ${retainedCount}개는 유지돼요. 파일 삭제는 팀 자료실에서 할 수 있어요.` : '제출하면 업무가 완료로 바뀌어요.'}</p>
        </> : <p className="muted">아직 제출된 내용이 없어요.</p>}
      </>;
      break;
    case 'deleteTask':
      title = '업무를 삭제할까요?'; label = '삭제';
      content = <>
        <input type="hidden" name="id" value={task?.id ?? ''} />
        {matchingOption}
        {bulkTask && <input type="hidden" name="scope" value="matching" />}
        <p className="file-delete-name"><strong>{task?.title}</strong></p>
        <p className="muted">{bulkTask ? '같은 업무를 받은 모든 팀에서 업무와 제출 내용이 삭제돼요.' : '삭제한 업무는 되돌릴 수 없어요. 제출한 내용이 있으면 함께 삭제돼요.'}</p>
      </>;
      break;
    case 'removeTaskFile':
      title = '업무 첨부 파일을 삭제할까요?'; label = '삭제';
      content = <>
        <input type="hidden" name="id" value={task?.id ?? ''} />
        <input type="hidden" name="file" value={file?.id ?? ''} />
        <p className="file-delete-name"><strong>{file?.name}</strong></p>
        {task?.groupId && <p className="muted">같은 업무를 받은 모든 팀에서 파일이 삭제돼요.</p>}
      </>;
      break;
    case 'draft':
      title = '분담안 검토'; label = '분담 확정';
      content = room && team && <DraftFields room={room} team={team} demo={demo} />;
      break;
  }
  async function perform(action: string, data: Record<string,unknown>) {
    setFailure('');
    setPending(true);
    try {
      if (action==='submitTask') data.attachments = await Promise.all(attachments.map(async({file,inline,key})=>({...await encodeFile(file),inline,key})));
      if (action==='task') data.attachments = await Promise.all(taskFiles.map(encodeFile));
      await submit(action,data);
    }
    catch (error) { setFailure(errorMessage(error)); }
    finally { setPending(false); }
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const invalid = validateForm(event.currentTarget);
    if (invalid) {
      setFailure(invalid);
      return;
    }
    const fields = new FormData(event.currentTarget);
    const data: Record<string,unknown> = Object.fromEntries(fields);
    if (kind==='task' && data.scope==='selected') {
      if (!targetTeams.length) {setFailure('업무를 전달할 팀을 하나 이상 선택해 주세요.');return;}
      data.targetTeams = targetTeams;
    }
    if (kind==='submitTask' && !String(data.text ?? '').trim() && !attachments.length && !retainedCount) {
      setFailure('제출 내용을 작성하거나 파일을 첨부해 주세요.');
      return;
    }
    if (kind==='draft') data.tasks = team?.draft?.map((item,index)=>({
      ...item,title:fields.get('title-'+index),assignee:fields.get('assignee-'+index),hours:fields.get('hours-'+index)
    }));
    void perform(kind==='draft' ? 'confirm' : kind,data);
  }
  return <dialog id="dialog" ref={ref} className={kind==='draft' || kind==='submitTask' ? 'large' : undefined} aria-labelledby="dialog-title" onCancel={event=>{event.preventDefault();if(!pending) close();}}>
    <div className="dialog-head"><h2 id="dialog-title">{title}</h2><Button variant="icon" icon="close" aria-label="닫기" disabled={pending} onClick={close} /></div>
    {kind==='brief' || (kind==='submitTask' && !canSubmitTask) ? <div className="dialog-body">{content}</div> : <form className="dialog-body" noValidate onSubmit={save}>
      {content}{failure && <p className="form-error" role="alert">{failure}</p>}
      <div className="dialog-foot">
        {kind==='draft' && <Button disabled={pending} onClick={()=>void perform('discard',{})}>초안 삭제</Button>}
        {(kind==='deleteTask' || kind==='removeTaskFile') && <Button autoFocus disabled={pending} onClick={close}>취소</Button>}
        {kind==='submitTask' && editingSubmission && <Button disabled={pending} onClick={()=>{
          setAttachments([]); setFailure(''); setEditingSubmission(false);
        }}>취소</Button>}
        <Button type="submit" variant="primary" className={kind==='deleteTask' || kind==='removeTaskFile' ? 'delete-confirm' : undefined} disabled={pending}>{label}</Button>
      </div>
    </form>}
  </dialog>;
}
