# ARKtopia 2.0 개편 및 검증

2026-12-02

## 구현

| 명세 | 적용한 동작 |
| --- | --- |
| 0–2 · 설계 | 기존 Next.js·TypeScript 프로젝트와 세계관에서 시설 운영 루프를 추가했다. 새로운 서버와 의존성 없이 기존 저장 및 게임 상태에 연결했다. |
| 3 · 시간 | 중앙 관제 06:00–22:00 교대 시계, 정지·1/2/4배속·업무 마감까지 진행을 지원한다. 게임 시각과 브라우저 시각을 분리한다. 관제실을 보며 다른 직원의 진행을 기다릴 수 있다. 탐사 소요 시간은 귀환 뒤 활성 교대에 합산된다. 탐사 중과 모달·비활성 탭에서는 시설 시계가 멈춘다. |
| 4–5 · 공간과 직원 | 픽셀 아트 평면도 위의 실제 관제·연구·의무·발전·출입구·격리실을 선택한다. 담당자 또는 직원에게 업무를 배정하면 이동 후 수행한다. 직무에 따라 걸리는 시간과 처치·순찰 효과가 달라진다. 부상자는 근무를 제한하고 피로는 휴식으로 낮춘다. 근무 중인 직원의 이중 출동을 차단한다. |
| 6, 10 · 관리와 연구 | 관찰이 종별 기록과 현장 포획에 연결된다. 돌봄 방식의 실패는 경계와 스트레스에 영향을 준다. 연구실 복구 뒤 먹이·빛·소리 가설의 결과가 종별 반응에 따라 달라지고 도감에 남는다. |
| 7–8 · 발전과 자동화 | 연료와 발전기 상태, 사용량, 저전력 연구 차단, 저장형 예비 배터리를 운영한다. 전력이 끊기면 지도 조명이 꺼지고 시설이 손상되며 개체 스트레스와 CCTV 상태에 영향이 간다. 자동 급식, 행동 센서, 의무관 진료 예약은 연구·자원·설비 조건이 있고 실제 식량·전력·의약품을 소모한다. |
| 9 · 미니게임 | 시설의 일상 관찰과 급식·정비·처치는 시간 기반 업무로 처리할 수 있다. 중요 스토리 실습과 특수 수리, 전투, 포획, 이송은 기존 규칙을 유지했다. 이송 중 충돌·도킹과 우리 설치를 개별 게임 에셋으로 표현한다. |
| 11 · 온보딩 | 기존 첫 신호, 탐사, 포획, 병리, 공명, 야간 진행을 연결한다. 새 지도에선 EVE가 직원 선택, 격리실 선택·관찰 배정, 시간 진행을 한 단계씩 안내한다. 실제 업무 완료로 안내가 닫힌다. 기존 첫 보호 개체의 컷신과 학습 플래그는 유지한다. |
| 12–13 · 화면·그래픽 | 기본 화면에 시설 지도와 조작 콘솔을 우선 표시한다. 판정은 지도 아래에 인라인으로 표시한다. 기존 직원과 생체 에셋을 픽셀 스프라이트로 재사용한다. 새 시설 배경·캡슐·도킹 포트·유인 우리는 개별 파일로 적용했다. |
| 14 · 이상 대응 | 지도에 격리 위험과 정전을 실제 상태에 맞춰 표시한다. 기존 CCTV, 이상 사건, 야간 대응, 보급 및 복구 화면은 해당 공간에서 열 수 있다. |
| 15–16 · 탐사와 전술 | 기존 지역·타일·자원·추적 규칙을 이어서 사용한다. 짧은 방향 전환이 유실되던 문제를 고쳤다. 이전 개선의 은신, 공격 분석, 두 동행자, 부상, 운송 케이지 편성, 의무관 보조 이송을 포함한다. |
| 17–18 · 성장과 정산 | 출동에서 회수한 고철·부품과 현장 연구 지식이 설치 재료가 된다. 교대가 넘어가면 완료·중단 작업과 자동화로 절약한 시간, 주요 사건을 남긴다. 기존 야간 진행 조건과 정산을 이어서 사용한다. |
| 19–23 · 코드·성능·호환 | `src/lib/facility-operations.ts`가 시계, 작업 마감, 전력, 자동화 및 이전 교대 기록을 계산한다. `src/components/FacilityOperations.tsx`는 지도·입력·표시를 담당한다. 업무와 전력 이벤트는 논리 시각에만 처리한다. `facilityOps`는 기존 저장에 추가되는 선택 필드이며 이전 파일에는 기본 교대가 주어진다. 기존 캐릭터·CG·Hidden Photo·엔딩·에필로그 원본 경로를 보존했다. |
| 24–28 · 검증 | 논리 회귀·브라우저·에셋 결과는 아래에 기록했다. 정량 성능 표에는 실제 측정값만 사용했다. |

