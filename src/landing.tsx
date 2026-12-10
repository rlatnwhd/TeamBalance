import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { Brand } from './ui';
import './landing.css';

function Reveal({children, className=''}: {children: ReactNode; className?: string}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(entries=>{
      if (entries.some(entry=>entry.isIntersecting)) {
        node.dataset.visible = 'true';
        observer.disconnect();
      }
    },{threshold:.16,rootMargin:'0px 0px -35px 0px'});
    observer.observe(node);
    return ()=>observer.disconnect();
  },[]);
  return <div ref={ref} className={'landing-reveal '+className} data-visible="false">{children}</div>;
}

function Avatar({children, tone='blue'}: {children: ReactNode; tone?: string}) {
  return <span className={'guide-avatar tone-'+tone}>{children}</span>;
}

function HeroPreview() {
  return <div className="hero-preview" aria-label="교수 작업실과 팀 진행 상황 미리보기">
    <div className="preview-topbar"><span className="preview-brand"><i />TeamBalance</span><span className="preview-breadcrumb">교수 작업실 <b>›</b> 메타버스 콘텐츠 프로젝트</span><span className="preview-live"><i /> 실시간 진행</span></div>
    <div className="preview-workspace">
      <aside className="preview-rail"><b>내 수업방</b><span className="preview-nav-active">▦　수업 개요</span><span>♧　팀 구성</span><span>▤　진행판</span><div className="preview-rail-room"><i /> 메타버스<br /> 콘텐츠 프로젝트</div></aside>
      <div className="preview-main">
        <div className="preview-project-head"><div><small>수업 프로젝트 · 제출 마감 12월 18일</small><strong>메타버스 콘텐츠 프로젝트</strong></div><span className="preview-code">초대 코드 <b>TBW ····</b></span></div>
        <div className="preview-stat-row"><div><small>참여 학생</small><b>8명</b></div><div><small>전체 팀</small><b>3팀</b></div><div><small>전체 완료율</small><b>50%</b></div></div>
        <div className="preview-board-head"><b>팀별 진행 현황</b><small>모든 팀을 실시간으로 확인해요</small></div>
        <div className="preview-team-list">
          {[
            {name:'1팀', people:['김','이','박'], done:'2 / 4', percent:'50%', tone:'blue'},
            {name:'2팀', people:['최','정','김'], done:'1 / 4', percent:'25%', tone:'lime'},
            {name:'3팀', people:['윤','오'], done:'3 / 4', percent:'75%', tone:'peach'}
          ].map((team,index)=><div className="preview-team-row" key={team.name} style={{'--row':index} as CSSProperties}>
            <b>{team.name}</b><div className="preview-avatar-stack">{team.people.map((person,i)=><Avatar key={person+i} tone={i===0 ? team.tone : 'violet'}>{person}</Avatar>)}</div><span>{team.done}</span><i className="preview-track"><i style={{width:team.percent}} /></i><b className="preview-percent">{team.percent}</b>
          </div>)}
        </div>
      </div>
    </div>
    <div className="float-note float-ai"><span className="float-icon">✳</span><span><small>AI 역할 분담</small><b>팀원별 업무 초안 완성</b></span><i className="float-check">✓</i></div>
    <div className="float-note float-submit"><span className="float-icon file-icon">↥</span><span><small>과제 제출</small><b>화면 설계안.png</b></span><span className="float-upload">팀 자료실에 저장</span></div>
  </div>;
}

function RoomChoiceArt() {
  return <div className="art-shell art-room" aria-hidden="true">
    <div className="art-window-bar"><span /><span /><span /><b>TeamBalance · 새 프로젝트</b></div>
    <div className="room-choice-title"><small>시작하기</small><strong>어떤 작업실을 만들까요?</strong><span>프로젝트 내용을 입력하고 팀과 공유해요.</span></div>
    <div className="room-choice-cards">
      <div className="room-choice-card teacher-card"><span className="choice-symbol">▦</span><b>교수 수업방</b><p>과제와 마감일을 등록하고<br />학생별 팀 진행을 확인해요.</p><span className="choice-pill">초대 코드 발급</span><i className="choice-spark">✳</i></div>
      <div className="room-choice-card student-card"><span className="choice-symbol">♧</span><b>학생 팀방</b><p>팀장이 방을 만들고<br />팀원과 과제를 함께 관리해요.</p><span className="choice-pill">팀장이 방장으로 시작</span></div>
    </div>
    <div className="room-flow-label"><span className="flow-pulse" /> 과제 안내 · 마감일 · 팀 배정 방식 설정</div>
  </div>;
}

