# BLOCKVALO - 3D FPS 게임

Valorant 스타일의 5v5 전술 FPS 게임 (Roblox 블록 스타일).

## GitHub Pages 배포 방법

1. 이 저장소를 GitHub에 push합니다.
2. Settings → Pages → Source: `main` branch, `/ (root)` 선택
3. 저장 후 `https://<유저명>.github.io/<저장소명>/` 접속

## 게임 조작

| 키 | 기능 |
|---|---|
| W/A/S/D | 이동 |
| Space | 점프 |
| 마우스 좌클릭 | 발사 |
| 마우스 우클릭 | 조준(ADS) |
| R | 재장전 |
| 1/2/3 | 주무기/보조/근접 |
| B | 구매 완료 |
| Tab | 스코어보드 |
| ESC | 포인터 잠금 해제 |

## 기술 스택
- Three.js r128 (3D 렌더링)
- 순수 HTML/CSS/JS (프레임워크 없음)
- GitHub Pages 호스팅

## 파일 구조
```
index.html
src/
  game.js         # 메인 게임 루프, 플레이어
  weapons/weapons.js  # 무기 데이터
  ai/ai.js        # 봇 AI
  world/world.js  # 맵 생성
  ui/ui.js        # HUD/UI 매니저
  ui/style.css    # 스타일
```