## 새 에셋

내장 imagegen에서 생성한 뒤 게임 경로에 넣었다. 시설 평면도는 기존 배경을 덮어쓰지 않고 별도 WebP로 제공한다. 캡슐, 도킹 포트, 유인 우리는 투명 WebP이며 총 추가 파일 크기는 432,638바이트다.

### 시설 평면도

`public/assets/gameplay/facility/operations-v2.webp` · 1672×941 · 388,600 B

<details>
<summary>생성 프롬프트</summary>

Use case: stylized-concept. Asset type: production environment plate for ARKtopia's interactive pixel-art facility map. A single wide landscape pixel art scene of an underground industrial retro-future animal quarantine research facility seen from straight overhead with very shallow cutaway back walls, inspired by the mood of industrial biological horror. The layout must fill the image edge to edge, be orthogonal and line up with interactive objects placed separately by the game. One long unobstructed horizontal metal corridor must cross the entire image at precisely 50 percent of image height, with accessible plain walkable doors connecting all rooms. Exactly four equally wide room bays above it and four equally wide room bays below it. Each room center aligned at x=13%, 38%, 62%, 87%. Upper row left to right: cylindrical power generator with coils and warm amber lighting, dark teal CCTV security command center, biological research benches and sample rack, quiet medical station with a cot. Lower row left to right: facility cargo airlock with closed door and crates, reinforced first animal containment nursery, reinforced second containment nursery, and compact third containment nursery. Keep the center floors at y=27% and y=73% open for small mobile sprites. Detailed hand-authored evocative late 1990s 32-bit pixel art with crisp precise pixel clusters and readable iconic equipment, dark desaturated purple-blue steel and narrow teal lights, amber emergency lamps, realistic industrial wear and shadows. Production in-game environment only, no figures, no animals, no text or numbers, no UI or legends, no outside environment, no perspective vanishing point, no isometric tilt.

</details>

### 격리 이송 캡슐

`public/assets/gameplay/facility/transport-capsule.webp` · 112×59 · 11,184 B

<details>
<summary>생성 프롬프트</summary>

Use case: stylized-concept. Asset type: one standalone sprite for a 2D survival horror indie game's interactive animal transport minigame. Draw a compact industrial retro sci-fi transport capsule for a small animal, lying horizontally, facing right (right-facing docking coupling). Exact side view with a touch of top edge, no ground. Squat rectangular octagonal silhouette, heavy muted steel protective outer frame, metal runners, amber hazard accents, a single glass inspection window with subdued green interior light, empty interior dark, external lock fasteners and four low cyan indicator fixtures. Crisp hand-clustered high-quality pixel art targeted at 84 by 48 logical pixels, clean square edges, restrained blue-gray and worn blackened steel, pale aqua highlights and burnt yellow. Industrial research facility atmosphere. One object only, centered, takes 85 percent of the rectangular canvas width. Transparent background and hard clean outline, no shadow beyond the capsule, no glow leaking into transparent pixels, no text, no UI, no animals, no weapon.

</details>

### 격리 도킹 포트

`public/assets/gameplay/facility/transport-dock.webp` · 83×152 · 20,956 B

<details>
<summary>생성 프롬프트</summary>

Use case: stylized-concept. Asset type: transparent sprite of a heavy laboratory docking socket for an existing 2D pixel-art survival horror game. One tall compact industrial docking bay coupling, front elevation with very slight visible right edge, rectangular steel reinforced chassis with a deep black opening and padded rails in center, aqua rectangular latch lights on the edges, amber-and-black caution paint at the foot, visible cables and four locking clamps in the lower half, worn blackened gray-blue metal. The opening should be a plain dark central recess with just enough visual detail to read at 50×68 logical pixels. High-quality 32-bit hand-drawn pixel art with square steps and high visual clarity, no bloom. Tall portrait framing filled by one isolated object, transparent background, no text, floor, labels, symbols, UI, characters, or further items.

</details>

### 유인 우리

`public/assets/gameplay/facility/capture-cage.webp` · 74×87 · 11,898 B

<details>
<summary>생성 프롬프트</summary>

