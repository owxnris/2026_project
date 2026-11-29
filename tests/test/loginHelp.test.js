// 교사 로그인 도움말(js/teacher/loginHelp.js): 앱 안 브라우저 알아보기 — Google이 로그인을 막는 곳
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inAppName } from '../../js/teacher/loginHelp.js';

test('앱 안 브라우저를 알아본다', () => {
  assert.equal(inAppName('Mozilla/5.0 (Linux; Android 14; SM-S918N Build/UP1A; wv) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36 KAKAOTALK 10.4.5'), '카카오톡');
  assert.equal(inAppName('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 10.4.5'), '카카오톡');
  assert.equal(inAppName('Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Mobile/15E148 NAVER(inapp; search; 2000; 12.0.1)'), '네이버 앱');
  assert.equal(inAppName('Mozilla/5.0 (iPhone) Mobile/15E148 Instagram 300.0'), '인스타그램');
  assert.equal(inAppName('Mozilla/5.0 (Linux; Android 13; wv) AppleWebKit/537.36 Chrome/119 Mobile Safari/537.36'), '앱 안 브라우저');
});

test('보통 브라우저는 그대로 둔다', () => {
  [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0 Mobile Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Whale/3.28 Safari/537.36',
  ].forEach((ua) => assert.equal(inAppName(ua), null, ua));
});
