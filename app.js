/* 냥심당 공통 코드: 고양이 정보, 수파베이스 연결, 날짜 도우미 (그래프와 기록 종류는 admin.js) */

/* ▼ 고양이를 추가하려면 여기에 한 마리를 더 적고, cats 폴더에 사진을 넣으면 돼요
   (기록 기능까지 쓰려면 수파베이스 cats 표에도 같은 id로 한 줄 추가해야 해요) */
const CATS = [
  { id: "olive", name: "올리브", birthday: "2022-05-22", breed: "랙돌 (바이컬러)", gender: "남자아이", photo: "cats/olive.jpg", color: "#FF6F61" },
  { id: "milk",  name: "밀크",   birthday: "2022-06-25", breed: "래가퍼 (랙돌 + 먼치킨)", gender: "여자아이", photo: "cats/milk.jpg", color: "#8E7CC3" }
];

/* 수파베이스 주소와 공개용 키 (공개돼도 괜찮은 키예요. 쓰기는 보안 규칙으로 집사만 가능) */
const SUPABASE_URL = "https://sigaxcglmpscxlooudbl.supabase.co";
const SUPABASE_KEY = "sb_publishable_GgeF342KIKhmx05PYe-pGQ_YTleLwHJ";

const db = (window.supabase && window.supabase.createClient)
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
  : null;

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const parseDate = d => { const [y, m, day] = String(d).split("-").map(Number); return { y, m, day }; };
const pad = n => String(n).padStart(2, "0");
const todayStr = () => { const t = new Date(); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`; };
const dayNum = d => { const b = parseDate(d); return Date.UTC(b.y, b.m - 1, b.day) / 86400000; };
const ageYears = d => {
  const b = parseDate(d), t = new Date();
  let a = t.getFullYear() - b.y;
  if (t.getMonth() + 1 < b.m || (t.getMonth() + 1 === b.m && t.getDate() < b.day)) a--;
  return a;
};
const daysSince = d => dayNum(todayStr()) - dayNum(d);
const kdate = d => { const b = parseDate(d); return `${b.y}년 ${b.m}월 ${b.day}일`; };
const kg = g => (g / 1000).toFixed(2);
const catById = id => CATS.find(c => c.id === id);