Use case: stylized-concept. Asset type: isolated interactive map inventory sprite for an ARKtopia animal rescue trap. Draw one small humane animal containment cage with no animal inside. Dark zinc welded mesh and squared frame, front spring-loaded slide gate held above opening, internal pressure mat glimpsed through open gate, tiny teal ready lamp, worn orange carrying handle, industrial biological research facility, serious realistic proportions. Three-quarter top down gameplay angle, viewing front and right sides, readable silhouette even at 40 pixels, intentional crisp pixel clusters, soft reflected blue gray highlights and warm muted metal accents. Transparent background, no scene, no crop, no text, no icon circle, no additional objects, no glow, polished 32-bit pixel art.

</details>

## 추가 개편

- 새 게임에서 격리동을 실제로 순찰하면 탐사가 열린다. 순찰로 위협도가 내려가며 하루 AP는 그대로다. 이 과정은 건너뛸 수 있고 기존 저장의 튜토리얼 진행도를 변경하지 않는다.
- 발전실과 야간 화면이 같은 설비별 배전 순서와 차단 설정을 사용한다. 예비 배터리는 필수 기초 부하와 격리·CCTV에 우선 사용한다. 야간 예상에서 배전 후 잔량과 예비 전력 사용량을 확인할 수 있다. 손으로 껐던 CCTV도 현장에서 다시 연결할 수 있다.
- 종별 환경 정비와 적응 활동을 근무로 배정한다. 해금한 환경 제어는 장비가 설치된 격리실에 전력을 써 정화한다. 재고 감시가 올린 요청은 출입구에서 승인하거나 보류한다. 구매는 상점과 같은 품목·수량·가격을 적용한다. 전일 보고에 운영 개시 대비 재고·지식·전력 차이를 추가했다.
- 평상시 시설 수리와 이미 관찰한 개체의 반복 관찰이 지도 작업으로 연결된다. 첫 관찰, 비상 전력, 파형 복원, 분류, 포획과 이송은 직접 조작을 유지했다.
- 연구 담당 직원, 해 질 무렵 활동, 오염·질병 검사로 가설을 늘렸다. 오염된 개체의 반복 신호는 연구실에서 기존 신호와 대조하거나 자극을 중단하는 사건이 된다. 결과는 개체의 스트레스와 연구 기록에 반영된다.
- 네 직원의 방향별 이동·직무별 작업·휴식·부상 스프라이트를 지도에 붙였다. CCTV·격리실·병리·공명·본부·보급·강화에서 관련 관제 공간으로 갈 수 있다. 보급품 가격과 재고 요청은 조작 위치에서 확인한다. 수동 발전, 배선, 파형 조정의 장비 외관은 실제 조작 및 전원 상태에 맞춰 표시된다.
- ROOT와 ECHO가 엄폐물 옆에서 매복할 때에는 발소리 단절을 표시하고 대응할 틈을 준다. 조명을 끄고 엄폐하면 마지막 목격 지점에서 물러나 실제 경로로 서식지에 돌아간다. 출동 중 배회형 뮤턴트의 총 출현 횟수는 지역 난이도에 따라 최대 1~3회다.
- 시설 지도·탐사·이송 컴포넌트를 동적 로딩한다. 최종 운영 빌드의 First Load JS는 440kB에서 419kB로 줄었다. 그 수치는 각 화면을 나중에 불러오는 코드의 전송량을 포함하지 않는다.

### 추가 제작 에셋

| 파일 | 형식 | 실제 사용 |
| --- | --- | --- |
| `public/assets/gameplay/facility/crew-shift-atlas.webp` | 224×336 투명 WebP · 71,964 B | 직원 4명, 24프레임 |
| `public/assets/gameplay/facility/emergency-dynamo.webp` | 288×276 투명 WebP · 41,176 B | 수동 발전 레버와 전원 표시 |
| `public/assets/gameplay/facility/patch-terminal.webp` | 288×286 투명 WebP · 44,082 B | 회로 연결 상태 |
| `public/assets/gameplay/facility/signal-scanner.webp` | 288×279 투명 WebP · 36,874 B | 병리·공명·신호 분석 파형 장치 |

세 가지 원본 시트는 내장 imagegen으로 제작했다. 참조한 직원 이미지는 해당 직원의 기존 전투 스프라이트다.

<details>
<summary>직원 이동·작업 제작 프롬프트</summary>

