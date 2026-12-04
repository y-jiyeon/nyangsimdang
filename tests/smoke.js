/* 냥심당 자동 점검: node tests/smoke.js
   수파베이스를 가짜로 바꿔 끼우고 화면을 열어 본 뒤 통과/실패를 알려줘요. (Playwright 필요) */
const { chromium } = require("playwright");
const path = require("path");
const base = "file://" + path.resolve(__dirname, "..") + "/";

const fake = (cfg) => `window.supabase={createClient:()=>{
  const calls=window.__calls=[]; let pw="old-pass-1";
  const W=${JSON.stringify(cfg.weights || [])}, H=${JSON.stringify(cfg.health || [])};
  const q=t=>{const data=t==="weight_logs"?W:H;
    const o={select(){return o},eq(){return o},order(){return o},
      limit(){return Promise.resolve({data:data.slice(-1),error:null})},
      then(res,rej){return Promise.resolve({data,error:null}).then(res,rej)},
      maybeSingle(){return Promise.resolve({data:{user_id:"u1"},error:null})},
      insert(){return Promise.resolve({error:null})},delete(){calls.push("delete:"+t);return o}};return o};
  return {from:q,auth:{
    getSession:async()=>({data:{session:${cfg.loggedIn ? '{user:{id:"u1",email:"ye@nyangsimdang.app"}}' : "null"}}}),
    signInWithPassword:async({password})=>(calls.push("signin"),password===pw?{error:null}:{error:{message:"bad"}}),
    updateUser:async({password})=>(calls.push("update:"+password),pw=password,{error:null}),
    signOut:async()=>({})}}}};`;

let fails = 0;
const ok = (cond, name) => { console.log((cond ? "통과  " : "실패  ") + name); if (!cond) fails++; };

