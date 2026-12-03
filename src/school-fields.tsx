import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button, Icon } from './ui';
import './directory-picker.css';

type Directory = Record<string, string[]>;
type PickerKind = 'school' | 'department';
const normalize = (value: string) => value.normalize('NFKC').replace(/\s+/g, '').toLowerCase();

function DirectoryPicker({directory, schoolOnly, school, department, onSelect, onClose}: {
  directory?: Directory; schoolOnly: boolean; school: string; department: string;
  onSelect: (school: string, department: string) => void; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const titleId = useId();
  const [step,setStep] = useState<PickerKind>(!schoolOnly && school ? 'department' : 'school');
  const [draftSchool,setDraftSchool] = useState(school);
  const [draftDepartment,setDraftDepartment] = useState(department);
  const [query,setQuery] = useState('');
  const [manual,setManual] = useState(false);
  const schools = Object.keys(directory ?? {});
  const matchedSchool = schools.find(name=>normalize(name)===normalize(draftSchool));
  const options = step==='school' ? schools : matchedSchool && directory ? directory[matchedSchool] : [];
  const current = step==='school' ? draftSchool : draftDepartment;
  const normalized = normalize(query);
  const results = normalized ? options.filter(option=>normalize(option).includes(normalized)).sort((a,b)=>
    Number(normalize(b).startsWith(normalized))-Number(normalize(a).startsWith(normalized))) : options;

  useEffect(()=>{
    const element = dialog.current;
    element?.showModal();
    search.current?.focus();
    return ()=>element?.close();
  },[]);

  useEffect(()=>{ if (list.current) list.current.scrollTop=0; },[query,step,manual]);

  function go(next: PickerKind) {
    setStep(next);
    setQuery('');
    setManual(false);
    search.current?.focus();
  }

  function choose(value: string) {
    if (schoolOnly) {
      onSelect(value,'');
    } else if (step==='school') {
      if (normalize(draftSchool)!==normalize(value)) setDraftDepartment('');
      setDraftSchool(value);
      go('department');
    } else {
      setDraftDepartment(value);
      if (manual) setQuery('');
      setManual(false);
    }
  }

  return createPortal(<dialog ref={dialog} className="directory-picker" aria-labelledby={titleId}
    onCancel={event=>{event.preventDefault();onClose();}}>
    <div className="directory-head"><h2 id={titleId}>{schoolOnly ? '학교 선택' : '학교·학과 선택'}</h2>
      <Button variant="icon" icon="close" aria-label="닫기" onClick={onClose} />
    </div>
    {!schoolOnly && <div className="directory-selection" role="group" aria-label="선택한 학교와 학과">
      <button type="button" aria-pressed={step==='school'} onClick={()=>go('school')}>
        <span><small>학교</small><strong>{draftSchool || '학교 선택'}</strong></span><Icon name="chevron" />
      </button>
      <button type="button" aria-pressed={step==='department'} disabled={!draftSchool} onClick={()=>go('department')}>
        <span><small>학과·학부</small><strong>{draftDepartment || '학과 선택'}</strong></span><Icon name="chevron" />
      </button>
    </div>}
    <div className="directory-search"><label htmlFor={titleId+'-query'}>{step==='school' ? '학교' : '학과·학부'} {manual ? '직접 입력' : '검색'}</label>
      <input id={titleId+'-query'} ref={search} type="search" autoComplete="off" maxLength={80}
        placeholder={manual ? '등록할 이름을 입력하세요' : '이름의 일부를 입력하세요'} value={query}
        onChange={event=>setQuery(event.target.value)} onKeyDown={event=>{
          if (event.key!=='Enter' || event.nativeEvent.isComposing) return;
          event.preventDefault();
          const exact = results.find(option=>normalize(option)===normalized);
          if (manual && query.trim()) choose(query.trim());
          else if (exact || (normalized && results.length===1)) choose(exact ?? results[0]);
        }} />
    </div>
    <p className="directory-count" aria-live="polite">{manual ? '입력한 이름을 사용해요.' : results.length ? `${results.length}개 항목` : '검색 결과가 없어요.'}</p>
      <ul className="directory-results" ref={list} aria-label="선택 가능한 항목">
        {!manual && results.map(option=><li key={option}><button type="button" onClick={()=>choose(option)} aria-current={option===current || undefined}>
          <span>{option}</span><Icon name="chevron" />
        </button></li>)}
      </ul>
    <div className="directory-footer">{manual ? <>
      <Button onClick={()=>{setManual(false);search.current?.focus();}}>목록 보기</Button>
      <Button variant="primary" disabled={!query.trim()} onClick={()=>choose(query.trim())}>이 이름 사용</Button>
    </> : <>
      <Button onClick={()=>{setManual(true);search.current?.focus();}}>목록에 없어요 · 직접 입력</Button>
      {!schoolOnly && <Button variant="primary" disabled={!draftSchool || !draftDepartment}
        onClick={()=>onSelect(draftSchool,draftDepartment)}>선택 완료</Button>}
    </>}</div>
  </dialog>, document.body);
}

export function SchoolFields({schoolOnly=false, onChange}: {schoolOnly?: boolean; onChange?: () => void}) {
  const [directory,setDirectory] = useState<Directory>();
  const [school,setSchool] = useState('');
  const [department,setDepartment] = useState('');
  const [pickerOpen,setPickerOpen] = useState(false);
  const [unavailable,setUnavailable] = useState(false);
  const schoolLabel = useId();

  useEffect(()=>{
    const controller = new AbortController();
    fetch('/university-departments.json',{signal:controller.signal})
      .then(response=>{
        if (!response.ok) throw new Error('School directory unavailable');
        return response.json() as Promise<Directory>;
      })
      .then(setDirectory)
      .catch(()=>{ if (!controller.signal.aborted) setUnavailable(true); });
    return ()=>controller.abort();
  },[]);

  return <>
    <div className="field school-directory-field">
      <span id={schoolLabel}>{schoolOnly ? '소속 학교 *' : '소속 학교·학과 *'}</span>
      <input type="hidden" name="school" value={school} />
      {!schoolOnly && <input type="hidden" name="department" value={department} />}
      <button className="directory-trigger" type="button" aria-labelledby={`${schoolLabel} ${schoolLabel}-value`} aria-haspopup="dialog"
        data-required-field="school" data-field-label={schoolOnly ? '소속 학교' : '소속 학교·학과'} onClick={()=>setPickerOpen(true)}>
        <span id={schoolLabel+'-value'}>{school ? school + (schoolOnly ? '' : ' · '+department) : schoolOnly ? '학교 검색·선택' : '학교와 학과 선택'}</span><Icon name="chevron" />
      </button>
    </div>
    {!schoolOnly && <p className="school-directory-hint">
        {unavailable ? '목록을 불러올 수 없어요. 검색 창에서 직접 입력할 수 있어요.' : '학교에 해당하는 학과를 선택하거나 직접 입력할 수 있어요.'}
        {' '}<a href="https://www.data.go.kr/data/15164558/fileData.do" target="_blank" rel="noreferrer">출처: 교육부 대학알리미</a>
    </p>}
    {pickerOpen && <DirectoryPicker directory={directory} schoolOnly={schoolOnly} school={school}
      department={department} onClose={()=>setPickerOpen(false)} onSelect={(nextSchool,nextDepartment)=>{
        setSchool(nextSchool);
        setDepartment(nextDepartment);
        onChange?.();
        setPickerOpen(false);
      }} />}
  </>;
}
