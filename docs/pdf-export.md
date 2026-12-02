# 포트폴리오 PDF 갱신

상단 PDF 저장은 검증한 두 파일을 내려받습니다. 고화질 원본을 한 번 인쇄하고, 같은 PDF의 이미지 데이터만 압축하여 제출용을 만듭니다. 페이지를 이미지로 바꾸지 않으므로 본문 선택과 링크가 유지됩니다. 제출용은 다운로드 직전에도 실제 바이트 수와 SHA-256을 검사합니다.

## 내용이나 도식 수정 후

1. `node scripts/prepare-portfolio-pdf.cjs`를 실행합니다.
2. 저장소 루트를 로컬 HTTP 서버로 열고 Chrome에서 `/.local/pdf-export-source.html`에 접속합니다.
3. **인쇄 원본 준비 → 인쇄**를 누릅니다. 용지 A3, 세로, 배율 100%, 여백 없음, 배경 그래픽 켜짐, 머리글/바닥글 꺼짐으로 PDF를 저장합니다. `portfolio-pdf-renderer.js`가 정지 도식, 펼친 설명과 웹 링크를 구성합니다.
4. Python의 pypdf와 Pillow가 있는 환경에서 실행합니다.

   ```sh
   python scripts/build-portfolio-pdfs.py /absolute/path/portfolio-high-quality.pdf
   node scripts/verify-portfolio-pdfs.cjs
   ```

5. 두 PDF를 Poppler 등으로 렌더링하여 **모든 쪽과 페이지 경계**를 확인합니다. 자동 검사는 이미지 이외의 스트림, 선택 가능한 텍스트, 링크 위치/주소, 페이지 크기가 같은지 확인합니다. 파일 크기만으로 시각 검토를 대신하지 않습니다.
6. `index.html`, PDF 스크립트/스타일, `assets/pdf/`를 함께 배포합니다. 배포된 두 파일의 크기와 해시를 다시 확인합니다.

`assets/pdf/manifest.json`에는 실제 바이트 수, 파일 해시와 원본 소스 해시가 기록됩니다. 페이지 본문과 PDF가 달라지면 저장 버튼은 오래된 PDF 다운로드를 차단합니다. 변경 후에는 반드시 두 PDF를 다시 생성합니다.

압축은 원본 해상도를 유지합니다. 큰 RGB 이미지와 브라우저가 생성한 투명 이미지의 색상 데이터만 JPEG로 압축하며, 해당 이미지의 투명도 마스크는 그대로 둡니다. 작은 픽셀 리소스와 로고는 무손실 상태를 유지합니다. 10,000,000바이트 미만으로 만들 수 없으면 빌드를 실패시킵니다.
