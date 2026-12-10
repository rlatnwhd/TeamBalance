# TeamBalance

React + Vite + TypeScript로 만든 대학 팀 프로젝트 웹앱입니다. 팀 구성, 과제 안내, 업무 분담, 진행률을 관리합니다.

## 실행

Node.js 22를 사용합니다.

```sh
npm install
npm run dev
```

Vite가 출력하는 로컬 주소를 열면 소개 화면이 나옵니다. 오른쪽 위 **로그인**에서 학생 또는 교수를 선택한 뒤 체험 버튼을 누르면 작업실을 볼 수 있습니다. 브라우저 체험은 같은 브라우저의 저장소를 사용합니다.

## 기능

- 교수는 과제 안내와 마감일을 등록하고 초대 코드를 발급합니다. 팀 배정은 자유 선택, 교수 직접 배정, 랜덤 배정 중 선택할 수 있습니다.
- 학생은 코드로 수업방에 참여합니다. 교수 없이 진행할 경우 학생이 독립 팀방을 만들고 팀원에게 코드를 전달합니다.
- 과제 안내는 붙여 넣거나 UTF-8 TXT/Markdown 파일에서 가져올 수 있습니다.
- 독립 팀방에서는 방을 만든 팀장이 편집·확정하고, 수업방에서는 교수와 팀의 첫 배정 학생이 분담안을 관리합니다. 예상 시간, 완료 조건, 담당자를 확인하고 진행판에 반영할 수 있습니다.
- 교수 작업실에는 모든 팀의 진행률이 표시됩니다. 학생 작업실에서는 해당 학생이 속한 팀의 진행판만 제공됩니다.

## Firebase 및 Gemini 연결

Firebase Authentication이 이메일 회원가입을 처리합니다. TeamBalance는 계정 유형·학교·학과·실명·학번 또는 교번·이메일을 Firestore의 본인 계정 문서에 직접 기록합니다. 비밀번호는 Firebase Authentication에서만 확인합니다.

