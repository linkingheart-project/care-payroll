/* 보호자가 답하는 사정 질문지: 쉬운 말로 묻고, 답을 욕구사정·낙상·욕창 서류의 칸으로 옮긴다. 화면과 무관한 표와 순수 함수만 둔다.
   질문 { id, k: one 하나 | many 여러 개 | text 글 | grid 여러 줄에 하나씩, q, hint, opts: [보기, 옮길 칸, 표시], rows: [이름, 옮길 칸, 보기들], if: [질문, 보기 번호들], and: 함께 맞아야 하는 조건 }
   옮길 칸 '서류구역|칸 이름|보기': n 욕구사정, f 낙상, s 욕창. #점수는 점수 칸, 글이 붙는 보기는 표시 t, 다른 것과 함께 고를 수 없으면 x, 안 골라도 되면 may
   답 { 질문: 번호 | [번호] | 글, '질문:번호': 붙는 글, '질문/줄': 번호 } */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, HELP = ['혼자 함', '지시·준비 도움', '직접·부축 도움', '전혀 못 함'];   // 작성 창의 도움 정도와 같은 말
  const SECS = [
    { id: 'who', t: '답하는 분', qs: [
      { id: 'by', k: 'one', q: '누가 답하고 계세요?', opts: [['보호자', 'n0|면담자|보호자'], ['이용하는 본인', 'n0|면담자|수급자']] },
      { id: 'name', k: 'text', q: '답하는 분의 이름', if: ['by', [0]], map: 'n0|면담자|보호자 성명' },
      { id: 'main', k: 'one', q: '평소 가장 많이 돌보는 분이세요?', if: ['by', [0]], opts: [['네', 'n0|주 수발자 여부|Y'], ['아니요', 'n0|주 수발자 여부|N']] }] },
    { id: 'ill', t: '건강', qs: [
      { id: 'ill', k: 'many', q: '병원에서 진단받은 병을 모두 골라 주세요', opts: [['없음', 'n1|보유질환|없음', 'x'], ['고혈압', 'n1|순환기계|고혈압'], ['당뇨', 'n1|내분비·대사|당뇨'], ['고지혈증', 'n1|내분비·대사|고지혈증'], ['치매', 'n1|뇌신경계|치매'], ['뇌졸중(중풍)', 'n1|뇌신경계|뇌졸중'], ['파킨슨병', 'n1|뇌신경계|파킨슨병'], ['우울증', 'n1|뇌신경계|우울증'], ['협심증', 'n1|순환기계|협심증'], ['심근경색', 'n1|순환기계|심근경색증'], ['천식', 'n1|순환기계|천식'], ['만성 폐질환', 'n1|순환기계|만성폐쇄성폐질환'], ['관절염', 'n1|근골격계|관절염'], ['골다공증', 'n1|근골격계|골다공증'], ['골절 후유증', 'n1|근골격계|골절'], ['만성 콩팥병', 'n1|비뇨생식기계|만성신부전'], ['전립선비대', 'n1|비뇨생식기계|전립선비대'], ['백내장', 'n1|감각계|백내장'], ['녹내장', 'n1|감각계|녹내장'], ['난청', 'n1|감각계|난청'], ['암', 'n1|기타 질환|암', 't', '어디에 생긴 암인가요?'], ['그 밖의 병', 'n1|기타 질환|기타', 't', '병 이름']] },
      { id: 'tall', k: 'text', q: '키 (cm)', hint: '예: 154', num: 1, map: 'n1|키/체중|키', may: 1 },
      { id: 'heavy', k: 'text', q: '몸무게 (kg)', hint: '예: 52', num: 1, map: 'n1|키/체중|체중', may: 1 },
      { id: 'med', k: 'one', q: '요즘 드시는 약은 몇 가지인가요?', hint: '지난 7일 동안 드신 약의 가짓수', opts: [['없음', 'n1|복약 및|복용하는 약이 없음;f1|약복용|#0'], ['1가지', 'n1|복약 및|정기적;f1|약복용|#2'], ['2가지', 'n1|복약 및|정기적;f1|약복용|#3'], ['3가지 이상', 'n1|복약 및|정기적;f1|약복용|#4']] },
      { id: 'hosp', k: 'text', q: '다니는 병원과 가는 간격', hint: '예: 한마음내과, 두 달에 한 번', if: ['med', [1, 2, 3]], map: 'n1|복약 및|정기적', may: 1 },
      { id: 'pain', k: 'one', q: '아파하는 곳이 있나요?', opts: [['없음', 'n4|통증간호|없음'], ['날마다 아파함', 'n4|통증간호|일반통증;n4|통증빈도|일 1회', 't', '아픈 곳'], ['가끔 아파함', 'n4|통증간호|일반통증;n4|통증빈도|주 1회', 't', '아픈 곳']] },
      { id: 'tube', k: 'many', q: '집에서 받고 있는 것을 모두 골라 주세요', opts: [['없음', 'n4|호흡기간호|없음;n4|소화기간호|없음;n4|배뇨간호|없음;n4|배변간호|없음;n4|내분비간호|없음', 'x'], ['콧줄 식사', 'n4|소화기간호|비위관'], ['배에 연결한 식사 관', 'n4|소화기간호|위관'], ['소변줄', 'n4|배뇨간호|유치도뇨관'], ['장루(인공항문)', 'n4|배변간호|장루'], ['투석', 'n4|배뇨간호|투석'], ['인슐린 주사', 'n4|내분비간호|인슐린'], ['산소', 'n4|호흡기간호|산소요법'], ['가래 빼기', 'n4|호흡기간호|흡인'], ['목에 낸 숨관', 'n4|호흡기간호|기관절개관']] }] },
    { id: 'eat', t: '식사와 입안', qs: [
      { id: 'food', k: 'many', q: '어떤 음식을 드세요?', opts: [['보통 밥', 'n1|식사형태|일반식'], ['잘게 다진 음식', 'n1|식사형태|다진식'], ['죽', 'n1|식사형태|죽'], ['미음·음료', 'n1|식사형태|유동식'], ['관으로 드심', 'n1|식사형태|경관영양']] },
      { id: 'amount', k: 'one', q: '한 끼에 얼마나 드세요?', opts: [['거의 다', 'n1|영양상태|양호;s1|영양상태|#4'], ['반 넘게', 'n1|영양상태|양호;s1|영양상태|#3'], ['반쯤', 'n1|영양상태|불량;s1|영양상태|#2'], ['3분의 1 이하', 'n1|영양상태|불량;s1|영양상태|#1']] },
      { id: 'diet', k: 'many', q: '병 때문에 가려 드시나요?', opts: [['아니요', 'n1|치료식|해당 없음', 'x'], ['당뇨식', 'n1|치료식|당뇨식'], ['싱겁게', 'n1|치료식|저염식']] },
      { id: 'teeth', k: 'many', q: '이는 어떠세요?', opts: [['괜찮음', 'n1|구강상태|양호', 'x'], ['전체 틀니', 'n1|구강상태|틀니착용|완전'], ['부분 틀니', 'n1|구강상태|틀니착용|부분'], ['남은 이가 없음', 'n1|구강상태|잔존치아']] },
      { id: 'mouth', k: 'many', q: '입안에 불편한 점이 있나요?', opts: [['없음', 'n1|구강건강|양호', 'x'], ['입냄새가 남', 'n1|구강건강|구취'], ['잇몸이 아프거나 피가 남', 'n1|구강건강|잇몸출혈'], ['입이 마름', 'n1|구강건강|구강건조']] }] },
    { id: 'move', t: '움직이기', qs: [
      { id: 'walk', k: 'one', q: '집 안에서 어떻게 걸으세요?', opts: [['혼자 걸음', 'n3|보행상태|자립보행'], ['지팡이·보행기를 짚고 혼자 걸음', 'n3|보행상태|보장구를 사용하여 자립'], ['붙잡아 드리면 걸음', 'n3|보행상태|부축해주면'], ['지팡이·보행기를 짚고 붙잡아 드려야 걸음', 'n3|보행상태|보장구를 사용하여 부축'], ['걷지 못함', 'n3|보행상태|보행 불가']] },
      { id: 'aid', k: 'many', q: '쓰는 것을 골라 주세요', if: ['walk', [1, 3, 4]], opts: [['지팡이', 'n3|보장구|지팡이'], ['보행기', 'n3|보장구|성인용 보행기'], ['휠체어', 'n3|보장구|휠체어'], ['쓰지 않음', '', 'x']] },
      { id: 'sway', k: 'one', q: '서 있거나 걸을 때 어떠세요?', opts: [['흔들리지 않음', 'f1|걸음걸이|#0'], ['지팡이나 도움이 있어야 함', 'f1|걸음걸이|#2'], ['일어설 때 어지러워함', 'f1|걸음걸이|#3'], ['균형을 거의 못 잡음', 'f1|걸음걸이|#4']] },
      { id: 'fell', k: 'one', q: '지금까지 넘어진 적이 있나요?', opts: [['없음', 'f1|낙상경험|#0;n3|지난 3개월간 낙상|없음'], ['1~2번', 'f1|낙상경험|#2'], ['3번 이상', 'f1|낙상경험|#4']] },
      { id: 'fell3', k: 'one', q: '최근 3개월 안에도 넘어졌나요?', if: ['fell', [1, 2]], opts: [['아니요', 'n3|지난 3개월간 낙상|없음'], ['네', 'n3|지난 3개월간 낙상|있음', 't', '몇 번']] },
      { id: 'body', k: 'grid', q: '몸을 움직일 때 얼마나 도와드리나요?', opts: HELP, rows: [['돌아눕기', 'n3|돌아눕기'], ['누웠다가 일어나 앉기', 'n3|일으켜 앉기'], ['바닥에서 일어서기', 'n3|일어서기'], ['집 안에서 걷기', 'n3|실내 보행']] },
      { id: 'stiff', k: 'many', q: '팔다리가 굳거나 마비된 곳이 있나요?', opts: [['없음', 'n3|관절구축|없음;n3|마비|없음', 'x'], ['팔이 굳음', 'n3|관절구축|상지'], ['다리가 굳음', 'n3|관절구축|하지'], ['팔 마비', 'n3|마비|상지'], ['다리 마비', 'n3|마비|하지']] }] },
    { id: 'daily', t: '일상생활', qs: [
      { id: 'day', k: 'grid', q: '얼마나 도와드리나요?', opts: HELP, rows: [['세수', 'n2|세수하기'], ['양치질·틀니 닦기', 'n2|양치질'], ['화장실 가기', 'n2|화장실'], ['목욕', 'n2|몸 씻기'], ['옷 갈아입기', 'n2|옷 벗고'], ['식사하기', 'n2|식사하기'], ['음식 삼키기', 'n2|음식 삼키기'], ['약 챙겨 먹기', 'n2|약 챙겨'], ['식사 준비', 'n2|식사 준비'], ['청소', 'n2|청소'], ['빨래', 'n2|빨래'], ['장보기', 'n2|물건사기'], ['버스·택시 타기', 'n2|교통수단']] }] },
    { id: 'toilet', t: '화장실', qs: [
      { id: 'pee', k: 'many', q: '소변은 어떠세요?', opts: [['괜찮음', 'n2|배뇨기능|양호', 'x'], ['새거나 실수함', 'n2|배뇨기능|요실금'], ['보기 어렵거나 아파함', 'n2|배뇨기능|배뇨곤란'], ['마려운 줄 모름', 'n2|배뇨기능|요의']] },
      { id: 'peeat', k: 'many', q: '소변은 어디에 보세요?', opts: [['화장실', 'n2|배뇨방법|화장실'], ['이동변기', 'n2|배뇨방법|이동변기'], ['기저귀', 'n2|배뇨방법|기저귀'], ['소변줄', 'n2|배뇨방법|배뇨관']] },
      { id: 'poo', k: 'many', q: '대변은 어떠세요?', opts: [['괜찮음', 'n2|배변기능|양호', 'x'], ['새거나 실수함', 'n2|배변기능|변실금'], ['변비', 'n2|배변기능|변비'], ['설사가 잦음', 'n2|배변기능|잦은 설사'], ['마려운 줄 모름', 'n2|배변기능|변의']] },
      { id: 'pooat', k: 'many', q: '대변은 어디에 보세요?', opts: [['화장실', 'n2|배변방법|화장실'], ['이동변기', 'n2|배변방법|이동변기'], ['기저귀', 'n2|배변방법|기저귀'], ['장루(인공항문)', 'n2|배변방법|장루']] }] },
    { id: 'skin', t: '피부와 자세', qs: [
      { id: 'skin', k: 'many', q: '피부에 문제가 있나요?', opts: [['없음', 'n4|피부간호|없음', 'x'], ['눌려서 생긴 상처(욕창)', 'n4|피부간호|욕창', 't', '어느 곳'], ['가려움', 'n4|피부간호|소양증'], ['발 상처(당뇨발 등)', 'n4|피부간호|말초신경'], ['화상', 'n4|피부간호|화상']] },
      { id: 'wet', k: 'one', q: '땀이나 소변으로 피부가 젖어 있나요?', opts: [['거의 젖지 않음', 's1|습기여부|#4'], ['하루 한 번쯤 젖음', 's1|습기여부|#3'], ['하루 여러 번 젖음', 's1|습기여부|#2'], ['늘 젖어 있음', 's1|습기여부|#1']] },
      { id: 'active', k: 'one', q: '하루를 주로 어떻게 보내세요?', opts: [['하루 두 번 넘게 방 밖으로 걸어 나옴', 's1|활동상태|#4'], ['조금 걷지만 거의 앉거나 누워 있음', 's1|활동상태|#3'], ['의자나 휠체어에 앉아 지냄', 's1|활동상태|#2'], ['침대에만 누워 있음', 's1|활동상태|#1']] },
      { id: 'pose', k: 'one', q: '앉거나 누워서 스스로 자세를 바꾸세요?', opts: [['마음대로 바꿈', 's1|움직임|#4'], ['조금씩 자주 바꿈', 's1|움직임|#3'], ['가끔 조금만 바꿈', 's1|움직임|#2'], ['전혀 못 바꿈', 's1|움직임|#1']] },
      { id: 'slide', k: 'one', q: '의자나 침대에서 몸이 미끄러져 내려오나요?', opts: [['아니요', 's1|마찰력|#3'], ['가끔', 's1|마찰력|#2'], ['자주', 's1|마찰력|#1']] },
      { id: 'sense', k: 'one', q: '아프거나 불편하면 알려 주세요?', opts: [['바로 말함', 's1|감각인지|#4'], ['말하지만 못 할 때도 있음', 's1|감각인지|#3'], ['신음하거나 찡그림으로만 앎', 's1|감각인지|#2'], ['거의 반응이 없음', 's1|감각인지|#1']] }] },
    { id: 'mind', t: '기억과 대화', qs: [
      { id: 'mem', k: 'many', q: '전보다 떨어진 것을 모두 골라 주세요', opts: [['없음', 'n5|인지기능|양호', 'x'], ['기억하기', 'n5|인지기능|기억력'], ['날짜·장소 알기', 'n5|인지기능|지남력'], ['판단하기', 'n5|인지기능|판단력'], ['말 이해하기', 'n5|인지기능|이해력'], ['집중하기', 'n5|인지기능|주의력']] },
      { id: 'mix', k: 'one', q: '여기가 어딘지, 지금이 언제인지 헷갈려하세요?', opts: [['아니요', 'f1|정신상태|#0'], ['때때로', 'f1|정신상태|#2'], ['늘 그러심', 'f1|정신상태|#4']] },
      { id: 'act', k: 'many', q: '이런 모습이 있나요?', opts: [['없음', 'n5|행동증상|없음', 'x'], ['없는 일을 사실로 믿음', 'n5|행동증상|망상'], ['없는 것이 보이거나 들림', 'n5|행동증상|환각'], ['길을 잃음', 'n5|행동증상|길 잃음'], ['이리저리 돌아다님', 'n5|행동증상|배회'], ['도와드리면 싫어함', 'n5|행동증상|도움에 저항'], ['화내거나 때림', 'n5|행동증상|공격성'], ['밤낮이 바뀜', 'n5|행동증상|불규칙 수면'], ['같은 말·행동을 되풀이함', 'n5|행동증상|반복적인'], ['안 먹거나 너무 먹음', 'n5|행동증상|식습관']] },
      { id: 'mood', k: 'many', q: '요즘 마음은 어떠세요?', opts: [['괜찮음', 'n5|심리증상|없음', 'x'], ['우울해함', 'n5|심리증상|우울감'], ['의욕이 없음', 'n5|심리증상|무기력'], ['불안해함', 'n5|심리증상|불안']] },
      { id: 'hearing', k: 'one', q: '말을 잘 알아들으세요?', opts: [['잘 이해함', 'n5|이해능력|양호'], ['조금 어려워함', 'n5|이해능력|약간'], ['짧은 말만 이해함', 'n5|이해능력|단순'], ['이해하지 못함', 'n5|이해능력|이해하지']] },
      { id: 'speak', k: 'one', q: '하고 싶은 말을 하세요?', opts: [['잘함', 'n5|표현능력|양호'], ['조금 어려워함', 'n5|표현능력|약간'], ['짧은 말만 함', 'n5|표현능력|단순'], ['말하지 못함', 'n5|표현능력|표현하지']] },
      { id: 'see', k: 'one', q: '눈은 잘 보이세요?', opts: [['잘 보임', 'n5|시력상태|정상'], ['1미터 거리까지 보임', 'n5|시력상태|1미터'], ['바로 앞만 보임', 'n5|시력상태|근접'], ['보이지 않음', 'n5|시력상태|보이지']] },
      { id: 'ear', k: 'one', q: '소리는 잘 들리세요?', opts: [['잘 들림', 'n5|청력상태|정상'], ['먼 소리는 못 들음', 'n5|청력상태|먼 곳'], ['큰 소리만 들림', 'n5|청력상태|큰 소리'], ['들리지 않음', 'n5|청력상태|들리지']] },
      { id: 'gear', k: 'many', q: '쓰고 계신 것', opts: [['없음', '', 'x'], ['안경', 'n5|안경|안경'], ['보청기', 'n5|보청기|보청기']] }] },
    { id: 'home', t: '집과 가족', qs: [
      { id: 'live', k: 'many', q: '함께 사는 분을 모두 골라 주세요', opts: [['혼자 삶', 'n6|동거인|독거', 'x'], ['배우자', 'n6|동거인|배우자'], ['자녀', 'n6|동거인|자녀'], ['며느리·사위', 'n6|동거인|며느리'], ['손주', 'n6|동거인|손자녀'], ['형제자매', 'n6|동거인|형제'], ['부모', 'n6|동거인|부모'], ['친척', 'n6|동거인|친척']] },
      { id: 'kids', k: 'one', q: '자녀가 있으세요?', opts: [['없음', 'n6|1) 자녀|없음'], ['있음', 'n6|1) 자녀|있음', 't', '예: 아들 1명, 딸 2명']] },
      { id: 'carer', k: 'one', q: '가장 많이 돌보는 분은 누구인가요?', opts: [['없음', 'n6|2) 주 수발자|없음'], ['배우자', 'n6|2) 주 수발자|있음;n6|수발자의 관계|배우자'], ['자녀', 'n6|2) 주 수발자|있음;n6|수발자의 관계|자녀'], ['며느리·사위', 'n6|2) 주 수발자|있음;n6|수발자의 관계|며느리'], ['손주', 'n6|2) 주 수발자|있음;n6|수발자의 관계|손자녀'], ['형제자매', 'n6|2) 주 수발자|있음;n6|수발자의 관계|형제'], ['부모', 'n6|2) 주 수발자|있음;n6|수발자의 관계|부모'], ['친척', 'n6|2) 주 수발자|있음;n6|수발자의 관계|친척']] },
      { id: 'load', k: 'one', q: '돌보는 일이 힘드세요?', if: ['carer', [1, 2, 3, 4, 5, 6, 7]], and: ['by', [0]], opts: [['힘들지 않음', 'n6|부양부담|전혀'], ['아주 가끔 힘듦', 'n6|부양부담|아주 가끔'], ['가끔 힘듦', 'n6|부양부담|가끔 부담'], ['자주 힘듦', 'n6|부양부담|자주'], ['늘 힘듦', 'n6|부양부담|항상']] },
      { id: 'alone', k: 'one', q: '하루 종일 혼자 계시나요?', opts: [['네', 'n6|하루종일|예'], ['아니요', 'n6|하루종일|아니오']] },
      { id: 'meet', k: 'grid', q: '얼마나 자주 만나거나 연락하세요?', opts: ['주 1~2회', '월 1~2회', '석 달 1~2회', '1년 1~2회', '없음'], rows: [['따로 사는 가족', 'n6|가족 교류'], ['친구·이웃', 'n6|친구·이웃 교류']] },
      { id: 'floor', k: 'one', q: '집은 몇 층인가요?', opts: [['지하·반지하', 'n7|층수|지층'], ['1층', 'n7|층수|1층'], ['2층', 'n7|층수|2층'], ['3층 이상', 'n7|층수|3층']] },
      { id: 'house', k: 'grid', q: '집 안은 어떤가요?', opts: ['있음', '없음'], rows: [['엘리베이터', 'n7|엘리베이터'], ['계단', 'n7|계단'], ['문턱', 'n7|문턱'], ['앉는 변기', 'n7|좌변기'], ['따뜻한 물', 'n7|온수'], ['샤워기', 'n7|샤워기'], ['세면대', 'n7|세면대'], ['화장실 위치', 'n7|화장실 위치', ['집 안', '집 밖']], ['바닥·벽', 'n7|바닥', ['괜찮음', '나쁨']], ['난방과 환기', 'n7|냉', ['괜찮음', '나쁨']], ['불빛', 'n7|조명', ['괜찮음', '어두움']], ['부엌', 'n7|주방', ['괜찮음', '나쁨']]] }] },
    { id: 'want', t: '바라는 도움', qs: [
      { id: 'want', k: 'many', q: '필요한 도움을 모두 골라 주세요', opts: [['세수·머리 감기', 'n8|신체활동|개인위생'], ['목욕', 'n8|신체활동|몸 씻기'], ['식사 돕기', 'n8|신체활동|식사하기'], ['화장실·기저귀', 'n8|신체활동|화장실'], ['걷기·옮겨 앉기', 'n8|신체활동|이동도움'], ['자세 바꾸기', 'n8|신체활동|체위변경'], ['식사 준비', 'n8|일상생활 지원|식사 준비'], ['청소', 'n8|일상생활 지원|청소'], ['빨래', 'n8|일상생활 지원|의복'], ['장보기', 'n8|일상생활 지원|장보기'], ['약 챙기기', 'n8|일상생활 지원|복약'], ['병원·외출 동행', 'n8|일상생활 지원|외출'], ['말벗', 'n8|인지관리|정서지원'], ['기억력 활동', 'n8|인지관리|인지관리지원'], ['건강 살피기', 'n8|건강 및|건강관리']] },
      { id: 'say', k: 'text', q: '센터에 전하고 싶은 말', may: 1 }] },
  ];
  const DOC = { n: 'need', f: 'fall', s: 'sore' }, QS = SECS.flatMap((s) => s.qs.map((q) => Object.assign(q, { sec: s.id }))), one = (id) => QS.find((q) => q.id === id), nums = (v) => (v === undefined || v === '' ? [] : [].concat(v).map(Number));
  /* 보낼 서류에 쓰이는 질문만 묻는다 */
  const mapsOf = (q) => (q.map ? [q.map] : (q.opts || []).filter(Array.isArray).map((o) => o[1]).concat((q.rows || []).map((r) => r[1]))).filter(Boolean).flatMap((m) => m.split(';'));
  const EXTRA = { fall: ['pee', 'poo', 'day', 'body', 'peeat', 'pooat'] };   // 낙상의 '배변'과 '활동'은 다른 답에서 정한다
  const uses = (q, docs) => q.id === 'by' || q.id === 'name' || q.id === 'say' || docs.some((d) => mapsOf(q).some((m) => DOC[m[0]] === d) || (EXTRA[d] || []).includes(q.id));
  const secsFor = (docs) => SECS.map((s) => ({ id: s.id, t: s.t, qs: s.qs.filter((q) => uses(q, docs)) })).filter((s) => s.qs.length);
  const shown = (q, a) => [q.if, q.and].every((c) => !c || nums(a[c[0]]).some((i) => c[1].includes(i)));
  /* 이 질문에 답했는지 */
  const done = (q, a) => { if (!shown(q, a) || q.may) return true; if (q.k === 'grid') return q.rows.every((_, i) => a[`${q.id}/${i}`] !== undefined); if (q.k === 'text') return !!String(a[q.id] || '').trim(); return nums(a[q.id]).length > 0; };
  const left = (docs, a) => secsFor(docs).map((s) => ({ id: s.id, t: s.t, all: s.qs.filter((q) => shown(q, a) && !q.may).length, no: s.qs.filter((q) => !done(q, a)).map((q) => q.id) }));
  /* 답을 읽는 글로 */
  function sayOf(q, a) {
    if (!shown(q, a)) return ''; if (q.k === 'text') return String(a[q.id] || '').trim(); if (q.k === 'grid') return q.rows.map((r, i) => (a[`${q.id}/${i}`] === undefined ? '' : `${r[0]} ${(r[2] || q.opts)[a[`${q.id}/${i}`]]}`)).filter(Boolean).join(', ');
    return nums(a[q.id]).map((i) => { const o = q.opts[i]; if (!o) return ''; const t = String(a[`${q.id}:${i}`] || '').trim(); return o[0] + (t ? ` (${t})` : ''); }).filter(Boolean).join(', ');
  }
  /* 받은 답에서 모르는 것을 버린다. 서버를 거쳐 온 글이라 번호와 길이를 다시 본다 */
  function clean(raw) {
    const a = {}, r = raw && typeof raw === 'object' ? raw : {}, txt = (t) => String(t).replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 300), ok = (n, l) => Number.isInteger(n) && n >= 0 && n < l;
    QS.forEach((q) => { if (q.k === 'text') { if (typeof r[q.id] === 'string' && txt(r[q.id])) a[q.id] = txt(r[q.id]); return; } if (q.k === 'grid') { q.rows.forEach((w, i) => { const n = r[`${q.id}/${i}`]; if (ok(n, (w[2] || q.opts).length)) a[`${q.id}/${i}`] = n; }); return; }
      let l = [...new Set([].concat(r[q.id] === undefined ? [] : r[q.id]))].filter((n) => ok(n, q.opts.length)).sort((x, y) => x - y); if (!l.length) return; if (q.k === 'one') l = l.slice(0, 1); else if (l.length > 1) l = l.filter((n) => q.opts[n][2] !== 'x'); a[q.id] = q.k === 'one' ? l[0] : l;
      l.forEach((n) => { const t = r[`${q.id}:${n}`]; if (q.opts[n][2] === 't' && typeof t === 'string' && txt(t)) a[`${q.id}:${n}`] = txt(t); }); });
    return a;
  }

  /* ---------- 서류의 칸으로 ---------- */
  const flat = (t) => String(t || '').replace(/[\s·ㆍ]/g, '');
  const rowOf = (m) => { const [at, lab] = m.split('|'), K = LTC.formKit, l = K.rowsOf(K.SPECS[DOC[at[0]]]).filter((r) => r.type !== 'h' && r.secNo === Number(at.slice(1))), f = flat(lab); return l.find((r) => flat(r.label) === f) || l.find((r) => flat(r.label).includes(f)) || null; };
  /* 답 → { forms: {need, fall, sore}, list: [{doc, row, key, qs: [질문], how}] }. o { docs, birth, date } */
  function toForms(raw, o) {
    const a = clean(raw), x = o || {}, docs = x.docs || ['need', 'fall', 'sore'], K = LTC.formKit, forms = {}, by = new Map(); docs.forEach((d) => { forms[d] = {}; });
    const mark = (d, r, q, how) => { const k = `${d}|${r.key}`, w = by.get(k) || { doc: d, row: r, key: r.key, qs: [], how: how || '' }; if (q && !w.qs.includes(q)) w.qs.push(q); by.set(k, w); };
    const put = (m, q, val, text) => {
      const d = DOC[m[0]]; if (!docs.includes(d)) return; const r = rowOf(m), f = forms[d], [, , o1, sub] = m.split('|'); if (!r) return; mark(d, r, q); if (r.type === 't' || r.type === 'T') { f[r.key] = text; return; }
      if (r.type === 's') { f[r.key] = val; return; } if (r.type === 'p') { f[r.key] = Number(o1.slice(1)); return; }
      const i = o1 === undefined ? val : r.opts.findIndex((p) => flat(p.label).startsWith(flat(o1))); if (i < 0) return; const p = r.opts[i];
      if (p.only) { f[`${r.key}:${i}`] = text; return; } if (r.type === 'r') f[r.key] = i; else f[r.key] = [...new Set((f[r.key] || []).concat(i))].sort((s, t) => s - t);
      if (text && p.text) f[`${r.key}:${i}`] = text; if (sub && p.sub) { const j = p.sub.findIndex((t) => flat(t).startsWith(flat(sub))); if (j >= 0) f[`${r.key}>${i}`] = [...new Set((f[`${r.key}>${i}`] || []).concat(j))].sort(); }
    };
    QS.forEach((q) => { if (!shown(q, a) || !uses(q, docs)) return; if (q.k === 'text') { if (a[q.id] && q.map) put(q.map, q, 0, (q.num && (String(a[q.id]).match(/\d+(\.\d+)?/) || [])[0]) || a[q.id]); return; } if (q.k === 'grid') { q.rows.forEach((w, i) => { const n = a[`${q.id}/${i}`]; if (n !== undefined) put(w[1], q, n); }); return; }
      nums(a[q.id]).forEach((n) => String(q.opts[n][1] || '').split(';').filter(Boolean).forEach((m) => put(m, q, n, a[`${q.id}:${n}`]))); });
    if (forms.need) { const v = rowOf('n1|키/체중'), n = (i) => parseFloat(forms.need[`${v.key}:${i}`]), bmi = n(1) / (n(0) / 100) ** 2; if (bmi > 8 && bmi < 80) forms.need[`${v.key}:2`] = bmi.toFixed(1); }   // 키와 몸무게가 둘 다 있으면 BMI도
    if (forms.need) { // '없음' 하나로 모두 없다고 답한 것과, 하나만 고른 것의 나머지
      const t = nums(a.tube), st = nums(a.stiff); if (t.length && !t.includes(0)) ['호흡기간호', '소화기간호', '배뇨간호', '배변간호', '내분비간호'].forEach((n) => { const r = rowOf(`n4|${n}`); if (forms.need[r.key] === undefined) put(`n4|${n}|없음`, one('tube')); });
      if (st.length && !st.includes(0)) ['관절구축', '마비'].forEach((n) => { const r = rowOf(`n3|${n}`); if (forms.need[r.key] === undefined) put(`n3|${n}|없음`, one('stiff')); });
    }
    if (forms.fall) {
      const set = (lab, n, l, how) => { if (n === null) return; const r = rowOf(`f1|${lab}`); forms.fall[r.key] = n; (l.length ? l : ['']).forEach((q) => mark('fall', r, q && one(q), how)); };
      const p = nums(a.pee), s = nums(a.poo), w = nums(a.peeat).concat(nums(a.pooat)), tube = nums(a.peeat).includes(3) || nums(a.pooat).includes(3), wc = a['day/2'], sit = a['body/1'];
      if (p.length && s.length) set('배변', p.includes(1) || s.includes(1) || p.includes(3) || s.includes(4) ? 4 : tube ? 1 : wc === undefined ? null : wc > 0 || w.includes(1) || w.includes(2) ? 3 : 0, ['pee', 'poo', 'peeat', 'day'], '소변·대변 답과 화장실 도움 정도로 정함');
      if (sit !== undefined) set('활동', sit === 3 ? 4 : sit > 0 ? 3 : 1, ['body'], "'누웠다가 일어나 앉기' 도움 정도로 정함");
      if (/^\d{4}-\d{2}-\d{2}$/.test(x.birth || '') && x.date) { const age = Number(x.date.slice(0, 4)) - Number(x.birth.slice(0, 4)) - (x.date.slice(5) < x.birth.slice(5) ? 1 : 0); set('연령', age >= 80 ? 3 : age >= 70 ? 2 : age >= 60 ? 1 : 0, [], `생년월일로 계산 (만 ${age}세)`); }
    }
    const list = [...by.values()].filter((l) => K.say(l.row, forms[l.doc])); return { ans: a, forms, list };
  }
  /* 회신 확인 창의 줄: 서류 칸마다 어느 답에서 왔는지. 답이 없어 직원이 볼 칸은 miss. 묻지 않은 칸은 staff 수에만 넣는다 */
  const FROM = { 배변: ['pee', 'poo', 'day'], 활동: ['body'] };
  function rowsOf(doc, res, docs) {
    const K = LTC.formKit, by = new Map(), a = res.ans; QS.forEach((q) => { if (uses(q, docs)) mapsOf(q).forEach((m) => { const r = DOC[m[0]] === doc && rowOf(m); if (r) { const l = by.get(r.key) || []; if (!l.includes(q)) l.push(q); by.set(r.key, l); } }); });
    const some = (q) => (q.k === 'grid' ? q.rows.some((_, i) => a[`${q.id}/${i}`] !== undefined) : a[q.id] !== undefined);
    return K.rowsOf(K.SPECS[doc]).filter((r) => r.type !== 'h').map((r) => { const hit = res.list.find((l) => l.doc === doc && l.key === r.key), extra = doc === 'fall' && (FROM[r.label.replace(/\s/g, '')] || (r.label.startsWith('연령') ? [] : null)), qs = hit ? hit.qs : by.get(r.key) || (extra ? extra.map(one) : null); if (!qs) return null; if (hit) return { row: r, qs, how: hit.how, miss: false };
      const open = extra || qs.some((q) => shown(q, a) && !q.may && !(q.k === 'grid' ? q.rows.every((w, i) => a[`${q.id}/${i}`] !== undefined || rowOf(w[1]) !== r) : some(q))); return open ? { row: r, qs, how: '', miss: true } : null; }).filter(Boolean);
  }
  /* 한 칸의 답: 여러 줄 질문은 그 줄만 */
  const sayFor = (x, a) => x.qs.map((q) => { const t = sayOne(x, q, a); return t && x.qs.length > 1 && !(q.k === 'grid') ? `${q.q} ${t}` : t; }).filter(Boolean).join('\n');
  const sayOne = (x, q, a) => (q.k === 'grid' && !x.how ? q.rows.map((w, i) => (a[`${q.id}/${i}`] === undefined || rowOf(w[1]) !== x.row ? '' : `${w[0]} ${(w[2] || q.opts)[a[`${q.id}/${i}`]]}`)).filter(Boolean).join(', ') : x.how && q.k === 'grid' ? (q.id === 'day' ? (a['day/2'] === undefined ? '' : `화장실 가기 ${HELP[a['day/2']]}`) : a['body/1'] === undefined ? '' : `일어나 앉기 ${HELP[a['body/1']]}`) : sayOf(q, a));
  LTC.askForm = { SECS, QS, DOC, HELP, one, uses, secsFor, shown, done, left, sayOf, clean, rowOf, mapsOf, toForms, rowsOf, sayFor };
  if (typeof module !== 'undefined') module.exports = LTC.askForm;
})(typeof window !== 'undefined' ? window : globalThis);
