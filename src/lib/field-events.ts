export type FieldConsumable = 'stimulant' | 'masker';
export type FieldEventEffect = Partial<Record<
  'stamina' | 'mind' | 'pressure' | 'infection' | 'scrap' | 'parts' | 'food' | 'knowledge' | 'clues' | FieldConsumable, number
>>;
export type FieldMotion =
  'unlatch' | 'pack' | 'pry' | 'snip' | 'signal' | 'power-cut' | 'page' |
  'photo' | 'chime' | 'shutter' | 'avoid' | 'listen' | 'rest' | 'trail' |
  'mist' | 'drip' | 'spore-burst' | 'sluice' | 'radio-reply' | 'screen-replay' | 'step-away';
type Option = { label: string; motion: FieldMotion; result: string; effect: FieldEventEffect; resultArt?: string; sealsSource?: boolean; risk?: { chance: number; result: string; effect: FieldEventEffect } };
type Encounter = { id: string; kind: 'cache' | 'signal' | 'hazard'; title: string; description: string; art: string; passLabel: string; passResult?: string; options: readonly Option[] };
const colony = '/assets/field/objects/spore-colony.webp';
const scene = (name: string) => '/assets/field/events/' + name + '.webp';

export const supplyDrill: Encounter = {
  id: 'supply-drill', kind: 'cache', title: '구조대의 보급 상자',
  description: '뚜껑에 구조대 표식이 남아 있습니다. 바닥에 쓸린 자국이 있고, 옆면에는 작은 응급용 주머니가 달려 있습니다.',
  art: scene('field-supply-drill'),
  passLabel: '표식만 남기고 지나간다',
  options: [
    {motion:'pack',label:'옆면의 응급 주머니를 확인한다',result:'밀봉된 ST 회복제를 찾아 배낭에 넣었습니다.',effect:{stimulant:1}},
    {motion:'unlatch',label:'잠금쇠를 천천히 분리해 상자를 연다',result:'잠금쇠 아래에서 쓸 만한 부품과 고철을 확보했습니다.',effect:{parts:1,scrap:2}},
    {motion:'trail',label:'표식과 끌린 방향을 기록한다',result:'구조대가 이동한 방향을 지도에 표시했습니다.',effect:{knowledge:2,clues:1}},
  ],
};

