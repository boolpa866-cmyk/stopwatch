const display = document.getElementById('display');
const startStopBtn = document.getElementById('startStopBtn');
const lapResetBtn = document.getElementById('lapResetBtn');
const lapsList = document.getElementById('lapsList');

let isRunning = false;
let startTime = 0;
let elapsedTime = 0;
let rafId = null;
let laps = [];
let wakeLock = null;

// 밀리초를 MM:SS.cc (1시간 이상은 HH:MM:SS.cc) 형식으로 변환
function formatTime(ms) {
  const centiseconds = Math.floor((ms % 1000) / 10);
  const seconds = Math.floor((ms / 1000) % 60);
  const minutes = Math.floor((ms / (1000 * 60)) % 60);
  const hours = Math.floor(ms / (1000 * 60 * 60));

  const pad = (n) => String(n).padStart(2, '0');
  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}.${pad(centiseconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}.${pad(centiseconds)}`;
}

// 화면 갱신 루프
function update() {
  if (!isRunning) return;
  elapsedTime = Date.now() - startTime;
  display.textContent = formatTime(elapsedTime);
  rafId = requestAnimationFrame(update);
}

// 측정 중 화면 꺼짐 방지 요청
async function requestWakeLock() {
  if ('wakeLock' in navigator) {
    try {
      wakeLock = await navigator.wakeLock.request('screen');
    } catch (err) {
      // 배터리 절약 모드 등에서는 실패할 수 있으므로 조용히 무시
    }
  }
}

function releaseWakeLock() {
  if (wakeLock) {
    wakeLock.release();
    wakeLock = null;
  }
}

// 시작 / 정지 토글
function toggleStartStop() {
  if (!isRunning) {
    isRunning = true;
    startTime = Date.now() - elapsedTime;
    startStopBtn.textContent = '정지';
    startStopBtn.classList.add('running');
    lapResetBtn.textContent = '랩';
    lapResetBtn.disabled = false;
    requestWakeLock();
    update();
  } else {
    isRunning = false;
    cancelAnimationFrame(rafId);
    elapsedTime = Date.now() - startTime;
    display.textContent = formatTime(elapsedTime);
    startStopBtn.textContent = '시작';
    startStopBtn.classList.remove('running');
    lapResetBtn.textContent = '초기화';
    releaseWakeLock();
  }
}

// 랩 기록 / 초기화 처리
function handleLapOrReset() {
  if (isRunning) {
    const prevTotal = laps.length > 0 ? laps[laps.length - 1].total : 0;
    const split = elapsedTime - prevTotal;
    laps.push({ index: laps.length + 1, split, total: elapsedTime });
    renderLaps();
  } else {
    elapsedTime = 0;
    laps = [];
    display.textContent = '00:00.00';
    lapsList.innerHTML = '';
    lapResetBtn.disabled = true;
  }
}

function renderLaps() {
  lapsList.innerHTML = laps
    .slice()
    .reverse()
    .map(
      (lap) => `
      <li class="lap-item">
        <span class="lap-index">랩 ${lap.index}</span>
        <span class="lap-split">+${formatTime(lap.split)}</span>
        <span class="lap-total">${formatTime(lap.total)}</span>
      </li>`
    )
    .join('');
}

// 다른 앱을 보고 돌아왔을 때 Wake Lock 재활성화
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && isRunning) {
    requestWakeLock();
  }
});

startStopBtn.addEventListener('click', toggleStartStop);
lapResetBtn.addEventListener('click', handleLapOrReset);

// PWA 서비스 워커 등록
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.error('Service Worker 등록 실패:', err);
    });
  });
}