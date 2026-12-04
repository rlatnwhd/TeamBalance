import { useEffect, useRef, useState } from 'react';
import { maxSharedFileBytes, maxSubmissionFiles } from '../functions/domain.mjs';
import { Button, Icon } from './ui';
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

export interface PendingAttachment {file: File; inline: boolean; key: string}
export type CaptureFiles = Record<string, SharedFile>;

const bodyTags = new Set(['DIV','P','BR','B','STRONG','I','EM','U','S','STRIKE','UL','OL','LI','SPAN','H3','H4','BLOCKQUOTE']);
function cleanBody(html: string) {
  const source = document.createElement('template');
  source.innerHTML = html;
  const output = document.createElement('div');
  function copy(node: Node, parent: HTMLElement) {
    if (node.nodeType===Node.TEXT_NODE) { parent.append(node.textContent ?? ''); return; }
    if (!(node instanceof HTMLElement)) return;
    if (node.tagName==='IMG') {
      if (!/^[\da-f-]{36}$/.test(node.dataset.capture ?? '')) return;
      const image = document.createElement('img');
      image.dataset.capture = node.dataset.capture;
      image.alt = '캡처 이미지';
      const width = Number(node.dataset.width);
      if (Number.isInteger(width) && width>=15 && width<=100) {
        image.dataset.width = String(width);
        image.style.width = width+'%';
      }
      parent.append(image);
      return;
    }
    if (['SCRIPT','STYLE','IFRAME','OBJECT','TEMPLATE'].includes(node.tagName)) return;
    const target = bodyTags.has(node.tagName) ? document.createElement(node.tagName.toLowerCase()) : parent;
    if (target!==parent) {
      if (['left','right','center','justify'].includes(node.style.textAlign)) target.style.textAlign = node.style.textAlign;
      parent.append(target);
    }
    for (const child of node.childNodes) copy(child,target);
  }
  for (const node of source.content.childNodes) copy(node,output);
  return output;
}

function mountBody(target: HTMLElement, html: string, captures: CaptureFiles, command: Store['command']) {
  const safe = cleanBody(html);
  let active = true;
  const urls: string[] = [];
  for (const image of safe.querySelectorAll('img[data-capture]')) {
    const file = captures[image.getAttribute('data-capture') ?? ''];
    if (!file) {image.remove();continue;}
    void readSharedFile(command,file).then(bytes=>{
      if (!active) return;
      const url = captureUrl(bytes);
      if (!url) return;
      urls.push(url);
      image.setAttribute('src',url);
    }).catch(()=>{if (active) image.setAttribute('alt','캡처 이미지를 불러오지 못했어요.');});
  }
  target.replaceChildren(...safe.childNodes);
  return ()=>{active=false;urls.forEach(url=>URL.revokeObjectURL(url));};
}

function captureUrl(bytes: Uint8Array<ArrayBuffer>) {
  const header = String.fromCharCode(...bytes.slice(0,12));
  const type = header.startsWith('\x89PNG') ? 'image/png' : header.startsWith('\xff\xd8\xff') ? 'image/jpeg'
    : header.startsWith('GIF8') ? 'image/gif' : header.startsWith('RIFF') && header.endsWith('WEBP') ? 'image/webp' : '';
  return type ? URL.createObjectURL(new Blob([bytes],{type})) : '';
}

const formatTools = [
  ['bold','굵게','B'],['italic','기울임','𝑰'],['underline','밑줄','U̲'],['strikeThrough','취소선','S̶'],
  ['justifyLeft','왼쪽 정렬','왼쪽'],['justifyCenter','가운데 정렬','가운데'],['justifyRight','오른쪽 정렬','오른쪽'],
  ['insertUnorderedList','글머리 기호','• 글머리'],['insertOrderedList','번호 매기기','1. 번호']
];

