import { useEffect, useRef, useState } from 'react';
import { maxSharedFileBytes, maxSubmissionFiles } from '../functions/domain.mjs';
import { Button } from './ui';
import { errorMessage, type SharedFile, type Store } from './model';

export async function encodeFile(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  for (let offset=0; offset<bytes.length; offset+=8192) {
    binary += String.fromCharCode(...bytes.subarray(offset,offset+8192));
  }
  return {name:file.name,size:file.size,content:btoa(binary)};
}

export async function readSharedFile(command: Store['command'], file: SharedFile) {
  const {content} = await command('downloadFile',{file:file.id});
  if (!content) throw new Error('파일을 찾을 수 없어요.');
  return Uint8Array.from(atob(content),char=>char.charCodeAt(0));
}

export function saveDownload(file: SharedFile, bytes: Uint8Array<ArrayBuffer>) {
  const url = URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),30000);
}

export interface PendingAttachment {file: File; inline: boolean}

export function SubmissionEditor({attachments, setAttachments, pending, initialText='', retainedCount=0}: {
  attachments: PendingAttachment[]; setAttachments: (files: PendingAttachment[]) => void; pending: boolean; initialText?: string; retainedCount?: number;
}) {
  const editor = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [error,setError] = useState('');
  function add(files: File[], inline = false) {
    if (pending || !files.length) return;
    if (retainedCount+attachments.length+files.length>maxSubmissionFiles || files.some(file=>file.size===0 || file.size>maxSharedFileBytes)) {
      setError('한 번에 최대 3개, 파일당 600KB까지 첨부할 수 있어요.');
      return;
    }
    setError('');
    setAttachments([...attachments,...files.map(file=>({file,inline}))]);
  }
  function format(prefix: string, suffix = '') {
    const area = editor.current;
    if (!area) return;
    const {selectionStart,selectionEnd,value} = area;
    const replacement = prefix+value.slice(selectionStart,selectionEnd)+suffix;
    if (value.length-selectionEnd+selectionStart+replacement.length>area.maxLength) return;
    area.setRangeText(replacement,selectionStart,selectionEnd,'select');
    area.focus();
    area.setSelectionRange(selectionStart+prefix.length,selectionEnd+prefix.length);
  }
  return <section className="submission-editor">
    <label htmlFor="submission-text"><strong>과제 제출</strong></label>
    <div className="submission-writing">
      <div className="submission-toolbar" role="group" aria-label="본문 서식">
        <Button disabled={pending} aria-label="굵게" onClick={()=>format('**','**')}><b>B</b></Button>
        <Button disabled={pending} aria-label="기울임" onClick={()=>format('_','_')}><i>I</i></Button>
        <Button disabled={pending} onClick={()=>format('- ')}>목록</Button>
      </div>
      <textarea ref={editor} id="submission-text" name="text" defaultValue={initialText} maxLength={1500} rows={10} disabled={pending}
        placeholder="작업 결과를 작성하세요. 캡처 이미지는 여기에 붙여넣을 수 있어요." onPaste={event=>{
          const images = [...event.clipboardData.files].filter(file=>/^image\/(png|jpeg|webp|gif)$/.test(file.type));
          if (images.length) {event.preventDefault();add(images,true);}
        }} />
    </div>
    <div className="submission-drop" onDragOver={event=>event.preventDefault()} onDrop={event=>{
      event.preventDefault();
      add([...event.dataTransfer.files]);
    }}>
      <Button icon="folder" disabled={pending} onClick={()=>picker.current?.click()}>내 컴퓨터에서 파일 찾기</Button>
      <input hidden ref={picker} type="file" multiple onChange={event=>{
        add([...(event.currentTarget.files ?? [])]);event.currentTarget.value='';
      }} />
      <small>파일을 여기에 끌어놓을 수도 있어요. 최대 3개 · 파일당 600KB</small>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {attachments.length>0 && <ul className="submission-attachments">{attachments.map(({file,inline},index)=><li key={index}>
      {inline && <ClipboardPreview file={file} />}
      <span>{file.name}</span><Button variant="text" disabled={pending} aria-label={file.name+' 첨부 취소'} onClick={()=>{
        setError('');setAttachments(attachments.filter((_,position)=>position!==index));
      }}>제거</Button>
    </li>)}</ul>}
  </section>;
}

function ClipboardPreview({file}: {file: File}) {
  const [url,setUrl] = useState('');
  useEffect(()=>{
    const preview = URL.createObjectURL(file);
    setUrl(preview);
    return ()=>URL.revokeObjectURL(preview);
  },[file]);
  return url && <img src={url} alt="첨부한 캡처 미리보기" />;
}

export function SubmissionAttachment({file,inline,command}: {file:SharedFile;inline:boolean;command:Store['command']}) {
  const [image,setImage] = useState('');
  const [error,setError] = useState('');
  useEffect(()=>{
    if (!inline) return;
    let active = true;
    let objectUrl = '';
    void readSharedFile(command,file).then(bytes=>{
      if (!active) return;
      const header = String.fromCharCode(...bytes.slice(0,12));
      const type = header.startsWith('\x89PNG') ? 'image/png' : header.startsWith('\xff\xd8\xff') ? 'image/jpeg'
        : header.startsWith('GIF8') ? 'image/gif' : header.startsWith('RIFF') && header.endsWith('WEBP') ? 'image/webp' : '';
      if (!type) return;
      objectUrl = URL.createObjectURL(new Blob([bytes],{type}));
      setImage(objectUrl);
    }).catch(reason=>{if (active) setError(errorMessage(reason));});
    return ()=>{active=false;if(objectUrl) URL.revokeObjectURL(objectUrl);};
  },[file.id,inline,command]);
  return <li>
    {image && <img src={image} alt={file.name} />}
    <Button icon="download" onClick={()=>void readSharedFile(command,file).then(bytes=>saveDownload(file,bytes)).catch(reason=>setError(errorMessage(reason)))}>{file.name}</Button>
    {error && <small role="alert">{error}</small>}
  </li>;
}

export function SubmissionText({text}: {text:string}) {
  return <p>{text.split(/(\*\*[^*\n]+\*\*|_[^_\n]+_)/g).map((part,index)=>
    part.startsWith('**') && part.endsWith('**') && part.length>4 ? <strong key={index}>{part.slice(2,-2)}</strong> :
    part.startsWith('_') && part.endsWith('_') && part.length>2 ? <em key={index}>{part.slice(1,-1)}</em> : part
  )}</p>;
}
