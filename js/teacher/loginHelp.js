// 로그인 도움말 (2026-11-29): 카카오톡·네이버·인스타그램 등 앱 안 브라우저에서는 Google이 로그인을 막는다(403 disallowed_useragent).
// 그런 곳에서 열렸으면 로그인 버튼 위에 '크롬·사파리로 열어 주세요'와 [주소 복사](카카오톡은 [기본 브라우저로 열기])를 보인다
const $ = (id) => document.getElementById(id);

export const IN_APP = /KAKAOTALK|NAVER\(inapp|; wv\)|Instagram|FBAN|FBAV|Line\/|everytimeApp|DaumApps|BAND\/|whale\/.*inapp/i;

export function inAppName(ua = navigator.userAgent) {
  if (/KAKAOTALK/i.test(ua)) return '카카오톡';
  if (/NAVER\(inapp/i.test(ua)) return '네이버 앱';
  if (/Instagram/i.test(ua)) return '인스타그램';
  if (/FBAN|FBAV/i.test(ua)) return '페이스북';
  if (/Line\//i.test(ua)) return '라인';
  if (/BAND\//i.test(ua)) return '밴드';
  return IN_APP.test(ua) ? '앱 안 브라우저' : null;
}

async function copyAddress() {
  try {
    await navigator.clipboard.writeText(location.href);
  } catch {
    const t = document.createElement('textarea'); // 오래된 앱 브라우저: 선택해서 복사
    t.value = location.href;
    document.body.append(t);
    t.select();
    document.execCommand('copy');
    t.remove();
  }
  $('inapp-copy').textContent = '복사했어요 ✓';
}

export function setupLoginHelp() {
  const name = inAppName();
  if (!name) return;
  $('inapp-name').textContent = name;
  $('inapp-guide').hidden = false;
  $('inapp-copy').addEventListener('click', copyAddress);
  if (name === '카카오톡') {
    const open = $('inapp-open');
    open.hidden = false;
    open.href = `kakaotalk://web/openExternal?url=${encodeURIComponent(location.href)}`;
  }
}
