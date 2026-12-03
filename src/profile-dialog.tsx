import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Avatar, Button, Field } from './ui';
import { errorMessage, type ProfileUpdate, type User } from './model';
import { validateForm } from './form-validation';

export type ProfileDialogKind = 'profile' | 'logout' | 'delete';

async function avatarFromFile(file: File) {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 10*1024*1024) {
    throw new Error('10MB 이하의 JPG, PNG, WebP 사진을 선택해 주세요.');
  }
  const bitmap = await createImageBitmap(file).catch(()=>{throw new Error('사진을 읽을 수 없어요. 다른 사진을 선택해 주세요.');});
  try {
    const canvas = document.createElement('canvas');
    canvas.width=192;
    canvas.height=192;
    const context=canvas.getContext('2d');
    if (!context) throw new Error('사진을 준비할 수 없어요.');
    const size=Math.min(bitmap.width,bitmap.height);
    context.fillStyle='#ffffff';
    context.fillRect(0,0,192,192);
    context.drawImage(bitmap,(bitmap.width-size)/2,(bitmap.height-size)/2,size,size,0,0,192,192);
    return canvas.toDataURL('image/jpeg',.82);
  } finally {
    bitmap.close();
  }
}

export function ProfileDialog({kind,user,demo,onClose,onDeleteClick,save,logout,deleteAccount}: {
  kind: ProfileDialogKind; user: User; demo: boolean; onClose: ()=>void; onDeleteClick: ()=>void;
  save: (data: ProfileUpdate)=>Promise<void>; logout: ()=>Promise<void>; deleteAccount: (password: string)=>Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [name,setName] = useState(user.displayName || user.name);
  const [avatar,setAvatar] = useState(user.avatar ?? '');
  const [pending,setPending] = useState(false);
  const [preparing,setPreparing] = useState(false);
  const [confirmed,setConfirmed] = useState(false);
  const [error,setError] = useState('');
  useEffect(()=>{
    const element=dialog.current;
    element?.showModal();
    return ()=>element?.close();
  },[]);
  const title=kind==='profile' ? '프로필 수정' : kind==='logout' ? '로그아웃할까요?' : '회원탈퇴할까요?';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const issue=validateForm(event.currentTarget);
    if (issue) {setError(issue);return;}
    const data=new FormData(event.currentTarget);
    if (kind==='delete' && !confirmed) return;
    setError('');
    setPending(true);
    try {
      if (kind==='profile') await save({displayName:name.trim(),avatar});
      else if (kind==='logout') await logout();
      else await deleteAccount(String(data.get('password') ?? ''));
      onClose();
    } catch (failure) {setError(errorMessage(failure));}
    finally {setPending(false);}
  }

  return <dialog ref={dialog} className="profile-dialog" aria-labelledby="profile-dialog-title"
    onCancel={event=>{event.preventDefault();if (!pending) onClose();}}>
    <div className="dialog-head"><h2 id="profile-dialog-title">{title}</h2><Button variant="icon" icon="close" aria-label="닫기" disabled={pending} onClick={onClose} /></div>
    <form className="dialog-body" noValidate onSubmit={submit}>
      {kind==='profile' && <>
        <div className="profile-photo">
          <Avatar name={name} image={avatar} />
          <div className="profile-photo-controls">
            <Field label="프로필 사진"><input type="file" accept="image/jpeg,image/png,image/webp" disabled={preparing || pending} onChange={async event=>{
              const file=event.target.files?.[0];
              event.target.value='';
              if (!file) return;
              setError('');
              setPreparing(true);
              try {setAvatar(await avatarFromFile(file));}
              catch (failure) {setError(errorMessage(failure));}
              finally {setPreparing(false);}
            }} /></Field>
            {avatar && <Button variant="text" disabled={preparing || pending} onClick={()=>setAvatar('')}>기본 이미지로 변경</Button>}
          </div>
        </div>
        <Field label="표시 이름"><input name="displayName" value={name} onChange={event=>setName(event.target.value)} maxLength={32} required /></Field>
        <p className="muted">표시 이름은 작업실 프로필에 보여요.</p>
      </>}
      {kind==='logout' && <p className="muted">현재 기기에서 TeamBalance 계정을 로그아웃합니다.</p>}
      {kind==='delete' && <>
        <div className="deletion-note">로그인 계정과 프로필이 삭제되며, 참여하던 방에서 나가요. {user.role==='professor'
          ? '내가 만든 수업방과 그 안의 업무도 삭제돼요.'
          : '내 팀방에 남은 팀원이 있으면 팀장이 바뀌고, 남은 팀원이 없으면 방이 삭제돼요.'}</div>
        {!demo && <Field label="현재 비밀번호"><input name="password" type="password" autoComplete="current-password" required /></Field>}
        <label className="confirm-deletion"><input type="checkbox" checked={confirmed} onChange={event=>setConfirmed(event.target.checked)} />삭제 내용을 확인했어요.</label>
      </>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-foot profile-dialog-actions">
        {kind==='profile' && <Button className="profile-delete-link" variant="text" disabled={pending} onClick={onDeleteClick}>회원탈퇴</Button>}
        <Button disabled={pending} onClick={onClose}>취소</Button>
        <Button type="submit" variant="primary" className={kind==='delete' ? 'profile-danger' : undefined}
          disabled={pending || preparing || (kind==='delete' && !confirmed)}>
          {pending ? '처리 중…' : kind==='profile' ? '저장' : kind==='logout' ? '로그아웃' : '회원탈퇴'}
        </Button>
      </div>
    </form>
  </dialog>;
}