function TeamAssignArt() {
  const teams = [
    {name:'1팀', members:[['김','blue'],['이','lime'],['박','peach']]},
    {name:'2팀', members:[['최','violet'],['정','peach'],['김','blue']]}
  ];
  return <div className="art-shell art-teams" aria-hidden="true">
    <div className="art-window-bar"><span /><span /><span /><b>수업방 · 팀 구성</b></div>
    <div className="team-art-head"><div><small>참여 학생 8명</small><strong>학생을 팀에 배정해요</strong></div><span className="team-count-pill">3팀</span></div>
    <div className="team-mode-strip"><b>팀 배정 방식</b><span className="mode-chip">학생 자유 선택</span><span className="mode-chip selected">교수 직접 배정</span><span className="mode-chip">랜덤 배정</span></div>
    <div className="team-art-grid">{teams.map((team,teamIndex)=><div className="team-art-card" key={team.name} style={{'--team-index':teamIndex} as CSSProperties}>
      <header><b>{team.name}</b><small>{team.members.length}명</small></header>
      {team.members.map(([name,tone],index)=><div className="member-chip" key={name+index} style={{'--member-index':index} as CSSProperties}><Avatar tone={tone}>{name}</Avatar><span>{['김수종','이준호','박서연','정하은','최현우','김민지'][teamIndex*3+index]}</span><i>✓</i></div>)}
    </div>)}</div>
    <div className="team-art-foot"><span><i /> 학생이 들어오면 목록에 표시돼요</span><b>랜덤 배정 ↗</b></div>
  </div>;
}

function AiPlanArt() {
  return <div className="art-shell art-ai" aria-hidden="true">
    <div className="art-window-bar"><span /><span /><span /><b>1팀 진행판</b><em>AI 역할 분담</em></div>
    <div className="ai-assignment"><small>과제 안내</small><b>지역 문화 공간을 소개하는 인터랙티브 콘텐츠</b><span>조사 · 기획안 · 프로토타입 · 시연 발표</span></div>
    <div className="ai-plan-head"><div><span className="ai-spark">✳</span><div><b>역할 분담 초안</b><small>팀원 3명의 선호와 가용 시간 반영</small></div></div><span className="review-badge">검토 전</span></div>
    <div className="ai-task-list">
      {[
        {title:'지역 문화 공간 조사',details:'공간의 특징과 관람 정보를 정리해요.',who:'김수종',hours:'3시간',tone:'blue'},
        {title:'사용자 흐름과 화면 기획',details:'핵심 화면과 이용 순서를 설계해요.',who:'이준호',hours:'4시간',tone:'lime'},
        {title:'인터랙션 프로토타입 제작',details:'기획한 흐름이 동작하도록 구현해요.',who:'박서연',hours:'4시간',tone:'peach'}
      ].map((task,index)=><div className="ai-task-row" key={task.title} style={{'--task-index':index} as CSSProperties}>
        <i className="task-order">0{index+1}</i><div><b>{task.title}</b><small>{task.details}</small></div><span className="ai-assignee"><Avatar tone={task.tone}>{task.who.slice(0,1)}</Avatar><span>{task.who}<small>{task.hours}</small></span></span>
      </div>)}
    </div>
    <div className="ai-review-hint"><span>초안은 업무로 바로 등록되지 않아요.</span><b>검토 후 확정</b></div>
  </div>;
}

function SubmitArt() {
  return <div className="art-shell art-submit" aria-hidden="true">
    <div className="art-window-bar"><span /><span /><span /><b>업무 열기 · 제출</b></div>
    <div className="submit-art-title"><small>1팀 · 담당자 김수종</small><strong>프로토타입 화면 제출</strong><span>완성된 화면과 작동 방식을 정리해 주세요.</span></div>
    <div className="submission-editor"><div className="editor-toolbar"><b>B</b><i>I</i><u>U</u><span /><b>≡</b><b>↗</b></div><div className="editor-body"><p>사용자가 공간의 정보를 한눈에 확인하고, 관심 장소를 선택해 자세한 내용을 볼 수 있도록 화면을 구성했습니다.</p><div className="inline-shot"><div className="shot-header"><i /><i /><i /><b>공간 탐색 화면</b></div><div className="shot-content"><span className="shot-map"/><span className="shot-lines"><i /><i /><i /></span><span className="shot-card"/></div><small>캡처 이미지를 본문에 붙여 넣었어요</small></div><span className="editor-caret" /></div></div>
    <div className="submit-art-bottom"><div className="submit-file"><span>▧</span><span><b>화면 설계안.png</b><small>제출과 함께 팀 자료실에 공유</small></span><i>✓</i></div><span className="submit-button">제출하기 <b>↗</b></span></div>
    <div className="submit-flight"><span>▧</span><i>﹏﹏›</i><b>팀 자료실</b></div>
  </div>;
}

