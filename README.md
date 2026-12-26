# 로또 분석기

한국 로또 6/45 당첨번호 분석과 번호 조합 앱입니다. 어떤 방법으로 뽑아도 1등 확률은 한 장당 8,145,060분의 1로 같습니다.

- `lotto-analyzer.apk`: 안드로이드 설치 파일. raw 주소로 받으면 휴대폰이 `.bin`을 붙여 설치되지 않으므로, 같은 파일을 `lotto-qr.zip` 안에 `lotto-qr.apk`로 넣어 제공합니다. 새로 만들면 zip도 다시 만듭니다.
- `app.html`: 앱이 켜질 때 받아 가는 화면 파일. 새 버전은 다음에 앱을 켤 때 적용됩니다.
- 당첨번호는 앱이 [smok95/lotto](https://github.com/smok95/lotto)에서 직접 받습니다.

QR 읽기는 zxing-wasm 3.1.9(MIT, `ZXING-LICENSE.txt`)이고 못 켜면 jsQR 1.4.0(Apache 2.0, `JSQR-LICENSE.txt`)을 씁니다, 글꼴은 Pretendard(SIL OFL, `FONT-LICENSE.txt`)입니다.

## 화면이나 기능을 고칠 때

1. `index.html` 또는 `core.js`를 고칩니다.
2. `index.html`의 `app-version` 숫자를 1 올립니다. 올리지 않으면 앱이 받아 가지 않습니다.
3. 화면에 새 글자를 썼으면 `font.sh`를 실행합니다(글꼴에 쓰인 글자만 들어 있음). 그다음 `node bundle.js`로 `app.html`을 다시 만들고, 브라우저에서 오류가 없는지 확인합니다.
   `version.json`도 함께 만들어지며, 앱이 새 버전 안내에 씁니다. 바뀐 내용은 `index.html`의 `NEWS`에 적습니다.
4. 기본 브랜치에 올립니다.

스크립트 끝의 `window.APP_READY = true`는 지우면 안 됩니다. 앱이 이 값으로 새 버전이 정상인지 확인하고, 없으면 설치 때의 화면으로 돌아갑니다.

`android/` 안을 고쳤을 때만 APK를 다시 만들어 설치해야 합니다. 이때 처음과 같은 서명 키가 필요하며, 키는 이 저장소에 없습니다.