Create a single 2D indie game pixel-art character atlas for ARKtopia, transparent background, strictly 4 equal columns by 4 equal rows, square overall image, exactly one full-body sprite centered in each cell with at least 12% empty margin all around. These are production sprites, not a collage. No labels, grid lines, ground, props outside hands, background, words, borders or outlines between cells. Match reference character silhouettes, colors, recognizable hair and uniforms. Columns in this exact order: (1) the lavender-white haired woman in medical white/blue with cyan details from reference rabbit; (2) the very dark reddish hard-suited orange/red-accent logistics woman from reference fox; (3) the dark magenta ponytail and black crimson tactical uniform woman from reference wolf; (4) the chestnut haired, violet accents, bright ivory research coat document specialist from reference deer. Rows in this exact order: row 1 rear three-quarter view WALK toward top with bent right leg and left arm forward, row 2 front three-quarter view WALK toward bottom with bent left leg, row 3 side-profile facing RIGHT crouched unique job pose, row 4 side-profile facing RIGHT second work pose. Row 3+4 column 1 medic examines and adjusts first-aid analyzer, column 2 logistician carries and lowers compact sealed crate, column 3 guard sweeps a handlamp and braces at doorway, column 4 researcher enters notes on small cyan tablet and listens to the sample. Keep full footwear visible. Tight crisp pixel clusters, approximately 40 logical pixels tall, consistent chibi proportions and consistent lighting. Reference files are identity reference images for each column in order.

</details>

<details>
<summary>직원 휴식·부상 제작 프롬프트</summary>

Production pixel-art sprite atlas for ARKtopia. Transparent wide canvas exactly 2:1, precisely four equal columns and two equal rows. Center exactly one complete chibi 2D game character in each of the eight cells, 12% empty margin. Match these reference characters without redesigning faces, skin, outfits or hair. Columns in order: lavender-white haired medical woman, dark red hair logistics woman with practical black uniform, vivid dark magenta ponytail guard with black tactical uniform, chestnut soft-haired researcher with ivory coat. Row 1: each woman sitting quietly on a low dark industrial bench taking a shift break, head relaxed, legs and boots visible, held mug or case only if natural. Row 2: each woman standing with shoulders hunched and one hand supporting the opposite arm or side, mildly hurt and tired, no blood, readable pose from small scale. Use consistent 3/4 front right pixel art gameplay viewing angle. Strong crisp pixel-art silhouette and restrained ARKtopia plum- and aqua-accented colors. No labels, boxes, borders, ground shadows, words, UI, scenery, or extra characters.

</details>

<details>
<summary>설비 단말 제작 프롬프트</summary>

A transparent production sprite sheet of exactly three separate isolated industrial game instruments in one row of three equal square cells, 3:1 ultra-wide composition, for the ARKtopia retro sci-fi survival facility. Front-facing view with slight top edges, natural depth, sophisticated hand rendered 32-bit pixel art matching worn steel, black teal equipment, rust orange markings, subdued aqua emitters. Each complete device must fit inside its own cell with 10 percent empty margin, clear silhouette, transparently isolated. Left cell: compact hand-cranked emergency generator with large yellow angled pull handle, two power cylinders, dark teal meter, vents, heavy base. Middle: rectangular electrical cable patch panel with colorful four empty round sockets on each side, center dark back channel, screws, cloth-bound cable guides, power light, no attached outside cables. Right: retro bio-signal scanner with blank dark glass CRT, tiny control toggles, cable platen and one green power lamp. Individual readable devices, consistent scale, detailed metallic pixel highlights and oxidized texture. No background, no shadows outside devices, no sign, letters, words, labels, humans or other objects.

</details>

### 현재 성능 표본

같은 다섯 걸음의 탐사에서 평균 53 FPS, 프레임 시간 p95 33.3 ms, Long Task 0건, 자동 저장 2회를 기록했다. 탐사 화면 열기는 943 ms였다. 시설과 CCTV 왕복 표본은 평균 31 FPS, p95 166.6 ms, Long Task 1건이었다. 첫 로드 스크립트 크기와 실제 화면 진입 시간이 함께 개선되지는 않았다.

## 검증 범위와 한계

- 새 게임 자동화 검사는 오프닝부터 첫 근무 후 탐사 준비까지 실행한다. 외부 초심자의 플레이 관찰은 진행하지 않았다.
- 기존 스토리와 위험 작업의 직접 조작 규칙을 보존했다. 지도용 직원 아트는 전후 방향과 좌우 반전을 사용하며 작업은 직무별 두 프레임이다. 치료·순찰 등의 전체 동작을 모두 별도 방향으로 새로 그리는 범위는 남아 있다.
- 13일 캠페인은 출신 4개와 각 선택 전략을 검증했다. 모든 출신·오염·재고·후기 연구 조합을 전수 플레이하지 않았다.
- Chrome의 ANGLE 렌더러가 AMD Radeon 780M을 사용하는 것을 확인했다. 측정은 로컬 헤드리스 Chrome에서 수행했다. 실제 전체 화면의 프레임 안정성, React 컴포넌트별 커밋, GPU와 이미지 디코딩의 세부 비용은 미측정이다. 짧은 표본에서 시설의 안정적인 60 FPS에는 도달하지 않았다.