function ProgressChatArt() {
  return <div className="art-shell art-progress" aria-hidden="true">
    <div className="art-window-bar"><span /><span /><span /><b>1팀 작업실</b><em>진행 상황</em></div>
    <div className="progress-art-layout">
      <div className="progress-art-main"><div className="progress-art-title"><div><small>팀 진행판</small><b>마감까지 함께 확인해요</b></div><span>1팀 · 3명</span></div>
        <div className="progress-columns"><div className="progress-col todo"><b><i />할 일 <small>1</small></b><div className="mini-task task-pop-one"><strong>시연 발표 자료</strong><span>담당자 김수종</span></div></div><div className="progress-col done"><b><i />완료 <small>2</small></b><div className="mini-task task-pop-two"><strong>공간 조사</strong><span>담당자 이준호</span></div><div className="mini-task task-pop-three"><strong>화면 기획</strong><span>담당자 박서연</span></div></div></div>
      </div>
      <div className="chat-mini"><header><span className="chat-mini-icon">▤</span><b>팀 채팅</b><small>3명</small></header><div className="chat-message incoming"><Avatar tone="lime">이</Avatar><span><b>이준호</b><i>기획 화면 올렸어요!</i></span></div><div className="chat-message outgoing"><i>확인했어요. 자료실에도 있어요.</i></div><div className="chat-message incoming lower"><Avatar tone="peach">박</Avatar><span><b>박서연</b><i>고마워요 🙂</i></span></div><div className="chat-mini-input">메시지 입력… <b>↑</b></div></div>
    </div>
    <div className="progress-live-note"><span className="flow-pulse" /> 교수는 모든 팀, 학생은 소속 팀만 확인</div>
  </div>;
}

function GuideStep({number, eyebrow, title, children, art, reverse=false}: {
  number: string; eyebrow: string; title: ReactNode; children: ReactNode; art: ReactNode; reverse?: boolean;
}) {
  return <Reveal className={'guide-step'+(reverse ? ' reverse' : '')}>
    <div className="guide-copy"><span className="guide-number">{number}<i /></span><p className="guide-eyebrow">{eyebrow}</p><h3>{title}</h3><p className="guide-description">{children}</p></div>
    <div className="guide-visual">{art}</div>
  </Reveal>;
}