export const fieldEvents: readonly Encounter[] = [
  supplyDrill,
  {id:'ration-case',kind:'cache',title:'배급 상자',description:'겉면이 젖었지만 칸막이 안은 마른 것 같습니다.',art:scene('field-ration-case'),passLabel:'다른 구조대를 위해 남겨 둔다',options:[
    {motion:'unlatch',label:'내부 포장을 하나씩 살핀다',result:'밀봉된 배급 팩을 골랐습니다.',effect:{food:2,stamina:-4},risk:{chance:.28,result:'젖은 포장을 여는 동안 발밑의 물이 깊어졌습니다.',effect:{stamina:-3,infection:2}}},
    {motion:'pack',label:'마른 포장만 챙긴다',result:'손에 닿는 배급 팩 하나를 챙겼습니다.',effect:{food:1}}]},
  {id:'wire-coil',kind:'cache',title:'전선이 감긴 수레',description:'철사 한 줄이 바퀴 바깥으로 당겨져 있습니다.',art:scene('field-relay-hum'),passLabel:'수레를 건드리지 않고 비켜 간다',options:[
    {motion:'pry',label:'수레를 들어 전선을 빼낸다',result:'피복이 온전한 전선과 접점을 회수했습니다.',effect:{parts:2,stamina:-5},risk:{chance:.28,result:'바퀴가 틀어지며 큰 금속음이 울렸습니다.',effect:{pressure:14}}},
    {motion:'pack',label:'옆에 떨어진 접점을 챙긴다',result:'깨끗한 접점 하나를 찾았습니다.',effect:{parts:1}}]},
  {id:'dropped-satchel',kind:'cache',title:'찢어진 구조 가방',description:'지퍼가 열려 있고 약품 병이 풀 사이에 드문드문 보입니다.',art:scene('field-responder-satchel'),passLabel:'쏟아진 약품을 피해 간다',options:[
    {motion:'pack',label:'약병을 골라낸다',result:'내용물이 샌 병 사이에서 회복제 하나를 건졌습니다.',effect:{stimulant:1,stamina:-3},risk:{chance:.25,result:'깨진 용기에서 오염물이 새어 손에 묻었습니다.',effect:{infection:3}}},
    {motion:'page',label:'가방 끈의 분실표를 확인한다',result:'분실표 뒷면에 예비 집결지가 적혀 있었습니다.',effect:{clues:1}}]},
  {id:'decoy-box',kind:'cache',title:'덜 닫힌 공구함',description:'눈에 띄게 깨끗한 손잡이 옆으로 가는 줄이 늘어져 있습니다.',art:scene('field-decoy-box'),passLabel:'팽팽한 줄을 밟지 않고 물러난다',options:[
    {motion:'snip',label:'줄이 연결된 곳을 먼저 찾는다',result:'풀숲의 경보 장치를 분리해 추적을 따돌렸습니다.',effect:{pressure:-16,stamina:-4}},
    {motion:'unlatch',label:'뚜껑을 한 번에 연다',result:'공구와 부품을 움켜쥐고 떨어졌습니다.',effect:{parts:2},risk:{chance:.65,result:'빈 깡통이 연달아 떨어져 소리가 퍼졌습니다.',effect:{pressure:22,mind:-3}}}]},
  {id:'cold-pack',kind:'cache',title:'성에 낀 운반통',description:'뚜껑 이음새에 찬 김이 서리고 표시등이 간헐적으로 깜빡입니다.',art:scene('field-cold-pack'),passLabel:'통에서 새는 김을 피해 간다',options:[
    {motion:'mist',label:'보냉 주머니부터 꺼낸다',result:'냄새를 중화하는 현장 차폐제를 확보했습니다.',effect:{masker:1,stamina:-3}},
    {motion:'pry',label:'통째로 차폐실 안쪽으로 옮긴다',result:'바깥에 새던 신호가 잦아들었습니다.',effect:{pressure:-12,stamina:-5}}]},
  {id:'abandoned-cart',kind:'cache',title:'뒤집힌 적재 수레',description:'바닥에 나사와 흩어진 물자 목록이 보입니다.',art:scene('field-empty-sleeve'),passLabel:'잔해를 밟지 않게 돌아간다',options:[
    {motion:'pack',label:'수레 밑의 나사를 긁어 모은다',result:'보강에 쓸 고철을 확보했습니다.',effect:{scrap:3,stamina:-5},risk:{chance:.30,result:'수레 밑의 녹슨 바퀴가 움직여 소리가 났습니다.',effect:{pressure:11}}},
    {motion:'page',label:'목록만 펼쳐 확인한다',result:'받지 못한 물자의 위치를 알아냈습니다.',effect:{knowledge:2,clues:1}}]},
  {id:'emergency-locker',kind:'cache',title:'색이 다른 세 개의 봉투',description:'함 안에 테이프 색이 다른 세 묶음이 있습니다.',art:scene('field-emergency-locker'),passLabel:'대피함에 봉투를 남겨 둔다',options:[
    {motion:'pack',label:'하얀 응급 봉투를 꺼낸다',result:'회복제를 챙겼습니다.',effect:{stimulant:1}},
    {motion:'pack',label:'회색 소음 차단 팩을 꺼낸다',result:'추적을 흐리는 차폐제를 챙겼습니다.',effect:{masker:1}},
    {motion:'pack',label:'녹색 식량 팩을 꺼낸다',result:'긴급 배급을 확보했습니다.',effect:{food:2}}]},
  {id:'animal-bowl',kind:'cache',title:'눌린 먹이통',description:'찌그러진 그릇 옆으로 풀이 눌려 있고, 젖은 바닥에 발자국이 이어집니다.',art:scene('field-animal-bowl'),passLabel:'먹이통을 건드리지 않고 떠난다',options:[
    {motion:'rest',label:'먹이통 옆 철망에 기대어 잠깐 쉰다',result:'바람이 잠잠해질 때까지 호흡을 가다듬었습니다.',effect:{stamina:7,mind:2}},
    {motion:'trail',label:'풀의 방향과 바닥 자국을 기록한다',result:'개체가 자주 지나는 방향을 기록했습니다.',effect:{knowledge:3}}]},
  {id:'empty-sleeve',kind:'cache',title:'텅 빈 외부 포장',description:'작업대 아래에 납작해진 포장재가 있습니다. 벌어진 입구 너머로 두 겹의 바닥이 보입니다.',art:scene('field-empty-sleeve'),passLabel:'포장을 그대로 두고 지나간다',options:[
    {motion:'pry',label:'이중 바닥을 떼어낸다',result:'포장재 틈에 감춘 부품을 찾았습니다.',effect:{parts:1,stamina:-4},risk:{chance:.3,result:'고정 핀이 튀며 금속음이 울렸습니다.',effect:{pressure:10}}},
    {motion:'pack',label:'포장을 접어 자재로 챙긴다',result:'재사용할 얇은 금속판을 펼쳐 챙겼습니다.',effect:{scrap:2}}]},
  {id:'handset',kind:'signal',title:'끊어진 무전기',description:'잡음 사이에서 일정한 간격으로 숫자가 반복됩니다.',art:scene('field-repeating-radio'),passLabel:'무전기를 거기 둔 채 멀어진다',options:[
    {motion:'signal',label:'숫자 순서를 기록한다',result:'끊긴 주파수에서 짧은 호출 기록을 복원했습니다.',effect:{clues:1,knowledge:2}},
    {motion:'power-cut',label:'배터리를 뽑아 송신을 끊는다',result:'주변으로 새던 신호가 그쳤습니다.',effect:{pressure:-17,parts:1}}]},
  {id:'emergency-light',kind:'signal',title:'깜빡이는 통로 등',description:'불이 들어올 때마다 노출된 통로가 환하게 드러납니다.',art:'/assets/gameplay/regions/rail.png',passLabel:'불이 꺼질 때 통로를 지난다',options:[
    {motion:'rest',label:'꺼지는 틈에 짧게 쉰다',result:'어두운 동안 몸을 낮추고 호흡을 고르게 했습니다.',effect:{stamina:9,mind:2}},
    {motion:'power-cut',label:'램프 뒷면의 커넥터를 뽑는다',result:'통로가 다시 어두워지며 추적 신호가 약해졌습니다.',effect:{parts:1,pressure:-10}}]},
  {id:'repeated-call',kind:'signal',title:'같은 목소리가 두 번',description:'무전기에서 구조를 청하는 목소리가 들립니다. 같은 문장이 반복될 때마다 잡음도 똑같은 곳에서 끊깁니다.',art:scene('field-repeating-radio'),passLabel:'대답하지 않고 자리를 뜬다',passResult:'송신 버튼에 손대지 않고 물러났습니다. 등 뒤에서 같은 부탁이 한 번 더 들렸습니다.',options:[
    {motion:'listen',label:'한 주기를 끝까지 비교한다',result:'인공 반복 구간을 표시했습니다.',effect:{knowledge:3,stamina:-3}},
    {motion:'radio-reply',label:'송신 버튼을 눌러 한 번만 응답한다',result:'수신기에 교신 기록이 남았습니다.',effect:{clues:1},risk:{chance:.5,result:'방금 한 말이 무전기 너머에서 그대로 돌아왔습니다. 내 송신 신호까지 따라잡혔습니다.',effect:{mind:-5,pressure:15}}}]},
  {id:'wet-diary',kind:'signal',title:'물에 젖은 교대 기록',description:'날짜는 번졌지만 가장자리의 필기는 아직 남아 있습니다.',art:'/assets/gameplay/regions/archive.png',passLabel:'젖은 기록을 덮어 둔다',options:[
    {motion:'page',label:'장마다 천천히 떼어 읽는다',result:'보존실 쪽에 남은 마지막 교대 시각을 읽었습니다.',effect:{clues:2,stamina:-4}},
    {motion:'photo',label:'페이지를 건드리지 않고 사진을 찍는다',result:'남아 있는 표찰을 기록했습니다.',effect:{knowledge:2}}]},
  {id:'humming-relay',kind:'signal',title:'울림이 남은 중계기',description:'케이스 안쪽에서 일정하지 않은 진동이 느껴집니다.',art:scene('field-relay-hum'),passLabel:'중계기를 켜 둔 채 지나간다',options:[
    {motion:'signal',label:'단말을 연결해 회선 지도를 받아 둔다',result:'정지하기 직전의 회선 지도를 확보했습니다.',effect:{knowledge:4,stamina:-4}},
    {motion:'power-cut',label:'옆면 스위치를 내려 중계기를 끈다',result:'중계기가 멎었습니다.',effect:{pressure:-19},resultArt:scene('field-relay-off'),risk:{chance:.35,result:'꺼지기 직전의 역류가 장비를 흔들었습니다.',effect:{mind:-5,stamina:-3}}}]},
  {id:'fence-chime',kind:'signal',title:'철망에 걸린 종',description:'바람이 불 때마다 종이 철망을 스칩니다.',art:'/assets/gameplay/regions/garden.png',passLabel:'종에 닿지 않도록 철망을 돌아간다',options:[
    {motion:'chime',label:'울림을 손으로 막고 종을 떼어낸다',result:'철망이 조용해져 소리를 구분하기 쉬워졌습니다.',effect:{pressure:-12,stamina:-2}},
    {motion:'listen',label:'종이 흔들리는 쪽을 보고 바람길을 찾는다',result:'안쪽을 돌아 나가는 좁은 길을 확인했습니다.',effect:{knowledge:2}}]},
  {id:'blank-monitor',kind:'signal',title:'꺼진 현장 모니터',description:'화면은 검지만 외장 저장 장치의 표시등이 살아 있습니다.',art:scene('field-dark-monitor'),passLabel:'장치를 그대로 두고 나간다',passResult:'저장 장치의 작은 불빛을 남겨 두고 감시실을 나왔습니다.',options:[
    {motion:'snip',label:'저장 장치를 분리한다',result:'감시 기록을 챙겼습니다.',effect:{clues:1,parts:1}},
    {motion:'screen-replay',label:'저장된 마지막 영상을 재생한다',result:'화면이 끊기기 직전, 무언가가 오른쪽 통로로 사라졌습니다. 지나간 방향을 기록했습니다.',effect:{knowledge:3,mind:-2}}]},
  {id:'faint-knock',kind:'signal',title:'관을 타고 온 세 번의 소리',description:'같은 소리가 돌아오기까지 걸리는 시간이 조금씩 짧아집니다.',art:'/assets/gameplay/regions/tunnels.png',passLabel:'울림이 들리지 않는 통로로 빠진다',options:[
    {motion:'listen',label:'설비 뒤에서 소리가 지나가길 기다린다',result:'울림이 옆 통로로 멀어졌습니다.',effect:{pressure:-18,stamina:4}},
    {motion:'trail',label:'소리가 닿은 관에 표시를 남긴다',result:'지하에서 지상으로 이어지는 배관을 표시했습니다.',effect:{clues:1,knowledge:1}}]},
  {id:'grown-case',kind:'hazard',title:'균사에 붙잡힌 상자',description:'뚜껑과 바닥 사이가 실 같은 균사로 연결되어 있습니다.',art:colony,passLabel:'균사를 건드리지 않고 돌아간다',options:[
    {motion:'pack',label:'줄기를 피해 바깥 주머니만 확인한다',result:'바깥 주머니에서 차폐제를 찾았습니다.',effect:{masker:1,stamina:-3}},
    {motion:'spore-burst',label:'상자를 통째로 끌어낸다',result:'부품을 확보했지만 균사가 갈라졌습니다.',effect:{parts:2,infection:6,pressure:9}}]},
  {id:'spore-vent',kind:'hazard',title:'숨 쉬는 환기구',description:'포자가 일정한 간격으로 통풍구 밖으로 새어 나옵니다.',art:scene('field-spore-vent'),passLabel:'환기구와 거리를 두고 지나간다',options:[
    {motion:'shutter',label:'포자가 멎는 순간 덮개를 밀어 닫는다',result:'덮개가 닫혔습니다. 이 환기구에서 포자가 더 이상 나오지 않습니다.',effect:{infection:-3,stamina:-5},resultArt:scene('field-spore-vent-closed'),sealsSource:true},
    {motion:'avoid',label:'포자를 등지고 마른 통로로 돌아간다',result:'포자 흐름과 멀어지며 추적 신호도 잠잠해졌습니다.',effect:{pressure:-10}}]},
  {id:'corroded-tap',kind:'hazard',title:'부식액이 흐르는 밸브',description:'바닥의 물기는 옆 선반까지 닿아 있습니다.',art:scene('field-spore-vent'),passLabel:'액체에 닿기 전에 물러난다',options:[
    {motion:'pack',label:'마른 쪽 선반에서 통을 집어 든다',result:'밀봉된 회복제 하나를 확보했습니다.',effect:{stimulant:1,stamina:-3},risk:{chance:.25,result:'깨진 용기에서 오염물이 새어 손에 묻었습니다.',effect:{infection:3}}},
    {motion:'drip',label:'멀리서 밸브의 누출 방향을 기록한다',result:'소모될 설비의 보강 지점을 기록했습니다.',effect:{knowledge:3}}]},
  {id:'filter-shell',kind:'hazard',title:'빈 여과통과 붉은 균사',description:'여과통은 비었지만 보조 부품이 용기 위에 붙어 있습니다.',art:scene('field-spore-vent-closed'),passLabel:'포자가 새기 전에 자리를 뜬다',options:[
    {motion:'pry',label:'집게로 보조 부품을 떼어낸다',result:'쓸 만한 부품이 떨어졌습니다.',effect:{parts:1},risk:{chance:.3,result:'여과통이 뒤집히며 포자가 튀었습니다.',effect:{infection:6}}},
    {motion:'shutter',label:'빈 통으로 바람길을 막는다',result:'포자와 소리가 다른 쪽으로 흘렀습니다.',effect:{pressure:-12,stamina:-3}}]},
  {id:'glowing-patch',kind:'hazard',title:'빛이 번지는 구석',description:'붉은 점들이 이어지며 풀잎 사이로 반짝입니다.',art:colony,passLabel:'군락을 밟지 않고 물러난다',options:[
    {motion:'trail',label:'번진 가장자리만 지도에 기록한다',result:'군락이 새로 번지는 방향을 기록했습니다.',effect:{knowledge:3,clues:1}},
    {motion:'rest',label:'조용히 물러나 숨을 고른다',result:'포자와 거리를 벌리며 긴장을 낮췄습니다.',effect:{mind:3,pressure:-8}}]},
  {id:'collapsed-drain',kind:'hazard',title:'무너진 배수로',description:'붉은 포자가 물에 떠 있고 반대쪽에는 금속 손잡이가 보입니다.',art:'/assets/gameplay/regions/tunnels.png',passLabel:'물이 흐르는 쪽은 내버려 둔다',options:[
    {motion:'sluice',label:'안전한 가장자리에서 손잡이를 당긴다',result:'녹슨 부품과 자재를 건졌습니다.',effect:{parts:1,scrap:2,stamina:-5}},
    {motion:'avoid',label:'물길을 우회하며 잠시 숨을 돌린다',result:'조금 돌아갔지만 오염된 물과 닿지 않았습니다.',effect:{stamina:5,pressure:-5}}]},
];

export function fieldEventById(id: string | undefined) {
  return fieldEvents.find(event => event.id === id);
}

export function pickFieldEvent(kind: Encounter['kind'], seed: number, previous: readonly string[]) {
  const pool = fieldEvents.filter(event => event.kind === kind && event !== supplyDrill);
  const fresh = pool.filter(event => !previous.includes(event.id));
  const candidates = fresh.length ? fresh : pool;
  return candidates[seed % candidates.length];
}

export function fieldSiteEvent(kind:'cache'|'signal',day:number,sortie:number,cell:number){
  return pickFieldEvent(kind,(day*17+sortie*43+cell*29)>>>0,[]);
}

const siteLabels:Record<string,string>={
  'wire-coil':'전선 수레','dropped-satchel':'구조 가방','abandoned-cart':'적재 수레',
  'emergency-locker':'대피함','animal-bowl':'먹이통','empty-sleeve':'포장재',
  handset:'무전기','emergency-light':'통로 등','repeated-call':'무전기','wet-diary':'교대 기록',
  'humming-relay':'중계기','fence-chime':'철망의 종','blank-monitor':'모니터','faint-knock':'배관',
};
export function fieldSiteLabel(id:string){
  return siteLabels[id];
}
