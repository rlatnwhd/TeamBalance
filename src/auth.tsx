import { useState, type FormEvent } from 'react';
import { Brand, Button, Field, Icon } from './ui';
import { errorMessage, type AuthRequest, type Role, type Store } from './model';
import { passwordChecks, passwordMax, passwordMin, SignupEmailError } from './registration.mjs';
import { SchoolFields } from './school-fields';
import { validateForm } from './form-validation';
import './account.css';

export function AuthScreen({store, signup, error, onSuccess}: {
  store: Store; signup: boolean; error: string; onSuccess: () => void;
}) {
  const [role,setRole] = useState<Role>('student');
  const [loginMethod,setLoginMethod] = useState<'school'|'email'>('school');
  const [pending,setPending] = useState<AuthRequest['method']>();
  const [failure,setFailure] = useState('');
  const [validation,setValidation] = useState('');
  const [emailError,setEmailError] = useState('');
  const [password,setPassword] = useState('');
  const [confirmation,setConfirmation] = useState('');
  const verb = signup ? '회원가입' : '로그인';
  const checks = passwordChecks(password);
  const passwordReady = checks.every(check=>check.passed);
  const passwordMatches = !!password && confirmation===password;
  async function authenticate(method: AuthRequest['method'], data?: FormData) {
    setPending(method);
    setFailure('');
    setEmailError('');
    const read = (field: string)=>data?.get(field)?.toString();
    try {
      await store.login({method,role,signup,email:read('email'),password:read('password'),name:read('name'),
        school:read('school'),department:read('department'),schoolId:read('schoolId')});
      onSuccess();
    } catch (issue) {
      if (issue instanceof SignupEmailError) setEmailError(issue.message);
      else setFailure(errorMessage(issue));
    }
    finally { setPending(undefined); }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const invalid = validateForm(event.currentTarget);
    setValidation(invalid);
    if (invalid) return;
    const fields = new FormData(event.currentTarget);
    const submittedPassword = String(fields.get('password') ?? '');
    const submittedConfirmation = String(fields.get('passwordConfirmation') ?? '');
    if (signup && !passwordChecks(submittedPassword).every(check=>check.passed)) {
      setPassword(submittedPassword);
      setValidation('비밀번호의 필수 조건을 모두 맞춰 주세요.');
      const field = event.currentTarget.elements.namedItem('password');
      if (field instanceof HTMLInputElement) field.focus();
      return;
    }
    if (signup && submittedConfirmation!==submittedPassword) {
      setPassword(submittedPassword);
      setConfirmation(submittedConfirmation);
      setValidation('비밀번호 확인을 다시 입력하세요.');
      const field = event.currentTarget.elements.namedItem('passwordConfirmation');
      if (field instanceof HTMLInputElement) field.focus();
      return;
    }
    void authenticate(signup ? 'email' : loginMethod,fields);
  }

  return <div className="account-page">
    <header className="account-top"><a href="#/" className="wordmark" aria-label="TeamBalance 홈"><Brand /></a><a href="#/">홈으로</a></header>
    <main className="account-layout" id="main">
      <aside className="account-preview">
        <span className="account-preview-label"><Icon name="board" /> 대학 팀 프로젝트 작업실</span>
        <h2>프로젝트가 모이는<br />우리의 작업실.</h2>
        <p>과제 확인부터 팀 구성과 업무 분담까지.</p>
        <img src="/workroom-overview.webp" alt="" width="1370" height="810" />
      </aside>
      <section className="account-form-panel" aria-labelledby="account-heading">
        <header><h1 id="account-heading">{verb}</h1><p>{signup ? '계정 유형을 선택하고 학교 정보를 입력하세요.' : '사용 중인 계정 유형을 선택하세요.'}</p></header>
        <div className="account-roles" aria-label="계정 유형">
          <Button icon="users" aria-pressed={role==='student'} disabled={!!pending} onClick={()=>{setRole('student');setFailure('');}}>학생</Button>
          <Button icon="book" aria-pressed={role==='professor'} disabled={!!pending} onClick={()=>{setRole('professor');setFailure('');}}>교수</Button>
        </div>
        {!signup && <>
          <div className="account-roles" aria-label="비밀번호 로그인 방식">
            <Button aria-pressed={loginMethod==='school'} disabled={!!pending} onClick={()=>{setLoginMethod('school');setFailure('');setValidation('');}}>학교·{role==='professor'?'교번':'학번'}으로 로그인</Button>
            <Button aria-pressed={loginMethod==='email'} disabled={!!pending} onClick={()=>{setLoginMethod('email');setFailure('');setValidation('');}}>이메일로 로그인</Button>
          </div>
        </>}
        <form className="account-form" noValidate onSubmit={submit} onInput={()=>setValidation('')}>
          {validation && <p className="form-error validation-notice" role="alert">{validation}</p>}
          {signup && <>
            <p className="account-required"><span aria-hidden="true">*</span> 표시된 항목은 모두 필수예요.</p>
            <div className="account-fields">
              <SchoolFields onChange={()=>setValidation('')} />
              <Field label="이름 (실명) *"><input name="name" autoComplete="name" required maxLength={32} /></Field>
              <Field label={role==='professor' ? '학번·교번 *' : '학번 *'}><input name="schoolId" required minLength={3} maxLength={32} pattern="[A-Za-z0-9\-]{3,32}" title="영문, 숫자, 하이픈 3~32자" /></Field>
            </div>
          </>}
          {signup || loginMethod==='email'
            ? <Field label={signup ? '이메일 *' : '이메일'}><input name="email" type="email" autoComplete="email" required
              aria-invalid={emailError ? true : undefined} aria-describedby={emailError ? 'signup-email-error' : undefined}
              onChange={()=>setEmailError('')} /></Field>
            : <>
              <SchoolFields schoolOnly onChange={()=>setValidation('')} />
              <Field label={role==='professor' ? '교번 또는 학번 *' : '학번 *'}>
                <input name="schoolId" autoComplete="username" required minLength={3} maxLength={32} pattern="[A-Za-z0-9\-]{3,32}" title="영문, 숫자, 하이픈 3~32자" />
              </Field>
            </>}
          {emailError && <p id="signup-email-error" className="form-error" role="alert">{emailError}</p>}
          <Field label={signup ? '비밀번호 *' : '비밀번호'}><input name="password" type="password" autoComplete={signup ? 'new-password' : 'current-password'} required
            minLength={signup ? passwordMin : 6} maxLength={signup ? passwordMax : undefined}
            aria-describedby={signup ? 'password-conditions' : undefined}
            aria-invalid={signup && password ? !passwordReady : undefined}
            onChange={signup ? event=>{setPassword(event.target.value);setFailure('');} : undefined} /></Field>
          {signup && <>
            <div className="password-validation" id="password-conditions">
              <p aria-live="polite" data-state={password ? passwordReady ? 'valid' : 'invalid' : 'neutral'}>{password ? passwordReady ? '사용할 수 있는 비밀번호예요.' : '아래 조건을 모두 충족해야 해요.' : '비밀번호 조건'}</p>
              <ul>{checks.map(check=><li key={check.label} data-state={password ? check.passed ? 'valid' : 'invalid' : 'neutral'}>
                <span aria-hidden="true">{password ? check.passed ? '✓' : '×' : '·'}</span>
                <span className="account-sr">{password ? check.passed ? '충족: ' : '미충족: ' : ''}</span>{check.label}
              </li>)}</ul>
            </div>
            <Field label="비밀번호 확인 *"><input name="passwordConfirmation" type="password" autoComplete="new-password" required maxLength={passwordMax}
              aria-describedby="password-match" aria-invalid={confirmation ? !passwordMatches : undefined}
              onChange={event=>{setConfirmation(event.target.value);setFailure('');}} /></Field>
            <p id="password-match" className="password-match" aria-live="polite" data-state={confirmation ? passwordMatches ? 'valid' : 'invalid' : 'neutral'}>
              {confirmation ? passwordMatches ? '비밀번호가 일치해요.' : '비밀번호가 일치하지 않아요.' : '비밀번호를 한 번 더 입력하세요.'}
            </p>
          </>}
          <Button type="submit" variant="primary" disabled={!!pending}>{pending ? '처리 중…' : signup ? '회원가입' : '로그인'}</Button>
        </form>
        {(failure || error) && <p className="form-error" role="alert">{failure || error}</p>}
        <div className="account-bottom"><span>{signup ? '이미 계정이 있나요?' : '아직 계정이 없나요?'}</span><a href={signup ? '#/login' : '#/signup'}>{signup ? '로그인' : '회원가입'}</a></div>
        {store.demo && <div className="account-demo"><span>계정 없이 작업실 미리 보기</span><Button disabled={!!pending} onClick={()=>void authenticate('demo')}>{role==='student' ? '학생으로 체험' : '교수로 체험'}</Button></div>}
      </section>
    </main>
  </div>;
}