(async () => {
  const browser = await chromium.launch();
  const open = async (url, cfg) => {
    const page = await browser.newPage({ viewport: { width: 400, height: 900 } });
    page.errs = []; page.on("pageerror", e => page.errs.push(e.message));
    await page.route("**/vendor/supabase-js-*.js", r => r.fulfill({ contentType: "text/javascript", body: fake(cfg) }));
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await page.goto(base + url);
    await page.waitForTimeout(500);
    return page;
  };

  // 공식 배포본이 실제로 불러와지는지 (가짜로 바꾸지 않고)
  { const p = await browser.newPage(); await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await p.goto(base + "index.html"); await p.waitForTimeout(500);
    ok(await p.evaluate(() => typeof window.supabase?.createClient === "function"), "저장소 안 수파베이스 스크립트가 불러와진다"); await p.close(); }

  // 소개 화면
  { const p = await open("index.html#olive", { weights: [{ id: 2, cat_id: "olive", measured_on: "2026-12-04", weight_g: 9200 }] });
    ok((await p.innerText("#wbox")).trim() === "9.20kg", "소개 화면: 올리브 현재 몸무게 9.20kg만 보인다");
    ok(await p.locator("#wbox .chip, #wbox .seg, #wbox svg").count() === 0, "소개 화면: 그래프와 기간 버튼이 없다");
    const size = await p.evaluate(() => getComputedStyle(document.querySelector("#wbox .big")).fontSize);
    ok(size === "26.6667px", "소개 화면: 폰에서 몸무게 숫자는 20pt");
    ok(await p.locator('footer a[href="admin.html"]').innerText() === "캔따개 전용", "소개 화면: 하단에 캔따개 전용 링크");
    ok(p.errs.length === 0, "소개 화면: 스크립트 오류 없음"); await p.close(); }
  { const p = await open("index.html#milk", { weights: [] });
    ok((await p.innerText("#wbox")).includes("아직 몸무게 기록이 없어요"), "소개 화면: 기록 없으면 안내 문구"); await p.close(); }

  // 로그인 화면
  { const p = await open("admin.html", { loggedIn: false });
    ok(await p.isVisible("#auth"), "기록장: 로그인 안 하면 로그인 화면");
    ok(await p.locator("#signup").count() === 0, "기록장: 가입 버튼이 없다");
    ok(await p.isHidden("#app"), "기록장: 로그인 전에는 기록이 안 보인다"); await p.close(); }

  // 기록장과 캔따개
  { const p = await open("admin.html", { loggedIn: true,
      weights: [{ id: 1, cat_id: "olive", measured_on: "2026-11-01", weight_g: 9000 }, { id: 2, cat_id: "olive", measured_on: "2026-12-04", weight_g: 9200 }],
      health: [{ id: 1, cat_id: "milk", record_date: "2026-11-20", kind: "vaccine", memo: "종합백신", next_due: "2099-01-01" }] });
    await p.waitForSelector("#app:not([hidden])");
    ok(await p.locator("#wChart polyline").count() >= 1, "기록장: 몸무게 그래프가 그려진다");
    ok(await p.locator("#cal button").count() === 42, "기록장: 달력 42칸");
    ok((await p.innerText("#upcoming")).includes("종합백신"), "기록장: 다가오는 일정에 건강기록이 보인다");
    ok(await p.locator("#recent .col").count() === 2, "최근 기록: 올리브와 밀크 두 칸");
    ok((await p.innerText("#recent .col >> nth=0")).includes("올리브") && (await p.innerText("#recent .col >> nth=1")).includes("밀크"), "최근 기록: 왼쪽 올리브, 오른쪽 밀크");
    ok((await p.locator("#recent .col >> nth=0").innerText()).includes("9.20kg") && !(await p.locator("#recent .col >> nth=1").innerText()).includes("9.20kg"), "최근 기록: 고양이별로 나뉘어 들어간다");
    // 기록을 왼쪽으로 밀면 삭제 버튼이 나온다
    const row = p.locator("#recent .sw-in").first(); await row.scrollIntoViewIfNeeded(); const bx = await row.boundingBox();
    ok(await p.locator("#recent .sw-del").first().isHidden(), "삭제: 처음에는 삭제 버튼이 숨어 있다");
    await p.mouse.move(bx.x + bx.width - 20, bx.y + bx.height / 2); await p.mouse.down();
    await p.mouse.move(bx.x + bx.width - 80, bx.y + bx.height / 2, { steps: 5 }); await p.mouse.move(bx.x + bx.width - 160, bx.y + bx.height / 2, { steps: 5 }); await p.mouse.up();
    await p.waitForTimeout(300);
    ok(await p.locator("#recent .swipe.open").count() === 1 && await p.locator("#recent .swipe.open .sw-del").isVisible(), "삭제: 왼쪽으로 밀면 삭제 버튼이 나온다");
    await p.mouse.move(bx.x + 40, bx.y + bx.height / 2); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(300);
    ok(await p.locator("#recent .swipe.open").count() === 0, "삭제: 다시 누르면 닫힌다");
    await p.mouse.move(bx.x + bx.width - 20, bx.y + bx.height / 2); await p.mouse.down();
    await p.mouse.move(bx.x + bx.width - 160, bx.y + bx.height / 2, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(300);
    await p.click("#recent .swipe.open .sw-del"); await p.waitForTimeout(300);
    ok((await p.evaluate(() => window.__calls)).some(c => c.startsWith("delete:")), "삭제: 삭제 버튼을 누르면 지워진다");
    // 키보드: ← 로 열고 Esc 로 닫기
    const first = p.locator("#recent .col >> nth=0 >> .sw-in >> nth=0"); await first.focus(); await p.keyboard.press("ArrowLeft"); await p.waitForTimeout(150);
    ok(await p.locator("#recent .swipe.open").count() === 1, "삭제: 키보드 ← 로 열린다");
    await p.keyboard.press("Escape"); await p.waitForTimeout(150);
    ok(await p.locator("#recent .swipe.open").count() === 0, "삭제: Esc 로 닫힌다");
    await p.click("#goMy");
    ok(await p.isVisible("#mypage") && await p.isHidden("#rec"), "캔따개: 열리면 기록장은 숨는다");
    ok((await p.textContent("#meId")) === "ye", "캔따개: 아이디 표시");
    const pw = async (a, b, c) => { await p.fill("#pwCur", a); await p.fill("#pwNew", b); await p.fill("#pwNew2", c);
      await p.evaluate(() => document.getElementById("pwForm").requestSubmit()); await p.waitForTimeout(150); return p.textContent("#pwMsg"); };
    ok((await pw("wrong-pass", "new-pass-123", "new-pass-123")).includes("맞지 않아요"), "캔따개: 틀린 현재 비밀번호는 거절");
    ok((await pw("old-pass-1", "new-pass-123", "different-1")).includes("서로 달라요"), "캔따개: 새 비밀번호 두 칸이 다르면 거절");
    await pw("old-pass-1", "short", "short");
    ok(!(await p.evaluate(() => window.__calls)).includes("update:short"), "캔따개: 8자 미만은 바뀌지 않는다");
    ok((await pw("old-pass-1", "new-pass-123", "new-pass-123")).includes("바꿨어요"), "캔따개: 맞게 적으면 바뀐다");
    await p.click("#goRec");
    ok(await p.isVisible("#rec") && await p.isHidden("#mypage"), "캔따개: 돌아가면 기록장이 다시 보인다");
    ok(p.errs.length === 0, "기록장: 스크립트 오류 없음"); await p.close(); }

  await browser.close();
  console.log(fails ? `\n${fails}개 실패` : "\n모두 통과");
  process.exit(fails ? 1 : 0);
})();