export function Landing({signedIn}: {signedIn: boolean}) {
  const accountLink = signedIn ? '#/workspace' : '#/login';
  return <div className="landing">
    <header className="landing-top"><div>
      <a className="wordmark" href="#/" aria-label="TeamBalance 홈"><Brand /></a>
      <nav className="landing-nav" aria-label="페이지 메뉴"><a href="#how-it-works">사용 방법</a><a href="#roles">교수·학생 안내</a><a className="landing-login" href={accountLink}>{signedIn ? '작업실 열기' : '로그인'}</a></nav>
    </div></header>
    <main id="main">
      <section className="landing-intro">
        <p className="landing-kicker"><span className="kicker-dot" /> 대학 팀 프로젝트 작업실</p>
        <h1>과제부터<br className="mobile-break" /> 제출까지,<br /><span>팀플의 흐름을<br className="mobile-break" /> 한 곳에서.</span></h1>
        <p>수업방을 만들고, AI와 역할을 정하고,<br className="desktop-break" /> 팀원과 결과물을 나누는 과정을 미리 살펴보세요.</p>
        <div className="landing-hero-actions"><a className="landing-start" href={accountLink}>{signedIn ? '작업실 열기' : '로그인하고 시작하기'} <b>↗</b></a><a className="landing-how-link" href="#how-it-works">전체 사용 흐름 보기 <b>↓</b></a></div>
      </section>
      <Reveal className="landing-hero-wrap"><HeroPreview /></Reveal>
      <section className="landing-flow-strip" aria-label="TeamBalance 사용 순서 미리보기">
        <span><i>01</i> 방 만들기</span><b>→</b><span><i>02</i> 팀 구성</span><b>→</b><span><i>03</i> AI 역할 분담</span><b>→</b><span><i>04</i> 과제 제출</span><b>→</b><span><i>05</i> 진행 확인</span>
      </section>

      <section className="landing-guide" id="how-it-works">
        <div className="landing-section-heading"><p className="landing-kicker"><span className="kicker-dot" /> 사용 방법</p><h2>처음 시작부터 제출까지<br />다섯 단계로 알아봐요.</h2><p>아래 화면은 기능을 설명하는 미리보기예요. 자동으로 움직이며, 직접 선택하지 않아도 전체 흐름을 볼 수 있어요.</p></div>
        <GuideStep number="01" eyebrow="작업실 만들기" title={<>교수 수업방 또는<br />학생 팀방을 만들어요.</>} art={<RoomChoiceArt />}>
          교수는 과제 안내와 제출 마감일을 적어 수업방을 만들어요. 교수가 없는 팀은 팀장이 독립 팀방을 만들고, 만든 사람이 자동으로 팀장이 돼요. 팀원은 받은 코드를 입력해 참여합니다.
        </GuideStep>
        <GuideStep number="02" eyebrow="팀 구성" title={<>수업에 들어온 학생을<br />팀으로 나눠요.</>} art={<TeamAssignArt />} reverse>
          교수는 학생이 모두 참여한 뒤 직접 팀에 배정하거나 랜덤 배정을 실행할 수 있어요. 학생 자유 선택을 켜면 학생이 원하는 팀을 직접 고릅니다. 독립 팀방에서는 코드로 들어온 팀원이 한 팀에서 시작해요.
        </GuideStep>
        <GuideStep number="03" eyebrow="AI 역할 분담" title={<>과제와 팀원 정보를 보고<br />역할 초안을 만들어요.</>} art={<AiPlanArt />}>
          과제 안내, 마감일, 팀원의 선호 역할과 가용 시간을 참고해 AI가 담당 업무와 예상 시간을 나눠요. 초안이 곧바로 등록되지는 않아요. 교수 또는 팀장이 확인하고 고친 뒤 확정하면 진행판에 나타납니다.
        </GuideStep>
        <GuideStep number="04" eyebrow="작성하고 제출" title={<>업무를 열어 결과를 쓰고<br />화면 캡처도 본문에 넣어요.</>} art={<SubmitArt />} reverse>
          담당자는 진행판에서 업무를 열고 결과를 작성해 제출해요. 캡처 이미지는 본문에 붙여 넣을 수 있고, 파일도 함께 첨부할 수 있어요. 제출한 파일은 팀 자료실에 공유되어 팀원이 내려받을 수 있습니다.
        </GuideStep>
        <GuideStep number="05" eyebrow="공유하고 확인" title={<>진행 상황과 대화를<br />필요한 사람끼리 나눠요.</>} art={<ProgressChatArt />}>
          교수는 모든 팀의 제출과 진행률을 실시간으로 확인하고, 전체 팀 또는 선택한 팀에 업무를 전달할 수 있어요. 학생은 자기 팀의 업무와 자료만 봅니다. 채팅은 팀 전체, 팀원 1:1, 교수:팀 대화로 사용할 수 있어요.
        </GuideStep>
      </section>

      <section className="landing-roles" id="roles">
        <div className="landing-section-heading compact"><p className="landing-kicker"><span className="kicker-dot" /> 계정별 시작 안내</p><h2>내 역할에 맞게 시작하세요.</h2></div>
        <div className="role-guide-grid">
          <Reveal className="role-guide-card professor-guide"><div className="role-guide-icon">▦</div><p>교수 계정</p><h3>수업 전체를 운영해요.</h3><ol><li>교수로 회원가입하고 수업방을 만들어요.</li><li>과제 안내·마감일·팀 배정 방식을 정해요.</li><li>초대 코드를 공유하고 팀을 배정해요.</li><li>전체 진행판에서 제출과 진척을 확인해요.</li></ol><a href={accountLink}>교수로 로그인 <b>↗</b></a></Reveal>
          <Reveal className="role-guide-card student-guide"><div className="role-guide-icon">♧</div><p>학생 계정</p><h3>팀에 참여해 업무를 제출해요.</h3><ol><li>학생으로 회원가입하고 초대 코드로 참여해요.</li><li>수업방이면 교수의 팀 배정을 기다리거나 팀을 골라요.</li><li>독립 팀이면 팀장이 만든 방에 코드로 들어가요.</li><li>담당 업무를 열어 작성하고 제출해요.</li></ol><a href={accountLink}>학생으로 로그인 <b>↗</b></a></Reveal>
        </div>
      </section>
    </main>
    <footer className="site-footer"><Brand /><span>팀 프로젝트의 시작부터 제출까지</span><a href={accountLink}>{signedIn ? '작업실 열기' : '로그인'}</a></footer>
  </div>;
}
