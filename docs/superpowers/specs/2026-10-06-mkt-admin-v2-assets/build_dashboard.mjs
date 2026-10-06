// Little Tale 워크 대시보드 생성기.
// 사용: node build_dashboard.mjs <출력 html 경로>
// 입력: ../state/dashboard.json (화면 숫자·할 일·캘린더), ../state/tests.json (테스트 보드), ../state/covers/* (표지), ../assets/dashboard.css
// 스크립트 없이도 보이는 정적 HTML을 만든다 (Aside 측면 패널은 스크립트를 막는다).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const out = process.argv[2];
if (!out) { console.error('usage: node build_dashboard.mjs <out.html>'); process.exit(1); }

const D = JSON.parse(fs.readFileSync(path.join(root, 'state/dashboard.json'), 'utf8'));
const TESTS = JSON.parse(fs.readFileSync(path.join(root, 'state/tests.json'), 'utf8')).tests;
const css = fs.readFileSync(path.join(root, 'assets/dashboard.css'), 'utf8');
const coverDir = path.join(root, 'state/covers');
const coverFiles = fs.existsSync(coverDir) ? fs.readdirSync(coverDir) : [];
const cover = (key) => {
  if (!key) return null;
  const f = coverFiles.find((n) => n.split('.')[0] === key);
  if (!f) return null;
  const ext = f.split('.').pop();
  const mime = ext === 'webp' ? 'image/webp' : ext === 'png' ? 'image/png' : 'image/jpeg';
  return `data:${mime};base64,${fs.readFileSync(path.join(coverDir, f)).toString('base64')}`;
};
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const won = (n) => `${Math.round(n).toLocaleString('ko-KR')}원`;
const WHO = { '나': '#7a5cd6', 'Aside': '#9aa0a6' };
const ST = { done: ['발행', '#e8f5ee', '#1f7a50'], sched: ['예약', '#e8effd', '#2a56b0'], make: ['제작 중', '#fff4dc', '#8a6200'], plan: ['계획', '#f1f1ef', '#555'] };
const chip = (s) => `<span class="chip" style="background:${ST[s][1]};color:${ST[s][2]}">${ST[s][0]}</span>`;

// 페이스
const P = D.pace;
const day = (s) => new Date(s + 'T00:00:00+09:00').getTime();
const totalDays = Math.round((day(P.end) - day(P.start)) / 864e5) + 1;
const elapsed = Math.max(0, Math.min(totalDays, Math.round((day(P.today) - day(P.start)) / 864e5) + 1));
const daily = P.goal / totalDays;
const need = daily * elapsed;
const gap = P.revenue - need;
const pct = Math.min(100, (P.revenue / P.goal) * 100);
const mark = Math.min(100, (need / P.goal) * 100);

const task = (t) => `<label class="task"><input type="checkbox"><span class="tt"><b>${esc(t.t)}</b><small>${esc(t.sub)}</small></span><span class="when">${esc(t.when)}</span><span class="who" style="background:${WHO[t.who] || '#9aa0a6'}">${esc(t.who)}</span></label>`;
const calItem = (it) => {
  if (it.k === 'reel') {
    const c = cover(it.cover);
    return `<div class="it reel">${c ? `<img class="cov" src="${c}">` : '<div class="cov ph">표지 제작 중</div>'}<div class="k"><i style="background:#e1306c"></i>릴스 · ${esc(it.t)}${it.ep ? ' · ' + esc(it.ep) : ''}</div><div class="band">${esc(it.band)}</div><div class="meta"><span class="fmt">${esc(it.tag)}</span>${chip(it.st)}</div></div>`;
  }
  if (it.k === 'card') {
    const c = cover(it.cover);
    return `<div class="it card">${c ? `<img class="sq" src="${c}">` : ''}<div class="k"><i style="background:#e1306c"></i>카드 · ${esc(it.t)}</div><b>${esc(it.title)}</b>${chip(it.st)}</div>`;
  }
  const col = it.k === 'th' ? '#111' : '#f2a33a';
  const lab = it.k === 'th' ? '스레드' : '런칭';
  return `<div class="it"><div class="k"><i style="background:${col}"></i>${lab} · ${esc(it.t)}</div><b>${esc(it.title)}</b>${chip(it.st)}</div>`;
};

// 테스트 보드: 장부 상태 → 칸
const colOf = (s) => /^진행(?! 예정)/.test(s) ? '진행' : /^판정 보류/.test(s) ? '판정 보류' : /^(채택|중단)/.test(s) ? '끝' : /^대기/.test(s) ? '대기' : '준비';
const owner = (o) => String(o).replace(/product_claude/g, '제품 Claude').replace(/marketing_claude/g, '마케팅 Claude').replace(/user/g, '나').replace(/aside/g, 'Aside').replace(/\+/g, ' + ');
const COLS = ['준비', '진행', '판정 보류', '끝', '대기'];
const board = COLS.map((c) => [c, TESTS.filter((t) => colOf(t.status) === c)]);
const counts = Object.fromEntries(board.map(([c, a]) => [c, a.length]));

