# MOMENT HOCKEY DOWNLOADER

YouTube 영상 주소를 붙여 넣으면 MP4 파일로 저장하는 Mac 앱입니다. 저장한 파일은 MOMENT HOCKEY VIDEO에서 바로 열 수 있습니다.

직접 촬영했거나, 소유하거나, 사용 허락을 받은 영상만 저장하세요.

## 기능
- 주소 붙여넣기 → 불러오기: 제목, 길이, 미리보기 그림 표시
- 화질: 가장 좋은 화질 / 1080p / 720p / 480p / 360p. Mac과 QuickTime, MOMENT HOCKEY VIDEO에서 잘 열리는 H.264 MP4를 우선으로 받음
- 전체 영상 또는 일부 구간만(시작·끝 시간). "정확한 시간에 자르기"를 켜면 다시 인코딩해서 정확히 자름
- 저장 폴더 선택(기억됨), 진행률·속도·남은 시간, 취소
- 완료 후 Finder에서 보기 / 바로 열기
- 다운로드 엔진(yt-dlp) 하루 한 번 자동 업데이트 + 수동 업데이트 버튼. YouTube가 바뀌어 다운로드가 안 될 때 누르면 대부분 해결됨

## 들어 있는 프로그램
- [yt-dlp](https://github.com/yt-dlp/yt-dlp) (Unlicense): 영상 정보 읽기와 다운로드
- [Deno](https://github.com/denoland/deno) (MIT): yt-dlp가 YouTube를 처리할 때 필요한 JavaScript 실행기
- ffmpeg (ffmpeg-static, GPL): 영상과 소리 합치기, 구간 자르기

## 설치 파일 만들기
- GitHub에 올리면 `.github/workflows/downloader.yml`이 Mac(Apple silicon)용 .dmg를 만듭니다. Actions 탭 → 해당 실행 → Artifacts에서 받기.
- Mac에서 직접: `npm install && npm run fetch-bin && CSC_IDENTITY_AUTO_DISCOVERY=false npm run dist:mac`

서명하지 않은 앱이라 처음 열 때 "확인되지 않은 개발자" 경고가 나오면, 앱을 오른쪽 클릭 → 열기를 누르면 됩니다.
