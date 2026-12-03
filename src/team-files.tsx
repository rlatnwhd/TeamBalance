import { useEffect, useRef, useState } from 'react';
import { maxSharedFileBytes, maxSharedFiles } from '../functions/domain.mjs';
import { Button, Icon, PanelHead } from './ui';
import { dateTimeLabel, errorMessage, memberName, type Room, type SharedFile, type Store, type Team, type User } from './model';

export function TeamFiles({room, team, user, command}: {
  room: Room; team: Team; user: User; command: Store['command'];
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const [removing,setRemoving] = useState<SharedFile>();
  const deletionDialog = useRef<HTMLDialogElement>(null);
  const files = team.files ?? [];
  useEffect(()=>{
    const dialog = deletionDialog.current;
    if (!removing || !dialog) return;
    dialog.showModal();
    return ()=>dialog.close();
  },[removing]);

  async function run(operation: () => Promise<void>) {
    setBusy(true);
    setError('');
    setNotice('');
    try { await operation(); }
    catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  }
  function upload(file: File) {
    void run(async()=>{
      if (file.size < 1 || file.size > maxSharedFileBytes) throw new Error('600KB 이하의 비어 있지 않은 파일을 선택해 주세요.');
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = '';
      for (let offset=0; offset<bytes.length; offset+=8192) {
        binary += String.fromCharCode(...bytes.subarray(offset,offset+8192));
      }
      await command('uploadFile',{name:file.name,size:file.size,content:btoa(binary)});
      setNotice('팀 자료를 올렸어요.');
    });
  }
  function download(file: SharedFile) {
    void run(async()=>{
      const {content} = await command('downloadFile',{file:file.id});
      if (!content) throw new Error('파일을 찾을 수 없어요.');
      const bytes = Uint8Array.from(atob(content),char=>char.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name;
      link.click();
      window.setTimeout(()=>URL.revokeObjectURL(url),30000);
    });
  }

  return <section className="team-files">
    <PanelHead title="팀 자료실" description={`파일당 600KB · 팀당 최대 ${maxSharedFiles}개`}
      actions={<Button icon="plus" disabled={busy || files.length>=maxSharedFiles} onClick={()=>input.current?.click()}>파일 올리기</Button>} />
    <input ref={input} type="file" hidden onChange={event=>{
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = '';
      if (file) upload(file);
    }} />
    <div className="panel-body">
      {error && !removing && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="muted" role="status">{notice}</p>}
      {files.length===0 ? <p className="team-files-empty">아직 공유된 파일이 없어요.</p> :
        <ul className="team-file-list">{files.map(file=><li key={file.id}>
          <div className="team-file-info"><span className="team-file-icon"><Icon name="folder" /></span><span>
            <strong>{file.name}</strong><small>{room.members.some(member=>member.id===file.uploader) ? memberName(room,file.uploader) : file.uploader===user.id ? user.displayName || user.name : '자료 올린 사람'} · {Math.ceil(file.size/1024)}KB</small>
            <time className="muted" dateTime={new Date(file.createdAt).toISOString()}>{dateTimeLabel(file.createdAt)}</time>
          </span></div>
          <div className="actions">
            <Button icon="download" disabled={busy} aria-label={file.name+' 다운로드'} onClick={()=>download(file)}>다운로드</Button>
            {file.uploader===user.id && <Button variant="text" className="delete-text" disabled={busy} aria-label={file.name+' 삭제'} onClick={()=>{setError('');setRemoving(file);}}>삭제</Button>}
          </div>
        </li>)}</ul>}
    </div>
    {removing && <dialog ref={deletionDialog} aria-labelledby="file-delete-title" onCancel={event=>{
      event.preventDefault();
      if (!busy) {setRemoving(undefined);setError('');}
    }}>
      <div className="dialog-head"><h2 id="file-delete-title">자료를 삭제할까요?</h2></div>
      <div className="dialog-body">
        <p className="file-delete-name">{removing.name}</p>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="dialog-foot">
          <Button autoFocus disabled={busy} onClick={()=>{setRemoving(undefined);setError('');}}>취소</Button>
          <Button variant="primary" className="delete-confirm" disabled={busy} onClick={()=>void run(async()=>{
            await command('removeFile',{file:removing.id});
            setRemoving(undefined);
            setNotice('팀 자료를 삭제했어요.');
          })}>{busy ? '삭제 중…' : '삭제'}</Button>
        </div>
      </div>
    </dialog>}
  </section>;
}