회원가입의 학교·학과 검색은 [교육부 대학알리미 학과별 재적 학생 현황](https://www.data.go.kr/data/15164558/fileData.do)의 2026년 공시분에서 학교명과 학과명만 추출한 정적 목록을 사용합니다. 공시는 기준일 이후 변경 사항을 즉시 반영하지 않으므로 검색 결과에 없는 이름은 직접 입력할 수 있습니다.

### 1. 프로젝트와 웹 앱 만들기

1. [Firebase 콘솔](https://console.firebase.google.com/)에서 **프로젝트 추가**를 누릅니다. 프로젝트 이름에 `TeamBalance`를 입력합니다. 이 앱에는 Google 애널리틱스가 필수가 아닙니다.
2. 새 프로젝트의 **프로젝트 개요**에서 웹 아이콘 **`</>`**을 누릅니다. 앱 닉네임을 입력한 후 **앱 등록**을 누릅니다.
3. 등록 화면의 `firebaseConfig` 객체를 복사합니다. 나중에 다시 찾으려면 **톱니바퀴 → 프로젝트 설정 → 일반 → 내 앱 → SDK 설정 및 구성 → 구성**으로 들어갑니다.
4. [src/firebase-config.mjs](src/firebase-config.mjs)에서 `export const firebaseConfig = null;`의 `null`을 콘솔에서 복사한 객체로 교체합니다. 예시는 아래 형태입니다. 콘솔이 제공한 실제 값을 모두 유지합니다.

```js
export const firebaseConfig = {
  apiKey: "콘솔에서 복사한 웹 앱 API 키",
  authDomain: "프로젝트-ID.firebaseapp.com",
  projectId: "프로젝트-ID",
  storageBucket: "콘솔에 표시된 값",
  messagingSenderId: "콘솔에 표시된 값",
  appId: "콘솔에 표시된 값"
};
```

여기의 `apiKey`는 Firebase가 제공하는 웹 앱 구성값입니다. **Gemini API 키**와 **서비스 계정 비공개 키**는 이 파일에 넣지 않습니다.

### 2. 이메일 로그인 켜기

1. 왼쪽 메뉴 **빌드 → Authentication → 시작하기 → 로그인 방법**으로 들어갑니다.
2. **이메일/비밀번호**를 선택하고 **이메일/비밀번호** 첫 번째 스위치를 켠 뒤 저장합니다. 이메일 링크 로그인은 사용하지 않습니다.
3. **Authentication → 설정 → 승인된 도메인**에서 접속할 호스트를 확인합니다. 로컬에서 `localhost`로 테스트하려면 목록에 `localhost`를 추가합니다. 실제 서비스는 아래 배포 명령이 출력한 Firebase Hosting 주소의 호스트를 사용합니다. 입력할 때는 `https://`나 경로를 빼고 `프로젝트-ID.web.app`처럼 도메인만 넣습니다.

### 3. Firestore와 교수 계정 설정

1. **빌드 → Firestore Database → 데이터베이스 만들기**를 누릅니다. 에디션을 선택하는 화면이 나오면 **Standard**를 선택하고, 데이터베이스 ID는 **`(default)`**로 둡니다. 리전은 생성 후 바꿀 수 없으므로 신중히 고릅니다.
2. 보안 규칙은 **프로덕션 모드**로 시작합니다. 아래 명령이 저장소의 `firestore.rules`를 배포합니다.
3. 교수로 가입하려는 사용자는 이메일 인증을 완료해야 합니다. 가입 화면에서 사용자가 계정 유형을 선택합니다.

### 4. Windows PowerShell에서 배포

IDE에서 TeamBalance 폴더를 연 상태로 새 터미널을 엽니다. `프로젝트-ID`는 **Firebase 프로젝트 설정 → 일반 → 프로젝트 ID**에 나오는 값을 넣습니다.

```powershell
$projectId = 'teambalance-12345'

npm.cmd install
npm.cmd run build
npx.cmd firebase-tools login
npx.cmd firebase-tools deploy --only firestore:rules,hosting --project $projectId
```

브라우저가 열리면 Firebase 프로젝트를 만든 Google 계정으로 CLI 권한을 승인합니다. 위 명령은 Spark에서도 사용할 수 있는 호스팅과 보안 규칙을 배포합니다. 팀방 생성·참여, 파일 공유, 채팅, AI 역할 분담은 아래 Cloudflare Worker가 처리합니다. 이 프로젝트는 Cloud Functions를 사용하지 않습니다.


이 저장소에 `firebase.json`과 보안 규칙이 들어 있으므로 `firebase init`은 필요하지 않습니다. 배포가 끝나면 터미널의 **Hosting URL**을 열고 테스트합니다. 웹 앱 설정을 나중에 바꿨다면 `npm.cmd run build`를 다시 한 다음 `npx.cmd firebase-tools deploy --only hosting --project $projectId`로 프런트엔드를 갱신합니다.

### 5. 첫 로그인 확인

1. 처음 쓰는 계정은 사이트의 **회원가입**으로 들어갑니다. **학생 또는 교수**를 고르고 필수 항목을 입력한 뒤 **회원가입**을 누릅니다. 교수로 가입할 때는 인증 메일의 링크를 누른 뒤 회원가입을 한 번 더 진행해 최초 프로필을 등록합니다.
2. **Authentication → 사용자**에서 계정을 확인합니다. **Firestore Database → 데이터 → `accounts`**에서 같은 UID 문서에 `name`, `role`이 기록됐는지 확인합니다.
3. 도메인 오류가 뜨면 승인된 도메인 목록을, 가입 후 작업실이 열리지 않으면 Firestore 규칙 배포 여부와 `accounts`에 프로필이 생성됐는지 확인합니다.

학번 로그인 Worker는 팀방 변경 요청도 검증해 Firestore에 저장합니다. 내부 쓰기 권한은 방 문서와 참여자별 방 문서에 한정됩니다. Firestore는 사용자별로 공개 범위를 적용한 방 데이터를 별도로 저장하며, 클라이언트는 본인 계정 경로만 실시간 구독할 수 있습니다. Gemini를 연결한 경우, 분담안 생성 시 과제 안내문과 팀원의 가용 시간·선호 역할을 전달하며 이름과 이메일 대신 임시 팀원 식별자를 씁니다.

## 학번·교번 로그인 연결

기존 회원가입 정보의 **학교·학번(또는 교번)·계정 유형**을 조회한 뒤 Firebase Authentication에서 기존 비밀번호를 확인합니다. 다른 학교에서는 같은 번호를 사용할 수 있습니다. 같은 학교와 계정 유형에 동일한 번호가 여러 건이면 이메일로 로그인합니다. 이 기능은 Firebase Spark와 별도의 Cloudflare Workers 무료 요금제에서 사용할 수 있습니다.

1. Firebase와 같은 Google Cloud 프로젝트의 **IAM 및 관리자 → 서비스 계정**에서 로그인 전용 서비스 계정을 만들고 **Cloud Datastore Viewer** 역할을 부여합니다. 프로젝트의 기존 서비스 계정에 관리자 권한을 추가할 필요는 없습니다. 새 서비스 계정의 JSON 키를 내려받아 로컬에 보관합니다.
2. Cloudflare 계정에 로그인해 아래 PowerShell 명령을 실행합니다. `$secretFile`은 1단계에서 받은 실제 파일의 전체 경로입니다. `FIREBASE_PROJECT_ID`는 Firebase 프로젝트 ID, `FIREBASE_WEB_API_KEY`는 Firebase 웹 앱 구성의 `apiKey`, `ALLOWED_ORIGINS`는 팀밸런스 프런트의 실제 주소입니다. 로컬 테스트 주소도 허용하려면 쉼표로 구분해 `http://localhost:5173`을 추가합니다.

   ```powershell
   Set-Location school-login
   npx.cmd wrangler login
   npx.cmd wrangler deploy
   $secretFile = 'C:\Users\내이름\Downloads\team-balance-login-key.json'
   Get-Content -LiteralPath $secretFile -Raw | npx.cmd wrangler secret put FIREBASE_SERVICE_ACCOUNT
   npx.cmd wrangler secret put FIREBASE_PROJECT_ID
   npx.cmd wrangler secret put FIREBASE_WEB_API_KEY
   npx.cmd wrangler secret put ALLOWED_ORIGINS
   Set-Location ..
   ```

3. `src/school-login-config.mjs`의 `null`을 배포 결과에 나온 Worker 주소(예: `https://teambalance-school-login.계정.workers.dev`)로 바꿉니다. Worker에 대한 서비스 계정 키는 이 파일에 넣지 않습니다. Firebase Hosting을 사용 중이면 프런트 빌드 후 다시 배포합니다.

   ```powershell
   npm.cmd run build
   npx.cmd firebase-tools deploy --only hosting --project $projectId
   ```

4. 로그인 화면에서 학생 또는 교수를 선택하고, 가입할 때 등록한 학교와 학번 또는 교번, 비밀번호로 로그인합니다. 연결 전에도 이메일 로그인 경로를 사용할 수 있습니다. 이미 Worker를 연결했다면 수정된 Worker를 다시 배포합니다.

## Gemini AI 역할 분담 연결

AI 분담은 과제 안내와 마감일, 팀원의 가용 시간·선호 역할·미완료 업무를 Gemini에 보내 초안을 만듭니다. 팀원 이름·이메일은 보내지 않고 임시 ID를 사용합니다. 결과는 바로 과제로 등록되지 않으며, 팀장이나 교수가 초안을 검토하고 확정해야 진행판에 반영됩니다. 한 팀에 12명을 초과해 있으면 AI 분담을 만들 수 없습니다.

1. [Google AI Studio API 키 페이지](https://aistudio.google.com/app/apikey)에서 API 키를 만듭니다. Gemini API의 무료 사용량에는 요청 한도가 있으므로 [요금 및 무료 등급](https://ai.google.dev/gemini-api/docs/pricing)을 확인하세요.
2. PowerShell에서 프로젝트 폴더의 `school-login`으로 이동해 Worker 비밀값으로 키를 저장합니다. 입력한 키는 저장소나 웹페이지에 기록되지 않습니다.

   ```powershell
   Set-Location school-login
   npx.cmd wrangler secret put GEMINI_API_KEY
   npx.cmd wrangler deploy
   Set-Location ..
   ```

3. `wrangler secret put`이 키 입력을 요청하면 AI Studio에서 복사한 키를 붙여넣고 Enter를 누릅니다. 명령 실행 뒤 `GEMINI_API_KEY` 값은 화면에 다시 표시되지 않습니다. `wrangler.toml`은 간단한 업무 분담에 적합한 Gemini 3.5 Flash-Lite를 선택합니다. 실제 사용량과 무료 한도는 Google AI Studio의 사용량 화면에서 확인할 수 있습니다.

Firebase Spark나 Cloud Functions 설정은 AI 연결에 필요하지 않습니다. Worker에 Gemini 키를 저장한 뒤 웹 앱에서 **AI 분담안 생성**을 눌러 초안을 만들고 검토·확정하면 됩니다.

React 타입 확인은 `npm run check`, 배포용 프런트 생성은 `npm run build`를 실행합니다.
