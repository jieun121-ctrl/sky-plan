# SKY:PLAN — 학급별 공동 일정 웹앱

학생이 학교 인증 및 학급 승인을 받은 뒤, 학급 공통 학사일정·시간표·수행평가를 확인하고 푸시 알림을 받는 PWA 프로젝트입니다.

## 현재 포함된 기능
- Google 로그인 기반 계정 생성
- 관리자 승인 전에는 서비스 접근 차단
- 학급별 Firestore 일정 및 수행평가 실시간 구독
- 월간 달력과 학급 일정 등록
- 수행평가 등록 화면
- 사진 업로드 → Cloud Vision OCR → 일정 후보 추출 → 학생 확인 후 저장
- 웹 푸시 토큰 등록 및 알림 서비스 워커
- Firebase Functions 기반 수행평가 하루 전 알림 예시
- PWA manifest 및 설치 가능한 앱 셸

## 먼저 알아둘 제한
이 프로젝트는 **배포 가능한 시작 코드**입니다. Firebase 프로젝트, Google Cloud Vision API, 웹 푸시 인증키를 설정하고 관리자 승인 화면/운영 정책을 보완해야 실제 학교에서 안전하게 운영할 수 있습니다. 이 대화에서 외부 계정에 배포하거나 Firebase 프로젝트를 생성한 것은 아닙니다.

현재 OCR 함수는 Vision의 텍스트 인식을 수행하고 날짜가 포함된 줄을 보수적으로 일정 후보로 추출합니다. 복잡한 표의 열·행 관계, 연도, 교시, 장소를 완벽히 이해하는 AI 파서는 아직 연결되지 않았습니다. 학생이 저장 전에 반드시 검토해야 합니다.

## 준비물
- Node.js 20+
- Firebase 프로젝트
- Firebase Authentication에서 Google 로그인 활성화
- Firestore Database
- Firebase Hosting 및 Cloud Functions 사용 권한
- Google Cloud Vision API 활성화 및 결제 계정/사용량 설정
- Firebase Cloud Messaging 웹 푸시 인증서(VAPID key)
- 배포용 HTTPS 도메인

## 설치
```bash
npm install
npm install --prefix functions
```

## Firebase 설정
1. Firebase Console에서 프로젝트를 생성합니다.
2. Authentication → Sign-in method → Google을 활성화합니다.
3. Firestore Database를 생성합니다.
4. 프로젝트 설정 → 웹 앱을 등록하고 설정값을 복사합니다.
5. `src.js`의 `firebaseConfig`를 실제 값으로 바꿉니다.
6. `public/firebase-messaging-sw.js`에도 동일한 Firebase 설정값을 입력합니다.
7. `src.js`의 `vapidKey`에 Firebase Console → Cloud Messaging → Web Push certificates의 공개키를 입력합니다.
8. Google Cloud Console에서 Cloud Vision API를 활성화합니다. Functions의 기본 서비스 계정에 필요한 권한을 부여합니다.

## 학교 인증 및 학급 승인
초기 상태는 `pending`입니다. 학생이 Google로 로그인하면 `users/{uid}` 문서가 생성됩니다.
학교 관리자는 Firebase Console의 Firestore에서 확인한 학생 문서에 아래 값을 설정해야 합니다.

```json
{
  "status": "approved",
  "schoolName": "학교명",
  "classId": "schoolA-1-3",
  "className": "1학년 3반",
  "displayName": "학생 이름",
  "role": "student"
}
```

- `classId`는 학급별 공동 일정 공간의 식별자입니다.
- 승인 권한은 신뢰할 수 있는 학교 관리자만 가져야 합니다.
- Firestore Rules에서 학생은 자신의 `status`나 `classId`를 변경할 수 없도록 제한합니다.
- 운영 서비스에서는 Firebase Console 직접 편집 대신, 별도의 관리자 전용 승인 페이지와 서버 측 권한 검증을 구현하세요.
- 학생 개인정보 최소 수집, 보호자/학교 동의, 보유기간, 탈퇴·삭제 절차, 관리자 감사로그를 마련한 뒤 실제 학생에게 공개하세요.

## 로컬 실행
```bash
npm run dev
```

## 배포
```bash
npx firebase-tools login
npx firebase-tools use YOUR_PROJECT_ID
npm run build
npx firebase-tools deploy
```

Functions 배포는 Blaze 요금제 및 결제 계정이 필요할 수 있습니다. 비용과 무료 사용량을 먼저 확인하세요.

## 푸시 알림 주의
- 웹 푸시는 HTTPS 환경에서 동작합니다.
- 사용자가 알림 권한을 직접 허용해야 합니다.
- iOS/iPadOS에서는 지원 버전의 Safari에서 홈 화면에 웹 앱을 추가한 뒤 알림 권한을 요청해야 합니다.
- 브라우저/기기별 제한과 배터리 절전 설정에 따라 전달이 지연될 수 있습니다.
- 현재 Functions 예시는 수행평가 하루 전 09:00 알림만 구현한 출발점입니다. 3일 전, 당일, 사용자별 시간 설정은 알림 설정 컬렉션과 중복 발송 방지 로직을 추가해 확장해야 합니다.

## 보안 전 점검
- 테스트 프로젝트와 실제 학생 데이터를 분리하세요.
- 관리자 역할을 클라이언트에서 임의로 설정하지 마세요.
- 학교 이메일 도메인만으로 본인/재학생 여부를 단정하지 말고 학교 승인 절차를 두세요.
- Cloud Vision 요청은 인증된 사용자만 호출하도록 구성했습니다.
- 알림 토큰과 계정 데이터를 외부에 공개하지 마세요.
- Firestore Rules와 Functions를 Emulator Suite로 테스트한 뒤 배포하세요.
- 현재 UI의 시간표 화면은 표시용 틀입니다. 시간표 저장/편집 컬렉션은 추가 구현이 필요합니다.