const A = D.ad;
const armRow = (a) => {
  const cell = (v, hl) => `<td class="r ${v == null ? 'na' : ''} ${hl ? 'hl' : ''}">${v == null ? '–' : v}</td>`;
  const n = (v) => (v == null ? null : Number(v).toLocaleString('ko-KR'));
  const per = (s, c) => (s != null && c ? won(s / c) : null);
  const verdict = a.verdict ? `<span class="chip" style="background:#e8f5ee;color:#1f7a50">${esc(a.verdict)}</span>` : '<span class="chip" style="background:#f1f1ef;color:#787774">시작 전</span>';
  return `<tr><td><span class="arm">${a.key}</span></td><td><b>${esc(a.name)}</b><small>${esc(a.asset)} · src=${a.src}</small></td>${cell(a.spend == null ? null : won(a.spend))}${cell(n(a.clicks))}${cell(per(a.spend, a.clicks))}${cell(n(a.visits))}${cell(n(a.starts))}${cell(per(a.spend, a.starts), true)}${cell(n(a.pays))}${cell(per(a.spend, a.pays))}<td>${verdict}</td></tr>`;
};

const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Little Tale 오늘</title><style>${css}</style></head><body><div class="page">
<div class="cover"></div>
<h1>오늘</h1><p class="lead">${esc(D.date_label)} · 내가 할 일만 위로, 나머지는 Aside와 Claude가 처리 · 갱신 ${esc(D.updated)}</p>
<div class="tabs"><span class="tab on">오늘</span><span class="tab">캘린더</span><span class="tab">주간 리뷰</span><span class="tab">계기판 (제품 숫자)</span></div>
<div class="focus"><div class="fl"><small>지금 할 일 하나</small><b>${esc(D.focus.title)}</b><span>${esc(D.focus.sub)}</span></div><div class="fr2"><span class="who" style="background:${WHO[D.focus.who] || '#9aa0a6'}">${esc(D.focus.who)}</span><span class="fnext">다음: ${esc(D.focus.next)}</span></div></div>
<div class="nums">${D.nums.map((n) => `<div class="num ${n.value == null ? 'na' : ''}"><small>${esc(n.label)}</small><b>${n.value == null ? '–' : esc(n.value)}</b><span>${esc(n.sub)}</span></div>`).join('')}</div>
<div class="pace"><div class="pl"><small>런칭 1달 매출 · ${P.start.slice(5).replace('-', '/')}~${P.end.slice(5).replace('-', '/')}</small><b>${won(P.revenue)}</b><span>목표 ${won(P.goal)}</span></div><div class="pbar"><i style="width:${pct}%"></i><em style="left:${mark}%" title="오늘까지 있어야 할 위치"></em></div><div class="pr"><div><small>오늘까지 필요</small><b>${won(need)}</b></div><div><small>차이</small><b class="${gap >= 0 ? 'ok' : 'bad'}">${gap >= 0 ? '+' : ''}${won(gap)}</b></div><div><small>하루 필요</small><b>${won(daily)}</b></div></div></div>
<div class="cols"><div>
<div class="block"><h2>오늘 할 일 <span class="c">위에서부터 순서대로</span></h2>${D.tasks_today.map(task).join('')}</div>
<div class="block"><h2>이번 주 <span class="c">다음 7일</span></h2>${D.tasks_week.map(task).join('')}</div>
</div><div>
<div class="block"><h2>반복 리듬</h2>${D.rhythm.map((r) => `<div class="rh"><b>${esc(r[0])}</b><span>${esc(r[1])}</span></div>`).join('')}</div>
<div class="block"><h2>테스트 <span class="c">진행 ${counts['진행']} · 준비 ${counts['준비']} · 대기 ${counts['대기']}</span></h2>${TESTS.filter((t) => t.id === 'T2').map((t) => `<div class="rh"><b>${t.id}</b><span style="flex:1">${esc(t.name.split('(')[0])}</span><span class="chip" style="background:#fff4dc;color:#8a6200">${esc(t.status)}</span></div>`).join('')}<div class="rh"><b>보드</b><span style="flex:1;color:#787774">아래 «테스트 보드»에서 전체 보기</span></div></div>
<div class="block"><h2>받은함 <span class="c">생각나면 적기, 주간 리뷰 때 정리</span></h2>${D.inbox.map((x) => `<div class="ib">${esc(x)}</div>`).join('')}</div>
</div></div>
<div class="block"><h2>마케팅 캘린더 <span class="c">표지 이미지 + 영상 상단 띠 문구 + 카드 표지 제목</span></h2>
<div class="cal">${D.calendar.days.map((d) => `<div class="day ${d.today ? 'today' : ''}"><h3>${esc(d.label)}</h3>${d.items.map(calItem).join('')}</div>`).join('')}${D.calendar.flight ? `<div class="flight" style="grid-column:${D.calendar.flight.from} / ${D.calendar.flight.to}">${esc(D.calendar.flight.text)}</div>` : ''}</div>
<div class="nx">다음 주: ${D.calendar.next.map((n) => `<span><b>${esc(n[0])}</b> ${esc(n[1])} <em>${esc(n[2])}</em></span>`).join('')}</div>
<div class="calnote">${esc(D.calendar.note)}</div></div>
<div class="block"><h2>인스타 피드 미리보기 <span class="c">예약까지 올라가면 프로필이 이렇게 보여요 · 흐린 칸이 예약</span></h2>
<div class="feedwrap"><div class="phone"><div class="ph-head"><b>littletale.kids</b><span>${esc(D.feed.name)}</span></div><div class="grid3">${D.feed.tiles.map((f) => { const c = cover(f[0]); return `<div class="g ${f[2]}">${c ? `<img src="${c}">` : '<div class="gph">표지 제작 중</div>'}<span>${esc(f[1])}</span></div>`; }).join('')}</div></div>
<div class="feednote"><b>여기서 보이는 것</b><ul>${D.feed.notes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></div></div>
<div class="block"><h2>테스트 보드 <span class="c">장부(state/tests.json) 기준 · 월요일 판정</span></h2><div class="board">${board.map(([c, items]) => `<div class="col"><h4>${c} <span>${items.length}</span></h4>${items.length ? items.map((t) => `<div class="tc"><div class="tk"><b>${t.id}</b><span>${esc(t.stage)}</span></div><div class="tn">${esc(t.name.split('(')[0].trim())}</div><div class="tm">${esc(t.metric)}</div><div class="to">${esc(owner(t.owner))}</div></div>`).join('') : '<div class="tempty">없음</div>'}</div>`).join('')}</div></div>
<div class="block"><h2>T2 메타 광고 <span class="c">광고 관리자(광고비·클릭) + 계기판(?src= 방문·시작·결제)</span></h2>
<div class="adtop"><div class="budget"><small>쓴 돈 / 한도</small><b>${won(A.spent)} <span>/ ${won(A.limit)}</span></b><div class="pbar"><i style="width:${Math.min(100, (A.spent / A.limit) * 100)}%"></i></div></div>
<div class="stages"><div class="st ${A.stage === 1 ? 'on' : ''}"><b>1단계</b><span>10/8~10/11 · 소재 가리기 · 균등</span></div><div class="st ${A.stage === 2 ? 'on' : ''}"><b>2단계</b><span>10/12~10/15 · 1등 키우기</span></div><div class="st ${A.stage === 3 ? 'on' : ''}"><b>결과</b><span>10/16 리포트</span></div></div></div>
<table class="adt"><tr><th>안</th><th>소재</th><th class="r">광고비</th><th class="r">클릭</th><th class="r">클릭당</th><th class="r">사이트 방문</th><th class="r">시작</th><th class="r hl">시작당 광고비</th><th class="r">결제</th><th class="r">결제당 광고비</th><th>판정</th></tr>${A.arms.map(armRow).join('')}</table>
<div class="adnote">1단계 1등 = «시작당 광고비»가 가장 낮은 안 (하이라이트 열). 결제당 광고비가 결제 평균의 50% 이하면 추가 예산 제안, 100% 넘으면 중단.</div></div>
<div class="block"><h2>주간 리뷰 <span class="c">월요일에 Aside가 채움</span></h2>
<div class="review">최근 릴스 중 평소(중앙값 ${D.review.median.toLocaleString('ko-KR')}명)보다 잘 된 편과 못 된 편이에요.
<table><tr><th>편</th><th>본 사람</th><th>평소 대비</th><th>팔로우율</th></tr>${D.review.rows.map((r) => `<tr><td>${esc(r[0])}</td><td>${Number(r[1]).toLocaleString('ko-KR')}</td><td class="x ${r[2] >= 1 ? 'hi' : 'lo'}">${r[2]}×</td><td>${esc(r[3])}</td></tr>`).join('')}</table>
<div style="margin-top:8px">다음 주에 할 것 한 줄: ${esc(D.review.next)}</div></div></div>
<div class="foot">자동 생성 · 숫자 출처: 인스타 웹 인사이트, /admin 계기판, Buffer, 메타 광고 관리자. «–»는 아직 데이터가 없는 자리. 벤치마크: 노션 Ultimate Brain, Sunsama, Later, Sandcastles.</div>
</div></body></html>`;
fs.writeFileSync(out, html);
console.log('wrote', out, Math.round(html.length / 1024) + 'KB', `elapsed=${elapsed}/${totalDays} need=${Math.round(need)}`);