export function SubmissionEditor({attachments, setAttachments, pending, initialText='', initialBody='', retainedCount=0, captures, command}: {
  attachments: PendingAttachment[]; setAttachments: (files: PendingAttachment[]) => void; pending: boolean; initialText?: string; retainedCount?: number;
  initialBody?:string; captures:CaptureFiles; command:Store['command'];
}) {
  const editor = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const textField = useRef<HTMLInputElement>(null);
  const bodyField = useRef<HTMLInputElement>(null);
  const initial = useRef({initialBody,initialText,captures,command});
  const pendingUrls = useRef<string[]>([]);
  const [error,setError] = useState('');
  const [activeFormats,setActiveFormats] = useState<string[]>([]);
  const [selectedImage,setSelectedImage] = useState<HTMLImageElement>();
  const [imageWidth,setImageWidth] = useState(100);
  function refreshFormats() {
    const selection = window.getSelection();
    if (!editor.current?.contains(selection?.anchorNode ?? null)) return;
    setActiveFormats(formatTools.filter(([action])=>document.queryCommandState(action)).map(([action])=>action));
  }
  function sync() {
    const area = editor.current;
    if (area && textField.current && bodyField.current) {
      textField.current.value = area.innerText.replaceAll('\u200b','');
      bodyField.current.value = cleanBody(area.innerHTML).innerHTML;
    }
  }
  useEffect(()=>{
    const area = editor.current;
    if (!area) return;
    const initialValue = initial.current;
    if (!initialValue.initialBody) area.textContent = initialValue.initialText;
    const dispose = initialValue.initialBody ? mountBody(area,initialValue.initialBody,initialValue.captures,initialValue.command) : undefined;
    sync();
    document.addEventListener('selectionchange',refreshFormats);
    return ()=>{dispose?.();document.removeEventListener('selectionchange',refreshFormats);pendingUrls.current.forEach(url=>URL.revokeObjectURL(url));};
  },[]);
  function selectImage(image?: HTMLImageElement) {
    selectedImage?.removeAttribute('data-selected');
    setSelectedImage(image);
    if (image) {
      image.dataset.selected = 'true';
      setImageWidth(Number(image.dataset.width) || Math.min(100,Math.max(15,Math.round(image.offsetWidth / Math.max(1,editor.current?.clientWidth ?? 1)*100))));
      window.getSelection()?.removeAllRanges();
    }
  }
  function resizeImage(width: number) {
    if (!selectedImage) return;
    selectedImage.dataset.width = String(width);
    selectedImage.style.width = width+'%';
    setImageWidth(width);
    sync();
  }
  function add(files: File[], inline = false) {
    if (pending || !files.length) return;
    if (retainedCount+attachments.length+files.length>maxSubmissionFiles || files.some(file=>file.size===0 || file.size>maxSharedFileBytes)) {
      setError('한 번에 최대 3개, 파일당 600KB까지 첨부할 수 있어요.');
      return;
    }
    setError('');
    const entries = files.map(file=>({file,inline,key:crypto.randomUUID()}));
    const area = editor.current;
    if (inline && area) {
      const selection = window.getSelection();
      const range = selection?.rangeCount && area.contains(selection.anchorNode) && area.contains(selection.focusNode)
        ? selection.getRangeAt(0) : document.createRange();
      if (!area.contains(range.commonAncestorContainer)) {range.selectNodeContents(area);range.collapse(false);}
      range.deleteContents();
      const fragment = document.createDocumentFragment();
      for (const entry of entries) {
        const image = document.createElement('img');
        image.dataset.capture = entry.key;
        image.alt = '붙여넣은 캡처 이미지';
        image.src = URL.createObjectURL(entry.file);
        pendingUrls.current.push(image.src);
        fragment.append(image);
      }
      const after = document.createTextNode('\u200b');
      fragment.append(after);
      range.insertNode(fragment);
      range.setStartAfter(after);
      range.collapse(true);
      selection?.removeAllRanges();
      selection?.addRange(range);
      sync();
    }
    setAttachments([...attachments,...entries]);
  }
  return <section className="submission-editor">
    <strong id="submission-label">과제 제출</strong>
    <div className="submission-writing">
      <div className="submission-toolbar" role="group" aria-label="본문 서식">
        {formatTools.map(([action,label,glyph])=><Button key={action} disabled={pending} aria-label={label} title={label}
          aria-pressed={activeFormats.includes(action)}
          data-format={action} onMouseDown={event=>event.preventDefault()} onClick={()=>{
            editor.current?.focus();document.execCommand(action);sync();refreshFormats();
          }}>{glyph}</Button>)}
      </div>
      {selectedImage && <div className="submission-image-controls">
        <label>사진 너비 <input type="range" min={15} max={100} value={imageWidth} disabled={pending}
          onChange={event=>resizeImage(Number(event.currentTarget.value))} /></label>
        <output>{imageWidth}%</output>
        <Button disabled={pending} onClick={()=>resizeImage(100)}>가득 채우기</Button>
        <Button variant="text" onClick={()=>selectImage()}>닫기</Button>
      </div>}
      <input type="hidden" name="text" ref={textField} />
      <input type="hidden" name="body" ref={bodyField} />
      <div ref={editor} className="submission-content" role="textbox" aria-multiline="true" aria-labelledby="submission-label"
        contentEditable={!pending} data-placeholder="작업 결과를 작성하세요. 캡처는 본문에 붙여넣을 수 있어요."
        onMouseDown={event=>{if(event.target instanceof HTMLImageElement) event.preventDefault();}}
        onClick={event=>selectImage(event.target instanceof HTMLImageElement ? event.target : undefined)}
        onDrop={event=>event.preventDefault()} onInput={()=>{
          if (selectedImage && !editor.current?.contains(selectedImage)) selectImage();
          sync();
          const retained = attachments.filter(entry=>!entry.inline || !!editor.current?.querySelector('[data-capture="'+entry.key+'"]'));
          if (retained.length!==attachments.length) setAttachments(retained);
        }} onPaste={event=>{
          event.preventDefault();
          const images = [...event.clipboardData.files].filter(file=>/^image\/(png|jpeg|webp|gif)$/.test(file.type));
          if (images.length) add(images,true);
          else document.execCommand('insertText',false,event.clipboardData.getData('text/plain'));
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
    {attachments.some(entry=>!entry.inline) && <ul className="submission-attachments">{attachments.filter(entry=>!entry.inline).map(({file,key})=><li key={key}>
      <span className="submission-file-label"><Icon name="folder" /><span>{file.name}</span></span><Button className="danger-outline" disabled={pending} aria-label={file.name+' 첨부 취소'} onClick={()=>{
        setError('');setAttachments(attachments.filter(entry=>entry.key!==key));
      }}>제거</Button>
    </li>)}</ul>}
  </section>;
}

export function RichSubmissionText({body,captures,command}: {body:string;captures:CaptureFiles;command:Store['command']}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(()=>{if(ref.current) return mountBody(ref.current,body,captures,command);},[body,captures,command]);
  return <div className="submission-rendered" ref={ref} />;
}

export function SubmissionAttachment({file,inline,command,remove}: {file:SharedFile;inline:boolean;command:Store['command'];remove?:()=>void}) {
  const [image,setImage] = useState('');
  const [error,setError] = useState('');
  useEffect(()=>{
    if (!inline) return;
    let active = true;
    let objectUrl = '';
    void readSharedFile(command,file).then(bytes=>{
      if (!active) return;
      objectUrl = captureUrl(bytes);
      setImage(objectUrl);
    }).catch(reason=>{if (active) setError(errorMessage(reason));});
    return ()=>{active=false;if(objectUrl) URL.revokeObjectURL(objectUrl);};
  },[file.id,inline,command]);
  return <li>
    {image ? <img src={image} alt={file.name} /> : <span className="submission-file-label"><Icon name="folder" /><span>{file.name}</span></span>}
    <div className="actions"><Button icon="download" aria-label={file.name+' 다운로드'} onClick={()=>void readSharedFile(command,file).then(bytes=>saveDownload(file,bytes)).catch(reason=>setError(errorMessage(reason)))}>다운로드</Button>
      {remove && <Button className="danger-outline" aria-label={file.name+' 삭제'} onClick={remove}>삭제</Button>}</div>
    {error && <small role="alert">{error}</small>}
  </li>;
}

export function SubmissionText({text}: {text:string}) {
  return <p>{text.split(/(\*\*[^*\n]+\*\*|_[^_\n]+_)/g).map((part,index)=>
    part.startsWith('**') && part.endsWith('**') && part.length>4 ? <strong key={index}>{part.slice(2,-2)}</strong> :
    part.startsWith('_') && part.endsWith('_') && part.length>2 ? <em key={index}>{part.slice(1,-1)}</em> : part
  )}</p>;
}