## 검증 기록

- `npm run test:all`과 시설 업무·저장 테스트에서 업무 배정과 중복 차단, 취소, 업무 중 불러오기, 관찰 연구, 발전량과 연료, 정전, 자동 급식·관찰·진료, 다음 교대의 업무 보고를 검증했다.
- `npm run balance:campaign -- --facility`의 네 출신 모두 DAY 13, 출동 3회, 구조 1회에 도달했다. 완료한 시설 업무는 의무관 출신 9건, 기술자 11건, 예술가 9건, 경비원 10건이다. 밤 운영용 연료를 남기며 필요한 날에만 낮 발전기를 사용했다. 낮에도 전력을 90%까지 유지하려고 한 운용 표본에서는 예술가 출신의 최종 감염도가 81까지 올라갔다.
- 최신 운영 빌드의 전체 브라우저 회귀는 **108개 통과**했다. 성능 검사 2개는 별도 실행에서 모두 통과했다. 기존 검증에 실제 새 게임의 첫 근무, 공통 배전, 자동 정화와 보급 요청 승인, 직원 자세 표시를 추가했다.
- `npm run check:assets`는 320개 경로를 검사했고 누락·형식 오류 0건을 보고했다. 빌드에 기존 React Hook 의존성 경고가 남아 있다.
- 1366×768, 1920×1080, 2560×1440, 390×844에서 지도 조작과 전력·자동화 또는 직원 업무를 확인했다. 1366×768에서 시설 지도가 가려지지 않고 실시간 판정이 지도 아래에 표시되는 것도 검사했다.
- Radeon 780M의 첫 반복 검사에서 시설과 CCTV를 36회 왕복하고 수동 저장·새로고침을 검증했다. 약 10.5초 동안 Long Task 2건(최대 138 ms)을 관찰했다. 강제 GC 뒤 첫 12회 시점과 36회 시점의 JS 힙은 7.37 → 7.58 MB였고 JS 이벤트 리스너 수는 506으로 같았다.
- 같은 GPU에서 전환 사이에 1.7초씩 대기하며 시설과 CCTV를 60회 왕복했다. 약 122초 동안 교대 시각 진행, 설정 열기, 수동 저장과 새로고침을 검증했다. 강제 GC 뒤 JS 힙은 20회·40회·60회에서 7.45 → 7.61 → 7.73 MB였다. 같은 구간 DOM 노드 1,765개, 이벤트 리스너 506개를 유지했다. Long Task는 2건이며 최대 224 ms였다. 이 표본은 장시간 플레이의 메모리 추이를 확정하기에는 짧다.

## 성능 비교

동일 프로덕션 Chrome과 1366×768에서 중앙 외곽 다섯 걸음을 실행했다. 단계별 짧은 측정이며 값은 구동 환경의 영향을 받는다.

| 측정 항목 | 최초 기준 | 2.0 |
| --- | ---: | ---: |
| 평균 FPS | 26 | 51 |
| 프레임 시간 p95 | 150.1 ms | 33.5 ms |
| Long Task | 0 | 0 |
| JS 실행 | 114.7 ms | 101.5 ms |
| 레이아웃 횟수 / 합계 | 59 / 35.9 ms | 63 / 40.0 ms |
| 탐사 중 자동 저장 | 5회 / 25,954자 | 2회 / 10,403자 |
| 상태 직렬화 | 0.8 ms | 0.4 ms |
| JS 힙 시작 → 끝 | 6.86 → 11.54 MB | 6.94 → 10.99 MB |
| DOMContentLoaded | 136.4 ms | 209.5 ms |
| 탐사 화면 열기 | 458 ms | 914 ms |
| 초기 스크립트 전송 | 423,536 B | 442,150 B |
| Next.js First Load JS | 421 kB | 440 kB |

새 시설 지도가 생긴 뒤 직원 관찰 한 건과 CCTV 왕복 네 번을 따로 측정했다. 평균 35 FPS, p95 150 ms, Long Task 0, JS 실행 181.6 ms, 레이아웃 46회·74.3 ms, JS 힙 6.24 → 11.75 MB였다. 이전 빌드에 같은 작업 흐름이 없어 비교값은 없다. 이 짧은 시나리오로 지속 성능이나 메모리 누수를 판단할 수 없다.

이전 단계의 동일 탐사 구간 성능 기준과 저장·에셋 변경은 [종합 개선 검증](OVERHAUL_QA.md)에 있다.

